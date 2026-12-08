import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

/**
 * 1044 (quick gather-limit-default): on hosted Supabase the postgres role cannot ALTER ROLE / ALTER FUNCTION ... SET rag.* (42501), so
 * the 1043 gather bound rag.lexical_gather_limit has no durable home. 1044 adds public.rag_runtime_settings (one key/value row per
 * setting, RLS on, no policy, service_role SELECT only) and both lexical legs read its lexical_gather_limit when the session setting is
 * unset or empty. Order: the session/role setting (any non-empty value, '0' included) > the table row > no bound. With neither the
 * result is the 1043 unset result. rag_bm25_search_chunks reads the bm25_first_pass_limit row the same way for rag.bm25_first_pass_limit
 * (1036), so the BM25 leg can take the gather bound without any session setting. Neutral generated tokens only (D-41).
 */
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const CHUNKS = 2000;
const WORDS = 300;
const RARE = 'wgdr';
const LOW = 'wgdl';
const MID = 'wgdm';
const COMMON = 'wgdc';
const BROAD = [RARE, MID, COMMON];
const NARROW = [RARE, LOW];
const LIMIT = 75;
const CAP = 500;
const H_TEST = 500;
const GATHER = 'rag.lexical_gather_limit';
const FIRST_PASS = 'rag.bm25_first_pass_limit';
const KEY = 'lexical_gather_limit';
const FP_KEY = 'bm25_first_pass_limit';
const GATHER_MARK = 'rs-fallback:gather';
const FP_MARK = 'rs-fallback:first-pass';

async function seed(db: PGlite, tenant: string): Promise<void> {
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [FIXTURE_USER_ID, 'fixture-user@example.invalid']);
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
     SELECT ('00000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'lgd-' || g || '.txt', 'neutral sample', '{}'::jsonb, $1::uuid,
       'general', 'en', 'chat_upload', 'ready', true, 1
     FROM generate_series(1, 20) AS g`,
    [FIXTURE_USER_ID],
  );
  await db.query(
    `WITH words AS (
       SELECT g, string_agg('wgd' || ((g * 7919 + i * 104729 + (i * i) % 613) % 30000)::text
         || CASE WHEN g % 20 <> 0 AND i % (5 + g % 23) = 0 THEN ' ${COMMON}' ELSE '' END
         || CASE WHEN g % 2 = 0 AND i % (20 + g % 17) = 0 THEN ' ${MID}' ELSE '' END
         || CASE WHEN g % 50 = 0 AND i % (30 + g % 7) = 0 THEN ' ${RARE}' ELSE '' END
         || CASE WHEN g % 33 = 0 AND i % (25 + g % 13) = 0 THEN ' ${LOW}' ELSE '' END, ' ' ORDER BY i) AS body
       FROM generate_series(1, ${CHUNKS}) AS g CROSS JOIN generate_series(1, ${WORDS}) AS i GROUP BY g
     )
     INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
       chunk_kind, status, is_current, provisional)
     SELECT ('00000000-0000-4000-9000-' || lpad(g::text, 12, '0'))::uuid,
       ('00000000-0000-4000-8000-' || lpad((1 + g % 20)::text, 12, '0'))::uuid, 'neutral chunk ' || g, '{}'::jsonb, g, body, 'en', 'general',
       'legacy', 'text', 'ready', true, false
     FROM words`,
  );
  await db.query('SELECT public.rag_lexstats_enable($1)', [tenant]);
  await db.query('SELECT public.rag_lexstats_rebuild($1)', [tenant]);
  await db.exec('VACUUM ANALYZE public.document_chunks');
  await db.exec('ANALYZE public.documents');
  await db.exec('SET random_page_cost = 1.1;');
}

interface LexRow {
  id: string;
  rank: number;
  score: number;
}

async function hybrid(db: PGlite, tenant: string, tokens: string[]): Promise<LexRow[]> {
  const rows = await db.query<LexRow>(
    `SELECT chunk_id::text AS id, rank, lexical_score AS score FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2,
       p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_dense_limit => 0, p_lexical_limit => ${LIMIT}) WHERE leg = 'lexical'
     ORDER BY rank`,
    [tenant, LEGACY, tokens],
  );
  return rows.rows;
}

async function bm25(db: PGlite, tenant: string, tokens: string[]): Promise<LexRow[]> {
  const rows = await db.query<LexRow>(
    `SELECT chunk_id::text AS id, rank, lexical_score AS score FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => $2,
       p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_lexical_limit => ${LIMIT}, p_k1 => 1.2, p_b => 0.75,
       p_candidate_limit => ${CAP}) ORDER BY rank`,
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

async function tableExists(db: PGlite): Promise<boolean> {
  const r = await db.query<{ ok: boolean }>(`SELECT to_regclass('public.rag_runtime_settings') IS NOT NULL AS ok`);
  return r.rows[0]!.ok;
}

/** Runs a call with the table row set to `value` (null: no row), removing the row afterwards. */
async function withRow<T>(db: PGlite, value: string | null, run: () => Promise<T>): Promise<T> {
  assert.ok(await tableExists(db), 'public.rag_runtime_settings exists');
  await db.query('DELETE FROM public.rag_runtime_settings WHERE key = $1', [KEY]);
  if (value !== null) await db.query('INSERT INTO public.rag_runtime_settings (key, value) VALUES ($1, $2)', [KEY, value]);
  try {
    return await run();
  } finally {
    await db.query('DELETE FROM public.rag_runtime_settings WHERE key = $1', [KEY]);
  }
}

/** Runs a call with the given table rows (key -> value), removing every one of them afterwards. */
async function withRows<T>(db: PGlite, rows: Record<string, string>, run: () => Promise<T>): Promise<T> {
  assert.ok(await tableExists(db), 'public.rag_runtime_settings exists');
  for (const [key, value] of Object.entries(rows)) {
    await db.query('DELETE FROM public.rag_runtime_settings WHERE key = $1', [key]);
    const stored = await db
      .query('INSERT INTO public.rag_runtime_settings (key, value) VALUES ($1, $2)', [key, value])
      .then(() => true, () => false);
    assert.ok(stored, `the table accepts ${key} = ${value}`);
  }
  try {
    return await run();
  } finally {
    for (const key of Object.keys(rows)) await db.query('DELETE FROM public.rag_runtime_settings WHERE key = $1', [key]);
  }
}

/** Heap rows fetched by index and bitmap scans of document_chunks during one call. */
async function fetchesDuring(db: PGlite, call: () => Promise<unknown>): Promise<number> {
  const read = async (): Promise<number> => {
    await db.query('SELECT pg_stat_force_next_flush()');
    const r = await db.query<{ n: string }>(`SELECT idx_tup_fetch::text AS n FROM pg_stat_user_tables WHERE relname = 'document_chunks'`);
    return Number(r.rows[0]?.n ?? 0);
  };
  const first = await read();
  await call();
  return (await read()) - first;
}

async function sigmaHits(db: PGlite, tenant: string, tokens: string[]): Promise<number> {
  const rows = await db.query<{ n: number }>(
    `SELECT COALESCE(sum((SELECT count(*) FROM public.document_chunks c WHERE c.tenant_key = $1 AND c.is_current
       AND c.status IN ('ready', 'variant') AND c.lexical_tsv @@ quote_literal(t.tok)::tsquery)), 0)::int AS n
     FROM (SELECT DISTINCT u AS tok FROM unnest($2::text[]) AS u) AS t`,
    [tenant, tokens],
  );
  return rows.rows[0]!.n;
}

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`1044 gather-limit default from rag_runtime_settings (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      await seed(db, tenant);
    });

    after(async () => {
      await db?.close();
    });

    test('the fixture is non-vacuous: the broad question overflows the test budget, the narrow one fits', async () => {
      assert.ok((await sigmaHits(db, tenant, BROAD)) >= 3 * H_TEST);
      const narrow = await sigmaHits(db, tenant, NARROW);
      assert.ok(narrow > LIMIT && narrow <= H_TEST, `narrow ${narrow}`);
    });

    const legs: { name: string; base: Record<string, string>; call: (tokens: string[]) => Promise<LexRow[]> }[] = [
      { name: 'hybrid_search_chunks', base: {}, call: (tokens) => hybrid(db, tenant, tokens) },
      { name: 'rag_bm25_search_chunks', base: { [FIRST_PASS]: '1' }, call: (tokens) => bm25(db, tenant, tokens) },
    ];

    for (const leg of legs) {
      describe(leg.name, () => {
        test('no row and no session setting: the 1043 unset result', async () => {
          for (const tokens of [BROAD, NARROW]) {
            const unset = await withSettings(db, leg.base, () => leg.call(tokens));
            assert.deepEqual(await withRow(db, null, () => withSettings(db, leg.base, () => leg.call(tokens))), unset);
          }
        });

        test('a table row bounds the gather exactly as the same session setting does', async () => {
          const viaGuc = await withSettings(db, { ...leg.base, [GATHER]: String(H_TEST) }, () => leg.call(BROAD));
          const viaRow = await withRow(db, String(H_TEST), () => withSettings(db, leg.base, () => leg.call(BROAD)));
          assert.deepEqual(viaRow, viaGuc);
          const unsetFetch = await withSettings(db, leg.base, () => fetchesDuring(db, () => leg.call(BROAD)));
          const rowFetch = await withRow(db, String(H_TEST), () => withSettings(db, leg.base, () => fetchesDuring(db, () => leg.call(BROAD))));
          assert.ok(rowFetch <= unsetFetch / 2, `row-bounded heap rows ${rowFetch} not below half of ${unsetFetch}`);
          const narrow = await withSettings(db, leg.base, () => leg.call(NARROW));
          assert.deepEqual(await withRow(db, String(H_TEST), () => withSettings(db, leg.base, () => leg.call(NARROW))), narrow, 'identity under H');
        });

        test('the session setting wins over the row: 0 turns the bound off, a value replaces the row', async () => {
          const unset = await withSettings(db, leg.base, () => leg.call(BROAD));
          const unsetFetch = await withSettings(db, leg.base, () => fetchesDuring(db, () => leg.call(BROAD)));
          await withRow(db, String(H_TEST), async () => {
            assert.deepEqual(await withSettings(db, { ...leg.base, [GATHER]: '0' }, () => leg.call(BROAD)), unset, "session '0'");
            assert.deepEqual(await withSettings(db, { ...leg.base, [GATHER]: '1000000' }, () => leg.call(BROAD)), unset, 'session 1000000');
            const gucFetch = await withSettings(db, { ...leg.base, [GATHER]: '0' }, () => fetchesDuring(db, () => leg.call(BROAD)));
            assert.ok(gucFetch > unsetFetch / 2, `session '0' left the gather bounded (${gucFetch} vs ${unsetFetch})`);
          });
        });

        test('an empty session setting (set, then RESET in the session) falls back to the row', async () => {
          const viaGuc = await withSettings(db, { ...leg.base, [GATHER]: String(H_TEST) }, () => leg.call(BROAD));
          await db.query('SELECT set_config($1, $2, false)', [GATHER, '']);
          try {
            assert.deepEqual(await withRow(db, String(H_TEST), () => withSettings(db, leg.base, () => leg.call(BROAD))), viaGuc);
          } finally {
            await db.exec(`RESET ${GATHER}`);
          }
        });

        test('as service_role the row is read', async () => {
          const viaGuc = await withSettings(db, { ...leg.base, [GATHER]: String(H_TEST) }, () => leg.call(BROAD));
          const got = await withRow(db, String(H_TEST), async () => {
            await db.exec('SET ROLE service_role');
            try {
              return await withSettings(db, leg.base, () => leg.call(BROAD));
            } finally {
              await db.exec('RESET ROLE');
            }
          });
          assert.deepEqual(got, viaGuc);
        });
      });
    }

    describe('rag_bm25_search_chunks first-pass default (bm25_first_pass_limit row)', () => {
      const call = (tokens: string[]) => bm25(db, tenant, tokens);

      test('no row and no session setting: the unbounded first pass (1026 result)', async () => {
        for (const tokens of [BROAD, NARROW]) {
          const unset = await call(tokens);
          assert.deepEqual(await withRows(db, {}, () => call(tokens)), unset);
        }
      });

      test('a first-pass row bounds the first pass exactly as the same session setting does', async () => {
        for (const tokens of [BROAD, NARROW]) {
          const viaGuc = await withSettings(db, { [FIRST_PASS]: '1' }, () => call(tokens));
          assert.deepEqual(await withRows(db, { [FP_KEY]: '1' }, () => call(tokens)), viaGuc);
        }
      });

      test('the session setting wins over the first-pass row: 0 is the unbounded first pass', async () => {
        const unbounded = await call(BROAD);
        const viaGuc = await withSettings(db, { [FIRST_PASS]: '5000' }, () => call(BROAD));
        await withRows(db, { [FP_KEY]: '1' }, async () => {
          assert.deepEqual(await withSettings(db, { [FIRST_PASS]: '0' }, () => call(BROAD)), unbounded, "session '0'");
          assert.deepEqual(await withSettings(db, { [FIRST_PASS]: '5000' }, () => call(BROAD)), viaGuc, 'session 5000');
        });
      });

      test('both rows: the gather row takes effect on the BM25 leg only with the first pass bounded', async () => {
        const viaGuc = await withSettings(db, { [FIRST_PASS]: '1', [GATHER]: String(H_TEST) }, () => call(BROAD));
        assert.deepEqual(await withRows(db, { [FP_KEY]: '1', [KEY]: String(H_TEST) }, () => call(BROAD)), viaGuc);
        const unbounded = await call(BROAD);
        assert.deepEqual(await withRows(db, { [KEY]: String(H_TEST) }, () => call(BROAD)), unbounded, 'gather row alone: first pass unbounded');
        const fpOnly = await withSettings(db, { [FIRST_PASS]: '1' }, () => call(BROAD));
        assert.notDeepEqual(viaGuc, fpOnly, 'the gather bound changes the BM25 result on this fixture (the probe has teeth)');
      });

      test('as service_role the first-pass row is read', async () => {
        const viaGuc = await withSettings(db, { [FIRST_PASS]: '1' }, () => call(BROAD));
        const got = await withRows(db, { [FP_KEY]: '1' }, async () => {
          await db.exec('SET ROLE service_role');
          try {
            return await call(BROAD);
          } finally {
            await db.exec('RESET ROLE');
          }
        });
        assert.deepEqual(got, viaGuc);
      });
    });

    test('table: RLS on, no policy; anon and authenticated have no privilege; service_role reads only', async () => {
      assert.ok(await tableExists(db), 'public.rag_runtime_settings exists');
      const rel = await db.query<{ rls: boolean; policies: number }>(
        `SELECT c.relrowsecurity AS rls, (SELECT count(*)::int FROM pg_policy p WHERE p.polrelid = c.oid) AS policies
         FROM pg_class c WHERE c.oid = 'public.rag_runtime_settings'::regclass`,
      );
      assert.deepEqual(rel.rows[0], { rls: true, policies: 0 });
      const privs = await db.query<{ role: string; priv: string; ok: boolean }>(
        `SELECT r.role, p.priv, has_table_privilege(r.role, 'public.rag_runtime_settings', p.priv) AS ok
         FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role)
         CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) AS p(priv)`,
      );
      for (const row of privs.rows) {
        assert.equal(row.ok, row.role === 'service_role' && row.priv === 'SELECT', `${row.role} ${row.priv}`);
      }
      for (const role of ['anon', 'authenticated']) {
        await db.exec(`SET ROLE ${role}`);
        try {
          await assert.rejects(db.query('SELECT * FROM public.rag_runtime_settings'), /permission denied/);
          await assert.rejects(db.query(`INSERT INTO public.rag_runtime_settings (key, value) VALUES ('${KEY}', '1')`), /permission denied/);
        } finally {
          await db.exec('RESET ROLE');
        }
      }
    });

    test('table: only known keys and positive integers of at most 7 digits are stored', async () => {
      assert.ok(await tableExists(db), 'public.rag_runtime_settings exists');
      for (const [key, value] of [[KEY, '0'], [KEY, ''], [KEY, 'on'], [KEY, '-5'], [KEY, '10000000'], ['other_key', '5'], [FP_KEY, '0'], [FP_KEY, ''], [FP_KEY, '1000000'], [FP_KEY, 'x1']]) {
        await assert.rejects(
          db.query('INSERT INTO public.rag_runtime_settings (key, value) VALUES ($1, $2)', [key, value]),
          /check constraint/,
          `${key}=${value}`,
        );
      }
      for (const [key, value] of [[KEY, '1000000'], [FP_KEY, '1'], [FP_KEY, '100000']]) {
        const stored = await db
          .query('INSERT INTO public.rag_runtime_settings (key, value) VALUES ($1, $2)', [key, value])
          .then(() => true, () => false);
        assert.ok(stored, `the table accepts ${key} = ${value}`);
        await db.query('DELETE FROM public.rag_runtime_settings WHERE key = $1', [key]);
      }
    });

    test('functions: invoker, empty search_path, the fallback marker, EXECUTE for service_role only', async () => {
      const r = await db.query<{ name: string; src: string; config: string[] | null; definer: boolean }>(
        `SELECT p.proname AS name, p.prosrc AS src, p.proconfig AS config, p.prosecdef AS definer FROM pg_proc p
         JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks')`,
      );
      assert.equal(r.rows.length, 2);
      for (const fn of r.rows) {
        assert.equal(fn.src.split(GATHER_MARK).length - 1, 1, `${fn.name} carries the gather fallback once`);
        const fp = fn.name === 'rag_bm25_search_chunks' ? 1 : 0;
        assert.equal(fn.src.split(FP_MARK).length - 1, fp, `${fn.name} first-pass fallback count`);
        assert.ok(fn.src.includes('lexical-gather-bounded'), `${fn.name} keeps the 1043 body`);
        assert.deepEqual(fn.config, ['search_path=""', 'statement_timeout=15s'], 'empty search_path; 1046 adds the search RPC timeout');
        assert.equal(fn.definer, false);
      }
      const ex = await db.query<{ name: string; role: string; ok: boolean }>(
        `SELECT p.proname AS name, r.role, has_function_privilege(r.role, p.oid, 'EXECUTE') AS ok
         FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace CROSS JOIN unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role)
         WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks')`,
      );
      assert.equal(ex.rows.length, 6);
      for (const row of ex.rows) assert.equal(row.ok, row.role === 'service_role', `${row.name} for ${row.role}`);
    });

    test('re-run: 1044 is idempotent, keeps the row, and restores the fallback after 1043 is re-run', async () => {
      const file = (name: string) => fs.readFileSync(path.join(process.cwd(), 'supabase', 'migrations', name), 'utf8');
      const marked = async () =>
        (await db.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
             AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks') AND (strpos(p.prosrc, 'rs-fallback:gather') > 0 OR strpos(p.prosrc, 'rs-fallback:first-pass') > 0)`,
        )).rows[0]!.n;
      await db.query('INSERT INTO public.rag_runtime_settings (key, value) VALUES ($1, $2)', [KEY, String(H_TEST)]);
      try {
        await db.exec(file('1044_lexical_gather_default.sql'));
        assert.equal(await marked(), 2);
        const row = await db.query<{ value: string }>('SELECT value FROM public.rag_runtime_settings WHERE key = $1', [KEY]);
        assert.equal(row.rows[0]?.value, String(H_TEST), 'the row survives a re-run');
        await db.exec(file('1043_lexical_gather_bounded.sql'));
        assert.equal(await marked(), 0, 're-running 1043 drops the fallback');
        await db.exec(file('1044_lexical_gather_default.sql'));
        assert.equal(await marked(), 2, 're-running 1044 after 1043 restores it');
      } finally {
        await db.query('DELETE FROM public.rag_runtime_settings WHERE key = $1', [KEY]);
      }
    });
  });
}
