import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import type { TenantScope } from '../../src/lib/rag/tenant/scope.ts';
import type { RetrievalResult } from '../../src/lib/rag/types.ts';

/**
 * Phase 12 plan 12-08 (VEC-05, D-09, D-18, D-19): the read switch through the legacy pipeline (RAG_PIPELINE unset) on the PGlite fixture.
 * A ready tenant's legacy dense calls send p_dense_storage 'halfvec' to match_document_chunks (single-tenant) or
 * match_documents_by_workspace (multi-tenant) and the legacy search stage records dense_storage_halfvec; a discriminating overwrite of
 * one copy row by the fixture superuser proves the copy served. Each deployment mode runs in its own child process. Neutral synthetic
 * text only.
 */
const SELF = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(SELF), '../..');
const MODE_ENV = 'HALFVEC_LEGACY_RETRIEVAL_MODE';
const CHILD_MODE = process.env[MODE_ENV] as DeploymentMode | undefined;

const ANSWERED = 'Where is the velmora lantern stored?';
const REFUSED = 'Which orbin kettle sits in the east hall?';
const CHUNKS = [
  'The velmora lantern is stored in the north vault.',
  'Synthetic quillon gauge notes: the zentrava panel and the archive shelf layout.',
  'Unrelated synthetic note about a marbel archive shelf layout.',
  'The velmora lantern case is checked in the north vault every week.',
];
const docIdOf = (index: number): string => `00000000-0000-4000-8000-0000001208d${index}`;
const chunkIdOf = (index: number): string => `00000000-0000-4000-8000-0000001208c${index}`;
const OVERWRITTEN = chunkIdOf(0);

const ENV: Record<string, string> = {
  RAG_EMBEDDING_PROFILES: 'off',
  RAG_QUERY_LAYER: 'false',
  RAG_DENSE_STORAGE: 'float4',
};
const LEGACY_RPCS = ['match_document_chunks', 'match_documents_by_workspace'];

if (CHILD_MODE === undefined) {
  describe('halfvec read switch through the legacy pipeline in both deployment modes (VEC-05)', () => {
    for (const mode of ['single-tenant', 'multi-tenant'] as const) {
      test(mode, () => {
        // NODE_TEST_CONTEXT makes a nested node --test skip its files, so the child must not inherit it.
        const parentEnv = { ...process.env };
        delete parentEnv.NODE_TEST_CONTEXT;
        const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=tap', SELF], {
          cwd: REPO_ROOT,
          encoding: 'utf8',
          env: { ...parentEnv, [MODE_ENV]: mode },
          timeout: 600_000,
        });
        const output = `${result.stdout}\n${result.stderr}`;
        const failures = output.split('\n').filter((line) => /not ok|AssertionError|expected|actual|Error|detail/.test(line)).slice(0, 80).join('\n');
        assert.equal(result.status, 0, failures || output.slice(-2000));
        assert.ok(Number(/^# pass (\d+)$/m.exec(output)?.[1] ?? '0') > 0, `the child ran no tests:\n${output.slice(-2000)}`);
        assert.match(output, /^# fail 0$/m);
      });
    }
  });
}

for (const mode of CHILD_MODE ? [CHILD_MODE] : []) {
  const multi = mode === 'multi-tenant';
  const tenantKey = multi ? `u:${FIXTURE_USER_ID}` : 's:default';
  const legacyRpc = multi ? 'match_documents_by_workspace' : 'match_document_chunks';

  describe(`halfvec read switch through the legacy pipeline (${mode})`, () => {
    let db: PGlite;
    let edge: FakeEdge;
    let scope: TenantScope;
    let rag: typeof import('../../src/lib/rag/index.ts');
    let configModule: typeof import('../../src/lib/rag/config.ts');
    let readinessModule: typeof import('../../src/lib/rag/halfvec/readiness.ts');
    const savedEnv = { ...process.env };

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
      edge = await startFakeEdge({ db, recordRpcArgs: true });
      Object.assign(process.env, fixtureProcessEnv(edge.url), ENV, { NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: mode, MYRAG_DEPLOYMENT_MODE: mode });
      delete process.env.RAG_PIPELINE;
      rag = await import('../../src/lib/rag/index.ts');
      configModule = await import('../../src/lib/rag/config.ts');
      readinessModule = await import('../../src/lib/rag/halfvec/readiness.ts');
      const scopeModule = await import('../../src/lib/rag/tenant/scope.ts');
      scope = multi ? scopeModule.mintScope('personal', FIXTURE_USER_ID, null) : scopeModule.mintScope('single', null, null);
      for (const [index, content] of CHUNKS.entries()) {
        const docId = docIdOf(index);
        const userColumn = multi ? ', user_id' : '';
        const userValue = multi ? ', $5' : '';
        await db.query(
          `INSERT INTO documents (id, filename, content, metadata, lineage_id, source_key, status, is_current, doc_type, language${userColumn})
           VALUES ($1, $2, $3, '{}'::jsonb, $1, $4, 'ready', true, 'general', 'en'${userValue})`,
          multi ? [docId, `doc-${docId}.md`, content, `legacy:${docId}`, FIXTURE_USER_ID] : [docId, `doc-${docId}.md`, content, `legacy:${docId}`],
        );
        await db.query(
          `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, source, doc_type, language)
           VALUES ($1, $2, $3, $4::vector, $3, $5, true, 'ready', 'manual', 'general', 'en')`,
          [chunkIdOf(index), docId, content, `[${embedText(content).join(',')}]`, tenantKey],
        );
      }
    });

    after(async () => {
      readinessModule?.resetHalfvecReadyForTests();
      await edge?.close();
      await db?.close();
      for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
      Object.assign(process.env, savedEnv);
    });

    async function retrieve(storage: 'float4' | 'halfvec', query: string, profile: 'chat' | 'voice' | 'media' = 'chat', options: Record<string, unknown> = {}) {
      process.env.RAG_DENSE_STORAGE = storage;
      configModule.resetRagConfigForTests();
      readinessModule.resetHalfvecReadyForTests();
      const start = edge.calls.length;
      const result: RetrievalResult = await rag.runRetrieval({
        scope,
        query,
        profile,
        options: { ragMode: 'strict', webSearchEnabled: false, ...options },
        signal: new AbortController().signal,
      });
      const calls = edge.calls.slice(start);
      return {
        result,
        legacyCalls: calls.filter((call) => LEGACY_RPCS.some((fn) => call.path.endsWith(`/rpc/${fn}`))),
        statusCalls: calls.filter((call) => call.path.endsWith('/rpc/rag_halfvec_status')),
      };
    }

    /** Chat, media and overview return candidates; voice returns its assembled results. */
    const rowsOf = (result: RetrievalResult): Array<[string, number]> =>
      result.voice
        ? result.voice.results.map((entry) => [entry.chunk_id, entry.similarity])
        : result.candidates.map((entry) => [entry.chunk_id, entry.similarity]);
    const searchStage = (result: RetrievalResult) => result.stages.find((entry) => entry.name === 'search');
    const codes = (result: RetrievalResult) => (searchStage(result)?.detail ?? '').split(';');
    const view = (result: RetrievalResult) => ({
      status: result.status,
      reason: result.reason ?? null,
      refusal: result.refusal ?? null,
      candidates: rowsOf(result),
    });

    type Kind = 'chat' | 'chat-refused' | 'voice' | 'media' | 'overview';
    const KINDS: Kind[] = ['chat', 'chat-refused', 'voice', 'media', 'overview'];
    const run = (storage: 'float4' | 'halfvec', kind: Kind) => {
      if (kind === 'chat') return retrieve(storage, ANSWERED);
      if (kind === 'chat-refused') return retrieve(storage, REFUSED);
      if (kind === 'voice') return retrieve(storage, ANSWERED, 'voice');
      if (kind === 'media') return retrieve(storage, ANSWERED, 'media', { mediaKind: 'image' });
      return retrieve(storage, ANSWERED, 'chat', { generalOverview: true });
    };

    const baselines = new Map<Kind, ReturnType<typeof view>>();
    let baseline: ReturnType<typeof view>;

    test('float4: no readiness read, today\'s arguments, no dense_storage code', async () => {
      for (const kind of KINDS) {
        const { result, legacyCalls, statusCalls } = await run('float4', kind);
        assert.ok(!codes(result).some((code) => code.startsWith('dense_storage_')), `${kind} detail: ${searchStage(result)?.detail}`);
        assert.deepEqual(statusCalls, [], kind);
        assert.ok(legacyCalls.length > 0 && legacyCalls.every((call) => call.path.endsWith(`/rpc/${legacyRpc}`)), kind);
        for (const call of legacyCalls) assert.equal(Object.keys(call.args ?? {}).includes('p_dense_storage'), false, kind);
        baselines.set(kind, view(result));
      }
      baseline = baselines.get('chat') as ReturnType<typeof view>;
      assert.ok(baseline.candidates.some(([id]) => id === OVERWRITTEN), 'the float4 run answers from the synthetic chunk');
      assert.ok(baselines.get('voice')?.candidates.some(([id]) => id === OVERWRITTEN), 'the float4 voice run answers from the synthetic chunk');
      assert.equal(baselines.get('chat-refused')?.candidates.length, 0, 'the unanswerable question finds nothing');
    });

    test('halfvec, tenant converting: float4 serves with dense_storage_unavailable, the float4 chunks and refusal, no degraded stage', async () => {
      await db.query('SELECT * FROM public.rag_halfvec_enable($1)', [tenantKey]);
      for (const kind of KINDS) {
        const { result, legacyCalls, statusCalls } = await run('halfvec', kind);
        assert.ok(codes(result).includes('dense_storage_unavailable'), `${kind} detail: ${searchStage(result)?.detail}`);
        assert.ok(!codes(result).includes('dense_storage_halfvec'), kind);
        assert.ok(statusCalls.length > 0, `${kind}: the readiness was read`);
        assert.notEqual(searchStage(result)?.status, 'degraded', kind);
        for (const call of legacyCalls) assert.equal(Object.keys(call.args ?? {}).includes('p_dense_storage'), false, kind);
        assert.deepEqual(view(result), baselines.get(kind), `${kind}: status, refusal, chunks and similarity equal the float4 run`);
      }
    });

    test('halfvec, tenant ready: the legacy chat search records dense_storage_halfvec and the copy serves', async () => {
      let afterId: string | null = null;
      for (;;) {
        const batch: { has_more: boolean; next_after: string | null } | undefined = (await db.query<{ has_more: boolean; next_after: string | null }>(
          'SELECT * FROM public.rag_halfvec_convert_batch($1, $2::uuid, 500, true)',
          [tenantKey, afterId],
        )).rows[0];
        if (!batch || batch.has_more !== true) break;
        afterId = batch.next_after;
      }
      await db.query('SELECT * FROM public.rag_halfvec_mark_ready($1)', [tenantKey]);
      // Discriminating overwrite by the fixture superuser: the copy row of one chunk now points at the question itself.
      await db.query('UPDATE public.rag_chunk_halfvec SET embedding = $2::public.halfvec(1536) WHERE chunk_id = $1', [
        OVERWRITTEN,
        `[${embedText(ANSWERED).join(',')}]`,
      ]);

      const { result, legacyCalls, statusCalls } = await retrieve('halfvec', ANSWERED);
      assert.ok(codes(result).includes('dense_storage_halfvec'), `detail: ${searchStage(result)?.detail}`);
      assert.ok(!codes(result).includes('dense_storage_unavailable'));
      assert.ok(statusCalls.length > 0, 'the readiness was read');
      assert.notEqual(searchStage(result)?.status, 'degraded');
      assert.ok(legacyCalls.length > 0);
      for (const call of legacyCalls) {
        const keys = Object.keys(call.args ?? {});
        assert.equal(keys.at(-1), 'p_dense_storage', 'p_dense_storage is the last argument');
        assert.equal(call.args?.p_dense_storage, 'halfvec');
      }
      const before = new Map(baseline.candidates.map(([id, similarity]) => [id, similarity]));
      const served = rowsOf(result).find(([id]) => id === OVERWRITTEN);
      assert.ok(served, 'the overwritten chunk is still returned');
      assert.notEqual(served[1], before.get(OVERWRITTEN), 'the overwritten copy row changed the similarity: the copy served');
      assert.ok(served[1] > (before.get(OVERWRITTEN) as number));
    });

    test('halfvec, tenant ready: voice, media and overview searches send p_dense_storage and record dense_storage_halfvec', async () => {
      for (const kind of ['voice', 'media', 'overview'] as const) {
        const { result, legacyCalls } = await run('halfvec', kind);
        assert.ok(codes(result).includes('dense_storage_halfvec'), `${kind} detail: ${searchStage(result)?.detail}`);
        assert.notEqual(searchStage(result)?.status, 'degraded', kind);
        assert.ok(legacyCalls.length > 0, kind);
        for (const call of legacyCalls) assert.equal(Object.keys(call.args ?? {}).at(-1), 'p_dense_storage', kind);
      }
      const voice = await run('halfvec', 'voice');
      const before = new Map(baselines.get('voice')?.candidates.map(([id, similarity]) => [id, similarity]));
      const served = rowsOf(voice.result).find(([id]) => id === OVERWRITTEN);
      assert.ok(served, 'the voice search returns the overwritten chunk');
      assert.ok(served[1] > (before.get(OVERWRITTEN) as number), 'the voice search read the copy');
    });

    test('float4 after the tenant is ready: no readiness read, no code and the float4 result', async () => {
      for (const kind of KINDS) {
        const { result, statusCalls, legacyCalls } = await run('float4', kind);
        assert.ok(!codes(result).some((code) => code.startsWith('dense_storage_')), `${kind} detail: ${searchStage(result)?.detail}`);
        assert.deepEqual(statusCalls, [], kind);
        for (const call of legacyCalls) assert.equal(Object.keys(call.args ?? {}).includes('p_dense_storage'), false, kind);
        assert.deepEqual(view(result), baselines.get(kind), kind);
      }
    });
  });
}
