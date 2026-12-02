import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// Review 06.1 H1: a revoke (taint) stops every serving path of a deployment-scope version that is not on the active slot: the backfilling
// slot goes back to available (no dual-write, no rollout arm), its running re-embed runs fail, and an active rollout naming the slot ends.
const MODES: DeploymentMode[] = ['multi-tenant', 'single-tenant'];
const SLOT_A = 'ft-a-1024';
const SLOT_B = 'ft-b-1024';

function unitVector(axis: number): number[] {
  return Array.from({ length: 1024 }, (_, index) => (index === axis ? 1 : 0));
}

function card(id: string, tenantKeys: string[]): Record<string, unknown> {
  return {
    id,
    base_model: 'example/base-embedding-model',
    base_revision: 'a'.repeat(40),
    dims: 1024,
    scope: 'deployment',
    tenant_keys: [...tenantKeys].sort(),
    dataset_manifest_sha256: 'b'.repeat(64),
    training_config_sha256: 'c'.repeat(64),
    query_prompt: `query prompt of ${id}: `,
    document_prompt: 'passage: ',
    offline: { passed: true, noise_band: 0.01, reasons: [], models: { finetuned: { overall: { n: 12, recall_at_10: 0.8, mrr_at_10: 0.6, ndcg_at_10: 0.65 } } } },
    status: 'candidate',
    probe: {
      texts: ['first neutral probe sentence', 'second neutral probe sentence', 'third neutral probe sentence'],
      query_prompt: `query prompt of ${id}: `,
      document_prompt: 'passage: ',
      vectors: [unitVector(0), unitVector(1), unitVector(2)],
    },
    artifact_uri: `s3://models-bucket/${id}`,
  };
}

for (const mode of MODES) {
  describe(`taint stops a backfilling slot, its runs and its rollout (${mode})`, () => {
    let db: PGlite;
    let tenantA: string;

    before(async () => {
      const fixture = await createEmptyFixtureDatabase({ deploymentMode: mode });
      db = fixture.db;
      tenantA = mode === 'multi-tenant' ? `u:${fixture.fixtureUserId}` : 's:default';
    });

    after(async () => {
      await db?.close();
    });

    async function inTransaction(body: () => Promise<void>): Promise<void> {
      await db.exec('BEGIN');
      try {
        await body();
      } finally {
        await db.exec('ROLLBACK');
      }
    }

    async function value<T>(sql: string, params: unknown[] = []): Promise<T> {
      const result = await db.query<{ v: T }>(sql, params);
      return result.rows[0]?.v as T;
    }

    async function boundBackfillingSlot(slot: string, versionId: string): Promise<void> {
      await db.query('SELECT * FROM public.rag_finetune_set_consent($1, $2, $3, $4)', [tenantA, 'deployment', 'TICKET-1', 'op']);
      await db.query('SELECT * FROM public.rag_finetune_register_model($1::jsonb, $2)', [JSON.stringify(card(versionId, [tenantA])), 'op']);
      await db.query('SELECT * FROM public.rag_finetune_bind_slot($1, $2, $3)', [slot, versionId, 'op']);
      await db.query('SELECT * FROM public.rag_set_embedding_profile_status($1, $2, $3)', [slot, 'backfilling', 'op']);
    }

    test('revoke moves the backfilling slot to available, fails its running re-embed and ends its rollout', async () => {
      await inTransaction(async () => {
        await boundBackfillingSlot(SLOT_A, 'ft-h1-taint-v1');
        const runId = await value<string>('SELECT run_id AS v FROM public.rag_reembed_start_run($1, $2, $3)', [SLOT_A, null, 'op']);
        assert.equal(await value<string>('SELECT status AS v FROM public.embedding_backfill_runs WHERE id = $1', [runId]), 'running');
        const rolloutId = await value<string>(
          'SELECT public.rag_rollout_start($1, $2::jsonb, $3, NULL, $4::text[], NULL) AS v',
          ['embedding_profile', JSON.stringify({ embedding_profile_id: SLOT_A }), 'tenants', [tenantA]],
        );

        await db.query('SELECT * FROM public.rag_finetune_set_consent($1, $2, $3, $4)', [tenantA, 'none', null, 'op']);

        assert.equal(await value<string>('SELECT status AS v FROM public.embedding_model_versions WHERE id = $1', ['ft-h1-taint-v1']), 'tainted');
        assert.equal(await value<string>('SELECT status AS v FROM public.embedding_profiles WHERE id = $1', [SLOT_A]), 'available');
        assert.equal(await value<string>('SELECT status AS v FROM public.embedding_backfill_runs WHERE id = $1', [runId]), 'failed');
        assert.equal(await value<string>('SELECT state AS v FROM public.rag_rollouts WHERE id = $1', [rolloutId]), 'rolled_back');
      });
    });

    test('a slot holding another version is left alone', async () => {
      await inTransaction(async () => {
        await boundBackfillingSlot(SLOT_A, 'ft-h1-taint-v2');
        await db.query('SELECT * FROM public.rag_finetune_register_model($1::jsonb, $2)', [JSON.stringify(card('ft-h1-other-v1', [tenantA])), 'op']);
        await db.query('SELECT * FROM public.rag_finetune_bind_slot($1, $2, $3)', [SLOT_B, 'ft-h1-other-v1', 'op']);
        await db.query('SELECT * FROM public.rag_set_embedding_profile_status($1, $2, $3)', [SLOT_B, 'backfilling', 'op']);
        await db.query("UPDATE public.embedding_model_versions SET status = 'tainted' WHERE id = $1", ['ft-h1-taint-v2']);
        assert.equal(await value<string>('SELECT status AS v FROM public.embedding_profiles WHERE id = $1', [SLOT_A]), 'available');
        assert.equal(await value<string>('SELECT status AS v FROM public.embedding_profiles WHERE id = $1', [SLOT_B]), 'backfilling');
      });
    });
  });
}
