import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrations } from '../../eval/harness/migrations.mts';

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const ADMIN = '00000000-0000-4000-8000-0000000010a1';
const LEGACY_PROFILE = 'openai-3-small-1536';

type Row = Record<string, unknown>;

interface Ctx {
  db: PGlite;
  key: string;
  userId: string | null;
}

let sequence = 0;
const next = (label: string): string => `${label}-${++sequence}`;

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

async function begin(ctx: Ctx, label: string): Promise<string> {
  const row = (
    await rows(
      ctx.db,
      `SELECT document_id FROM rag_begin_document_version($1, $2::uuid, NULL::uuid, 'config_upload', $3, $4, $5, 'general', 'fallback', 'general-1', 1)`,
      [ctx.key, ctx.userId, `guards/${label}.md`, `${label}.md`, crypto.createHash('sha256').update(label).digest('hex')],
    )
  )[0];
  assert.ok(row?.document_id);
  return String(row.document_id);
}

async function writeChunks(ctx: Ctx, documentId: string, count: number): Promise<void> {
  const texts = Array.from({ length: count }, (_, index) => `${next('probe')} neutral sentence number ${index}`);
  const chunks = texts.map((content, index) => ({ chunk_index: index, content, lexical_text: content, metadata: {} }));
  await rows(
    ctx.db,
    `SELECT * FROM rag_write_chunks(p_document_id => $1, p_tenant_key => $2, p_chunks => $3::jsonb, p_embeddings => $4::jsonb, p_final => true, p_total => $5::int)`,
    [documentId, ctx.key, JSON.stringify(chunks), JSON.stringify({ [LEGACY_PROFILE]: texts.map((text) => embedText(text)) }), count],
  );
}

const SET_SQL = 'SELECT * FROM rag_set_document_fields(p_document_id => $1, p_tenant_key => $2, p_fields => $3::jsonb)';

/** The row version of every chunk: an UPDATE of a row gives it a new xmin, a skipped row keeps its own. */
async function chunkVersions(ctx: Ctx, documentId: string): Promise<string[]> {
  return (await rows(ctx.db, 'SELECT xmin::text AS v FROM document_chunks WHERE document_id = $1 ORDER BY chunk_index', [documentId])).map((row) => String(row.v));
}

for (const mode of MODES) {
  describe(`1029 ingest writer guards (${mode})`, () => {
    let ctx: Ctx;
    const it = (name: string, run: () => Promise<void>) => test(`${name} [${mode}]`, run);

    before(async () => {
      const fixture = await createEmptyFixtureDatabase({ deploymentMode: mode });
      await applyMigrations(fixture.db, mode);
      await fixture.db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [ADMIN, 'admin@example.invalid']);
      await fixture.db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [ADMIN]);
      ctx = mode === 'single-tenant' ? { db: fixture.db, key: 's:default', userId: null } : { db: fixture.db, key: `u:${ADMIN}`, userId: ADMIN };
    });

    after(async () => {
      await ctx?.db.close();
    });

    async function failure(sql: string, params: unknown[]): Promise<{ message: string; code: string | null } | null> {
      try {
        await ctx.db.query(sql, params);
        return null;
      } catch (error) {
        const e = error as { message?: string; code?: string };
        return { message: e.message ?? '', code: e.code ?? null };
      }
    }

    async function setStatus(id: string, status: string): Promise<{ message: string; code: string | null } | null> {
      return failure(SET_SQL, [id, ctx.key, JSON.stringify({ status })]);
    }

    async function statusOf(id: string): Promise<string> {
      return String((await rows(ctx.db, 'SELECT status FROM documents WHERE id = $1', [id]))[0]?.status);
    }

    async function publish(id: string): Promise<void> {
      await rows(ctx.db, 'SELECT * FROM rag_publish_document_version($1, $2)', [id, ctx.key]);
    }

    it('a processing version moves to quarantined, failed, deleted and pending_review', async () => {
      for (const target of ['quarantined', 'failed', 'deleted', 'pending_review']) {
        const id = await begin(ctx, next(`from-processing-${target}`));
        assert.equal(await setStatus(id, target), null, target);
        assert.equal(await statusOf(id), target);
      }
    });

    it('an allowed move from processing carries the status to every chunk (pending_review, deleted)', async () => {
      for (const target of ['pending_review', 'deleted']) {
        const id = await begin(ctx, next(`mirror-${target}`));
        await writeChunks(ctx, id, 3);
        assert.equal(await setStatus(id, target), null, target);
        assert.deepEqual(await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [id]), [{ status: target }], target);
      }
    });

    it('sending the status the version already has is accepted and changes nothing', async () => {
      const id = await begin(ctx, next('same-status'));
      assert.equal(await setStatus(id, 'processing'), null);
      assert.equal(await statusOf(id), 'processing');
      await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [id, ctx.key, 'stage_failed']);
      assert.equal(await setStatus(id, 'failed'), null, 'failed -> failed is not a move');
    });

    it('a failed or deleted version is never moved from the setter, and the refusal changes nothing', async () => {
      const failed = await begin(ctx, next('terminal-failed'));
      await writeChunks(ctx, failed, 2);
      await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [failed, ctx.key, 'stage_failed']);
      for (const target of ['processing', 'quarantined', 'deleted', 'pending_review']) {
        const refused = await setStatus(failed, target);
        assert.match(refused?.message ?? '', /^invalid_status_transition: failed -> /, target);
        assert.equal(refused?.code, '22023');
      }
      assert.equal(await statusOf(failed), 'failed');
      assert.deepEqual(await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [failed]), [{ status: 'failed' }]);

      const deleted = await begin(ctx, next('terminal-deleted'));
      assert.equal(await setStatus(deleted, 'deleted'), null);
      for (const target of ['processing', 'quarantined', 'failed', 'pending_review']) {
        assert.match((await setStatus(deleted, target))?.message ?? '', /^invalid_status_transition: deleted -> /, target);
      }
      assert.equal(await statusOf(deleted), 'deleted');
    });

    it('a refused move in the same call as other fields writes none of them', async () => {
      const id = await begin(ctx, next('atomic'));
      await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [id, ctx.key, 'stage_failed']);
      const refused = await failure(SET_SQL, [id, ctx.key, JSON.stringify({ status: 'processing', language: 'it' })]);
      assert.match(refused?.message ?? '', /invalid_status_transition/);
      const doc = (await rows(ctx.db, 'SELECT status, language FROM documents WHERE id = $1', [id]))[0];
      assert.deepEqual(doc, { status: 'failed', language: null });
    });

    it('a quarantined version goes to failed or deleted, never back to processing or pending_review', async () => {
      for (const target of ['failed', 'deleted']) {
        const id = await begin(ctx, next(`quarantined-${target}`));
        assert.equal(await setStatus(id, 'quarantined'), null);
        assert.equal(await setStatus(id, target), null, target);
      }
      const id = await begin(ctx, next('quarantined-back'));
      assert.equal(await setStatus(id, 'quarantined'), null);
      for (const target of ['processing', 'pending_review']) {
        assert.match((await setStatus(id, target))?.message ?? '', /^invalid_status_transition: quarantined -> /, target);
      }
    });

    it('a pending_review version is quarantined, failed or deleted here, never put back to processing', async () => {
      for (const target of ['quarantined', 'failed', 'deleted']) {
        const id = await begin(ctx, next(`held-${target}`));
        assert.equal(await setStatus(id, 'pending_review'), null);
        assert.equal(await setStatus(id, target), null, target);
      }
      const id = await begin(ctx, next('held-back'));
      assert.equal(await setStatus(id, 'pending_review'), null);
      assert.match((await setStatus(id, 'processing'))?.message ?? '', /^invalid_status_transition: pending_review -> processing/);
    });

    it('a published version can be quarantined by a rescan and nothing else', async () => {
      const id = await begin(ctx, next('published'));
      await writeChunks(ctx, id, 2);
      await publish(id);
      assert.equal(await statusOf(id), 'ready');
      for (const target of ['processing', 'failed', 'deleted', 'pending_review']) {
        assert.match((await setStatus(id, target))?.message ?? '', /^invalid_status_transition: ready -> /, target);
      }
      assert.equal(await statusOf(id), 'ready');
      assert.equal(await setStatus(id, 'quarantined'), null);
      assert.equal(await statusOf(id), 'quarantined');
      assert.deepEqual(await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [id]), [{ status: 'quarantined' }]);
    });

    it('the setter still refuses ready and keeps accepting fields without a status on any version', async () => {
      const id = await begin(ctx, next('no-status'));
      assert.match((await setStatus(id, 'ready'))?.message ?? '', /invalid_status/);
      await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [id, ctx.key, 'stage_failed']);
      assert.equal(await failure(SET_SQL, [id, ctx.key, JSON.stringify({ language: 'it' })]), null);
    });

    it('marking a version failed rewrites only the chunks not already failed', async () => {
      const id = await begin(ctx, next('mark-failed'));
      await writeChunks(ctx, id, 5);
      await ctx.db.query("UPDATE document_chunks SET status = 'failed' WHERE document_id = $1 AND chunk_index < 3", [id]);
      const before = await chunkVersions(ctx, id);
      const row = (await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [id, ctx.key, 'stage_failed']))[0];
      assert.deepEqual(row, { document_id: id, status: 'failed' });
      const after1 = await chunkVersions(ctx, id);
      assert.deepEqual(after1.slice(0, 3), before.slice(0, 3), 'chunks already failed are left as they are');
      assert.ok(after1.slice(3).every((version, index) => version !== before[index + 3]), 'the other chunks are marked');
      assert.deepEqual(await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [id]), [{ status: 'failed' }]);
      const docVersion = async () => String((await rows(ctx.db, 'SELECT xmin::text AS v FROM documents WHERE id = $1', [id]))[0]?.v);
      const docBefore = await docVersion();
      const again = (await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [id, ctx.key, 'stage_failed_again']))[0];
      assert.deepEqual(again, { document_id: id, status: 'failed' }, 'a failed version answers as before');
      assert.deepEqual(await chunkVersions(ctx, id), after1, 'a second call rewrites no chunk');
      assert.equal(await docVersion(), docBefore, 'a second call writes nothing on the document row');
      const doc = (await rows(ctx.db, "SELECT status, processing_status, processing_state->>'failure_reason' AS reason FROM documents WHERE id = $1", [id]))[0];
      assert.deepEqual(doc, { status: 'failed', processing_status: 'failed', reason: 'stage_failed' }, 'the first failure reason is kept');
    });

    async function lineageOf(id: string): Promise<string> {
      return String((await rows(ctx.db, 'SELECT lineage_id FROM documents WHERE id = $1', [id]))[0]?.lineage_id);
    }

    async function documentRow(id: string): Promise<Row | undefined> {
      return (
        await rows(ctx.db, 'SELECT xmin::text AS v, status, processing_status, processing_state, is_current FROM documents WHERE id = $1', [id])
      )[0];
    }

    it('marking a soft-deleted version failed is a no-op: the version stays deleted and its chunks are untouched', async () => {
      const id = await begin(ctx, next('mark-deleted'));
      await writeChunks(ctx, id, 3);
      const deleted = (await rows(ctx.db, "SELECT outcome FROM rag_soft_delete_document($1, $2::uuid, 'config_upload')", [ctx.key, await lineageOf(id)]))[0];
      assert.equal(deleted?.outcome, 'deleted');
      assert.equal(await statusOf(id), 'deleted');
      const docBefore = await documentRow(id);
      const chunksBefore = await chunkVersions(ctx, id);
      assert.equal(chunksBefore.length, 3);

      const row = (await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [id, ctx.key, 'stage_failed']))[0];
      assert.deepEqual(row, { document_id: id, status: 'deleted' }, 'the call succeeds and reports the status the version keeps');
      assert.deepEqual(await documentRow(id), docBefore, 'the document row is not written');
      assert.deepEqual(await chunkVersions(ctx, id), chunksBefore, 'no chunk is written');
      assert.deepEqual(await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [id]), [{ status: 'deleted' }]);
    });

    it('a retried job never revives a soft-deleted version that a failing slice tried to mark failed', async () => {
      const id = await begin(ctx, next('retry-deleted'));
      await writeChunks(ctx, id, 2);
      await rows(ctx.db, "SELECT outcome FROM rag_soft_delete_document($1, $2::uuid, 'config_upload')", [ctx.key, await lineageOf(id)]);
      await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [id, ctx.key, 'stage_failed']);
      const jobId = crypto.randomUUID();
      await ctx.db.query(
        `INSERT INTO ingestion_jobs (id, tenant_key, kind, source_key, status, stage, document_id, retries, max_retries, error_class, error, stage_state)
         VALUES ($1, $2, 'ingest', $3, 'failed', 'images', $4, 4, 4, 'stage_failed', 'stage_failed', '{"cursor":"images","lastCompleted":"images"}'::jsonb)`,
        [jobId, ctx.key, next('retry-deleted-source'), id],
      );
      const refused = await failure('SELECT id FROM rag_retry_ingestion_job($1, $2)', [jobId, ADMIN]);
      assert.match(refused?.message ?? '', /^ingest_refused: document_deleted/);
      assert.equal(refused?.code, '22023');
      assert.equal(await jobStatus(jobId), 'failed', 'the refused retry leaves the job failed');
      assert.equal(await statusOf(id), 'deleted');
      assert.deepEqual(await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [id]), [{ status: 'deleted' }]);
    });

    async function jobStatus(jobId: string): Promise<string> {
      return String((await rows(ctx.db, 'SELECT status FROM ingestion_jobs WHERE id = $1', [jobId]))[0]?.status);
    }

    /** Enqueue the version's job and claim it, as the sidecar worker does before running a slice. */
    async function queuedJob(documentId: string, sourceKey: string, worker: string): Promise<string> {
      const job = (
        await rows(
          ctx.db,
          `SELECT id FROM rag_enqueue_ingestion_job($1, 'ingest', 'config_upload', $2, NULL, NULL, NULL, NULL, '{}'::jsonb, 100, $3, NULL, 'queued')`,
          [ctx.key, sourceKey, documentId],
        )
      )[0];
      assert.ok(job?.id);
      const claimed = (await rows(ctx.db, 'SELECT id FROM rag_claim_ingestion_job($1, $2)', [job.id, worker]))[0];
      assert.equal(String(claimed?.id), String(job.id), 'the worker holds the lease');
      return String(job.id);
    }

    async function retryAudits(id: string): Promise<number> {
      return Number((await rows(ctx.db, "SELECT count(*)::int AS n FROM rag_admin_audit WHERE action = 'retry_ingestion_job' AND document_id = $1", [id]))[0]?.n);
    }

    it('a terminal ledger fail leaves a soft-deleted version deleted, and the retry refuses it without writing', async () => {
      const label = next('fail-deleted');
      const worker = next('worker-fail-deleted');
      const id = await begin(ctx, label);
      await writeChunks(ctx, id, 2);
      const jobId = await queuedJob(id, `guards/${label}.md`, worker);
      await rows(ctx.db, "SELECT outcome FROM rag_soft_delete_document($1, $2::uuid, 'config_upload')", [ctx.key, await lineageOf(id)]);
      const docBefore = await documentRow(id);
      assert.equal(docBefore?.status, 'deleted');
      const chunksBefore = await chunkVersions(ctx, id);

      const failed = (
        await rows(ctx.db, "SELECT status, error_class, locked_by FROM rag_fail_ingestion_job($1, $2, 'writer_refused', false, 'writer_refused')", [jobId, worker])
      )[0];
      assert.deepEqual(failed, { status: 'failed', error_class: 'writer_refused', locked_by: null });
      assert.deepEqual(await documentRow(id), docBefore, 'the document row is not written');
      assert.deepEqual(await chunkVersions(ctx, id), chunksBefore, 'no chunk is written');
      assert.deepEqual(await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [id]), [{ status: 'deleted' }]);

      const refused = await failure('SELECT id FROM rag_retry_ingestion_job($1, $2)', [jobId, ADMIN]);
      assert.match(refused?.message ?? '', /^ingest_refused: document_deleted/);
      assert.equal(refused?.code, '22023');
      assert.equal(await jobStatus(jobId), 'failed');
      assert.deepEqual(await documentRow(id), docBefore, 'the refused retry writes nothing on the document');
      assert.deepEqual(await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [id]), [{ status: 'deleted' }]);
      assert.equal(await retryAudits(id), 0, 'no audit row for a refused retry');
    });

    it('a terminal ledger fail still marks a version that is not deleted failed, and the retry resumes it (1028)', async () => {
      const label = next('fail-control');
      const worker = next('worker-fail-control');
      const id = await begin(ctx, label);
      await writeChunks(ctx, id, 2);
      const jobId = await queuedJob(id, `guards/${label}.md`, worker);
      await rows(ctx.db, "SELECT id FROM rag_fail_ingestion_job($1, $2, 'writer_refused', false, 'writer_refused')", [jobId, worker]);
      const failedDoc = await documentRow(id);
      assert.equal(failedDoc?.status, 'failed');
      assert.equal(failedDoc?.processing_status, 'failed');

      await rows(ctx.db, 'SELECT id FROM rag_retry_ingestion_job($1, $2)', [jobId, ADMIN]);
      assert.equal(await jobStatus(jobId), 'queued');
      assert.equal(await statusOf(id), 'processing');
      assert.equal(await retryAudits(id), 1);
    });

    it('no terminal ledger advance moves a soft-deleted version, and the retry refuses it', async () => {
      for (const terminal of ['failed', 'quarantined', 'ready', 'needs_review']) {
        const label = next(`advance-deleted-${terminal}`);
        const worker = next(`worker-advance-${terminal}`);
        const id = await begin(ctx, label);
        await writeChunks(ctx, id, 2);
        const jobId = await queuedJob(id, `guards/${label}.md`, worker);
        await rows(ctx.db, "SELECT outcome FROM rag_soft_delete_document($1, $2::uuid, 'config_upload')", [ctx.key, await lineageOf(id)]);

        const job = (
          await rows(ctx.db, "SELECT status, locked_by FROM rag_advance_ingestion_job($1, $2, $3, $3, NULL, 1, '{}'::jsonb)", [jobId, worker, terminal])
        )[0];
        assert.deepEqual(job, { status: terminal, locked_by: null }, terminal);
        const doc = await documentRow(id);
        assert.equal(doc?.status, 'deleted', terminal);
        assert.equal(doc?.is_current, false, terminal);
        assert.deepEqual(await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [id]), [{ status: 'deleted' }], terminal);

        if (terminal === 'failed' || terminal === 'needs_review') {
          const refused = await failure('SELECT id FROM rag_retry_ingestion_job($1, $2)', [jobId, ADMIN]);
          assert.match(refused?.message ?? '', /^ingest_refused: document_deleted/, terminal);
          assert.equal(refused?.code, '22023', terminal);
          assert.equal(await statusOf(id), 'deleted', terminal);
        }
      }
    });

    it('the three ledger functions stay service role only', async () => {
      const grants = await rows(
        ctx.db,
        `SELECT p.proname, r.rolname, has_function_privilege(r.rolname, p.oid, 'EXECUTE') AS can
           FROM pg_proc p CROSS JOIN pg_roles r
          WHERE p.pronamespace = 'public'::regnamespace
            AND p.proname IN ('rag_fail_ingestion_job', 'rag_advance_ingestion_job', 'rag_retry_ingestion_job')
            AND r.rolname IN ('anon', 'authenticated', 'service_role') ORDER BY 1, 2`,
      );
      assert.equal(grants.length, 9, 'three functions times three roles');
      for (const grant of grants) assert.equal(grant.can, grant.rolname === 'service_role', `${String(grant.proname)} ${String(grant.rolname)}`);
    });

    it('a superseded ready version is still withdrawn as failed (needs_review_empty path)', async () => {
      const label = next('mark-ready');
      const first = await begin(ctx, label);
      await writeChunks(ctx, first, 2);
      await publish(first);
      const second = (
        await rows(
          ctx.db,
          `SELECT document_id, lineage_id FROM rag_begin_document_version($1, $2::uuid, NULL::uuid, 'config_upload', $3, $4, $5, 'general', 'fallback', 'general-1', 1)`,
          [ctx.key, ctx.userId, `guards/${label}.md`, `${label}.md`, crypto.createHash('sha256').update(`${label}-v2`).digest('hex')],
        )
      )[0];
      assert.ok(second?.document_id);
      assert.equal(String(second.lineage_id), await lineageOf(first), 'the second upload is a new version of the same lineage');
      await writeChunks(ctx, String(second.document_id), 1);
      await publish(String(second.document_id));
      const superseded = await documentRow(first);
      assert.equal(superseded?.status, 'ready');
      assert.equal(superseded?.is_current, false, 'the first version is no longer current');

      const row = (await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [first, ctx.key, 'stage_failed']))[0];
      assert.deepEqual(row, { document_id: first, status: 'failed' });
      assert.equal(await statusOf(first), 'failed');
      assert.deepEqual(await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [first]), [{ status: 'failed' }]);
      assert.equal(await statusOf(String(second.document_id)), 'ready', 'the current version is untouched');
    });

    it('a pending_review version is still marked failed, as before 1029', async () => {
      const id = await begin(ctx, next('mark-held'));
      await writeChunks(ctx, id, 2);
      assert.equal(await setStatus(id, 'pending_review'), null);
      const row = (await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [id, ctx.key, 'stage_failed']))[0];
      assert.deepEqual(row, { document_id: id, status: 'failed' });
      assert.equal(await statusOf(id), 'failed');
    });

    it('a processing or quarantined version is still marked failed, chunks included', async () => {
      for (const start of ['processing', 'quarantined']) {
        const id = await begin(ctx, next(`mark-${start}`));
        await writeChunks(ctx, id, 2);
        if (start !== 'processing') assert.equal(await setStatus(id, start), null);
        const row = (await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [id, ctx.key, 'stage_failed']))[0];
        assert.deepEqual(row, { document_id: id, status: 'failed' }, start);
        const doc = (await rows(ctx.db, "SELECT status, processing_status, processing_state->>'failure_reason' AS reason FROM documents WHERE id = $1", [id]))[0];
        assert.deepEqual(doc, { status: 'failed', processing_status: 'failed', reason: 'stage_failed' }, start);
        assert.deepEqual(await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [id]), [{ status: 'failed' }], start);
      }
    });

    it('marking a version failed still refuses a current version and another tenant', async () => {
      const id = await begin(ctx, next('mark-current'));
      await writeChunks(ctx, id, 1);
      await publish(id);
      assert.match((await failure('SELECT * FROM rag_mark_document_failed($1, $2, $3)', [id, ctx.key, 'x']))?.message ?? '', /document_is_current/);
      const other = mode === 'single-tenant' ? `u:${ADMIN}` : 's:default';
      const pending = await begin(ctx, next('mark-tenant'));
      assert.ok(await failure('SELECT * FROM rag_mark_document_failed($1, $2, $3)', [pending, other, 'x']));
      assert.equal(await statusOf(pending), 'processing');
    });

    it('both functions stay service role only', async () => {
      const grants = await rows(
        ctx.db,
        `SELECT p.proname, r.rolname, has_function_privilege(r.rolname, p.oid, 'EXECUTE') AS can
           FROM pg_proc p CROSS JOIN pg_roles r
          WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('rag_set_document_fields', 'rag_mark_document_failed')
            AND r.rolname IN ('anon', 'authenticated', 'service_role') ORDER BY 1, 2`,
      );
      assert.equal(grants.length, 6, 'two functions times three roles');
      for (const grant of grants) assert.equal(grant.can, grant.rolname === 'service_role', `${String(grant.proname)} ${String(grant.rolname)}`);
    });
  });
}
