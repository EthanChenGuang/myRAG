import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, prepareFixtureHalfvec, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// Quick halfvec-isolation (migration 1052): the 1051 dense profile scope on the half-precision copy (rag_chunk_halfvec). With
// dense_profile_scope = 'on' and every serving profile's copy partial index valid, the halfvec dense leg runs one branch per profile with
// literal h. and c. profile tests and reads that profile's copy index; the rows equal those of the 1048 query. Off, or an index missing,
// keeps the 1048 text. Float4 keeps the 1051 text. Neutral values and seeded unit vectors only.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const ALT = 'alt-struct-256';
const SIDE = 'side-fixed-512';
const DIMS = 1536;
const OTHER_USER = '00000000-0000-4000-8000-0000000152b2';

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
let seedCounter = 6000;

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
         p_dense_limit => $4, p_lexical_limit => 0, p_dense_storage => 'halfvec'${extra}) ORDER BY rank`,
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
    "SELECT c.relname::text AS name, pg_stat_get_xact_numscans(i.indexrelid) AS idx_scan FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid WHERE i.indrelid = 'public.rag_chunk_halfvec'::regclass",
  )) {
    out.set(String(r.name), Number(r.idx_scan));
  }
  return out;
}

async function createAllProfileIndexes(db: PGlite): Promise<void> {
  for (const r of await rows(db, 'SELECT create_sql FROM public.rag_halfvec_profile_indexes()')) {
    await db.exec(String(r.create_sql).replace('CONCURRENTLY ', ''));
  }
}

async function dropAllProfileIndexes(db: PGlite): Promise<void> {
  for (const r of await rows(db, 'SELECT drop_sql FROM public.rag_halfvec_profile_indexes()')) {
    await db.exec(String(r.drop_sql).replace('CONCURRENTLY ', ''));
  }
}

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`1052 halfvec profile scope (${mode})`, () => {
    let db: PGlite;
    const legacyIds: string[] = [];
    const techIds: Record<string, string[]> = {};

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      if (mode === 'single-tenant') {
        await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'fixture-user@example.invalid') ON CONFLICT DO NOTHING", [FIXTURE_USER_ID]);
      }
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
      }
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
      const tenants = [tenant];
      if (mode === 'multi-tenant') {
        await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'scope-other@example.invalid') ON CONFLICT DO NOTHING", [OTHER_USER]);
        await insertDocument(db, OTHER_USER, 'general', [{ profile: 'legacy' }, { profile: 'legacy' }, { profile: SIDE }]);
        tenants.push(`u:${OTHER_USER}`);
      }
      await prepareFixtureHalfvec(db, tenants);
    });

    test('the migration patched hybrid_search_chunks once, keeps the 15 s timeout and the copy column is NOT NULL', async () => {
      const [r] = await rows(
        db,
        `SELECT count(*)::int AS n, bool_and(strpos(prosrc, 'dense-profile-scope-halfvec') > 0) AS patched,
                bool_and(array_to_string(proconfig, ',') LIKE '%statement_timeout=15s%') AS timeout
         FROM pg_proc WHERE proname = 'hybrid_search_chunks' AND pronamespace = 'public'::regnamespace`,
      );
      assert.equal(r!.n, 1);
      assert.equal(r!.patched, true);
      assert.equal(r!.timeout, true);
      const [col] = await rows(
        db,
        "SELECT is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'rag_chunk_halfvec' AND column_name = 'chunking_profile_id'",
      );
      assert.equal(col!.is_nullable, 'NO');
    });

    test('every copy row carries its chunk profile, on conversion, on a new chunk and on a profile change', async () => {
      const [mismatch] = await rows(
        db,
        `SELECT count(*)::int AS n, (SELECT count(*)::int FROM public.rag_chunk_halfvec) AS total
         FROM public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id
         WHERE h.chunking_profile_id IS DISTINCT FROM c.chunking_profile_id`,
      );
      assert.equal(mismatch!.n, 0);
      assert.ok(Number(mismatch!.total) > 0);
      const [fresh] = await insertDocument(db, FIXTURE_USER_ID, 'general', [{ profile: SIDE }]);
      const [copy] = await rows(db, 'SELECT chunking_profile_id FROM public.rag_chunk_halfvec WHERE chunk_id = $1', [fresh]);
      assert.equal(copy!.chunking_profile_id, SIDE);
      await db.query("UPDATE public.document_chunks SET chunking_profile_id = 'legacy' WHERE id = $1", [fresh]);
      const [moved] = await rows(db, 'SELECT chunking_profile_id FROM public.rag_chunk_halfvec WHERE chunk_id = $1', [fresh]);
      assert.equal(moved!.chunking_profile_id, 'legacy');
      await db.query('DELETE FROM public.document_chunks WHERE id = $1', [fresh]);
    });

    test('float4 keeps the 1051 text; halfvec off, or a copy index missing, keeps the 1048 text; on splits with h. and c. literals', async () => {
      await setScope(db, null);
      const [off] = await rows(
        db,
        "SELECT public.rag_dense_hits_sql('X', 'F', 'W', 'ann', true, true) AS h, public.rag_dense_hits_sql('X', 'F', 'W', 'ann', true, false) AS f",
      );
      assert.equal(off!.h, 'SELECT c.id AS hid, X AS dist FROM F WHERE W ORDER BY X LIMIT $13');
      assert.equal(off!.f, 'SELECT c.id AS hid, X AS dist FROM F WHERE W ORDER BY X LIMIT $13');
      await setScope(db, 'on');
      await db.exec('BEGIN');
      try {
        await db.exec('CREATE TEMP TABLE _hybrid_eff_profile (doc_type text PRIMARY KEY, profile_id text) ON COMMIT DROP');
        await db.exec(`INSERT INTO pg_temp._hybrid_eff_profile VALUES ('general', 'legacy'), ('product_technical', '${ALT}')`);
        const sql = "SELECT public.rag_dense_hits_sql('X', 'F', 'W', 'ann', true, true) AS h, public.rag_dense_hits_sql('X', 'F', 'W', 'ann', true, false) AS f,"
          + " public.rag_dense_hits_sql('X', 'F', 'W', 'ann', true) AS f5, public.rag_dense_hits_sql('X', 'F', 'W', 'exact', true, true) AS e";
        const [missing] = await rows(db, sql);
        assert.equal(missing!.h, 'SELECT c.id AS hid, X AS dist FROM F WHERE W ORDER BY X LIMIT $13', 'copy indexes missing: unchanged');
        assert.equal(missing!.f, missing!.f5, 'float4: the 1051 text');
        assert.match(String(missing!.f), /c\.chunking_profile_id = 'legacy'/);
        await createAllProfileIndexes(db);
        const [on] = await rows(db, sql);
        assert.equal(
          on!.h,
          `SELECT u.hid, u.dist FROM ((SELECT c.id AS hid, X AS dist FROM F WHERE W AND h.chunking_profile_id = '${ALT}' AND c.chunking_profile_id = '${ALT}' ORDER BY X LIMIT $13)`
            + " UNION ALL (SELECT c.id AS hid, X AS dist FROM F WHERE W AND h.chunking_profile_id = 'legacy' AND c.chunking_profile_id = 'legacy' ORDER BY X LIMIT $13)) u",
        );
        assert.equal(on!.f, on!.f5, 'float4: the 1051 text');
        assert.equal(on!.e, 'SELECT c.id AS hid, X AS dist FROM F WHERE W', 'exact mode: unchanged');
      } finally {
        await db.exec('ROLLBACK');
      }
      await setScope(db, null);
    });

    test('halfvec rows are the same with the switch off and on, with and without the copy partial indexes', async () => {
      const queries = [1, 2, 3, 4].map((k) => unitVector(92000 + k));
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
      assert.ok(baseline[0]!.every((h) => allowed.has(h.id)), 'the serving profiles only');
      for (const withIndexes of [false, true]) {
        if (withIndexes) await createAllProfileIndexes(db);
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

    test('rag_halfvec_profile_indexes reports every profile, the copy in use, and indexes on the copy only', async () => {
      const list = await rows(db, 'SELECT * FROM public.rag_halfvec_profile_indexes()');
      assert.deepEqual(list.map((r) => String(r.profile_id)).sort(), [ALT, 'legacy', SIDE].sort());
      for (const r of list) {
        assert.equal(r.index_present, true);
        assert.equal(r.index_valid, true);
        assert.equal(r.scope_on, false);
        assert.equal(r.copy_in_use, true);
        assert.ok(String(r.index_name).length <= 63);
        assert.match(String(r.create_sql), /ON public\.rag_chunk_halfvec USING hnsw \(embedding public\.halfvec_cosine_ops\)/);
        assert.match(String(r.drop_sql), /^DROP INDEX CONCURRENTLY IF EXISTS public\./);
      }
      const onChunks = await rows(db, "SELECT indexname FROM pg_indexes WHERE tablename = 'document_chunks' AND indexname LIKE 'idx_hv_emb_%'");
      assert.equal(onChunks.length, 0);
      const defs = await rows(db, "SELECT indexdef FROM pg_indexes WHERE tablename = 'rag_chunk_halfvec' AND indexname LIKE 'idx_hv_emb_p_%'");
      assert.equal(defs.length, 3);
    });

    test('with the switch on the legacy halfvec dense leg reads the legacy copy partial index, not the shared copy index', async () => {
      const [named] = await rows(db, "SELECT public.rag_halfvec_profile_index_name('legacy') AS n");
      const legacyIndex = String(named!.n);
      await db.exec('BEGIN');
      await db.exec('SET LOCAL enable_seqscan = off');
      await db.exec('DROP INDEX public.rag_chunk_halfvec_tenant_idx');
      for (const r of await rows(db, "SELECT indexname FROM pg_indexes WHERE tablename = 'document_chunks' AND indexdef LIKE '%btree%' AND indexdef LIKE '%tenant_key%'")) {
        await db.exec(`DROP INDEX public.${String(r.indexname)}`);
      }
      const denseInSavepoint = async (): Promise<void> => {
        await db.exec('SAVEPOINT call');
        await dense(db, tenant, unitVector(93001), 5, ", p_doc_types => ARRAY['general']");
        await db.exec('ROLLBACK TO SAVEPOINT call');
      };
      try {
        await setScope(db, 'on');
        const before = await indexScans(db);
        await denseInSavepoint();
        const after = await indexScans(db);
        assert.ok((after.get(legacyIndex) ?? 0) > (before.get(legacyIndex) ?? 0), 'the legacy copy partial index was scanned');
        assert.equal(after.get('rag_chunk_halfvec_hnsw'), before.get('rag_chunk_halfvec_hnsw'), 'the shared copy index was not scanned');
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

    test('a per-tenant copy index (rag_halfvec_tenant_index) is read by the 1048 halfvec query text with the switch off', async () => {
      await dropAllProfileIndexes(db);
      const [t] = await rows(db, 'SELECT * FROM public.rag_halfvec_tenant_index($1)', [tenant]);
      assert.equal(t!.index_present, false);
      assert.match(String(t!.create_sql), new RegExp(`ON public\\.rag_chunk_halfvec .* WHERE tenant_key = '${tenant}';$`));
      await assert.rejects(db.query("SELECT * FROM public.rag_halfvec_tenant_index('not-a-key')"));
      await db.exec(String(t!.create_sql).replace('CONCURRENTLY ', ''));
      const [again] = await rows(db, 'SELECT * FROM public.rag_halfvec_tenant_index($1)', [tenant]);
      assert.equal(again!.index_valid, true);
      const want = await dense(db, tenant, unitVector(93002), 8, ", p_doc_types => ARRAY['general']");
      await db.exec('BEGIN');
      await db.exec('SET LOCAL enable_seqscan = off');
      await db.exec('DROP INDEX public.rag_chunk_halfvec_tenant_idx');
      for (const r of await rows(db, "SELECT indexname FROM pg_indexes WHERE tablename = 'document_chunks' AND indexdef LIKE '%btree%' AND indexdef LIKE '%tenant_key%'")) {
        await db.exec(`DROP INDEX public.${String(r.indexname)}`);
      }
      try {
        const before = await indexScans(db);
        await db.exec('SAVEPOINT call');
        const got = await dense(db, tenant, unitVector(93002), 8, ", p_doc_types => ARRAY['general']");
        await db.exec('ROLLBACK TO SAVEPOINT call');
        const after = await indexScans(db);
        const name = String(t!.index_name);
        assert.ok((after.get(name) ?? 0) > (before.get(name) ?? 0), 'the tenant copy index was scanned');
        assert.deepEqual(got.map((h) => h.id), want.map((h) => h.id));
      } finally {
        await db.exec('ROLLBACK');
      }
      await db.exec(String(t!.drop_sql).replace('CONCURRENTLY ', ''));
    });

    test('re-running 1052 changes nothing; re-running 1047 keeps the profile trigger', async () => {
      const fs = await import('node:fs');
      const before = await rows(db, "SELECT md5(prosrc) AS h FROM pg_proc WHERE proname = 'hybrid_search_chunks'");
      await db.exec(fs.readFileSync('supabase/migrations/1052_halfvec_profile_scope.sql', 'utf8'));
      await db.exec(fs.readFileSync('supabase/migrations/1051_dense_profile_scope.sql', 'utf8'));
      const after = await rows(db, "SELECT md5(prosrc) AS h FROM pg_proc WHERE proname = 'hybrid_search_chunks'");
      assert.deepEqual(after, before);
      await db.exec(fs.readFileSync('supabase/migrations/1047_halfvec_store.sql', 'utf8'));
      const [fresh] = await insertDocument(db, FIXTURE_USER_ID, 'general', [{ profile: SIDE }]);
      const [copy] = await rows(db, 'SELECT chunking_profile_id FROM public.rag_chunk_halfvec WHERE chunk_id = $1', [fresh]);
      assert.equal(copy!.chunking_profile_id, SIDE);
    });
  });
}
