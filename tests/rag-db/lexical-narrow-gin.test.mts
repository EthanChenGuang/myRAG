import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

/**
 * 1045 (quick-lexical-partial-gin): the lexical GIN index of 0401 covers every tenant and chunking profile, so a frequent term is looked
 * up across all of them and the other tenants' rows are fetched and filtered. idx_document_chunks_lexical_tenant_profile is a btree_gin
 * composite (tenant_key, chunking_profile_id, lexical_tsv) WHERE lexical_tsv IS NOT NULL, so the bitmap scan of both lexical legs keeps
 * only the caller's tenant and live profiles. No function changes: rows, ranks and scores equal those of the same database without the
 * index. Index use is read from pg_stat_user_indexes with sequential scans off (the planner then compares index paths only), on terms
 * that are selective in the caller's tenant and repeated in the other tenants and in an off-profile copy. Neutral generated tokens (D-41).
 */
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const NEW_INDEX = 'idx_document_chunks_lexical_tenant_profile';
const OLD_INDEX = 'idx_document_chunks_lexical_tsv';
const MIGRATION = path.join(process.cwd(), 'supabase/migrations/1045_lexical_narrow_gin.sql');
const OTHER_USERS = ['00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000e3'];
const OFF_PROFILE = 'zz-off-profile';
const CHUNKS = 1500;
/** In every 25th chunk (4%). */
const RARE = 'wngr';
/** In every 40th chunk (2.5%). */
const LOW = 'wngl';
const TOKENS = [RARE, LOW];
const LIMIT = 40;
const CAP = 200;

const docId = (block: number, n: number) => `00000000-0000-4000-8${block}00-${String(n).padStart(12, '0')}`;
const chunkId = (block: number, n: number) => `00000000-0000-4000-9${block}00-${String(n).padStart(12, '0')}`;

/** One block of documents and chunks: 20 documents, CHUNKS chunks over a wide generated vocabulary plus the two markers. */
async function seedBlock(db: PGlite, block: number, user: string, profile: string): Promise<void> {
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
     SELECT ('00000000-0000-4000-8${block}00-' || lpad(g::text, 12, '0'))::uuid, 'lng-${block}-' || g || '.txt', 'neutral sample', '{}'::jsonb,
       $1::uuid, 'general', 'en', 'chat_upload', 'ready', true, 1
     FROM generate_series(1, 20) AS g`,
    [user],
  );
  await db.query(
    `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
       chunk_kind, status, is_current, provisional)
     SELECT ('00000000-0000-4000-9${block}00-' || lpad(g::text, 12, '0'))::uuid,
       ('00000000-0000-4000-8${block}00-' || lpad((1 + g % 20)::text, 12, '0'))::uuid, 'neutral chunk ' || g, '{}'::jsonb, g,
       'wng' || (g % 700) || ' wng' || ((g * 7) % 911) || ' wng' || ((g * 13) % 1201)
         || CASE WHEN g % 25 = 0 THEN ' ${RARE} ${RARE}' ELSE '' END
         || CASE WHEN g % 40 = 0 THEN ' ${LOW}' ELSE '' END,
       'en', 'general', $1, 'text', 'ready', true, false
     FROM generate_series(1, ${CHUNKS}) AS g`,
    [profile],
  );
}

async function seed(db: PGlite, mode: DeploymentMode, tenant: string): Promise<void> {
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4), ($5, $6) ON CONFLICT (id) DO NOTHING', [
    FIXTURE_USER_ID,
    'fixture-user@example.invalid',
    OTHER_USERS[0],
    'other-user-a@example.invalid',
    OTHER_USERS[1],
    'other-user-b@example.invalid',
  ]);
  await seedBlock(db, 1, FIXTURE_USER_ID, 'legacy');
  // The same text under a chunking profile no doc type uses: filtered out by the profile test in both modes.
  await seedBlock(db, 2, FIXTURE_USER_ID, OFF_PROFILE);
  if (mode === 'multi-tenant') {
    await seedBlock(db, 3, OTHER_USERS[0] as string, 'legacy');
    await seedBlock(db, 4, OTHER_USERS[1] as string, 'legacy');
  }
  await db.query('SELECT public.rag_lexstats_enable($1)', [tenant]);
  await db.query('SELECT public.rag_lexstats_rebuild($1)', [tenant]);
  await db.exec('VACUUM ANALYZE public.document_chunks');
  await db.exec('ANALYZE public.documents');
}

interface LexRow {
  id: string;
  rank: number;
  score: number;
}

async function hybrid(db: PGlite, tenant: string): Promise<LexRow[]> {
  const rows = await db.query<LexRow>(
    `SELECT chunk_id::text AS id, rank, lexical_score AS score FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2,
       p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_dense_limit => 0, p_lexical_limit => ${LIMIT}) WHERE leg = 'lexical'
     ORDER BY rank`,
    [tenant, LEGACY, TOKENS],
  );
  return rows.rows;
}

async function bm25(db: PGlite, tenant: string): Promise<LexRow[]> {
  const rows = await db.query<LexRow>(
    `SELECT chunk_id::text AS id, rank, lexical_score AS score FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => $2,
       p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_lexical_limit => ${LIMIT}, p_k1 => 1.2, p_b => 0.75,
       p_candidate_limit => ${CAP}) ORDER BY rank`,
    [tenant, LEGACY, TOKENS],
  );
  return rows.rows;
}

/** Every query shape of the two legs: the default text, the uncapped / unbounded text, and the 1036 and 1043 bounded texts. */
const SHAPES: { name: string; leg: 'hybrid' | 'bm25'; settings: Record<string, string> }[] = [
  { name: 'hybrid capped (1035)', leg: 'hybrid', settings: {} },
  { name: 'hybrid uncapped (1026 text)', leg: 'hybrid', settings: { 'rag.lexical_candidate_limit': '0' } },
  { name: 'hybrid gather bounded (1043)', leg: 'hybrid', settings: { 'rag.lexical_gather_limit': '1000' } },
  { name: 'bm25 default first pass (1026 text)', leg: 'bm25', settings: {} },
  { name: 'bm25 first pass bounded (1036)', leg: 'bm25', settings: { 'rag.bm25_first_pass_limit': '1' } },
  {
    name: 'bm25 gather bounded (1043)',
    leg: 'bm25',
    settings: { 'rag.bm25_first_pass_limit': '1', 'rag.lexical_gather_limit': '1000' },
  },
];

async function withSettings<T>(db: PGlite, settings: Record<string, string>, run: () => Promise<T>): Promise<T> {
  for (const [name, value] of Object.entries(settings)) await db.query('SELECT set_config($1, $2, false)', [name, value]);
  try {
    return await run();
  } finally {
    for (const name of Object.keys(settings)) await db.exec(`RESET "${name}"`);
  }
}

async function indexScans(db: PGlite): Promise<Record<string, number>> {
  await db.query('SELECT pg_stat_force_next_flush()');
  const rows = await db.query<{ name: string; n: number }>(
    "SELECT indexrelname AS name, idx_scan::integer AS n FROM pg_stat_user_indexes WHERE relname = 'document_chunks'",
  );
  return Object.fromEntries(rows.rows.map((r) => [r.name, r.n]));
}

async function scansDuring(db: PGlite, call: () => Promise<unknown>): Promise<{ next: number; old: number }> {
  const first = await indexScans(db);
  await call();
  const second = await indexScans(db);
  return { next: (second[NEW_INDEX] ?? 0) - (first[NEW_INDEX] ?? 0), old: (second[OLD_INDEX] ?? 0) - (first[OLD_INDEX] ?? 0) };
}

const runShape = (db: PGlite, tenant: string, shape: (typeof SHAPES)[number]) =>
  withSettings(db, shape.settings, () => (shape.leg === 'hybrid' ? hybrid(db, tenant) : bm25(db, tenant)));

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`1045 narrow lexical GIN (${mode})`, () => {
    let db: PGlite;
    /** Results of every shape on the same database with the new index dropped. */
    const baseline = new Map<string, LexRow[]>();

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      await seed(db, mode, tenant);
      // The functions build an ON COMMIT DROP temp table, so each call needs its own transaction: drop the index, read the baseline,
      // and build it again by re-applying the migration.
      await db.exec(`DROP INDEX IF EXISTS public.${NEW_INDEX}`);
      for (const shape of SHAPES) baseline.set(shape.name, await runShape(db, tenant, shape));
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      await db.exec('ANALYZE public.document_chunks');
    });

    after(async () => {
      await db?.close();
    });

    test('btree_gin is installed and the index has the composite definition, valid, naming neither is_current nor status', async () => {
      const ext = await db.query<{ n: number }>("SELECT count(*)::integer AS n FROM pg_extension WHERE extname = 'btree_gin'");
      assert.equal(ext.rows[0]?.n, 1);
      const rows = await db.query<{ def: string; valid: boolean }>(
        `SELECT pg_get_indexdef(i.indexrelid) AS def, i.indisvalid AS valid FROM pg_index i
         WHERE i.indexrelid = to_regclass('public.${NEW_INDEX}')`,
      );
      assert.equal(rows.rows.length, 1, 'index exists');
      assert.equal(rows.rows[0]?.valid, true);
      assert.match(rows.rows[0]?.def ?? '', /USING gin \(tenant_key, chunking_profile_id, lexical_tsv\) WHERE \(lexical_tsv IS NOT NULL\)$/);
      assert.doesNotMatch(rows.rows[0]?.def ?? '', /\m(is_current|status)\M/);
      const old = await db.query<{ n: number }>(`SELECT count(*)::integer AS n FROM pg_class WHERE relname = '${OLD_INDEX}'`);
      assert.equal(old.rows[0]?.n, 1, 'the 0401 index is kept');
    });

    test('the baseline found rows of the caller only (the test terms are selective and present)', () => {
      for (const shape of SHAPES) {
        const rows = baseline.get(shape.name) ?? [];
        assert.equal(rows.length, LIMIT, shape.name);
        for (const row of rows) assert.match(row.id, /^00000000-0000-4000-9100-/, `${shape.name}: caller's legacy block only`);
      }
    });

    for (const shape of SHAPES) {
      test(`${shape.name}: rows, ranks and scores equal those without the index`, async () => {
        assert.deepEqual(await runShape(db, tenant, shape), baseline.get(shape.name));
      });

      test(`${shape.name}: the lexical match is read through the new index, not the 0401 one (sequential scans off)`, async () => {
        await db.exec('SET enable_seqscan = off');
        try {
          const scans = await scansDuring(db, () => runShape(db, tenant, shape));
          assert.ok(scans.next > 0, `${NEW_INDEX} was used (${JSON.stringify(scans)})`);
          assert.equal(scans.old, 0, `${OLD_INDEX} was not used`);
        } finally {
          await db.exec('RESET enable_seqscan');
        }
      });
    }

    test('re-applying 1045 changes nothing, and an INVALID index of that name is rebuilt', async () => {
      const def = async () =>
        (
          await db.query<{ def: string | null; valid: boolean | null; oid: number | null }>(
            `SELECT pg_get_indexdef(i.indexrelid) AS def, i.indisvalid AS valid, i.indexrelid::integer AS oid FROM pg_index i
             WHERE i.indexrelid = to_regclass('public.${NEW_INDEX}')`,
          )
        ).rows[0];
      const sql = fs.readFileSync(MIGRATION, 'utf8');
      const before1 = await def();
      await db.exec(sql);
      assert.deepEqual(await def(), before1, 'same index object after a re-run');
      await db.exec(`UPDATE pg_index SET indisvalid = false WHERE indexrelid = to_regclass('public.${NEW_INDEX}')`);
      await db.exec(sql);
      const rebuilt = await def();
      assert.equal(rebuilt?.valid, true);
      assert.equal(rebuilt?.def, before1?.def);
      assert.notEqual(rebuilt?.oid, before1?.oid, 'a new index object');
      for (const shape of SHAPES) assert.deepEqual(await runShape(db, tenant, shape), baseline.get(shape.name), shape.name);
    });
  });
}
