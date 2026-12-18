import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, migrationFiles } from '../../eval/harness/migrations.mts';

/**
 * 1059 (plan 04-56, lexical-gather-term-order): under the gather bound H the ts_rank_cd leg of hybrid_search_chunks reads its terms
 * rarest first by the whole-table pg_stats element frequency and estimates a cut term from pg_stats x reltuples. On a table that also holds
 * another tenant (multi-tenant) or a second chunking profile (single-tenant) those numbers are not the caller's (LS-7). With
 * rag.lexical_gather_term_order = 'tenant_df' (session, or the rag_runtime_settings row) and the tenant's statistics ready, the order and the
 * cut-term estimate come from the tenant's stored statistics (rag_lexical_gather_term_order). Unset it is the 1043 text.
 *
 * Fixture (neutral generated tokens only): the caller's population (legacy profile) has Y in 40 rows (Y only), Z in 60 rows (with X), X in
 * 800 rows, N = 1000. The other population (tenant B, or profile p2 of the same tenant) has Y and Z in 2000 rows each and no X, so pg_stats
 * reads X as the rarest of the three while the caller's own order is Y, Z, X. Lexeme order is X < Z < Y (the order without pg_stats).
 * With H = 200 and the candidate cap 75: pg_stats order gathers X first and cuts it (Y never read, no Y row in the result); the tenant
 * order gathers Y and Z completely and cuts X, and with the tenant's estimate of X (800 of N = 1000) every Y row is kept (40); with the
 * pg_stats estimate of X under the same order (101 of reltuples, no pg_statistic row) only 15 Y rows would be kept.
 */
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const OTHER_USER = '00000000-0000-4000-8000-0000000000f7';
const SIDE = 'lgto-side-512';
const X = 'wtoa';
const Z = 'wtob';
const Y = 'wtoc';
const ONLY_OTHER = 'wtod';
const BROAD = [X, Y, Z];
const NARROW = [Y, Z];
const LIMIT = 75;
const CAP = '75';
const H = '200';
const GATHER = 'rag.lexical_gather_limit';
const CANDIDATE = 'rag.lexical_candidate_limit';
const ORDER = 'rag.lexical_gather_term_order';
const MIGRATION = 'supabase/migrations/1059_lexical_gather_term_order.sql';
// 1063 (plan 04-60) patches hybrid_search_chunks after 1059 and stops with 55000 without the 1059 marker, so it is applied after 1059.
const RESCORE = 'supabase/migrations/1063_lexical_rescore_match.sql';

const docId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const chunkId = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
const Y_ROWS = new Set(Array.from({ length: 40 }, (_, i) => chunkId(i + 1)));
const SUPERSEDED = docId(9002);

async function seed(db: PGlite, mode: DeploymentMode, tenant: string, other: string): Promise<void> {
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4) ON CONFLICT (id) DO NOTHING', [
    FIXTURE_USER_ID,
    'fixture-user@example.invalid',
    OTHER_USER,
    'other-user@example.invalid',
  ]);
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
     SELECT ('00000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'lgto-' || g || '.txt', 'neutral sample', '{}'::jsonb,
       CASE WHEN g > 10 THEN $2::uuid ELSE $1::uuid END, 'general', 'en', 'chat_upload', 'ready', true, 1
     FROM generate_series(1, $3::int) AS g`,
    [FIXTURE_USER_ID, OTHER_USER, mode === 'multi-tenant' ? 20 : 10],
  );
  if (mode === 'single-tenant') {
    await db.query(
      `INSERT INTO public.chunking_profiles (id, doc_type, child_tokens, parent_mode, parent_tokens, status, preset)
       VALUES ($1, 'general', 512, 'none', NULL, 'ready', 'custom')`,
      [SIDE],
    );
  }
  await db.query(
    `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
       chunk_kind, status, is_current, provisional)
     SELECT ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid,
       ('00000000-0000-4000-8000-' || lpad((1 + n % 10)::text, 12, '0'))::uuid, 'neutral chunk ' || n, '{}'::jsonb, n,
       CASE WHEN n <= 40 THEN '${Y}' WHEN n <= 100 THEN '${X} ${Z}' WHEN n <= 840 THEN '${X}' ELSE 'wtoe' END
         || ' wtof' || (n % 50) || ' wtog' || (n % 7), 'en', 'general', 'legacy', 'text', 'ready', true, false
     FROM generate_series(1, 1000) AS n`,
  );
  await db.query(
    `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
       chunk_kind, status, is_current, provisional)
     SELECT ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid,
       ('00000000-0000-4000-8000-' || lpad(($1::int + n % 10)::text, 12, '0'))::uuid, 'neutral chunk ' || n, '{}'::jsonb, n,
       '${Y} ${Z} ${ONLY_OTHER} wtof' || (n % 50), 'en', 'general', $2, 'text', 'ready', true, false
     FROM generate_series(1001, 3000) AS n`,
    [mode === 'multi-tenant' ? 11 : 1, mode === 'multi-tenant' ? 'legacy' : SIDE],
  );
  // A superseded version of the caller's tenant whose rows match Y: reachable only under a version scope of all or range.
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version,
       superseded_by, content_hash)
     VALUES ($1::uuid, 'lgto-superseded.txt', 'neutral sample', '{}'::jsonb, $2::uuid, 'general', 'en', 'chat_upload', 'ready', false, 2,
       $3::uuid, 'lgto-superseded')`,
    [SUPERSEDED, FIXTURE_USER_ID, docId(1)],
  );
  await db.query(
    `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
       chunk_kind, status, is_current, provisional)
     SELECT ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid, $1::uuid, 'neutral chunk ' || n, '{}'::jsonb, n,
       '${Y} ${Y} wtof1', 'en', 'general', 'legacy', 'text', 'ready', false, false
     FROM generate_series(5001, 5030) AS n`,
    [SUPERSEDED],
  );
  for (const key of new Set([tenant, other])) {
    await db.query('SELECT public.rag_lexstats_enable($1)', [key]);
    await db.query('SELECT public.rag_lexstats_rebuild($1)', [key]);
  }
  await db.exec('VACUUM ANALYZE public.document_chunks');
  await db.exec('ANALYZE public.documents');
}

interface LexRow {
  id: string;
  rank: number;
  score: number;
}

async function hybrid(db: PGlite, tenant: string, tokens: string[], extra = ''): Promise<LexRow[]> {
  const rows = await db.query<LexRow>(
    `SELECT chunk_id::text AS id, rank, lexical_score AS score FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2,
       p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_dense_limit => 0, p_lexical_limit => ${LIMIT}${extra}) WHERE leg = 'lexical'
     ORDER BY rank`,
    [tenant, LEGACY, tokens],
  );
  return rows.rows;
}

async function withSettings<T>(db: PGlite, settings: Record<string, string | null>, run: () => Promise<T>): Promise<T> {
  for (const [name, value] of Object.entries(settings)) {
    if (value === null) await db.exec(`RESET ${name}`);
    else await db.query('SELECT set_config($1, $2, false)', [name, value]);
  }
  try {
    return await run();
  } finally {
    for (const name of Object.keys(settings)) await db.exec(`RESET ${name}`);
  }
}

async function withRow<T>(db: PGlite, value: string, run: () => Promise<T>): Promise<T> {
  await db.query("DELETE FROM public.rag_runtime_settings WHERE key = 'lexical_gather_term_order'");
  await db.query("INSERT INTO public.rag_runtime_settings (key, value) VALUES ('lexical_gather_term_order', $1)", [value]);
  try {
    return await run();
  } finally {
    await db.query("DELETE FROM public.rag_runtime_settings WHERE key = 'lexical_gather_term_order'");
  }
}

const bounded = (order: string | null) => ({ [GATHER]: H, [CANDIDATE]: CAP, [ORDER]: order });
const yCount = (rows: LexRow[]) => rows.filter((r) => Y_ROWS.has(r.id)).length;

async function deletePgStatistic(db: PGlite): Promise<void> {
  await db.exec(
    `DELETE FROM pg_statistic WHERE starelid = 'public.document_chunks'::regclass
       AND staattnum = (SELECT attnum FROM pg_attribute WHERE attrelid = 'public.document_chunks'::regclass AND attname = 'lexical_tsv')`,
  );
}

async function rebuildStats(db: PGlite, tenant: string): Promise<void> {
  await db.query("UPDATE public.rag_lexical_stats_state SET status = 'building' WHERE tenant_key = $1", [tenant]);
  await db.query('SELECT public.rag_lexstats_rebuild($1)', [tenant]);
}

interface HelperRow {
  term: string;
  df: number;
  n: number;
}

async function helper(db: PGlite, tenant: string, terms: string[], profiles: string[], languages: string[] | null): Promise<HelperRow[]> {
  await db.exec('SET ROLE service_role');
  try {
    const r = await db.query<HelperRow>(
      'SELECT term, df, n FROM public.rag_lexical_gather_term_order($1, $2::text[], $3::text[], $4::text[]) ORDER BY term',
      [tenant, terms, profiles, languages],
    );
    return r.rows;
  } finally {
    await db.exec('RESET ROLE');
  }
}

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';
  const other = mode === 'multi-tenant' ? `u:${OTHER_USER}` : tenant;

  describe(`1059 tenant-aware gather term order (${mode})`, () => {
    let db: PGlite;
    const head = new Map<string, LexRow[]>();
    const headCalls: [string, string[], Record<string, string | null>][] = [
      ['broad bounded', BROAD, bounded(null)],
      ['narrow bounded', NARROW, bounded(null)],
      ['broad default cap', BROAD, { [GATHER]: '500', [CANDIDATE]: null, [ORDER]: null }],
      ['broad unset', BROAD, { [GATHER]: null, [CANDIDATE]: CAP, [ORDER]: null }],
    ];

    before(async () => {
      // Every migration but 1059 and 1063: the HEAD reference of the gathered branch, captured on the same data before 1059 is applied.
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false })).db;
      await applyMigrationFiles(db, migrationFiles(mode).filter((f) => f !== MIGRATION && f !== RESCORE));
      await seed(db, mode, tenant, other);
      for (const [name, tokens, settings] of headCalls) head.set(name, await withSettings(db, settings, () => hybrid(db, tenant, tokens)));
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      await db.exec(fs.readFileSync(RESCORE, 'utf8'));
    });

    after(async () => {
      await db?.close();
    });

    test('the fixture is non-vacuous: pg_stats reads X as the rarest, the tenant reads Y', async () => {
      const freqs = await db.query<{ elem: string; freq: number }>(
        `SELECT e.elem, e.freq FROM pg_stats s CROSS JOIN LATERAL ROWS FROM (unnest(s.most_common_elems::text::text[]), unnest(s.most_common_elem_freqs)) AS e(elem, freq)
         WHERE s.schemaname = 'public' AND s.tablename = 'document_chunks' AND s.attname = 'lexical_tsv' AND e.elem = ANY ($1::text[])`,
        [BROAD],
      );
      const f = new Map(freqs.rows.map((r) => [r.elem, r.freq]));
      assert.ok((f.get(X) ?? 0) > 0 && (f.get(X) ?? 0) < (f.get(Y) ?? 0) && (f.get(X) ?? 0) < (f.get(Z) ?? 0), `pg_stats ${JSON.stringify([...f])}`);
      const df = await db.query<{ lexeme: string; df: number }>(
        `SELECT lexeme, sum(df)::int AS df FROM public.rag_lexical_df WHERE tenant_key = $1 AND corpus = 'chunks' AND chunking_profile_id = 'legacy'
         AND lexeme = ANY ($2::text[]) GROUP BY lexeme`,
        [tenant, BROAD],
      );
      assert.deepEqual(Object.fromEntries(df.rows.map((r) => [r.lexeme, r.df])), { [X]: 800, [Y]: 40, [Z]: 60 });
      assert.equal(yCount(head.get('broad bounded')!), 0, 'pg_stats order: X is gathered first and cut, Y never read');
    });

    test('default: with the bound unset the term order setting changes nothing', async () => {
      const want = head.get('broad unset')!;
      assert.deepEqual(await withSettings(db, { [GATHER]: null, [CANDIDATE]: CAP, [ORDER]: 'tenant_df' }, () => hybrid(db, tenant, BROAD)), want);
      assert.deepEqual(await withRow(db, 'tenant_df', () => withSettings(db, { [GATHER]: null, [CANDIDATE]: CAP }, () => hybrid(db, tenant, BROAD))), want);
    });

    test('bound set, order unset, pg_stats or any other value: rows, ranks and scores equal the database without 1059', async () => {
      for (const [name, tokens, settings] of headCalls) {
        assert.deepEqual(await withSettings(db, settings, () => hybrid(db, tenant, tokens)), head.get(name), name);
        for (const value of ['pg_stats', 'x', 'TENANT_DF', '']) {
          if (settings[GATHER] === null) continue;
          assert.deepEqual(await withSettings(db, { ...settings, [ORDER]: value }, () => hybrid(db, tenant, tokens)), head.get(name), `${name} '${value}'`);
        }
      }
      assert.deepEqual(await withRow(db, 'pg_stats', () => withSettings(db, bounded(null), () => hybrid(db, tenant, BROAD))), head.get('broad bounded'));
    });

    test('tenant_df: the gather reads the tenant rarest term first (session value or row; session wins)', async () => {
      const got = await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, BROAD));
      assert.equal(got.length, LIMIT);
      assert.equal(yCount(got), 40, 'every Y row is gathered and kept');
      assert.deepEqual(await withRow(db, 'tenant_df', () => withSettings(db, bounded(null), () => hybrid(db, tenant, BROAD))), got, 'row');
      assert.deepEqual(
        await withRow(db, 'tenant_df', () => withSettings(db, bounded('pg_stats'), () => hybrid(db, tenant, BROAD))),
        head.get('broad bounded'),
        'session pg_stats wins over the row',
      );
      assert.deepEqual(await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, BROAD)), got, 'deterministic');
    });

    test('cut-term estimate and alignment: without pg_stats the orders differ and the cut term takes its own tenant df and N', async () => {
      await deletePgStatistic(db);
      try {
        const pg = await withSettings(db, bounded(null), () => hybrid(db, tenant, BROAD));
        assert.equal(yCount(pg), 0, 'lexeme order X, Z, Y: X first and cut');
        const td = await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, BROAD));
        // Tenant estimate of X: 800 of N = 1000, so w(Y) > w(X) + w(Z) and all 40 Y rows survive the cut to 75; the pg_stats estimate under
        // the same order (101 of reltuples) or a df taken from another term would give w(X) + w(Z) > w(Y) and keep 15.
        assert.equal(yCount(td), 40);
      } finally {
        await db.exec('ANALYZE public.document_chunks');
      }
    });

    test('identity: with the sum of per-term matches at most H, tenant_df equals the bound unset', async () => {
      const unset = await withSettings(db, { [GATHER]: null, [CANDIDATE]: CAP, [ORDER]: null }, () => hybrid(db, tenant, NARROW));
      assert.deepEqual(await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, NARROW)), unset);
      assert.deepEqual(head.get('narrow bounded'), unset);
    });

    test('version scope all or range: the switch is not read, the pg_stats path runs', async () => {
      const current = await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, BROAD));
      for (const scope of ['{"mode":"all"}', '{"mode":"range","from":"2000-01-01","to":"2100-12-31"}']) {
        const extra = `, p_version_scope => '${scope}'::jsonb`;
        const pg = await withSettings(db, bounded(null), () => hybrid(db, tenant, BROAD, extra));
        assert.deepEqual(await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, BROAD, extra)), pg, scope);
        assert.notDeepEqual(pg, current, `${scope}: the switch would have changed the result`);
      }
      const all = await withSettings(db, { [GATHER]: null, [CANDIDATE]: CAP, [ORDER]: null }, () =>
        hybrid(db, tenant, [Y], `, p_version_scope => '{"mode":"all"}'::jsonb`),
      );
      assert.ok(all.some((r) => r.id >= chunkId(5001)), 'the superseded rows are reachable under mode all');
    });

    test('fallback: statistics building, emptied or unreadable keep the pg_stats order; never an error', async () => {
      const want = head.get('broad bounded')!;
      try {
        await db.query("UPDATE public.rag_lexical_stats_state SET status = 'building' WHERE tenant_key = $1", [tenant]);
        assert.deepEqual(await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, BROAD)), want, 'building');
        await db.query("UPDATE public.rag_lexical_stats_state SET status = 'ready' WHERE tenant_key = $1", [tenant]);
        await db.query("DELETE FROM public.rag_lexical_df WHERE tenant_key = $1", [tenant]);
        await db.query("DELETE FROM public.rag_lexical_corpus WHERE tenant_key = $1", [tenant]);
        assert.deepEqual(await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, BROAD)), want, 'ready, corpus 0');
        await rebuildStats(db, tenant);
        assert.equal(yCount(await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, BROAD))), 40, 'rebuilt');
        await db.exec('ALTER TABLE public.rag_lexical_df RENAME TO rag_lexical_df_lgto');
        try {
          assert.deepEqual(await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, BROAD)), want, 'table missing');
        } finally {
          await db.exec('ALTER TABLE public.rag_lexical_df_lgto RENAME TO rag_lexical_df');
        }
      } finally {
        await db.query("UPDATE public.rag_lexical_stats_state SET status = 'ready' WHERE tenant_key = $1", [tenant]);
      }
    });

    test('helper: the caller tenant only, its live profiles and languages, stored df; no row without ready statistics', async () => {
      const rows = await helper(db, tenant, [...BROAD, ONLY_OTHER, Y], ['legacy'], null);
      assert.deepEqual(
        rows.map((r) => [r.term, Number(r.df), Number(r.n)]),
        [[X, 800, 1000], [Z, 60, 1000], [Y, 40, 1000], [ONLY_OTHER, 0, 1000]].sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
      );
      assert.deepEqual(await helper(db, tenant, BROAD, ['legacy'], ['en']), await helper(db, tenant, BROAD, ['legacy'], null));
      assert.deepEqual(await helper(db, tenant, BROAD, ['legacy'], ['de']), [], 'no chunk in the listed languages or und');
      assert.deepEqual(await helper(db, tenant, BROAD, ['no-such-profile'], null), []);
      assert.deepEqual(await helper(db, 'u:00000000-0000-4000-8000-00000000dead', BROAD, ['legacy'], null), [], 'tenant without statistics');
      if (mode === 'multi-tenant') {
        const b = await helper(db, other, [Y, ONLY_OTHER], ['legacy'], null);
        assert.deepEqual(b.map((r) => [r.term, Number(r.df)]), [[Y, 2000], [ONLY_OTHER, 2000]]);
      } else {
        const side = await helper(db, tenant, [Y, ONLY_OTHER], [SIDE], null);
        assert.deepEqual(side.map((r) => [r.term, Number(r.df)]), [[Y, 2000], [ONLY_OTHER, 2000]]);
      }
    });

    test('catalog: helper invoker, empty search_path, service_role only; hybrid_search_chunks keeps its config and the pg_stats block', async () => {
      const r = await db.query<{ config: string[] | null; definer: boolean; volatile: string; anon: boolean; auth: boolean; service: boolean }>(
        `SELECT p.proconfig AS config, p.prosecdef AS definer, p.provolatile AS volatile,
           has_function_privilege('anon', p.oid, 'EXECUTE') AS anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth,
           has_function_privilege('service_role', p.oid, 'EXECUTE') AS service
         FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_lexical_gather_term_order'`,
      );
      assert.equal(r.rows.length, 1);
      const row = r.rows[0]!;
      assert.deepEqual(row.config, ['search_path=""']);
      assert.equal(row.definer, false);
      assert.equal(row.volatile, 's');
      assert.deepEqual([row.anon, row.auth, row.service], [false, false, true]);
      const fn = await db.query<{ src: string; config: string[] | null; anon: boolean; service: boolean }>(
        `SELECT p.prosrc AS src, p.proconfig AS config, has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
           has_function_privilege('service_role', p.oid, 'EXECUTE') AS service
         FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'`,
      );
      assert.equal(fn.rows.length, 1);
      const src = fn.rows[0]!.src;
      for (const marker of ['lexical-gather-term-order', 'lexical-gather-bounded', 'rs-fallback:gather', 'dense-profile-scope']) {
        assert.ok(src.includes(marker), marker);
      }
      assert.ok(src.includes("pg_catalog.array_agg(o.term ORDER BY o.freq, o.term COLLATE \"C\")"), 'the pg_stats order block is kept');
      assert.ok(src.includes('v_gather_freqs[v_gather_i] * v_gather_reltuples'), 'the 1043 estimate is kept for the fallback');
      assert.ok((fn.rows[0]!.config ?? []).includes('statement_timeout=15s'));
      assert.deepEqual([fn.rows[0]!.anon, fn.rows[0]!.service], [false, true]);
    });

    test('settings check: tenant_df and pg_stats accepted, any other value refused (23514); the 1051 keys still accepted', async () => {
      for (const value of ['tenant_df', 'pg_stats']) await withRow(db, value, async () => undefined);
      await assert.rejects(
        db.query("INSERT INTO public.rag_runtime_settings (key, value) VALUES ('lexical_gather_term_order', 'x')"),
        (e: { code?: string }) => e.code === '23514',
      );
      for (const [key, value] of [['lexical_gather_limit', '50000'], ['bm25_first_pass_limit', '1'], ['dense_profile_scope', 'on']]) {
        await db.query('INSERT INTO public.rag_runtime_settings (key, value) VALUES ($1, $2)', [key, value]);
        await db.query('DELETE FROM public.rag_runtime_settings WHERE key = $1', [key]);
      }
    });

    test('re-run: applying 1059 (then 1063) again changes nothing', async () => {
      const before = await db.query<{ src: string }>(
        "SELECT p.prosrc AS src FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'",
      );
      const want = await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, BROAD));
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      await db.exec(fs.readFileSync(RESCORE, 'utf8'));
      const again = await db.query<{ src: string }>(
        "SELECT p.prosrc AS src FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'",
      );
      assert.equal(again.rows[0]!.src, before.rows[0]!.src);
      assert.deepEqual(await withSettings(db, bounded('tenant_df'), () => hybrid(db, tenant, BROAD)), want);
    });
  });
}
