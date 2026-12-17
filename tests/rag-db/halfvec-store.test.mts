import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// Phase 12 plan 12-02 (migration 1047): the half-precision copy store. rag_chunk_halfvec holds embedding::halfvec(1536) of every chunk of a
// tenant whose rag_halfvec_state row reads converting or ready; the row trigger rag_chunk_halfvec_sync on document_chunks keeps it equal
// to the cast of the float4 value for every writer. With no state row nothing is written (off equals today). Vectors are seeded
// pseudo-random unit vectors generated here; no deployment, site or tenant value of a deployment appears.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const ADMIN = '00000000-0000-4000-8000-0000000047a1';
const OTHER = '00000000-0000-4000-8000-0000000047b2';
const PROFILE = 'openai-3-small-1536';
const DIMS = 1536;
const FILE = new URL('../../supabase/migrations/1047_halfvec_store.sql', import.meta.url);
const CONVERT_FILE = new URL('../../supabase/migrations/1050_halfvec_convert.sql', import.meta.url);
const PAGED_RUNS_FILE = new URL('../../supabase/migrations/1057_lexstats_paged_runs.sql', import.meta.url);
const PAGE_CURSOR_FILE = new URL('../../supabase/migrations/1058_lexstats_page_cursor_index_cond.sql', import.meta.url);
const STATE_FUNCTIONS = ['rag_halfvec_enable(text)', 'rag_halfvec_disable(text)', 'rag_halfvec_status(text)'];
const TRIGGER_FUNCTIONS = ['rag_chunk_halfvec_guard()', 'rag_halfvec_copy_sync()'];

type Row = Record<string, unknown>;

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

async function one(db: PGlite, sql: string, params: unknown[] = []): Promise<Row> {
  const result = await rows(db, sql, params);
  assert.ok(result[0], `no row: ${sql.slice(0, 80)}`);
  return result[0];
}

async function count(db: PGlite, sql: string, params: unknown[] = []): Promise<number> {
  return Number((await one(db, sql, params)).n);
}

async function errorOf(db: PGlite, sql: string, params: unknown[] = []): Promise<{ code: string; message: string } | null> {
  try {
    await db.query(sql, params);
    return null;
  } catch (error) {
    const e = error as { code?: string; message?: string };
    return { code: String(e.code ?? ''), message: String(e.message ?? error) };
  }
}

/** A seeded pseudo-random unit vector (mulberry32), rounded to 6 decimals so the JSON text is short and stable. */
function unitVector(seed: number): number[] {
  let state = seed >>> 0 || 1;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5;
  };
  const raw = Array.from({ length: DIMS }, next);
  const norm = Math.sqrt(raw.reduce((sum, x) => sum + x * x, 0));
  return raw.map((x) => Number((x / norm).toFixed(6)));
}

const vectorText = (v: number[]): string => JSON.stringify(v);

interface Tenant {
  key: string;
  userId: string | null;
}

let sequence = 0;

async function begin(db: PGlite, tenant: Tenant, sourceKey: string): Promise<string> {
  const begun = await one(
    db,
    `SELECT * FROM rag_begin_document_version(
       p_tenant_key => $1, p_user_id => $2::uuid, p_org_id => NULL, p_source => 'config_upload', p_source_key => $3, p_filename => $3,
       p_file_sha256 => $4, p_doc_type => 'general', p_doc_type_origin => 'fallback', p_profile_id => 'general-1', p_profile_version => 1)`,
    [tenant.key, tenant.userId, sourceKey, crypto.createHash('sha256').update(`${sourceKey}:${++sequence}`).digest('hex')],
  );
  assert.ok(begun.document_id, JSON.stringify(begun));
  return String(begun.document_id);
}

function chunksOf(count: number, label: string, kind: 'text' | 'image' = 'text'): Row[] {
  return Array.from({ length: count }, (_, i) => {
    const content = `neutral ${label} sentence number ${i} about a plain synthetic subject`;
    return {
      chunk_index: i,
      content,
      lexical_text: content,
      chunk_kind: kind,
      embedding_text_version: 2,
      metadata: kind === 'image' ? { image_url: `https://project.example.test/img/${label}-${i}.png`, image_type: 'image/png' } : {},
    };
  });
}

async function writeChunks(db: PGlite, documentId: string, tenant: Tenant, chunks: Row[], vectors: number[][] | null): Promise<void> {
  await rows(
    db,
    'SELECT * FROM rag_write_chunks(p_document_id => $1, p_tenant_key => $2, p_chunks => $3::jsonb, p_embeddings => $4::jsonb, p_final => true, p_total => $5::int)',
    [documentId, tenant.key, JSON.stringify(chunks), vectors === null ? null : JSON.stringify({ [PROFILE]: vectors }), chunks.length],
  );
}

async function chunkIds(db: PGlite, documentId: string): Promise<string[]> {
  return (await rows(db, 'SELECT id FROM document_chunks WHERE document_id = $1 ORDER BY chunk_index', [documentId])).map((r) => String(r.id));
}

/** One version with `n` chunks written through rag_write_chunks, vectors seeded from `seed`. */
async function version(db: PGlite, tenant: Tenant, label: string, n: number, seed: number, sourceKey?: string): Promise<{ documentId: string; ids: string[] }> {
  const documentId = await begin(db, tenant, sourceKey ?? `halfvec/${label}-${++sequence}.md`);
  await writeChunks(db, documentId, tenant, chunksOf(n, label), Array.from({ length: n }, (_, i) => unitVector(seed + i)));
  return { documentId, ids: await chunkIds(db, documentId) };
}

async function publish(db: PGlite, documentId: string, tenant: Tenant): Promise<string> {
  return String((await one(db, 'SELECT * FROM rag_publish_document_version($1, $2)', [documentId, tenant.key])).outcome);
}

interface CopyState {
  present: boolean;
  equal: boolean | null;
  tenant: string | null;
}

async function copyOf(db: PGlite, chunkId: string): Promise<CopyState> {
  const r = await rows(
    db,
    `SELECT h.tenant_key, (h.embedding::text = (c.embedding::public.halfvec(1536))::text) AS equal
       FROM public.rag_chunk_halfvec h LEFT JOIN public.document_chunks c ON c.id = h.chunk_id WHERE h.chunk_id = $1`,
    [chunkId],
  );
  if (r.length === 0) return { present: false, equal: null, tenant: null };
  return { present: true, equal: r[0]!.equal === true, tenant: String(r[0]!.tenant_key) };
}

/** G12-FIX-1 over the given documents: a copy row exists exactly when the chunk has a float4 value, and equals its cast. */
async function assertInvariant(db: PGlite, documentIds: string[], label: string): Promise<void> {
  const r = await one(
    db,
    `WITH c AS (SELECT id, tenant_key, embedding FROM public.document_chunks WHERE document_id = ANY($1::uuid[]))
     SELECT
       (SELECT count(*) FROM c WHERE c.embedding IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.rag_chunk_halfvec h WHERE h.chunk_id = c.id))::int AS missing,
       (SELECT count(*) FROM c JOIN public.rag_chunk_halfvec h ON h.chunk_id = c.id WHERE c.embedding IS NULL OR h.tenant_key <> c.tenant_key)::int AS orphans,
       (SELECT count(*) FROM c JOIN public.rag_chunk_halfvec h ON h.chunk_id = c.id
          WHERE c.embedding IS NOT NULL AND h.embedding::text <> (c.embedding::public.halfvec(1536))::text)::int AS mismatches`,
    [documentIds],
  );
  assert.deepEqual(r, { missing: 0, orphans: 0, mismatches: 0 }, `copy invariant (${label})`);
}

async function enable(db: PGlite, key: string): Promise<Row> {
  return one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [key]);
}

async function reset(db: PGlite): Promise<void> {
  await db.exec(`
    DELETE FROM public.rag_halfvec_state;
    DELETE FROM public.rag_chunk_halfvec;
  `);
}

for (const mode of MODES) {
  const A: Tenant = mode === 'single-tenant' ? { key: 's:default', userId: null } : { key: `u:${ADMIN}`, userId: ADMIN };
  const B: Tenant | null = mode === 'multi-tenant' ? { key: `u:${OTHER}`, userId: OTHER } : null;
  const otherModeKey = mode === 'single-tenant' ? `u:${ADMIN}` : 's:default';

  describe(`1047 half-precision copy store (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      for (const [id, email] of [
        [ADMIN, 'halfvec-admin@example.invalid'],
        [OTHER, 'halfvec-other@example.invalid'],
      ]) {
        await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, email]);
      }
      await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [ADMIN]);
    });

    after(async () => {
      await db?.close();
    });

    beforeEach(async () => {
      if ((await one(db, "SELECT to_regclass('public.rag_chunk_halfvec') IS NOT NULL AS ok")).ok === true) await reset(db);
    });

    // ---- Task 1: tracer -------------------------------------------------------------------------------------------------------------

    test(`pgvector in the harness is at least 0.7.0 (halfvec) [${mode}]`, async () => {
      const v = String((await one(db, "SELECT extversion FROM pg_extension WHERE extname = 'vector'")).extversion);
      const [major, minor] = v.split('.').map(Number);
      assert.ok(major! > 0 || minor! >= 7, `pgvector ${v}`);
      console.log(`[halfvec-store] ${mode} pgvector ${v}; iterative scans (>= 0.8.0): ${major! > 0 || minor! >= 8}`);
    });

    test(`the copy table exists [${mode}]`, async () => {
      assert.equal((await one(db, "SELECT to_regclass('public.rag_chunk_halfvec') IS NOT NULL AS ok")).ok, true);
    });

    test(`an enabled tenant's chunk written by rag_write_chunks gets its cast copy, found first by an HNSW search [${mode}]`, async () => {
      const enabled = await enable(db, A.key);
      assert.equal(enabled.status, 'converting');
      const { ids } = await version(db, A, 'tracer', 1, 101);
      const copy = await copyOf(db, ids[0]!);
      assert.deepEqual(copy, { present: true, equal: true, tenant: A.key });
      await version(db, A, 'tracer-noise', 4, 9001);

      const query = vectorText(unitVector(101));
      await db.exec('BEGIN');
      try {
        await db.exec('SET LOCAL enable_seqscan = off');
        const plan = (await rows(db, 'EXPLAIN SELECT chunk_id FROM public.rag_chunk_halfvec ORDER BY embedding OPERATOR(public.<=>) $1::public.halfvec(1536) LIMIT 5', [query]))
          .map((r) => String(Object.values(r)[0]))
          .join('\n');
        const hit = await rows(db, 'SELECT chunk_id FROM public.rag_chunk_halfvec ORDER BY embedding OPERATOR(public.<=>) $1::public.halfvec(1536) LIMIT 5', [query]);
        await db.exec('COMMIT');
        if (plan.includes('rag_chunk_halfvec_hnsw')) console.log(`[halfvec-store] ${mode} hnsw used: rag_chunk_halfvec_hnsw`);
        else console.log(`[halfvec-store] ${mode} hnsw unavailable in harness`);
        assert.match(plan, /rag_chunk_halfvec_hnsw/, plan);
        assert.equal(hit[0]?.chunk_id, ids[0]);
      } catch (error) {
        await db.exec('ROLLBACK').catch(() => undefined);
        throw error;
      }
    });

    test(`a tenant with no state row gets no copy row [${mode}]`, async () => {
      if (B) {
        await enable(db, A.key);
        const { ids } = await version(db, B, 'absent', 2, 201);
        for (const id of ids) assert.equal((await copyOf(db, id)).present, false);
      } else {
        const { ids } = await version(db, A, 'absent', 2, 201);
        for (const id of ids) assert.equal((await copyOf(db, id)).present, false);
      }
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_chunk_halfvec WHERE tenant_key <> $1', [A.key]), 0);
    });

    // ---- Task 2: every writer, demotion, identical rewrites, HOT flip, disable and status --------------------------------------------

    test(`off equals today: with no state row every writer leaves the copy table empty and the state table stays empty [${mode}]`, async () => {
      const first = await version(db, A, 'off', 3, 301);
      await publish(db, first.documentId, A);
      await writeChunks(db, first.documentId, A, chunksOf(3, 'off'), [unitVector(311), unitVector(312), unitVector(313)]);
      await db.query('UPDATE document_chunks SET embedding = $1::vector WHERE id = $2', [vectorText(unitVector(321)), first.ids[0]]);
      const second = await version(db, A, 'off', 3, 331, undefined);
      await publish(db, second.documentId, A);
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_chunk_halfvec'), 0);
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_halfvec_state'), 0);
    });

    test(`writer rag_write_chunks: insert and the upsert on resume leave one copy equal to the cast [${mode}]`, async () => {
      await enable(db, A.key);
      const documentId = await begin(db, A, `halfvec/upsert-${++sequence}.md`);
      const chunks = chunksOf(3, 'upsert');
      await writeChunks(db, documentId, A, chunks, null);
      const ids = await chunkIds(db, documentId);
      for (const id of ids) assert.equal((await copyOf(db, id)).present, false, 'no float4 value, no copy');
      await writeChunks(db, documentId, A, chunks, [unitVector(401), unitVector(402), unitVector(403)]);
      for (const id of ids) assert.deepEqual(await copyOf(db, id), { present: true, equal: true, tenant: A.key });
      await writeChunks(db, documentId, A, chunks, [unitVector(411), unitVector(412), unitVector(413)]);
      for (const id of ids) assert.deepEqual(await copyOf(db, id), { present: true, equal: true, tenant: A.key });
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_chunk_halfvec WHERE chunk_id = ANY($1::uuid[])', [ids]), 3);
      await assertInvariant(db, [documentId], 'rag_write_chunks');
    });

    test(`identical rewrite: the rag_write_chunks upsert with the same vector does not update the copy row [${mode}]`, async () => {
      await enable(db, A.key);
      const documentId = await begin(db, A, `halfvec/identical-${++sequence}.md`);
      const chunks = chunksOf(2, 'identical');
      const vectors = [unitVector(501), unitVector(502)];
      await writeChunks(db, documentId, A, chunks, vectors);
      const ids = await chunkIds(db, documentId);
      const xmins = async () => (await rows(db, 'SELECT chunk_id, xmin::text AS x FROM public.rag_chunk_halfvec WHERE chunk_id = ANY($1::uuid[]) ORDER BY chunk_id', [ids])).map((r) => r.x);
      const before = await xmins();
      assert.equal(before.length, 2);
      await writeChunks(db, documentId, A, chunks, vectors);
      assert.deepEqual(await xmins(), before, 'xmin unchanged');
    });

    test(`writer rag_write_deferred_vectors leaves one copy equal to the cast [${mode}]`, async () => {
      await enable(db, A.key);
      const batch = await one(db, "SELECT id FROM rag_create_ingestion_batch($1, 'folder', 'fixture', NULL, 4, 'worker', NULL)", [A.key]);
      const batchId = String(batch.id);
      const sourceKey = `halfvec/deferred-${++sequence}.txt`;
      const settings = {
        cloud_allowed: false, doc_type: 'general', embed_mode: 'batch_api', escalation: true, max_tier: null, min_tier: null, ocr_languages: ['en'],
        premium_max_pages_per_doc: 0, premium_page_budget: 0, profile_id: 'general', profile_version: 1, progressive: false, routing: 'fixed',
        routing_config_version: '1', vlm_detect: false, vlm_model: null,
      };
      await rows(db, 'SELECT rag_enqueue_backfill_jobs($1, $2::jsonb)', [batchId, JSON.stringify([{ kind: 'ingest', source: 'config_upload', source_key: sourceKey, settings }])]);
      const jobId = String((await one(db, 'SELECT id FROM ingestion_jobs WHERE batch_id = $1 AND source_key = $2', [batchId, sourceKey])).id);
      await rows(db, 'SELECT id FROM rag_claim_ingestion_job($1, $2)', [jobId, 'halfvec-worker']);
      const documentId = await begin(db, A, sourceKey);
      await rows(db, "SELECT id FROM rag_advance_ingestion_job($1, $2, 'write', 'embedding', NULL, NULL, $3::jsonb)", [jobId, 'halfvec-worker', JSON.stringify({ document_id: documentId })]);
      await writeChunks(db, documentId, A, chunksOf(2, 'deferred'), null);
      await rows(db, 'SELECT * FROM rag_defer_ingestion_embed($1, $2)', [jobId, 'halfvec-worker']);
      const ids = await chunkIds(db, documentId);
      for (const id of ids) assert.equal((await copyOf(db, id)).present, false);
      const written = await one(db, 'SELECT * FROM rag_write_deferred_vectors($1, $2, $3::jsonb)', [
        batchId,
        PROFILE,
        JSON.stringify(ids.map((id, i) => ({ chunk_id: id, embedding_text_version: 2, embedding: unitVector(601 + i) }))),
      ]);
      assert.equal(Number(written.written), 2, JSON.stringify(written));
      for (const id of ids) assert.deepEqual(await copyOf(db, id), { present: true, equal: true, tenant: A.key });
      await assertInvariant(db, [documentId], 'rag_write_deferred_vectors');
    });

    test(`writer rag_reembed_write_batch: never writes the float4 column (legacy storage refused), the copy is unchanged [${mode}]`, async () => {
      await enable(db, A.key);
      const { ids } = await version(db, A, 'reembed', 1, 701);
      const before = await rows(db, 'SELECT embedding::text AS e, xmin::text AS x FROM public.rag_chunk_halfvec WHERE chunk_id = $1', [ids[0]]);
      const def = String((await one(db, "SELECT pg_get_functiondef('public.rag_reembed_write_batch(uuid, jsonb, uuid, bigint)'::regprocedure) AS d")).d);
      assert.doesNotMatch(def, /UPDATE\s+public\.document_chunks/i, 'rag_reembed_write_batch writes chunk_embeddings only');
      assert.match(def, /legacy_storage/, 'the legacy (float4) profile is refused');
      const started = await errorOf(db, 'SELECT * FROM rag_reembed_start_run(p_profile_id => $1, p_tenant_key => $2, p_actor => $3, p_derived_from => NULL)', [PROFILE, A.key, 'test']);
      if (started === null) {
        const runId = String((await one(db, 'SELECT id FROM embedding_backfill_runs ORDER BY started_at DESC LIMIT 1')).id);
        const refused = await errorOf(db, 'SELECT * FROM rag_reembed_write_batch(p_run_id => $1, p_rows => $2::jsonb, p_cursor => $3, p_tokens => 0)', [
          runId,
          JSON.stringify([{ chunk_id: ids[0], vector: unitVector(711) }]),
          ids[0],
        ]);
        assert.ok(refused, 'the legacy profile write is refused');
        await db.query('DELETE FROM embedding_backfill_runs WHERE id = $1', [runId]);
      }
      assert.deepEqual(await rows(db, 'SELECT embedding::text AS e, xmin::text AS x FROM public.rag_chunk_halfvec WHERE chunk_id = $1', [ids[0]]), before);
    });

    test(`writer rag_recaption_write_chunk leaves one copy equal to the cast of the new vector [${mode}]`, async () => {
      await enable(db, A.key);
      const documentId = await begin(db, A, `halfvec/recaption-${++sequence}.pdf`);
      await writeChunks(db, documentId, A, chunksOf(1, 'recaption', 'image'), [unitVector(801)]);
      assert.equal(await publish(db, documentId, A), 'published');
      const [chunkId] = await chunkIds(db, documentId);
      const run = await one(db, "SELECT * FROM rag_recaption_start_run($1, 'test')", [A.key]);
      await rows(db, "SELECT * FROM rag_recaption_write_chunk($1, $2, 'a new neutral caption', 'h2', 'a new neutral caption', 'en', $3::jsonb)", [
        run.run_id,
        chunkId,
        JSON.stringify({ [PROFILE]: unitVector(811) }),
      ]);
      const value = String((await one(db, 'SELECT embedding::text AS e FROM document_chunks WHERE id = $1', [chunkId])).e);
      assert.equal(value, (await one(db, 'SELECT $1::text::vector::text AS e', [vectorText(unitVector(811))])).e, 'the recaption wrote the float4 value');
      assert.deepEqual(await copyOf(db, chunkId!), { present: true, equal: true, tenant: A.key });
      await db.query("UPDATE rag_recaption_runs SET status = 'completed' WHERE id = $1", [run.run_id]);
      await assertInvariant(db, [documentId], 'rag_recaption_write_chunk');
    });

    test(`writer direct INSERT into document_chunks (legacy TypeScript path) and direct UPDATE of embedding [${mode}]`, async () => {
      await enable(db, A.key);
      const documentId = await begin(db, A, `halfvec/direct-${++sequence}.md`);
      const id = crypto.randomUUID();
      await db.query(
        `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, embedding) VALUES ($1, $2, 'neutral direct sample', '{}'::jsonb, 0, $3::vector)`,
        [id, documentId, vectorText(unitVector(901))],
      );
      assert.deepEqual(await copyOf(db, id), { present: true, equal: true, tenant: A.key });
      await db.query('UPDATE public.document_chunks SET embedding = $1::vector WHERE id = $2', [vectorText(unitVector(911)), id]);
      assert.deepEqual(await copyOf(db, id), { present: true, equal: true, tenant: A.key });
      await db.query('UPDATE public.document_chunks SET embedding = NULL WHERE id = $1', [id]);
      assert.equal((await copyOf(db, id)).present, false, 'a NULL value removes the copy');
      await assertInvariant(db, [documentId], 'direct writes');
    });

    test(`demotion: a publish that supersedes a version removes the old copies; soft delete leaves no copy of a cleared chunk [${mode}]`, async () => {
      await enable(db, A.key);
      const sourceKey = `halfvec/demote-${++sequence}.md`;
      const first = await version(db, A, 'demote-1', 3, 1001, sourceKey);
      assert.equal(await publish(db, first.documentId, A), 'published');
      for (const id of first.ids) assert.equal((await copyOf(db, id)).present, true);
      const second = await version(db, A, 'demote-2', 3, 1101, sourceKey);
      assert.equal(await publish(db, second.documentId, A), 'published');
      assert.equal(await count(db, 'SELECT count(embedding)::int AS n FROM document_chunks WHERE id = ANY($1::uuid[])', [first.ids]), 0, 'D-58');
      for (const id of first.ids) assert.equal((await copyOf(db, id)).present, false, 'demoted chunk lost its copy');
      for (const id of second.ids) assert.deepEqual(await copyOf(db, id), { present: true, equal: true, tenant: A.key });
      await assertInvariant(db, [first.documentId, second.documentId], 'after publish');

      const lineage = String((await one(db, 'SELECT lineage_id FROM documents WHERE id = $1', [second.documentId])).lineage_id);
      await rows(db, 'SELECT * FROM rag_soft_delete_document($1, $2::uuid, $3)', [A.key, lineage, 'config_upload']);
      const cleared = (await rows(db, 'SELECT id FROM document_chunks WHERE id = ANY($1::uuid[]) AND embedding IS NULL', [second.ids])).map((r) => String(r.id));
      console.log(`[halfvec-store] ${mode} soft delete cleared ${cleared.length} of ${second.ids.length} float4 values`);
      for (const id of cleared) assert.equal((await copyOf(db, id)).present, false);
      await assertInvariant(db, [first.documentId, second.documentId], 'after soft delete');
    });

    test(`the publish flip stays a HOT update with the trigger present and the tenant enabled [${mode}]`, async () => {
      await enable(db, A.key);
      const n = 20;
      const sourceKey = `halfvec/hot-${++sequence}.md`;
      const flip = async (documentId: string): Promise<{ updated: number; hot: number }> => {
        const stats = `SELECT pg_stat_get_xact_tuples_updated('public.document_chunks'::regclass)::int AS updated,
                              pg_stat_get_xact_tuples_hot_updated('public.document_chunks'::regclass)::int AS hot`;
        await db.exec('BEGIN');
        try {
          // Pending counters of earlier transactions not yet flushed are still visible here, so the flip is the delta.
          const before = await one(db, stats);
          assert.equal(await publish(db, documentId, A), 'published');
          const c = await one(db, stats);
          await db.exec('COMMIT');
          return { updated: Number(c.updated) - Number(before.updated), hot: Number(c.hot) - Number(before.hot) };
        } catch (error) {
          await db.exec('ROLLBACK');
          throw error;
        }
      };
      const first = await version(db, A, 'hot-1', n, 1201, sourceKey);
      const a = await flip(first.documentId);
      assert.deepEqual(a, { updated: n, hot: n }, 'every flipped row stays in place');
      const second = await version(db, A, 'hot-2', n, 1301, sourceKey);
      const b = await flip(second.documentId);
      assert.equal(b.updated, 2 * n, JSON.stringify(b));
      assert.ok(b.hot >= n, `the new version's rows flip in place: ${JSON.stringify(b)}`);
      await assertInvariant(db, [first.documentId, second.documentId], 'after HOT flips');
    });

    test(`a chunk moved to a tenant key that is not enabled loses its copy row [${mode}]`, async () => {
      await enable(db, A.key);
      const { documentId, ids } = await version(db, A, 'move', 1, 1401);
      assert.equal((await copyOf(db, ids[0]!)).present, true);
      const target = B ? B.key : 's:moved';
      const moved = await errorOf(db, 'UPDATE public.document_chunks SET tenant_key = $1 WHERE id = $2', [target, ids[0]]);
      const now = String((await one(db, 'SELECT tenant_key FROM document_chunks WHERE id = $1', [ids[0]])).tenant_key);
      console.log(`[halfvec-store] ${mode} tenant move to ${target}: ${moved ? `refused (${moved.code})` : `applied, chunk key ${now}`}`);
      if (moved === null && now !== A.key) {
        assert.equal((await copyOf(db, ids[0]!)).present, false, 'moved chunk lost its copy');
      } else {
        assert.deepEqual(await copyOf(db, ids[0]!), { present: true, equal: true, tenant: A.key }, 'a refused move keeps the copy');
        await assertInvariant(db, [documentId], 'after a refused move');
      }
    });

    test(`a chunk moved to an enabled tenant key carries its copy row under the new key [${mode}]`, async (t) => {
      if (!B) {
        t.skip('single-tenant has one valid tenant key; the move to another key is covered above');
        return;
      }
      await enable(db, A.key);
      await enable(db, B.key);
      const { documentId, ids } = await version(db, A, 'move-enabled', 1, 1451);
      await db.query('UPDATE public.document_chunks SET tenant_key = $1 WHERE id = $2', [B.key, ids[0]]);
      assert.deepEqual(await copyOf(db, ids[0]!), { present: true, equal: true, tenant: B.key });
      await assertInvariant(db, [documentId], 'after the move to an enabled tenant');
    });

    test(`disable stops the writes and keeps the copies; disable of an absent tenant writes nothing [${mode}]`, async () => {
      const absent = await one(db, 'SELECT * FROM public.rag_halfvec_disable($1)', [A.key]);
      assert.deepEqual(absent, { status: 'absent', disabled_at: null });
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_halfvec_state'), 0);

      await enable(db, A.key);
      const { documentId, ids } = await version(db, A, 'disable', 1, 1501);
      const before = await rows(db, 'SELECT embedding::text AS e FROM public.rag_chunk_halfvec WHERE chunk_id = $1', [ids[0]]);
      const disabled = await one(db, 'SELECT * FROM public.rag_halfvec_disable($1)', [A.key]);
      assert.equal(disabled.status, 'disabled');
      assert.ok(disabled.disabled_at);
      await writeChunks(db, documentId, A, chunksOf(1, 'disable'), [unitVector(1511)]);
      assert.deepEqual(await rows(db, 'SELECT embedding::text AS e FROM public.rag_chunk_halfvec WHERE chunk_id = $1', [ids[0]]), before, 'the copy is unchanged');
      const reenabled = await enable(db, A.key);
      assert.equal(reenabled.status, 'converting');
      const st = await one(db, 'SELECT * FROM public.rag_halfvec_status($1)', [A.key]);
      assert.equal(st.converted_at, null);
      assert.equal(st.ready_at, null);
    });

    test(`enable leaves converting and ready unchanged [${mode}]`, async () => {
      const first = await enable(db, A.key);
      await db.query("UPDATE public.rag_halfvec_state SET status = 'ready', ready_at = now() WHERE tenant_key = $1", [A.key]);
      const again = await enable(db, A.key);
      assert.equal(again.status, 'ready');
      assert.equal(String(again.enabled_at), String(first.enabled_at));
    });

    test(`status reads absent and the copy index validity [${mode}]`, async () => {
      const absent = await one(db, 'SELECT * FROM public.rag_halfvec_status($1)', [A.key]);
      assert.deepEqual(absent, { status: 'absent', enabled_at: null, converted_at: null, ready_at: null, disabled_at: null, index_valid: true });
      await db.query("UPDATE pg_index SET indisvalid = false WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass");
      try {
        assert.equal((await one(db, 'SELECT index_valid FROM public.rag_halfvec_status($1)', [A.key])).index_valid, false);
      } finally {
        await db.query("UPDATE pg_index SET indisvalid = true WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass");
      }
      await enable(db, A.key);
      const enabled = await one(db, 'SELECT * FROM public.rag_halfvec_status($1)', [A.key]);
      assert.equal(enabled.status, 'converting');
      assert.ok(enabled.enabled_at);
      assert.equal(enabled.index_valid, true);
    });

    test(`cast identity: the copy equals the halfvec parsed from the same JSON text, never normalised [${mode}]`, async () => {
      await enable(db, A.key);
      const v = unitVector(1601).map((x) => x * 3);
      const documentId = await begin(db, A, `halfvec/identity-${++sequence}.md`);
      await writeChunks(db, documentId, A, chunksOf(1, 'identity'), [v]);
      const [id] = await chunkIds(db, documentId);
      const r = await one(
        db,
        `SELECT h.embedding::text = ($2::text::public.halfvec(1536))::text AS same,
                abs(public.l2_norm(h.embedding) - 3) < 0.01 AS kept_norm
           FROM public.rag_chunk_halfvec h WHERE h.chunk_id = $1`,
        [id, vectorText(v)],
      );
      assert.deepEqual(r, { same: true, kept_norm: true });
    });

    // ---- Task 3: grants, the guard, mode keys, inventory, purge, idempotence ------------------------------------------------------

    test(`client roles reach neither table nor any of the five functions; service_role executes the three state functions [${mode}]`, async () => {
      for (const table of ['public.rag_chunk_halfvec', 'public.rag_halfvec_state']) {
        for (const role of ['anon', 'authenticated']) {
          for (const priv of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
            assert.equal((await one(db, 'SELECT has_table_privilege($1, $2, $3) AS ok', [role, table, priv])).ok, false, `${role} ${priv} ${table}`);
          }
        }
        const rls = await one(db, 'SELECT relrowsecurity AS on, (SELECT count(*)::int FROM pg_policy WHERE polrelid = $1::regclass) AS policies FROM pg_class WHERE oid = $1::regclass', [table]);
        assert.deepEqual(rls, { on: true, policies: 0 }, table);
      }
      for (const fn of [...STATE_FUNCTIONS, ...TRIGGER_FUNCTIONS]) {
        for (const role of ['anon', 'authenticated', 'public']) {
          const ok =
            role === 'public'
              ? (await one(db, "SELECT EXISTS (SELECT 1 FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a WHERE p.oid = $1::regprocedure AND a.grantee = 0 AND a.privilege_type = 'EXECUTE') AS ok", [`public.${fn}`])).ok
              : (await one(db, 'SELECT has_function_privilege($1, $2, \'EXECUTE\') AS ok', [role, `public.${fn}`])).ok;
          assert.equal(ok, false, `${role} on ${fn}`);
        }
      }
      for (const fn of STATE_FUNCTIONS) {
        assert.equal((await one(db, "SELECT has_function_privilege('service_role', $1, 'EXECUTE') AS ok", [`public.${fn}`])).ok, true, fn);
        const p = await one(db, 'SELECT prosecdef AS secdef, proconfig AS cfg FROM pg_proc WHERE oid = $1::regprocedure', [`public.${fn}`]);
        assert.deepEqual(p, { secdef: false, cfg: ['search_path=""'] }, fn);
      }
      for (const fn of TRIGGER_FUNCTIONS) {
        const p = await one(db, 'SELECT prosecdef AS secdef, proconfig AS cfg FROM pg_proc WHERE oid = $1::regprocedure', [`public.${fn}`]);
        assert.deepEqual(p, { secdef: true, cfg: ['search_path=""'] }, fn);
      }
      await db.exec('SET ROLE authenticated');
      try {
        assert.ok(await errorOf(db, 'SELECT count(*) FROM public.rag_chunk_halfvec'));
      } finally {
        await db.exec('RESET ROLE');
      }
      await db.exec('SET ROLE anon');
      try {
        assert.ok(await errorOf(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]));
      } finally {
        await db.exec('RESET ROLE');
      }
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_halfvec_state'), 0);
    });

    test(`the guard stores the chunk's own tenant key, whatever key a service_role insert names [${mode}]`, async () => {
      const { ids } = await version(db, A, 'guard', 1, 1701);
      assert.equal((await copyOf(db, ids[0]!)).present, false, 'tenant not enabled: no copy yet');
      const forged = B ? B.key : `u:${OTHER}`;
      await db.exec('SET ROLE service_role');
      try {
        await db.query('INSERT INTO public.rag_chunk_halfvec (chunk_id, tenant_key, embedding) VALUES ($1, $2, $3::public.halfvec(1536))', [ids[0], forged, vectorText(unitVector(1701))]);
        await db.query('UPDATE public.rag_chunk_halfvec SET tenant_key = $1 WHERE chunk_id = $2', [forged, ids[0]]);
      } finally {
        await db.exec('RESET ROLE');
      }
      assert.equal(String((await one(db, 'SELECT tenant_key FROM public.rag_chunk_halfvec WHERE chunk_id = $1', [ids[0]])).tenant_key), A.key);
      const orphan = await errorOf(db, 'INSERT INTO public.rag_chunk_halfvec (chunk_id, tenant_key, embedding) VALUES ($1, $2, $3::public.halfvec(1536))', [crypto.randomUUID(), A.key, vectorText(unitVector(1)) ]);
      assert.ok(orphan && ['23502', '23503'].includes(orphan.code), JSON.stringify(orphan));
    });

    test(`each state function refuses a key of the other deployment mode with 22023 and writes nothing [${mode}]`, async () => {
      for (const fn of ['rag_halfvec_enable', 'rag_halfvec_disable', 'rag_halfvec_status']) {
        const e = await errorOf(db, `SELECT * FROM public.${fn}($1)`, [otherModeKey]);
        assert.equal(e?.code, '22023', `${fn}: ${JSON.stringify(e)}`);
      }
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_halfvec_state'), 0);
      const state = await errorOf(db, "INSERT INTO public.rag_halfvec_state (tenant_key, status) VALUES ($1, 'converting')", [otherModeKey]);
      assert.equal(state?.code, '22023', 'the tenant key guard on the state table');
    });

    test(`rag_purge_store_inventory lists the copy as cascade and the state as exempt [${mode}]`, async () => {
      const inv = await rows(db, "SELECT relation, handling, reason FROM public.rag_purge_store_inventory() WHERE relation IN ('rag_chunk_halfvec', 'rag_halfvec_state') ORDER BY relation");
      assert.deepEqual(
        inv.map((r) => [r.relation, r.handling]),
        [
          ['rag_chunk_halfvec', 'cascade'],
          ['rag_halfvec_state', 'exempt'],
        ],
      );
      for (const r of inv) assert.ok(String(r.reason).length > 0);
      const fk = await one(
        db,
        "SELECT confdeltype AS del, confrelid::regclass::text AS ref FROM pg_constraint WHERE conrelid = 'public.rag_chunk_halfvec'::regclass AND contype = 'f'",
      );
      assert.deepEqual(fk, { del: 'c', ref: 'document_chunks' });
    });

    test(`a lineage purge of an enabled tenant's document leaves no copy row, and rag_purge_verify reads 0 [${mode}]`, async () => {
      await enable(db, A.key);
      const doomed = await version(db, A, 'purge', 3, 1801);
      assert.equal(await publish(db, doomed.documentId, A), 'published');
      const kept = await version(db, A, 'purge-kept', 1, 1901);
      for (const id of doomed.ids) assert.equal((await copyOf(db, id)).present, true);
      const lineage = String((await one(db, 'SELECT lineage_id FROM documents WHERE id = $1', [doomed.documentId])).lineage_id);
      await rows(db, 'SELECT counts FROM public.rag_purge_lineage($1, $2, $3::jsonb, $4::jsonb)', [
        A.key,
        lineage,
        JSON.stringify({ kind: 'admin', id: ADMIN }),
        JSON.stringify({ code: 'added_in_error', note: 'synthetic test purge' }),
      ]);
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_chunk_halfvec WHERE chunk_id = ANY($1::uuid[])', [doomed.ids]), 0);
      assert.equal((await copyOf(db, kept.ids[0]!)).present, true, 'another document keeps its copy');
      const verify = await rows(db, 'SELECT store, remaining FROM public.rag_purge_verify($1, $2)', [A.key, lineage]);
      const left = verify.filter((r) => Number(r.remaining) !== 0);
      assert.deepEqual(left, [], JSON.stringify(verify));
      await assertInvariant(db, [doomed.documentId, kept.documentId], 'after the purge');
    });

    test(`1047 applies twice with an equal catalog [${mode}]`, async () => {
      const snapshot = async () =>
        (
          await rows(
            db,
            `SELECT 'fn ' || p.oid::regprocedure::text || ' ' || md5(pg_get_functiondef(p.oid)) || ' ' || coalesce(p.proacl::text, '') AS v
               FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
                AND p.proname IN ('rag_chunk_halfvec_guard', 'rag_halfvec_copy_sync', 'rag_halfvec_enable', 'rag_halfvec_disable', 'rag_halfvec_status', 'rag_purge_store_inventory')
             UNION ALL
             SELECT 'ix ' || c.relname || ' ' || pg_get_indexdef(c.oid) FROM pg_class c
               WHERE c.relkind = 'i' AND c.relname IN ('rag_chunk_halfvec_hnsw', 'rag_chunk_halfvec_tenant_idx', 'rag_chunk_halfvec_pkey', 'rag_halfvec_state_pkey')
             UNION ALL
             SELECT 'tg ' || t.tgrelid::regclass::text || ' ' || t.tgname || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t
               WHERE NOT t.tgisinternal AND t.tgrelid IN ('public.rag_chunk_halfvec'::regclass, 'public.rag_halfvec_state'::regclass, 'public.document_chunks'::regclass)
             UNION ALL
             SELECT 'tb ' || c.relname || ' ' || coalesce(c.relacl::text, '') || ' ' || c.relrowsecurity FROM pg_class c
               WHERE c.oid IN ('public.rag_chunk_halfvec'::regclass, 'public.rag_halfvec_state'::regclass)
             ORDER BY 1`,
          )
        ).map((r) => String(r.v));
      const before = await snapshot();
      const sql = fs.readFileSync(FILE, 'utf8');
      await db.exec(sql);
      await db.exec(sql);
      // Re-run rule of 1050 (plan 12-06): it redefines rag_halfvec_enable, so after re-running 1047 re-run 1050.
      if (fs.existsSync(CONVERT_FILE)) await db.exec(fs.readFileSync(CONVERT_FILE, 'utf8'));
      // Re-run rule of 1057 (plan 04-54): it adds its rows to the 1047 rag_purge_store_inventory body, so after re-running 1047 re-run 1057.
      if (fs.existsSync(PAGED_RUNS_FILE)) await db.exec(fs.readFileSync(PAGED_RUNS_FILE, 'utf8'));
      // Re-run rule of 1058 (quick 04-56): it redefines the 1057 rag_lexstats_run_page body, so after re-running 1057 re-run 1058.
      if (fs.existsSync(PAGE_CURSOR_FILE)) await db.exec(fs.readFileSync(PAGE_CURSOR_FILE, 'utf8'));
      assert.deepEqual(await snapshot(), before);
      assert.equal(await count(db, "SELECT count(*)::int AS n FROM pg_trigger WHERE tgname = 'rag_chunk_halfvec_sync'"), 1);
    });

    test(`no index on document_chunks names is_current or status, and the sync trigger fires on embedding and tenant_key only [${mode}]`, async () => {
      const named = await rows(
        db,
        `SELECT c.relname FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
          WHERE i.indrelid = 'public.document_chunks'::regclass AND pg_get_indexdef(i.indexrelid) ~ '\\m(is_current|status)\\M'`,
      );
      assert.deepEqual(named, []);
      const def = String((await one(db, "SELECT pg_get_triggerdef(oid) AS d FROM pg_trigger WHERE tgname = 'rag_chunk_halfvec_sync'")).d);
      assert.match(def, /AFTER INSERT OR UPDATE OF embedding, tenant_key ON public\.document_chunks FOR EACH ROW/);
    });
  });
}
