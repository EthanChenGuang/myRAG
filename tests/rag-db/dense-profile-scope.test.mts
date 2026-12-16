import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// Quick hnsw-profile-isolation (migration 1051): with rag_runtime_settings dense_profile_scope = 'on' the dense leg of hybrid_search_chunks
// runs one ORDER BY ... LIMIT branch per chunking profile the request can serve, each with a literal profile test, so the planner can read
// that profile's partial HNSW index; the rows equal those of the 1048 query. Off (no row) keeps the 1048 query text. Neutral values and
// seeded unit vectors only.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const ALT = 'alt-struct-256';
const SIDE = 'side-fixed-512';
const DIMS = 1536;
const OTHER_USER = '00000000-0000-4000-8000-0000000151b2';

type Row = Record<string, unknown>;

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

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
let seedCounter = 5000;

async function insertDocument(
  db: PGlite,
  userId: string,
  docType: string,
  chunks: Array<{ profile: string; kind?: string }>,
): Promise<string[]> {
  const docId = crypto.randomUUID();
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version, created_at)
     VALUES ($1, $2, 'neutral sample', '{}'::jsonb, $3::uuid, $4, 'en', 'chat_upload', 'ready', true, 1, '2024-01-10T00:00:00Z')`,
    [docId, `scope-${docId.slice(0, 8)}.txt`, userId, docType],
  );
  const ids: string[] = [];
  for (const [i, c] of chunks.entries()) {
    const id = crypto.randomUUID();
    ids.push(id);
    await db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type,
         chunking_profile_id, chunk_kind, status, is_current, provisional, embedding)
       VALUES ($1, $2, 'wsc neutral', '{}'::jsonb, $3, 'wsc neutral', 'en', $4, $5, $6, 'ready', true, false, $7::public.vector)`,
      [id, docId, i, docType, c.profile, c.kind ?? 'text', vectorText(unitVector(++seedCounter))],
    );
  }
  return ids;
}

interface Hit {
  rank: number;
  id: string;
  similarity: number;
}

async function dense(db: PGlite, tenant: string, query: number[], limit: number, extra = ''): Promise<Hit[]> {
  return (
    await rows(
      db,
      `SELECT rank, chunk_id::text AS chunk_id, similarity FROM public.hybrid_search_chunks(
         p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::public.vector, p_lexical_tokens => ARRAY['wsc'],
         p_dense_limit => $4, p_lexical_limit => 0${extra}) ORDER BY rank`,
      [tenant, LEGACY, vectorText(query), limit],
    )
  ).map((r) => ({ rank: Number(r.rank), id: String(r.chunk_id), similarity: Number(r.similarity) }));
}

async function setScope(db: PGlite, value: 'on' | 'off' | null): Promise<void> {
  await db.query("DELETE FROM public.rag_runtime_settings WHERE key = 'dense_profile_scope'");
  if (value !== null) await db.query("INSERT INTO public.rag_runtime_settings (key, value) VALUES ('dense_profile_scope', $1)", [value]);
}

async function indexScans(db: PGlite): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (const r of await rows(
    db,
    "SELECT c.relname::text AS name, pg_stat_get_xact_numscans(i.indexrelid) AS idx_scan FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid WHERE i.indrelid = 'public.document_chunks'::regclass",
  )) {
    out.set(String(r.name), Number(r.idx_scan));
  }
  return out;
}

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`1051 dense profile scope (${mode})`, () => {
    let db: PGlite;
    const legacyIds: string[] = [];
    const sideIds: string[] = [];
    const techIds: Record<string, string[]> = {};

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      if (mode === 'single-tenant') {
        await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'fixture-user@example.invalid') ON CONFLICT DO NOTHING", [FIXTURE_USER_ID]);
      }
      // general: legacy serves; a second profile (SIDE, ready, not active) holds more rows of the same documents.
      await db.query(
        `INSERT INTO public.chunking_profiles (id, doc_type, child_tokens, parent_mode, parent_tokens, status, preset)
         VALUES ($1, 'general', 512, 'none', NULL, 'ready', 'custom')`,
        [SIDE],
      );
      for (let d = 0; d < 10; d += 1) {
        const ids = await insertDocument(db, FIXTURE_USER_ID, 'general', [
          { profile: 'legacy' },
          { profile: 'legacy' },
          { profile: SIDE },
          { profile: SIDE },
          { profile: SIDE },
          { profile: SIDE },
        ]);
        legacyIds.push(...ids.slice(0, 2));
        sideIds.push(...ids.slice(2));
      }
      // product_technical: ALT active; a dual-written document, a legacy-only document (fallback) and a legacy image chunk.
      await db.query(
        `INSERT INTO public.chunking_profiles (id, doc_type, child_tokens, parent_mode, parent_tokens, status, preset)
         VALUES ($1, 'product_technical', 256, 'none', NULL, 'building', 'custom')`,
        [ALT],
      );
      await db.query("UPDATE public.chunking_profiles SET status = 'retired' WHERE id = 'legacy' AND doc_type = 'product_technical'");
      await db.query("UPDATE public.chunking_profiles SET status = 'active' WHERE id = $1 AND doc_type = 'product_technical'", [ALT]);
      techIds.dual = await insertDocument(db, FIXTURE_USER_ID, 'product_technical', [{ profile: 'legacy' }, { profile: ALT }, { profile: ALT }]);
      techIds.legacyOnly = await insertDocument(db, FIXTURE_USER_ID, 'product_technical', [{ profile: 'legacy' }, { profile: 'legacy' }]);
      techIds.image = await insertDocument(db, FIXTURE_USER_ID, 'product_technical', [{ profile: 'legacy', kind: 'image' }, { profile: ALT }]);
      if (mode === 'multi-tenant') {
        await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'scope-other@example.invalid') ON CONFLICT DO NOTHING", [OTHER_USER]);
        await insertDocument(db, OTHER_USER, 'general', [{ profile: 'legacy' }, { profile: 'legacy' }, { profile: SIDE }]);
      }
    });

    test('the migration patched hybrid_search_chunks once and keeps the 15 s timeout', async () => {
      const [r] = await rows(
        db,
        `SELECT count(*)::int AS n, bool_and(strpos(prosrc, 'dense-profile-scope') > 0) AS patched,
                bool_and(array_to_string(proconfig, ',') LIKE '%statement_timeout=15s%') AS timeout
         FROM pg_proc WHERE proname = 'hybrid_search_chunks' AND pronamespace = 'public'::regnamespace`,
      );
      assert.equal(r!.n, 1);
      assert.equal(r!.patched, true);
      assert.equal(r!.timeout, true);
    });

    test('off returns the 1048 dense query text; on splits by profile with literal tests', async () => {
      await setScope(db, null);
      const off = await rows(db, "SELECT public.rag_dense_hits_sql('X', 'F', 'W', 'ann', true) AS q, public.rag_dense_hits_sql('X', 'F', 'W', 'exact', true) AS e");
      assert.equal(off[0]!.q, 'SELECT c.id AS hid, X AS dist FROM F WHERE W ORDER BY X LIMIT $13');
      assert.equal(off[0]!.e, 'SELECT c.id AS hid, X AS dist FROM F WHERE W');
      await setScope(db, 'on');
      await db.exec('BEGIN');
      try {
        await db.exec("CREATE TEMP TABLE _hybrid_eff_profile (doc_type text PRIMARY KEY, profile_id text) ON COMMIT DROP");
        await db.exec(`INSERT INTO pg_temp._hybrid_eff_profile VALUES ('general', 'legacy'), ('product_technical', '${ALT}')`);
        const [on] = await rows(db, "SELECT public.rag_dense_hits_sql('X', 'F', 'W', 'ann', true) AS q, public.rag_dense_hits_sql('X', 'F', 'W', 'ann', false) AS h, public.rag_dense_hits_sql('X', 'F', 'W', 'exact', true) AS e");
        assert.equal(
          on!.q,
          `SELECT u.hid, u.dist FROM ((SELECT c.id AS hid, X AS dist FROM F WHERE W AND c.chunking_profile_id = '${ALT}' ORDER BY X LIMIT $13)`
            + " UNION ALL (SELECT c.id AS hid, X AS dist FROM F WHERE W AND c.chunking_profile_id = 'legacy' ORDER BY X LIMIT $13)) u",
        );
        assert.equal(on!.h, 'SELECT c.id AS hid, X AS dist FROM F WHERE W ORDER BY X LIMIT $13', 'not scopable: unchanged');
        assert.equal(on!.e, 'SELECT c.id AS hid, X AS dist FROM F WHERE W', 'exact mode: unchanged');
      } finally {
        await db.exec('ROLLBACK');
      }
      await setScope(db, null);
    });

    test('the settings row accepts on and off only', async () => {
      await assert.rejects(db.query("INSERT INTO public.rag_runtime_settings (key, value) VALUES ('dense_profile_scope', 'yes')"));
      await setScope(db, 'off');
      await setScope(db, null);
    });

    test('rows are the same with the switch off and on, with and without the partial indexes', async () => {
      const queries = [1, 2, 3, 4, 5].map((k) => unitVector(90000 + k));
      const cases: Array<{ limit: number; extra: string }> = [
        { limit: 5, extra: '' },
        { limit: 50, extra: '' },
        { limit: 8, extra: ", p_doc_types => ARRAY['general']" },
        { limit: 8, extra: ", p_doc_types => ARRAY['product_technical']" },
        { limit: 20, extra: `, p_chunking_override => '{"general": "${SIDE}"}'::jsonb` },
      ];
      const baseline: Hit[][] = [];
      await setScope(db, null);
      for (const q of queries) for (const c of cases) baseline.push(await dense(db, tenant, q, c.limit, c.extra));
      assert.ok(baseline.every((b) => b.length > 0));
      const allowed = new Set([...legacyIds, ...techIds.dual!, ...techIds.legacyOnly!, ...techIds.image!]);
      assert.ok(baseline[0]!.every((h) => allowed.has(h.id)), 'the serving profiles only (no SIDE rows by default)');

      for (const withIndexes of [false, true]) {
        if (withIndexes) {
          for (const r of await rows(db, 'SELECT create_sql FROM public.rag_dense_profile_indexes()')) {
            await db.exec(String(r.create_sql).replace('CONCURRENTLY ', ''));
          }
        }
        await setScope(db, 'on');
        let i = 0;
        for (const q of queries) {
          for (const c of cases) {
            const got = await dense(db, tenant, q, c.limit, c.extra);
            const want = baseline[i++]!;
            assert.deepEqual(got.map((h) => [h.rank, h.id]), want.map((h) => [h.rank, h.id]), `indexes=${withIndexes} limit=${c.limit}${c.extra}`);
            got.forEach((h, k) => assert.ok(Math.abs(h.similarity - want[k]!.similarity) < 1e-9));
          }
        }
        await setScope(db, null);
      }
    });

    test('rag_dense_profile_indexes reports every profile with valid partial indexes that name neither is_current nor status', async () => {
      const list = await rows(db, 'SELECT * FROM public.rag_dense_profile_indexes()');
      const ids = list.map((r) => String(r.profile_id)).sort();
      assert.deepEqual(ids, [ALT, 'legacy', SIDE].sort());
      for (const r of list) {
        assert.equal(r.index_present, true);
        assert.equal(r.index_valid, true);
        assert.equal(r.scope_on, false);
        assert.ok(String(r.index_name).length <= 63);
        assert.match(String(r.drop_sql), /^DROP INDEX CONCURRENTLY IF EXISTS public\./);
      }
      const defs = await rows(db, "SELECT indexdef FROM pg_indexes WHERE tablename = 'document_chunks' AND indexname LIKE 'idx_dc_emb_p_%'");
      assert.equal(defs.length, 3);
      for (const d of defs) assert.doesNotMatch(String(d.indexdef), /is_current|status/);
    });

    test('with the switch on the legacy dense leg reads the legacy partial index, not the full one', async () => {
      const [named] = await rows(db, "SELECT public.rag_dense_profile_index_name('legacy') AS n");
      const legacyIndex = String(named!.n);
      // A fixture this small makes the tenant btree look cheaper than any HNSW scan; production tenants are not selective. Inside a
      // transaction that is rolled back, the tenant btrees are dropped and sequential scans are off, so the choice is between the HNSW
      // indexes only. Index scan counts are not transactional.
      await db.exec('BEGIN');
      await db.exec('SET LOCAL enable_seqscan = off');
      for (const r of await rows(db, "SELECT indexname FROM pg_indexes WHERE tablename = 'document_chunks' AND indexdef LIKE '%btree%' AND indexdef LIKE '%tenant_key%'")) {
        await db.exec(`DROP INDEX public.${String(r.indexname)}`);
      }
      // hybrid_search_chunks creates its temp table ON COMMIT DROP: each call runs in a savepoint that is rolled back.
      const denseInSavepoint = async (): Promise<void> => {
        await db.exec('SAVEPOINT call');
        await dense(db, tenant, unitVector(91001), 5, ", p_doc_types => ARRAY['general']");
        await db.exec('ROLLBACK TO SAVEPOINT call');
      };
      try {
        await setScope(db, 'on');
        const before = await indexScans(db);
        await denseInSavepoint();
        const after = await indexScans(db);
        assert.ok((after.get(legacyIndex) ?? 0) > (before.get(legacyIndex) ?? 0), 'the legacy partial index was scanned');
        assert.equal(after.get('idx_document_chunks_embedding'), before.get('idx_document_chunks_embedding'), 'the full index was not scanned');
        await setScope(db, null);
        const offBefore = await indexScans(db);
        await denseInSavepoint();
        const offAfter = await indexScans(db);
        assert.equal(offAfter.get(legacyIndex), offBefore.get(legacyIndex), 'off: the partial index is not read through the profile test');
      } finally {
        await db.exec('ROLLBACK');
      }
      await setScope(db, null);
    });

    test('a per-tenant partial index (rag_dense_tenant_index) is read by the 1048 query text with the switch off', async () => {
      const [t] = await rows(db, 'SELECT * FROM public.rag_dense_tenant_index($1)', [tenant]);
      assert.equal(t!.index_present, false);
      assert.match(String(t!.create_sql), new RegExp(`WHERE tenant_key = '${tenant}' AND embedding IS NOT NULL;$`));
      await assert.rejects(db.query("SELECT * FROM public.rag_dense_tenant_index('not-a-key')"));
      await db.exec(String(t!.create_sql).replace('CONCURRENTLY ', ''));
      const [again] = await rows(db, 'SELECT * FROM public.rag_dense_tenant_index($1)', [tenant]);
      assert.equal(again!.index_valid, true);
      const want = await dense(db, tenant, unitVector(91002), 8, ", p_doc_types => ARRAY['general']");
      await db.exec('BEGIN');
      await db.exec('SET LOCAL enable_seqscan = off');
      for (const r of await rows(db, "SELECT indexname FROM pg_indexes WHERE tablename = 'document_chunks' AND indexdef LIKE '%btree%' AND indexdef LIKE '%tenant_key%'")) {
        await db.exec(`DROP INDEX public.${String(r.indexname)}`);
      }
      // Profile partial indexes from the earlier test would compete only under the switch; it stays off here.
      try {
        const before = await indexScans(db);
        await db.exec('SAVEPOINT call');
        const got = await dense(db, tenant, unitVector(91002), 8, ", p_doc_types => ARRAY['general']");
        await db.exec('ROLLBACK TO SAVEPOINT call');
        const after = await indexScans(db);
        const name = String(t!.index_name);
        assert.ok((after.get(name) ?? 0) > (before.get(name) ?? 0), 'the tenant partial index was scanned');
        assert.deepEqual(got.map((h) => h.id), want.map((h) => h.id));
      } finally {
        await db.exec('ROLLBACK');
      }
      await db.exec(String(t!.drop_sql).replace('CONCURRENTLY ', ''));
    });

    test('with the switch on, a non-current row, a pending_review row and another tenant row of the served profile stay out', async () => {
      const query = unitVector(77777);
      const leak = await insertDocument(db, FIXTURE_USER_ID, 'general', [{ profile: 'legacy' }, { profile: 'legacy' }]);
      await db.query('UPDATE public.document_chunks SET embedding = $1::public.vector WHERE id = ANY($2::uuid[])', [vectorText(query), leak]);
      await db.query('UPDATE public.document_chunks SET is_current = false WHERE id = $1', [leak[0]]);
      await db.query("UPDATE public.document_chunks SET status = 'pending_review' WHERE id = $1", [leak[1]]);
      const leakIds = [...leak];
      if (mode === 'multi-tenant') {
        const [other] = await rows(db, "SELECT id::text AS id FROM public.document_chunks WHERE tenant_key = $1 AND chunking_profile_id = 'legacy' LIMIT 1", [
          `u:${OTHER_USER}`,
        ]);
        assert.ok(other, 'the other tenant has a legacy row');
        await db.query('UPDATE public.document_chunks SET embedding = $1::public.vector WHERE id = $2', [vectorText(query), other.id]);
        leakIds.push(String(other.id));
      }
      for (const scope of ['on', null] as const) {
        await setScope(db, scope);
        const hits = await dense(db, tenant, query, 20, ", p_doc_types => ARRAY['general']");
        assert.equal(hits.length, 20, `switch ${scope ?? 'off'}: a full list`);
        for (const id of leakIds) assert.ok(!hits.some((h) => h.id === id), `switch ${scope ?? 'off'}: ${id} must not be returned`);
      }
      await setScope(db, null);
    });

    test('re-running 1051 changes nothing', async () => {
      const fs = await import('node:fs');
      const before = await rows(db, "SELECT md5(prosrc) AS h FROM pg_proc WHERE proname = 'hybrid_search_chunks'");
      await db.exec(fs.readFileSync('supabase/migrations/1051_dense_profile_scope.sql', 'utf8'));
      const after = await rows(db, "SELECT md5(prosrc) AS h FROM pg_proc WHERE proname = 'hybrid_search_chunks'");
      assert.deepEqual(after, before);
    });
  });
}
