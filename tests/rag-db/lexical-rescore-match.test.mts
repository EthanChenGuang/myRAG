import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, migrationFiles } from '../../eval/harness/migrations.mts';
import { searchRpcConfig } from '../helpers/search-rpc-timeout.ts';

/**
 * 1063 (plan 04-60, lexical-rescore-match): when a bounded lexical gather (1043) was truncated, both lexical legs rescore the top
 * min(H, 4 x cap) gathered rows over every query token. HEAD does that with tsvector_to_array(lexical_tsv) and `q.term = ANY (l.lx)` per
 * token; with the switch lexical_rescore_match = 'on' (session rag.lexical_rescore_match wins over the rag_runtime_settings row; no row is
 * off; any other value is off) it strips the tsvector once per row and probes each token with `l.sv @@ q.tsq`. Membership, the summed
 * addends and their order, the tie-break, the pool and the limit are unchanged, so rows, ranks and scores equal the switch off.
 *
 * Which branch ran is read with a probe: in a rolled-back transaction EXECUTE on pg_catalog.strip (ON probe) or
 * pg_catalog.tsvector_to_array (OFF probe) is revoked from PUBLIC and the call runs as service_role; SQLSTATE 42501 means that branch ran.
 *
 * Fixture with teeth (neutral generated tokens only): 12 tokens of falling frequency, so the gather reads the rare ones first and is cut
 * long before the common ones; the rescoring pool (min(H, 4 x cap) = 80) is larger than what it keeps (cap 20), so the rescoring order
 * decides which rows reach the exact scoring. One token is a prefix of another row's lexeme, rows carry weights A to D, one token is in no
 * row, many rows share one token set (ties broken by id), and the questions hold 3 and 13 tokens.
 */
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGS = ['bm25', 'hybrid'] as const;
type Leg = (typeof LEGS)[number];
const LEGACY = 'openai-3-small-1536';
const OTHER_USER = '00000000-0000-4000-8000-0000000000f7';
const GROUP = 'g:00000000-0000-4000-8000-000000106301';
const CHUNKS = 600;
const TOK = Array.from({ length: 12 }, (_, i) => `wrm${String.fromCharCode(97 + i)}`);
const ABSENT = 'wrmq';
const PREFIXED = 'wrmab';
const Q3 = [TOK[11]!, TOK[10]!, TOK[0]!];
const Q13 = [...TOK, ABSENT];
const LIMIT = 20;
const CAP = '20';
const H = '100';
const GATHER = 'rag.lexical_gather_limit';
const FIRST_PASS = 'rag.bm25_first_pass_limit';
const CANDIDATE = 'rag.lexical_candidate_limit';
const ORDER = 'rag.lexical_gather_term_order';
const SWITCH = 'rag.lexical_rescore_match';
const KEY = 'lexical_rescore_match';
const MIGRATION = 'supabase/migrations/1063_lexical_rescore_match.sql';
const FN: Record<Leg, string> = { bm25: 'rag_bm25_search_chunks', hybrid: 'hybrid_search_chunks' };

const docId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const LEAK_RESTRICTED = docId(9001);
const LEAK_SUPERSEDED = docId(9002);
const LEAK_OTHER = docId(9003);

async function seed(db: PGlite, mode: DeploymentMode, tenant: string, other: string): Promise<void> {
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4) ON CONFLICT (id) DO NOTHING', [
    FIXTURE_USER_ID,
    'fixture-user@example.invalid',
    OTHER_USER,
    'other-user@example.invalid',
  ]);
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
     SELECT ('00000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'lrm-' || g || '.txt', 'neutral sample', '{}'::jsonb, $1::uuid,
       'general', 'en', 'chat_upload', 'ready', true, 1
     FROM generate_series(1, 20) AS g`,
    [FIXTURE_USER_ID],
  );
  // Token i (0..11) is in about one row of i + 2; a row with n % 3 = 0 holds it twice. PREFIXED is a longer lexeme that starts with TOK[0].
  await db.query(
    `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
       chunk_kind, status, is_current, provisional)
     SELECT ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid,
       ('00000000-0000-4000-8000-' || lpad((1 + n % 20)::text, 12, '0'))::uuid, 'neutral chunk ' || n, '{}'::jsonb, n,
       'wrmf' || (n % 37) || ' wrmg' || (n % 11)
         || CASE WHEN n % 5 = 0 THEN ' ${PREFIXED}' ELSE '' END
         || COALESCE((SELECT string_agg(' ' || t.tok || CASE WHEN n % 3 = 0 THEN ' ' || t.tok ELSE '' END, '' ORDER BY t.i)
              FROM unnest($1::text[]) WITH ORDINALITY AS t(tok, i)
              WHERE n % (t.i + 1) = (t.i * 7) % (t.i + 1)), ''),
       'en', 'general', 'legacy', 'text', 'ready', true, false
     FROM generate_series(1, ${CHUNKS}) AS n`,
    [TOK],
  );
  // Weights A to D (setweight keeps positions; the trigger rebuilds lexical_tsv only when lexical_text changes).
  await db.exec(
    `UPDATE public.document_chunks SET lexical_tsv = setweight(lexical_tsv, (ARRAY['A', 'B', 'C', 'D'])[1 + chunk_index % 4]::"char")
     WHERE chunk_index BETWEEN 1 AND ${CHUNKS}`,
  );
  // Leak probes: dense in every token, so they would rank first if a filter were lost under truncation.
  const dense = Array.from({ length: 30 }, () => TOK.join(' ')).join(' ');
  const leaks: { id: string; user: string; current: boolean; groups: string[] }[] = [
    { id: LEAK_RESTRICTED, user: FIXTURE_USER_ID, current: true, groups: [GROUP] },
    { id: LEAK_SUPERSEDED, user: FIXTURE_USER_ID, current: false, groups: ['all'] },
  ];
  if (mode === 'multi-tenant') leaks.push({ id: LEAK_OTHER, user: OTHER_USER, current: true, groups: ['all'] });
  for (const [i, leak] of leaks.entries()) {
    await db.query(
      `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version,
         superseded_by, content_hash, access_groups)
       VALUES ($1::uuid, $2, 'neutral sample', '{}'::jsonb, $3::uuid, 'general', 'en', 'chat_upload', 'ready', $4, $5, $6::uuid, $7, $8::text[])`,
      [leak.id, `lrm-leak-${i}.txt`, leak.user, leak.current, leak.current ? 1 : 2, leak.current ? null : docId(1), `lrm-leak-${i}`, leak.groups],
    );
    await db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
         chunk_kind, status, is_current, provisional)
       VALUES ($1::uuid, $2::uuid, 'neutral leak chunk', '{}'::jsonb, 0, $3, 'en', 'general', 'legacy', 'text', 'ready', $4, false)`,
      [`00000000-0000-4000-9000-${String(9001 + i).padStart(12, '0')}`, leak.id, dense, leak.current],
    );
  }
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

async function search(db: PGlite, leg: Leg, tenant: string, tokens: string[], extra = ''): Promise<LexRow[]> {
  const sql =
    leg === 'bm25'
      ? `SELECT chunk_id::text AS id, rank, lexical_score AS score FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => $2,
           p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_lexical_limit => ${LIMIT}, p_candidate_limit => ${CAP}${extra})
         ORDER BY rank`
      : `SELECT chunk_id::text AS id, rank, lexical_score AS score FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2,
           p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_dense_limit => 0, p_lexical_limit => ${LIMIT}${extra})
         WHERE leg = 'lexical' ORDER BY rank`;
  return (await db.query<LexRow>(sql, [tenant, LEGACY, tokens])).rows;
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

async function withRow<T>(db: PGlite, value: string | null, run: () => Promise<T>): Promise<T> {
  await db.query('DELETE FROM public.rag_runtime_settings WHERE key = $1', [KEY]);
  if (value !== null) await db.query('INSERT INTO public.rag_runtime_settings (key, value) VALUES ($1, $2)', [KEY, value]);
  try {
    return await run();
  } finally {
    await db.query('DELETE FROM public.rag_runtime_settings WHERE key = $1', [KEY]);
  }
}

/** Truncated, complete and unbounded settings per leg (the switch itself is added by the caller). */
const truncated = (leg: Leg): Record<string, string | null> =>
  leg === 'bm25' ? { [FIRST_PASS]: '1', [GATHER]: H, [CANDIDATE]: null } : { [FIRST_PASS]: null, [GATHER]: H, [CANDIDATE]: CAP };
const complete = (leg: Leg): Record<string, string | null> => ({ ...truncated(leg), [GATHER]: '1000000' });
const unset = (leg: Leg): Record<string, string | null> => ({ ...truncated(leg), [GATHER]: null });

/** Runs `call` as service_role in a rolled-back transaction with EXECUTE on one branch's function revoked; true when that branch ran. */
async function ran(db: PGlite, branch: 'on' | 'off', call: () => Promise<unknown>): Promise<boolean> {
  const fn = branch === 'on' ? 'pg_catalog.strip(pg_catalog.tsvector)' : 'pg_catalog.tsvector_to_array(pg_catalog.tsvector)';
  await db.exec('BEGIN');
  try {
    await db.exec(`REVOKE EXECUTE ON FUNCTION ${fn} FROM PUBLIC`);
    await db.exec('SET LOCAL ROLE service_role');
    try {
      await call();
      return false;
    } catch (error) {
      if ((error as { code?: string }).code === '42501') return true;
      throw error;
    }
  } finally {
    await db.exec('ROLLBACK');
  }
}

async function branch(db: PGlite, call: () => Promise<unknown>): Promise<'on' | 'off' | 'none' | 'both'> {
  const on = await ran(db, 'on', call);
  const off = await ran(db, 'off', call);
  return on && off ? 'both' : on ? 'on' : off ? 'off' : 'none';
}

async function fnRow(db: PGlite, name: string): Promise<{ src: string; config: string[] | null; definer: boolean; volatile: string; md5: string }> {
  const r = await db.query<{ src: string; config: string[] | null; definer: boolean; volatile: string; md5: string }>(
    `SELECT p.prosrc AS src, p.proconfig AS config, p.prosecdef AS definer, p.provolatile AS volatile, md5(p.prosrc) AS md5
     FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = $1`,
    [name],
  );
  assert.equal(r.rows.length, 1, `exactly one ${name}`);
  return r.rows[0]!;
}

async function checkDef(db: PGlite): Promise<string> {
  const r = await db.query<{ def: string }>(
    "SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'rag_runtime_settings_known'",
  );
  return r.rows[0]?.def ?? '';
}

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), 'supabase', 'migrations', file), 'utf8');
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

function block(text: string, startLine: string, nextLine: string, endSuffix: string): string {
  const lines = text.split('\n');
  const i = lines.findIndex((l, k) => l === startLine && lines[k + 1]?.trimStart().startsWith(nextLine));
  assert.ok(i >= 0, `start of block ${startLine}`);
  const j = lines.findIndex((l, k) => k > i && l.endsWith(endSuffix));
  assert.ok(j > i, `end of block ${endSuffix}`);
  return lines.slice(i, j + 1).join('\n');
}

async function leakChunkIds(db: PGlite): Promise<Map<string, string>> {
  const rows = await db.query<{ id: string; doc: string }>(
    'SELECT id::text AS id, document_id::text AS doc FROM public.document_chunks WHERE document_id = ANY ($1::uuid[])',
    [[LEAK_RESTRICTED, LEAK_SUPERSEDED, LEAK_OTHER]],
  );
  return new Map(rows.rows.map((r) => [r.doc, r.id]));
}

interface Case {
  name: string;
  leg: Leg;
  tokens: string[];
  settings: Record<string, string | null>;
  extra: string;
  truncated: boolean;
}

function cases(legs: readonly Leg[]): Case[] {
  const out: Case[] = [];
  for (const leg of legs) {
    for (const [qname, tokens] of [['q3', Q3], ['q13', Q13]] as const) {
      out.push({ name: `${leg} ${qname} truncated`, leg, tokens, settings: truncated(leg), extra: '', truncated: true });
      out.push({ name: `${leg} ${qname} complete`, leg, tokens, settings: complete(leg), extra: '', truncated: false });
      out.push({ name: `${leg} ${qname} unset`, leg, tokens, settings: unset(leg), extra: '', truncated: false });
    }
    out.push({ name: `${leg} q13 restricted`, leg, tokens: Q13, settings: truncated(leg), extra: `, p_access_keys => ARRAY['all']`, truncated: true });
  }
  return out;
}

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';
  const other = mode === 'multi-tenant' ? `u:${OTHER_USER}` : tenant;
  const all = cases(LEGS);

  describe(`1063 rescoring match switch (${mode})`, () => {
    let db: PGlite;
    const head = new Map<string, LexRow[]>();
    const call = (c: Case) => () => search(db, c.leg, tenant, c.tokens, c.extra);

    before(async () => {
      // Every migration but 1063: the HEAD reference, captured on the same data before 1063 is applied.
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false })).db;
      await applyMigrationFiles(db, migrationFiles(mode).filter((f) => f !== MIGRATION));
      await seed(db, mode, tenant, other);
      for (const c of all) head.set(c.name, await withSettings(db, c.settings, call(c)));
      // RED precondition: before 1063 a truncated call runs tsvector_to_array and a complete-gather call does not.
      for (const c of all) {
        const b = await withSettings(db, { ...c.settings, [SWITCH]: 'on' }, () => branch(db, call(c)));
        assert.equal(b, c.truncated ? 'off' : 'none', `HEAD probe ${c.name}`);
      }
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
    });

    after(async () => {
      await db?.close();
    });

    test('the fixture is non-vacuous: truncated calls return the limit and differ from the complete gather', async () => {
      for (const c of all.filter((x) => x.truncated)) {
        assert.equal(head.get(c.name)!.length, LIMIT, c.name);
      }
      for (const leg of LEGS) {
        assert.notDeepEqual(head.get(`${leg} q13 truncated`), head.get(`${leg} q13 complete`), `${leg}: the truncation changes the result`);
      }
      const prefix = await db.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM public.document_chunks WHERE lexical_tsv @@ quote_literal($1)::tsquery AND NOT lexical_tsv @@ quote_literal($2)::tsquery',
        [PREFIXED, TOK[0]],
      );
      assert.ok(prefix.rows[0]!.n > 0, 'rows hold the longer lexeme without the token');
      const weights = await db.query<{ w: string }>(
        `SELECT DISTINCT x.w FROM public.document_chunks c CROSS JOIN LATERAL unnest(c.lexical_tsv) AS u CROSS JOIN LATERAL unnest(u.weights) AS x(w)
         WHERE c.chunk_index BETWEEN 1 AND ${CHUNKS} ORDER BY 1`,
      );
      assert.deepEqual(weights.rows.map((r) => r.w), ['A', 'B', 'C', 'D']);
    });

    test('off: no row and no session value run the HEAD branch; rows, ranks and scores equal HEAD', async () => {
      for (const c of all) {
        assert.deepEqual(await withSettings(db, { ...c.settings, [SWITCH]: null }, call(c)), head.get(c.name), c.name);
        const b = await withSettings(db, { ...c.settings, [SWITCH]: null }, () => branch(db, call(c)));
        assert.equal(b, c.truncated ? 'off' : 'none', `probe ${c.name}`);
      }
    });

    test('on: session on and row on run the strip branch on truncated calls; results equal off', async () => {
      for (const c of all.filter((x) => x.truncated)) {
        const want = head.get(c.name);
        assert.equal(await withSettings(db, { ...c.settings, [SWITCH]: 'on' }, () => branch(db, call(c))), 'on', `session ${c.name}`);
        assert.deepEqual(await withSettings(db, { ...c.settings, [SWITCH]: 'on' }, call(c)), want, `session ${c.name}`);
        await withRow(db, 'on', async () => {
          assert.equal(await withSettings(db, { ...c.settings, [SWITCH]: null }, () => branch(db, call(c))), 'on', `row ${c.name}`);
          assert.deepEqual(await withSettings(db, { ...c.settings, [SWITCH]: null }, call(c)), want, `row ${c.name}`);
        });
      }
    });

    test('session wins over the row; any other value is off', async () => {
      for (const c of all.filter((x) => x.truncated)) {
        const want = head.get(c.name);
        await withRow(db, 'on', async () => {
          assert.equal(await withSettings(db, { ...c.settings, [SWITCH]: 'off' }, () => branch(db, call(c))), 'off', `row on, session off ${c.name}`);
          assert.deepEqual(await withSettings(db, { ...c.settings, [SWITCH]: 'off' }, call(c)), want);
        });
        for (const value of ['x', 'ON', 'true']) {
          assert.equal(await withSettings(db, { ...c.settings, [SWITCH]: value }, () => branch(db, call(c))), 'off', `session '${value}' ${c.name}`);
        }
        await withRow(db, 'off', async () => {
          assert.equal(await withSettings(db, { ...c.settings, [SWITCH]: 'on' }, () => branch(db, call(c))), 'on', `row off, session on ${c.name}`);
        });
      }
      await withRow(db, 'on', async () => {
        for (const c of all.filter((x) => !x.truncated)) {
          assert.equal(await withSettings(db, c.settings, () => branch(db, call(c))), 'none', `row on ${c.name}`);
          assert.deepEqual(await withSettings(db, c.settings, call(c)), head.get(c.name), `row on ${c.name}`);
        }
      });
    });

    test('complete gather and bound unset: the switch is not read, neither branch runs, results equal HEAD', async () => {
      for (const c of all.filter((x) => !x.truncated)) {
        assert.equal(await withSettings(db, { ...c.settings, [SWITCH]: 'on' }, () => branch(db, call(c))), 'none', c.name);
        assert.deepEqual(await withSettings(db, { ...c.settings, [SWITCH]: 'on' }, call(c)), head.get(c.name), c.name);
      }
    });

    test('teeth: an ON predicate that matches every token changes at least one truncated result', async () => {
      for (const leg of LEGS) {
        const truncatedCases = all.filter((x) => x.truncated && x.leg === leg);
        const def = (await db.query<{ def: string }>(
          `SELECT pg_get_functiondef(p.oid) AS def FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND p.proname = $1`,
          [FN[leg]],
        )).rows[0]!.def;
        assert.ok(def.includes('l.sv @@ q.tsq'), `${leg}: ON predicate present`);
        // hybrid_search_chunks keeps an ON COMMIT DROP temp table per call, so the calls cannot share one rolled-back transaction: the
        // broken definition is installed and the original one put back afterwards (same text, grants and settings kept by REPLACE).
        await db.exec(def.split('l.sv @@ q.tsq').join('(l.sv @@ q.tsq OR true)'));
        try {
          let differs = 0;
          for (const c of truncatedCases) {
            const got = await withSettings(db, { ...c.settings, [SWITCH]: 'on' }, call(c));
            if (JSON.stringify(got) !== JSON.stringify(head.get(c.name))) differs += 1;
          }
          assert.ok(differs > 0, `${leg}: a broken ON predicate is caught`);
        } finally {
          await db.exec(def);
        }
        assert.ok(!(await fnRow(db, FN[leg])).src.includes('OR true'), `${leg}: original definition restored`);
      }
    });

    test('settings check: on and off accepted, ON and x refused (23514); the four earlier keys still accepted', async () => {
      for (const value of ['on', 'off']) await withRow(db, value, async () => undefined);
      for (const value of ['ON', 'x']) {
        await assert.rejects(
          db.query('INSERT INTO public.rag_runtime_settings (key, value) VALUES ($1, $2)', [KEY, value]),
          (e: { code?: string }) => e.code === '23514',
          value,
        );
      }
      for (const [key, value] of [['lexical_gather_limit', '50000'], ['bm25_first_pass_limit', '1'], ['dense_profile_scope', 'on'], ['lexical_gather_term_order', 'tenant_df']]) {
        await db.exec('BEGIN');
        try {
          await db.query('INSERT INTO public.rag_runtime_settings (key, value) VALUES ($1, $2)', [key, value]);
        } finally {
          await db.exec('ROLLBACK');
        }
      }
    });

    test('catalog: marker, guarded read after the gather, 1036 texts kept, invoker, volatile, config, service_role only', async () => {
      for (const leg of LEGS) {
        const fn = await fnRow(db, FN[leg]);
        assert.ok(fn.src.includes('lexical-rescore-match'), `${leg} marker`);
        assert.ok(fn.src.includes('  v_rescore_match boolean := false;\n'), `${leg} declaration`);
        assert.match(
          fn.src,
          /set_config\('max_parallel_workers_per_gather', v_gather_parallel, true\);\n\s+IF v_gather_truncated THEN\n\s+v_rescore_match := COALESCE\(COALESCE\(NULLIF\(pg_catalog\.current_setting\('rag\.lexical_rescore_match', true\), ''\), \(SELECT rs_1063\.value FROM public\.rag_runtime_settings rs_1063 WHERE rs_1063\.key = 'lexical_rescore_match'\)\) = 'on', false\); \/\* lexical-rescore-match \*\/\n\s+END IF;\n/,
          `${leg} guarded read`,
        );
        assert.equal(fn.src.split('current_setting(\'rag.lexical_rescore_match\'').length - 1, 1, `${leg}: read once`);
        assert.ok(fn.src.includes('pg_catalog.tsvector_to_array(c0.lexical_tsv) AS lx OFFSET 0'), `${leg}: the HEAD text stays in the ELSE branch`);
        assert.deepEqual(fn.config, searchRpcConfig(FN[leg]));
        assert.equal(fn.definer, false);
        assert.equal(fn.volatile, 'v');
      }
      {
        // 1048 adds the halfvec branch in front of the lexical-hit similarity; the pins compare the float4 statements (as the 1043 suite).
        const src = (await fnRow(db, FN.bm25)).src.replace(/CASE WHEN v_halfvec THEN '[^']*'\s+WHEN /g, 'CASE WHEN ');
        const text = read('1036_bm25_first_pass_bounded.sql');
        assert.ok(norm(src).includes(norm(block(text, '  IF v_pre_cap IS NULL THEN', 'v_pass1 :=', '  END IF;'))), 'the 1036 first-pass block');
        assert.ok(norm(src).includes(norm(block(text, '  RETURN QUERY EXECUTE', "'WITH q AS MATERIALIZED", 'v_anchor_keys, v_pre_cap;'))), 'the 1036 final statement');
      }
      {
        const src = (await fnRow(db, FN.hybrid)).src.replace(/CASE WHEN v_halfvec THEN '[^']*'\s+WHEN /g, 'CASE WHEN ');
        const pinned = block(read('1035_lexical_leg_bounded_rank.sql'), '    RETURN QUERY EXECUTE', "'WITH hits AS MATERIALIZED (SELECT c.id AS hid, ts_rank_cd", 'v_lex_terms, v_lex_cap;');
        assert.ok(norm(src).includes(norm(pinned)), 'the 1035 lexical statement');
        for (const marker of ['lexical-gather-term-order', 'lexical-gather-bounded', 'rs-fallback:gather', 'dense-profile-scope']) {
          assert.ok(src.includes(marker), `hybrid keeps ${marker}`);
        }
        assert.equal(src.split('  v_gather_parallel text;\n').length - 1, 1, 'the 1059 declaration anchor stays once');
      }
      const r = await db.query<{ name: string; role: string; ok: boolean }>(
        `SELECT p.proname AS name, r.role, has_function_privilege(r.role, p.oid, 'EXECUTE') AS ok
         FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace CROSS JOIN unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role)
         WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks')`,
      );
      assert.equal(r.rows.length, 6);
      for (const row of r.rows) assert.equal(row.ok, row.role === 'service_role', `${row.name} for ${row.role}`);
    });

    test('re-run: applying 1063 again changes nothing', async () => {
      const before = await Promise.all(Object.values(FN).map((n) => fnRow(db, n)));
      const check = await checkDef(db);
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      const again = await Promise.all(Object.values(FN).map((n) => fnRow(db, n)));
      assert.deepEqual(again.map((f) => f.md5), before.map((f) => f.md5));
      assert.equal(await checkDef(db), check);
      for (const c of all.filter((x) => x.truncated)) {
        assert.deepEqual(await withSettings(db, { ...c.settings, [SWITCH]: 'on' }, call(c)), head.get(c.name), c.name);
      }
    });

    test('no leak with the switch on under truncation: restricted group, superseded version, other tenant', async () => {
      const leaks = await leakChunkIds(db);
      const has = (rows: LexRow[], doc: string) => leaks.has(doc) && rows.some((r) => r.id === leaks.get(doc));
      for (const leg of LEGS) {
        const settings = { ...truncated(leg), [SWITCH]: 'on' };
        const open = await withSettings(db, settings, () => search(db, leg, tenant, Q13));
        const restricted = await withSettings(db, settings, () => search(db, leg, tenant, Q13, `, p_access_keys => ARRAY['all']`));
        assert.ok(has(open, LEAK_RESTRICTED), `${leg}: the restricted probe ranks in an unrestricted call (the probe has teeth)`);
        assert.ok(!has(restricted, LEAK_RESTRICTED), `${leg}: restricted document left out`);
        for (const rows of [open, restricted]) {
          assert.ok(!has(rows, LEAK_SUPERSEDED), `${leg}: superseded version left out`);
          assert.ok(!has(rows, LEAK_OTHER), `${leg}: other tenant left out`);
        }
      }
    });

    test('term order: with the caller statistics ready, tenant_df and unset give on equal off on both legs', async () => {
      for (const leg of LEGS) {
        for (const order of ['tenant_df', null]) {
          for (const tokens of [Q3, Q13]) {
            const settings = { ...truncated(leg), [ORDER]: order };
            const off = await withSettings(db, { ...settings, [SWITCH]: 'off' }, () => search(db, leg, tenant, tokens));
            assert.equal(off.length, LIMIT);
            assert.deepEqual(await withSettings(db, { ...settings, [SWITCH]: 'on' }, () => search(db, leg, tenant, tokens)), off, `${leg} ${order}`);
            assert.equal(await withSettings(db, { ...settings, [SWITCH]: 'on' }, () => branch(db, () => search(db, leg, tenant, tokens))), 'on');
          }
        }
      }
    });

    test('version scope all and range with superseded rows: on equals off on both legs', async () => {
      const leaks = await leakChunkIds(db);
      let reached = 0;
      for (const leg of LEGS) {
        for (const scope of ['{"mode":"all"}', '{"mode":"range","from":"2000-01-01","to":"2100-12-31"}']) {
          const extra = `, p_version_scope => '${scope}'::jsonb`;
          const off = await withSettings(db, { ...truncated(leg), [SWITCH]: 'off' }, () => search(db, leg, tenant, Q13, extra));
          if (off.some((r) => r.id === leaks.get(LEAK_SUPERSEDED))) reached += 1;
          assert.deepEqual(await withSettings(db, { ...truncated(leg), [SWITCH]: 'on' }, () => search(db, leg, tenant, Q13, extra)), off, `${leg} ${scope}`);
        }
      }
      assert.ok(reached > 0, 'the superseded rows are reachable under a non-current scope');
    });

    const md5s = async () => Promise.all(Object.values(FN).map(async (n) => (await fnRow(db, n)).md5));
    const markers = async () => {
      for (const n of Object.values(FN)) assert.ok((await fnRow(db, n)).src.includes('lexical-rescore-match'), `${n} marker`);
      assert.ok((await fnRow(db, FN.hybrid)).src.includes('lexical-gather-term-order'), 'hybrid 1059 marker');
    };
    const rowAccepted = async (): Promise<boolean> => {
      try {
        await withRow(db, 'on', async () => undefined);
        return true;
      } catch (e) {
        assert.equal((e as { code?: string }).code, '23514');
        await db.exec('ROLLBACK').catch(() => undefined);
        return false;
      }
    };
    const identity = async (label: string) => {
      for (const c of all.filter((x) => x.truncated && x.extra === '')) {
        assert.deepEqual(await withSettings(db, { ...c.settings, [SWITCH]: 'on' }, call(c)), head.get(c.name), `${label}: on ${c.name}`);
        assert.deepEqual(await withSettings(db, { ...c.settings, [SWITCH]: 'off' }, call(c)), head.get(c.name), `${label}: off ${c.name}`);
      }
    };

    test('re-run 1044 then 1063: 1044 keeps both bodies and drops the key; 1063 restores the five-key check', async () => {
      const before = await md5s();
      await db.exec(read('1044_lexical_gather_default.sql'));
      assert.deepEqual(await md5s(), before, 'prosrc unchanged by 1044');
      await markers();
      assert.equal(await rowAccepted(), false, 'two-key check refuses the row');
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      assert.deepEqual(await md5s(), before);
      assert.equal(await rowAccepted(), true, 'five-key check accepts the row');
      await identity('1044, 1063');
    });

    test('re-run 1051, 1052, 1059 then 1063: bodies and markers kept, five-key check restored', async () => {
      const before = await md5s();
      for (const f of ['1051_dense_profile_scope.sql', '1052_halfvec_profile_scope.sql', '1059_lexical_gather_term_order.sql']) await db.exec(read(f));
      assert.deepEqual(await md5s(), before, 'prosrc unchanged by 1051, 1052, 1059');
      await markers();
      assert.equal(await rowAccepted(), false, 'four-key check refuses the row');
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      assert.deepEqual(await md5s(), before);
      assert.equal(await rowAccepted(), true);
      await identity('1051, 1052, 1059, 1063');
    });

    test('with the row present, re-running 1044, 1051 or 1059 stops with 23514 and changes nothing', async () => {
      const before = await md5s();
      const check = await checkDef(db);
      await withRow(db, 'on', async () => {
        for (const f of ['1044_lexical_gather_default.sql', '1051_dense_profile_scope.sql', '1059_lexical_gather_term_order.sql']) {
          await assert.rejects(db.exec(read(f)), (e: { code?: string }) => e.code === '23514', f);
          await db.exec('ROLLBACK').catch(() => undefined);
          assert.deepEqual(await md5s(), before, f);
          assert.equal(await checkDef(db), check, f);
        }
      });
    });

    test('precheck: without the 1059 body, 1063 stops with 55000 and changes nothing; 1048, 1051, 1052, 1059, 1063 restore it', async () => {
      const patched = await md5s();
      for (const f of ['1048_halfvec_search.sql', '1051_dense_profile_scope.sql', '1052_halfvec_profile_scope.sql']) await db.exec(read(f));
      const bare = await md5s();
      for (const n of Object.values(FN)) assert.ok(!(await fnRow(db, n)).src.includes('lexical-rescore-match'), `${n} reset by 1048`);
      assert.ok(!(await fnRow(db, FN.hybrid)).src.includes('lexical-gather-term-order'));
      const check = await checkDef(db);
      await assert.rejects(db.exec(fs.readFileSync(MIGRATION, 'utf8')), (e: { code?: string }) => e.code === '55000');
      await db.exec('ROLLBACK').catch(() => undefined);
      assert.deepEqual(await md5s(), bare, 'a stopped run leaves both functions as they were');
      assert.equal(await checkDef(db), check);
      await db.exec(read('1059_lexical_gather_term_order.sql'));
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      await markers();
      assert.deepEqual(await md5s(), patched, 'the chain rebuilds the same bodies');
      assert.equal(await rowAccepted(), true);
      await identity('1048, 1051, 1052, 1059, 1063');
    });
  });
}
