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
      [ctx.key, ctx.userId, `retry/${label}.md`, `${label}.md`, crypto.createHash('sha256').update(label).digest('hex')],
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
  describe(`1028 resumed ingest writes (${mode})`, () => {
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

    it('setting the same document fields again leaves every written chunk untouched', async () => {
      const id = await begin(ctx, next('same-fields'));
      await writeChunks(ctx, id, 6);
      const fields = JSON.stringify({ language: 'it', doc_type: 'general', doc_date: '2020-01-31' });
      await rows(ctx.db, SET_SQL, [id, ctx.key, fields]);
      const first = await chunkVersions(ctx, id);
      await rows(ctx.db, SET_SQL, [id, ctx.key, fields]);
      assert.deepEqual(await chunkVersions(ctx, id), first, 'a resumed slice sending the same fields rewrites no chunk');
      const mirrored = await rows(ctx.db, "SELECT DISTINCT language, doc_type, doc_date::text AS d, metadata->>'language' AS ml FROM document_chunks WHERE document_id = $1", [id]);
      assert.deepEqual(mirrored, [{ language: 'it', doc_type: 'general', d: '2020-01-31', ml: 'it' }]);
    });

    it('a changed field still reaches every chunk, in the columns and in the metadata', async () => {
      const id = await begin(ctx, next('changed-field'));
      await writeChunks(ctx, id, 4);
      await rows(ctx.db, SET_SQL, [id, ctx.key, JSON.stringify({ language: 'it' })]);
      const before = await chunkVersions(ctx, id);
      await rows(ctx.db, SET_SQL, [id, ctx.key, JSON.stringify({ language: 'en' })]);
      const afterChange = await chunkVersions(ctx, id);
      assert.ok(afterChange.every((version, index) => version !== before[index]), 'every chunk is rewritten');
      const mirrored = await rows(ctx.db, "SELECT DISTINCT language, metadata->>'language' AS ml FROM document_chunks WHERE document_id = $1", [id]);
      assert.deepEqual(mirrored, [{ language: 'en', ml: 'en' }]);
    });

    it('a chunk whose metadata lacks the mirrored keys is completed even when its columns match', async () => {
      const id = await begin(ctx, next('metadata-gap'));
      await writeChunks(ctx, id, 2);
      await rows(ctx.db, SET_SQL, [id, ctx.key, JSON.stringify({ language: 'it' })]);
      await ctx.db.query("UPDATE document_chunks SET metadata = metadata - 'language' WHERE document_id = $1", [id]);
      await rows(ctx.db, SET_SQL, [id, ctx.key, JSON.stringify({ language: 'it' })]);
      const mirrored = await rows(ctx.db, "SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1 AND metadata->>'language' = 'it'", [id]);
      assert.equal(mirrored[0]?.n, 2);
    });

    async function failedJob(label: string, chunks: number): Promise<{ jobId: string; documentId: string }> {
      const documentId = await begin(ctx, label);
      if (chunks > 0) await writeChunks(ctx, documentId, chunks);
      await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [documentId, ctx.key, 'stage_failed']);
      const jobId = crypto.randomUUID();
      await ctx.db.query(
        `INSERT INTO ingestion_jobs (id, tenant_key, kind, source_key, status, stage, document_id, retries, max_retries, error_class, error, stage_state)
         VALUES ($1, $2, 'ingest', $3, 'failed', 'images', $4, 4, 4, 'callback_transient', 'callback_transient', '{"cursor":"images","lastCompleted":"images"}'::jsonb)`,
        [jobId, ctx.key, `retry-${label}`, documentId],
      );
      return { jobId, documentId };
    }

    it('a retried job puts its failed version back into processing so it can resume', async () => {
      const { jobId, documentId } = await failedJob(next('retry-failed'), 3);
      const job = (await rows(ctx.db, 'SELECT status, stage_state FROM rag_retry_ingestion_job($1, $2)', [jobId, ADMIN]))[0];
      assert.equal(job?.status, 'queued');
      assert.equal((job?.stage_state as Row | undefined)?.cursor, 'images', 'the resume position is kept');
      const doc = (await rows(ctx.db, "SELECT status, processing_status, processing_state ? 'failure_reason' AS reason FROM documents WHERE id = $1", [documentId]))[0];
      assert.deepEqual(doc, { status: 'processing', processing_status: 'queued', reason: false });
      const chunkStatus = await rows(ctx.db, 'SELECT DISTINCT status FROM document_chunks WHERE document_id = $1', [documentId]);
      assert.deepEqual(chunkStatus, [{ status: 'processing' }]);
      // The version is writable again: the writer RPC the resumed slice calls first now succeeds.
      await rows(ctx.db, SET_SQL, [documentId, ctx.key, JSON.stringify({ language: 'it' })]);
    });

    it('a retried job whose version has no chunks resumes too', async () => {
      const { jobId, documentId } = await failedJob(next('retry-empty'), 0);
      await rows(ctx.db, 'SELECT id FROM rag_retry_ingestion_job($1, $2)', [jobId, ADMIN]);
      const doc = (await rows(ctx.db, 'SELECT status FROM documents WHERE id = $1', [documentId]))[0];
      assert.equal(doc?.status, 'processing');
    });

    it('a retry leaves a version that is not failed as it is', async () => {
      const documentId = await begin(ctx, next('retry-quarantined'));
      await ctx.db.query("UPDATE documents SET status = 'quarantined' WHERE id = $1", [documentId]);
      const jobId = crypto.randomUUID();
      await ctx.db.query(
        `INSERT INTO ingestion_jobs (id, tenant_key, kind, source_key, status, document_id) VALUES ($1, $2, 'ingest', $3, 'failed', $4)`,
        [jobId, ctx.key, next('retry-q'), documentId],
      );
      await rows(ctx.db, 'SELECT id FROM rag_retry_ingestion_job($1, $2)', [jobId, ADMIN]);
      const doc = (await rows(ctx.db, 'SELECT status FROM documents WHERE id = $1', [documentId]))[0];
      assert.equal(doc?.status, 'quarantined');
    });

    it('a retry never touches a version of another tenant', async () => {
      if (mode === 'single-tenant') return;
      const other = crypto.randomUUID();
      await ctx.db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [other, 'other@example.invalid']);
      const otherCtx: Ctx = { db: ctx.db, key: `u:${other}`, userId: other };
      const documentId = await begin(otherCtx, next('retry-other-tenant'));
      await rows(ctx.db, 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [documentId, otherCtx.key, 'stage_failed']);
      // A job of the admin's tenant that names the other tenant's version: the retry re-queues the job and leaves that version failed.
      const jobId = crypto.randomUUID();
      await ctx.db.query(
        `INSERT INTO ingestion_jobs (id, tenant_key, kind, source_key, status, document_id) VALUES ($1, $2, 'ingest', $3, 'failed', $4)`,
        [jobId, ctx.key, next('retry-cross'), documentId],
      );
      await rows(ctx.db, 'SELECT id FROM rag_retry_ingestion_job($1, $2)', [jobId, ADMIN]);
      const doc = (await rows(ctx.db, 'SELECT status FROM documents WHERE id = $1', [documentId]))[0];
      assert.equal(doc?.status, 'failed');
    });

    it('both functions stay service-role only', async () => {
      for (const signature of ['public.rag_set_document_fields(uuid, text, jsonb)', 'public.rag_retry_ingestion_job(uuid, uuid)']) {
        for (const role of ['anon', 'authenticated']) {
          const allowed = (await rows(ctx.db, 'SELECT has_function_privilege($1, $2, $3) AS ok', [role, signature, 'EXECUTE']))[0]?.ok;
          assert.equal(allowed, false, `${role} cannot execute ${signature}`);
        }
        const service = (await rows(ctx.db, 'SELECT has_function_privilege($1, $2, $3) AS ok', ['service_role', signature, 'EXECUTE']))[0]?.ok;
        assert.equal(service, true);
      }
    });
  });
}
