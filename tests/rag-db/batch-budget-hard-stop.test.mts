import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { createFixtureDatabase, type DeploymentMode, type FixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { createTwoTenantDatabase, TWO_TENANT_IDS } from '../../eval/harness/two-tenant.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CORPUS = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const MIGRATION_0865 = 'supabase/migrations/0865_claim_resume_status_for_stage.sql';
const MIGRATION_FIX = 'supabase/migrations/0428_batch_budget_hard_stop.sql';
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const WORKER = 'sidecar-ingest';

function tenantFor(mode: DeploymentMode): string {
  return mode === 'single-tenant' ? 's:default' : `u:${TWO_TENANT_IDS.userA}`;
}

async function createBatch(db: PGlite, tenant: string, budget: number | null, concurrency = 4): Promise<string> {
  const row = (
    await db.query<{ id: string }>(
      `SELECT (rag_create_ingestion_batch($1, 'folder', $2, $3::numeric, $4, 'worker', NULL)).id`,
      [tenant, `/tmp/budget-stop-${crypto.randomUUID()}`, budget, concurrency],
    )
  ).rows[0];
  assert.ok(row?.id);
  return row.id;
}

async function enqueueInBatch(db: PGlite, tenant: string, batchId: string, cost: number | null): Promise<string> {
  const key = `budget-stop/${crypto.randomUUID()}`;
  const row = (
    await db.query<{ id: string }>(
      `SELECT (rag_enqueue_ingestion_job(p_tenant_key => $1, p_kind => 'ingest', p_source => 'config_upload', p_source_key => $2,
         p_file_sha256 => $3, p_filename => 'doc.pdf', p_mime_type => 'application/pdf')).id`,
      [tenant, key, crypto.createHash('sha256').update(key).digest('hex')],
    )
  ).rows[0];
  assert.ok(row?.id);
  await db.query('UPDATE ingestion_jobs SET batch_id = $2, est_cost_usd = $3 WHERE id = $1', [row.id, batchId, cost]);
  return row.id;
}

async function claimed(db: PGlite): Promise<string[]> {
  const result = await db.query<{ id: string }>(`SELECT id FROM rag_claim_ingestion_jobs($1, 10, true, 'worker')`, [WORKER]);
  return result.rows.map((row) => row.id);
}

async function clearQueue(db: PGlite): Promise<void> {
  await db.query(`UPDATE ingestion_jobs SET status = 'failed', locked_by = NULL, lease_until = NULL WHERE status <> 'failed'`);
}

async function budgetState(db: PGlite, batchId: string): Promise<Record<string, unknown>> {
  const row = (await db.query<{ state: Record<string, unknown> }>('SELECT rag_batch_budget_state($1) AS state', [batchId])).rows[0];
  assert.ok(row);
  return row.state;
}

for (const mode of MODES) {
  describe(`a running batch stops dispatching at its budget (${mode})`, () => {
    let fixture: FixtureDatabase;
    let db: PGlite;
    const tenant = tenantFor(mode);

    before(async () => {
      fixture =
        mode === 'multi-tenant'
          ? await createTwoTenantDatabase()
          : await createFixtureDatabase({ deploymentMode: mode, corpusDir: CORPUS, supabaseGrants: true, migrations: true });
      db = fixture.db;
      await db.exec(fs.readFileSync(path.join(REPO_ROOT, MIGRATION_0865), 'utf8'));
      await db.exec(fs.readFileSync(path.join(REPO_ROOT, MIGRATION_FIX), 'utf8'));
    });

    after(async () => {
      await fixture.db.close();
    });

    test('no queued job of a running batch is claimed once the recorded job costs reach the budget', async () => {
      await clearQueue(db);
      const batch = await createBatch(db, tenant, 0.1);
      await db.query(`UPDATE ingestion_batches SET status = 'running' WHERE id = $1`, [batch]);
      await enqueueInBatch(db, tenant, batch, 0.06);
      await enqueueInBatch(db, tenant, batch, 0.05);
      await db.query(`UPDATE ingestion_jobs SET status = 'ready' WHERE batch_id = $1`, [batch]);
      const next = await enqueueInBatch(db, tenant, batch, null);
      assert.deepEqual(await claimed(db), []);
      const state = await budgetState(db, batch);
      assert.equal(state.exhausted, true);
      assert.equal(Number(state.actual_usd), 0.11);
      assert.equal(Number(state.budget_usd), 0.1);
      assert.equal((await db.query<{ status: string }>('SELECT status FROM ingestion_jobs WHERE id = $1', [next])).rows[0]?.status, 'queued');
    });

    test('a running batch below its budget is claimed as before', async () => {
      await clearQueue(db);
      const batch = await createBatch(db, tenant, 0.1);
      await db.query(`UPDATE ingestion_batches SET status = 'running' WHERE id = $1`, [batch]);
      const done = await enqueueInBatch(db, tenant, batch, 0.04);
      await db.query(`UPDATE ingestion_jobs SET status = 'ready' WHERE id = $1`, [done]);
      const next = await enqueueInBatch(db, tenant, batch, null);
      assert.deepEqual(await claimed(db), [next]);
      assert.equal((await budgetState(db, batch)).exhausted, false);
    });

    test('a batch without a budget, or one still sampling, is not stopped by the job costs', async () => {
      await clearQueue(db);
      const unbudgeted = await createBatch(db, tenant, null);
      await db.query(`UPDATE ingestion_batches SET status = 'running' WHERE id = $1`, [unbudgeted]);
      const sampling = await createBatch(db, tenant, 0.1);
      await db.query(`UPDATE ingestion_batches SET status = 'sampling' WHERE id = $1`, [sampling]);
      for (const batch of [unbudgeted, sampling]) {
        const spent = await enqueueInBatch(db, tenant, batch, 0.5);
        await db.query(`UPDATE ingestion_jobs SET status = 'ready' WHERE id = $1`, [spent]);
      }
      const a = await enqueueInBatch(db, tenant, unbudgeted, null);
      const b = await enqueueInBatch(db, tenant, sampling, null);
      assert.deepEqual((await claimed(db)).sort(), [a, b].sort());
    });

    test('the premium reservations count as spent too', async () => {
      await clearQueue(db);
      const batch = await createBatch(db, tenant, 0.1);
      await db.query(`UPDATE ingestion_batches SET status = 'running', spent_usd = 0.1 WHERE id = $1`, [batch]);
      await enqueueInBatch(db, tenant, batch, null);
      assert.deepEqual(await claimed(db), []);
    });

    test('rag_batch_budget_state is service-role only', async () => {
      for (const role of ['anon', 'authenticated']) {
        const row = (
          await db.query<{ allowed: boolean }>(`SELECT has_function_privilege($1, 'public.rag_batch_budget_state(uuid)', 'EXECUTE') AS allowed`, [role])
        ).rows[0];
        assert.equal(row?.allowed, false, role);
      }
    });
  });
}
