import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { searchRpcConfig } from '../helpers/search-rpc-timeout.ts';

/**
 * 1043 (plan 04-53, lexical-gather-bounded): the 1035 and 1036 caps bound the ranking, not the gather, so a broad question visits the
 * heap once per (term, row) match. With the session setting rag.lexical_gather_limit (H) both lexical legs gather the matches term by
 * term, rarest first, at most H hits in total, and rescore the top min(H, 4 x cap) rows over every term when a term was cut. Unset it is
 * the 1035 / 1036 query text; whenever the sum of the per-term filtered matches is at most H the rows, ranks and scores are those of the
 * setting unset. PGlite builds every bitmap exactly, so the bound is measured on heap rows fetched and GIN entries read, not on TOAST.
 * Neutral generated tokens only (D-41).
 */
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const OTHER_USER = '00000000-0000-4000-8000-0000000000f7';
const GROUP = 'g:00000000-0000-4000-8000-000000095301';
const CHUNKS = 3000;
const WORDS = 600;
/** In every 50th chunk (2%). */
const RARE = 'wgbr';
/** In every 33rd chunk, a second low-frequency marker for the narrow question. */
const LOW = 'wgbl';
/** In every other chunk (50%). */
const MID = 'wgbm';
/** In 19 of 20 chunks (95%). */
const COMMON = 'wgbc';
const BROAD = [RARE, MID, COMMON];
const NARROW = [RARE, LOW];
const LIMIT = 75;
const CAP = 500;
const H_TEST = 500;
const M = Math.min(H_TEST, 4 * CAP);
const K1 = 1.2;
const B = 0.75;
const GATHER = 'rag.lexical_gather_limit';
const FIRST_PASS = 'rag.bm25_first_pass_limit';
const CANDIDATE = 'rag.lexical_candidate_limit';

const docId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const LEAK_RESTRICTED = docId(9001);
const LEAK_SUPERSEDED = docId(9002);
const LEAK_OTHER = docId(9003);

async function seed(db: PGlite, mode: DeploymentMode, tenant: string): Promise<void> {
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4) ON CONFLICT (id) DO NOTHING', [
    FIXTURE_USER_ID,
    'fixture-user@example.invalid',
    OTHER_USER,
    'other-user@example.invalid',
  ]);
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
     SELECT ('00000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'lgb-' || g || '.txt', 'neutral sample', '{}'::jsonb, $1::uuid,
       'general', 'en', 'chat_upload', 'ready', true, 1
     FROM generate_series(1, 30) AS g`,
    [FIXTURE_USER_ID],
  );
  // Long chunks of a wide generated vocabulary (lexical_tsv out of line); the markers repeat a chunk-dependent number of times.
  await db.query(
    `WITH words AS (
       SELECT g, string_agg('wgb' || ((g * 7919 + i * 104729 + (i * i) % 613) % 40000)::text
         || CASE WHEN g % 20 <> 0 AND i % (5 + g % 23) = 0 THEN ' ${COMMON}' ELSE '' END
         || CASE WHEN g % 2 = 0 AND i % (20 + g % 17) = 0 THEN ' ${MID}' ELSE '' END
         || CASE WHEN g % 50 = 0 AND i % (50 + g % 7) = 0 THEN ' ${RARE}' ELSE '' END
         || CASE WHEN g % 33 = 0 AND i % (40 + g % 13) = 0 THEN ' ${LOW}' ELSE '' END, ' ' ORDER BY i) AS body
       FROM generate_series(1, ${CHUNKS}) AS g CROSS JOIN generate_series(1, ${WORDS}) AS i GROUP BY g
     )
     INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
       chunk_kind, status, is_current, provisional)
     SELECT ('00000000-0000-4000-9000-' || lpad(g::text, 12, '0'))::uuid,
       ('00000000-0000-4000-8000-' || lpad((1 + g % 30)::text, 12, '0'))::uuid, 'neutral chunk ' || g, '{}'::jsonb, g, body, 'en', 'general',
       'legacy', 'text', 'ready', true, false
     FROM words`,
  );
  // Leak probes: dense in every marker, so they would rank first if a filter were lost under truncation.
  const dense = Array.from({ length: 200 }, () => `${RARE} ${LOW} ${MID} ${COMMON}`).join(' ');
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
      [leak.id, `lgb-leak-${i}.txt`, leak.user, leak.current, leak.current ? 1 : 2, leak.current ? null : docId(1), `leak-${i}`, leak.groups],
    );
    await db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
         chunk_kind, status, is_current, provisional)
       VALUES ($1::uuid, $2::uuid, 'neutral leak chunk', '{}'::jsonb, 0, $3, 'en', 'general', 'legacy', 'text', 'ready', $4, false)`,
      [`00000000-0000-4000-9000-${String(9001 + i).padStart(12, '0')}`, leak.id, dense, leak.current],
    );
  }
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

async function hybrid(db: PGlite, tenant: string, tokens: string[], extra = ''): Promise<LexRow[]> {
  const rows = await db.query<LexRow>(
    `SELECT chunk_id::text AS id, rank, lexical_score AS score FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2,
       p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_dense_limit => 0, p_lexical_limit => ${LIMIT}${extra}) WHERE leg = 'lexical'
     ORDER BY rank`,
    [tenant, LEGACY, tokens],
  );
  return rows.rows;
}

async function bm25(db: PGlite, tenant: string, tokens: string[], extra = ''): Promise<LexRow[]> {
  const rows = await db.query<LexRow>(
    `SELECT chunk_id::text AS id, rank, lexical_score AS score FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => $2,
       p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_lexical_limit => ${LIMIT}, p_k1 => ${K1}, p_b => ${B},
       p_candidate_limit => ${CAP}${extra}) ORDER BY rank`,
    [tenant, LEGACY, tokens],
  );
  return rows.rows;
}

/** Runs a call with the given session settings (null: RESET), restoring every one of them afterwards. */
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

/** Sum over the distinct tokens of the rows passing the unrestricted lexical filter of this fixture that match that token. */
async function sigmaHits(db: PGlite, tenant: string, tokens: string[]): Promise<number> {
  const rows = await db.query<{ n: number }>(
    `SELECT COALESCE(sum((SELECT count(*) FROM public.document_chunks c WHERE c.tenant_key = $1 AND c.is_current
       AND c.status IN ('ready', 'variant') AND c.lexical_tsv @@ quote_literal(t.tok)::tsquery)), 0)::int AS n
     FROM (SELECT DISTINCT u AS tok FROM unnest($2::text[]) AS u) AS t`,
    [tenant, tokens],
  );
  return rows.rows[0]!.n;
}

interface Io {
  fetch: number;
  seq: number;
  gin: number;
  toast: number;
}

/** Heap rows fetched by index and bitmap scans, sequential scans, GIN entries read and TOAST blocks of document_chunks during one call. */
async function ioDuring(db: PGlite, call: () => Promise<unknown>): Promise<Io> {
  const read = async (): Promise<Io> => {
    await db.query('SELECT pg_stat_force_next_flush()');
    const r = await db.query<{ fetch: string; seq: string; gin: string; toast: string }>(
      `SELECT t.idx_tup_fetch::text AS fetch, t.seq_scan::text AS seq,
         (SELECT i.idx_tup_read FROM pg_stat_user_indexes i WHERE i.indexrelname = 'idx_document_chunks_lexical_tsv')::text AS gin,
         (COALESCE(io.toast_blks_hit, 0) + COALESCE(io.toast_blks_read, 0))::text AS toast
       FROM pg_stat_user_tables t JOIN pg_statio_user_tables io ON io.relid = t.relid WHERE t.relname = 'document_chunks'`,
    );
    const row = r.rows[0]!;
    return { fetch: Number(row.fetch ?? 0), seq: Number(row.seq ?? 0), gin: Number(row.gin ?? 0), toast: Number(row.toast ?? 0) };
  };
  const first = await read();
  await call();
  const second = await read();
  return { fetch: second.fetch - first.fetch, seq: second.seq - first.seq, gin: second.gin - first.gin, toast: second.toast - first.toast };
}

/** Request statistics as rag_bm25_search_chunks reads them (legacy corpus of the tenant). */
const STATS = `
  st AS (SELECT sum(lc.chunk_count)::double precision AS n, sum(lc.total_len)::double precision / sum(lc.chunk_count) AS avgdl
         FROM public.rag_lexical_corpus lc WHERE lc.tenant_key = $1 AND lc.corpus = 'chunks' AND lc.chunking_profile_id = 'legacy'),
  q AS MATERIALIZED (SELECT t.tok, ln(1 + (st.n - x.df + 0.5) / (x.df + 0.5)) AS idf
         FROM (SELECT DISTINCT u AS tok FROM unnest($2::text[]) AS u) AS t CROSS JOIN st
         CROSS JOIN LATERAL (SELECT LEAST(GREATEST(COALESCE(sum(d.df), 0)::double precision, 1), st.n) AS df FROM public.rag_lexical_df d
           WHERE d.tenant_key = $1 AND d.corpus = 'chunks' AND d.lexeme = t.tok AND d.chunking_profile_id = 'legacy') AS x
         ORDER BY t.tok)`;

async function exactBm25(db: PGlite, tenant: string, tokens: string[], ids: string[]): Promise<Map<string, number>> {
  const rows = await db.query<{ id: string; score: number }>(
    `WITH ${STATS}
     SELECT c.id::text AS id, ((SELECT sum(q.idf * u.tf * (${K1} + 1) / (u.tf + ${K1} * (1 - ${B} + ${B} * u.dl / st.avgdl)))
       FROM (SELECT x.lexeme, cardinality(x.positions)::double precision AS tf, (sum(cardinality(x.positions)) OVER ())::double precision AS dl
             FROM unnest(c.lexical_tsv) AS x(lexeme, positions, weights)) u JOIN q ON q.tok = u.lexeme))::real AS score
     FROM public.document_chunks c CROSS JOIN st WHERE c.id = ANY ($3::uuid[])`,
    [tenant, tokens, ids],
  );
  return new Map(rows.rows.map((r) => [r.id, r.score]));
}

async function exactRankCd(db: PGlite, tokens: string[], ids: string[]): Promise<Map<string, number>> {
  const rows = await db.query<{ id: string; score: number }>(
    `SELECT c.id::text AS id, ts_rank_cd(c.lexical_tsv, public.rag_lexical_tsquery($1::text[]), 1)::real AS score
     FROM public.document_chunks c WHERE c.id = ANY ($2::uuid[])`,
    [tokens, ids],
  );
  return new Map(rows.rows.map((r) => [r.id, r.score]));
}

async function matching(db: PGlite, ids: string[], tokens: string[]): Promise<Set<string>> {
  const rows = await db.query<{ id: string }>(
    `SELECT id::text AS id FROM public.document_chunks WHERE id = ANY ($1::uuid[]) AND lexical_tsv @@ public.rag_lexical_tsquery($2::text[])`,
    [ids, tokens],
  );
  return new Set(rows.rows.map((r) => r.id));
}

async function leakChunkIds(db: PGlite): Promise<Map<string, string>> {
  const rows = await db.query<{ id: string; doc: string }>(
    'SELECT id::text AS id, document_id::text AS doc FROM public.document_chunks WHERE document_id = ANY ($1::uuid[])',
    [[LEAK_RESTRICTED, LEAK_SUPERSEDED, LEAK_OTHER]],
  );
  return new Map(rows.rows.map((r) => [r.doc, r.id]));
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

function migrationText(file: string): string {
  return fs.readFileSync(path.join(process.cwd(), 'supabase', 'migrations', file), 'utf8');
}

/** Lines of a file from the first line equal to `startLine` that is followed by `nextLine`, through the first line ending in `endSuffix`. */
function block(text: string, startLine: string, nextLine: string, endSuffix: string): string {
  const lines = text.split('\n');
  const i = lines.findIndex((l, k) => l === startLine && lines[k + 1]?.trimStart().startsWith(nextLine));
  assert.ok(i >= 0, `start of block ${startLine}`);
  const j = lines.findIndex((l, k) => k > i && l.endsWith(endSuffix));
  assert.ok(j > i, `end of block ${endSuffix}`);
  return lines.slice(i, j + 1).join('\n');
}

async function prosrc(db: PGlite, name: string): Promise<{ src: string; config: string[] | null; definer: boolean }> {
  const r = await db.query<{ src: string; config: string[] | null; definer: boolean }>(
    `SELECT p.prosrc AS src, p.proconfig AS config, p.prosecdef AS definer FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = $1`,
    [name],
  );
  assert.equal(r.rows.length, 1, `exactly one ${name}`);
  // 1048 (12-04) adds one branch in front of the lexical-hit similarity (the halfvec copy, taken only under p_dense_storage = 'halfvec');
  // the text pins compare the float4 statements, so that branch is taken out first.
  const row = r.rows[0]!;
  const src = row.src.replace(/CASE WHEN v_halfvec THEN '[^']*'\s+WHEN /g, 'CASE WHEN ');
  return { ...row, src };
}

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`1043 bounded lexical gather (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      await seed(db, mode, tenant);
    });

    after(async () => {
      await db?.close();
    });

    test('the fixture is non-vacuous', async () => {
      const toasted = await db.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM public.document_chunks WHERE tenant_key = $1 AND pg_column_size(lexical_tsv) > 2000',
        [tenant],
      );
      assert.ok(toasted.rows[0]!.n >= CHUNKS * 0.9, `lexical_tsv out of line (${toasted.rows[0]!.n})`);
      assert.ok((await sigmaHits(db, tenant, BROAD)) >= 8 * H_TEST, 'the broad question overflows the test budget');
      const narrow = await sigmaHits(db, tenant, NARROW);
      assert.ok(narrow > LIMIT && narrow <= H_TEST, `the narrow question stays within the budget (${narrow})`);
      await db.exec('SET ROLE service_role');
      try {
        const freqs = await db.query<{ elem: string; freq: number }>(
          `SELECT e.elem, e.freq FROM pg_stats s CROSS JOIN LATERAL ROWS FROM (unnest(s.most_common_elems::text::text[]), unnest(s.most_common_elem_freqs)) AS e(elem, freq)
           WHERE s.schemaname = 'public' AND s.tablename = 'document_chunks' AND s.attname = 'lexical_tsv' AND e.elem = ANY ($1::text[])`,
          [[MID, COMMON]],
        );
        const f = new Map(freqs.rows.map((r) => [r.elem, r.freq]));
        assert.ok((f.get(COMMON) ?? 0) > (f.get(MID) ?? 0) && (f.get(MID) ?? 0) > 0, 'pg_stats ranks COMMON above MID, readable by service_role');
      } finally {
        await db.exec('RESET ROLE');
      }
    });

    describe('hybrid_search_chunks', () => {
      test('default: unset, 0, empty, non-numeric, negative or 8 digits is the 1035 result; the uncapped path ignores the gather', async () => {
        for (const tokens of [BROAD, NARROW]) {
          const want = await hybrid(db, tenant, tokens);
          for (const value of ['0', '', 'on', '-5', '10000000']) {
            assert.deepEqual(await withSettings(db, { [GATHER]: value }, () => hybrid(db, tenant, tokens)), want, `setting '${value}'`);
          }
        }
        const uncapped = await withSettings(db, { [CANDIDATE]: '0' }, () => hybrid(db, tenant, BROAD));
        assert.deepEqual(await withSettings(db, { [CANDIDATE]: '0', [GATHER]: String(H_TEST) }, () => hybrid(db, tenant, BROAD)), uncapped);
      });

      test('identity: with the sum of per-term matches at most H the rows, ranks and scores are the unset ones', async () => {
        const narrow = await hybrid(db, tenant, NARROW);
        assert.deepEqual(await withSettings(db, { [GATHER]: String(H_TEST) }, () => hybrid(db, tenant, NARROW)), narrow);
        const broad = await hybrid(db, tenant, BROAD);
        assert.deepEqual(await withSettings(db, { [GATHER]: '1000000' }, () => hybrid(db, tenant, BROAD)), broad);
        const sigma = await sigmaHits(db, tenant, BROAD);
        assert.deepEqual(await withSettings(db, { [GATHER]: String(sigma) }, () => hybrid(db, tenant, BROAD)), broad, `H = sigma ${sigma}`);
      });

      test('bound: a truncated call fetches about H heap rows plus the rescored and ranked rows, no sequential scan, COMMON unread', async () => {
        const sigma = await sigmaHits(db, tenant, BROAD);
        const unset = await ioDuring(db, () => hybrid(db, tenant, BROAD));
        const gathered = await withSettings(db, { [GATHER]: String(H_TEST) }, () => ioDuring(db, () => hybrid(db, tenant, BROAD)));
        const perRow = unset.fetch / sigma;
        const bound = Math.ceil((perRow * (H_TEST + 1) + 2 * (M + CAP) + LIMIT) * 1.25);
        assert.ok(gathered.fetch <= bound, `heap rows ${gathered.fetch} > ${bound} (unset ${unset.fetch} for ${sigma} hits)`);
        assert.ok(gathered.fetch <= unset.fetch / 2, `heap rows ${gathered.fetch} not below half of ${unset.fetch}`);
        assert.equal(gathered.seq, 0, 'no sequential scan of document_chunks');
        assert.ok(gathered.gin < unset.gin, `GIN entries ${gathered.gin} not below ${unset.gin}`);
        const toastPerRow = unset.toast / CAP;
        assert.ok(gathered.toast <= Math.ceil(toastPerRow * (M + CAP) * 1.25), `TOAST ${gathered.toast} (unset ${unset.toast})`);
      });

      test('shape: the limit, ordered, each a match scored with ts_rank_cd; every reference row with RARE kept; deterministic', async () => {
        const rows = await withSettings(db, { [GATHER]: String(H_TEST) }, () => hybrid(db, tenant, BROAD));
        assert.equal(rows.length, LIMIT);
        assert.deepEqual(rows.map((r) => r.rank), rows.map((_, i) => i + 1));
        for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i - 1]!.score >= rows[i]!.score, 'scores do not increase');
        const ids = rows.map((r) => r.id);
        assert.equal((await matching(db, ids, BROAD)).size, LIMIT);
        const exact = await exactRankCd(db, BROAD, ids);
        for (const r of rows) assert.equal(r.score, exact.get(r.id), `ts_rank_cd for ${r.id}`);
        const ref = await hybrid(db, tenant, BROAD);
        const rare = await matching(db, ref.map((r) => r.id), [RARE]);
        const got = new Set(ids);
        for (const id of rare) assert.ok(got.has(id), `rare-term chunk ${id} kept`);
        assert.deepEqual(await withSettings(db, { [GATHER]: String(H_TEST) }, () => hybrid(db, tenant, BROAD)), rows, 'two calls agree');
      });

      test('clamp: 1 is the cap, 1000001 is 1000000', async () => {
        const atCap = await withSettings(db, { [GATHER]: String(CAP) }, () => hybrid(db, tenant, BROAD));
        assert.deepEqual(await withSettings(db, { [GATHER]: '1' }, () => hybrid(db, tenant, BROAD)), atCap);
        const top = await withSettings(db, { [GATHER]: '1000000' }, () => hybrid(db, tenant, BROAD));
        assert.deepEqual(await withSettings(db, { [GATHER]: '1000001' }, () => hybrid(db, tenant, BROAD)), top);
      });

      test('no leak under truncation: restricted group, superseded version, other tenant', async () => {
        const leaks = await leakChunkIds(db);
        const open = await withSettings(db, { [GATHER]: String(H_TEST) }, () => hybrid(db, tenant, BROAD));
        const restricted = await withSettings(db, { [GATHER]: String(H_TEST) }, () => hybrid(db, tenant, BROAD, `, p_access_keys => ARRAY['all']`));
        assert.equal(restricted.length, LIMIT);
        const has = (rows: LexRow[], doc: string) => leaks.has(doc) && rows.some((r) => r.id === leaks.get(doc));
        assert.ok(has(open, LEAK_RESTRICTED), 'the restricted probe ranks in an unrestricted call (the probe has teeth)');
        assert.ok(!has(restricted, LEAK_RESTRICTED), 'restricted document left out');
        for (const rows of [open, restricted]) {
          assert.ok(!has(rows, LEAK_SUPERSEDED), 'superseded version left out');
          assert.ok(!has(rows, LEAK_OTHER), 'other tenant left out');
        }
      });

      test('parallel workers: a gathered call leaves the transaction value as it was', async () => {
        await db.exec('BEGIN');
        try {
          await db.exec('SET LOCAL max_parallel_workers_per_gather = 2');
          await db.query('SELECT set_config($1, $2, true)', [GATHER, String(H_TEST)]);
          await hybrid(db, tenant, BROAD);
          const r = await db.query<{ v: string }>(`SELECT current_setting('max_parallel_workers_per_gather') AS v`);
          assert.equal(r.rows[0]?.v, '2');
        } finally {
          await db.exec('ROLLBACK');
        }
      });

      test('fallback order: without the pg_statistic row the call stays bounded, identity and determinism hold', async () => {
        const narrow = await hybrid(db, tenant, NARROW);
        const unset = await ioDuring(db, () => hybrid(db, tenant, BROAD));
        await db.exec(
          `DELETE FROM pg_statistic WHERE starelid = 'public.document_chunks'::regclass
             AND staattnum = (SELECT attnum FROM pg_attribute WHERE attrelid = 'public.document_chunks'::regclass AND attname = 'lexical_tsv')`,
        );
        try {
          const sigma = await sigmaHits(db, tenant, BROAD);
          const gathered = await withSettings(db, { [GATHER]: String(H_TEST) }, () => ioDuring(db, () => hybrid(db, tenant, BROAD)));
          const bound = Math.ceil(((unset.fetch / sigma) * (H_TEST + 1) + 2 * (M + CAP) + LIMIT) * 1.25);
          assert.ok(gathered.fetch <= bound, `heap rows ${gathered.fetch} > ${bound}`);
          assert.equal(gathered.seq, 0, 'no sequential scan of document_chunks');
          assert.deepEqual(await withSettings(db, { [GATHER]: String(H_TEST) }, () => hybrid(db, tenant, NARROW)), narrow);
          const a = await withSettings(db, { [GATHER]: String(H_TEST) }, () => hybrid(db, tenant, BROAD));
          assert.deepEqual(await withSettings(db, { [GATHER]: String(H_TEST) }, () => hybrid(db, tenant, BROAD)), a);
        } finally {
          await db.exec('ANALYZE public.document_chunks');
        }
      });

      test('text pin and catalog: the 1035 lexical statement verbatim, marker, invoker, empty search_path, service_role only', async () => {
        const fn = await prosrc(db, 'hybrid_search_chunks');
        const pinned = block(migrationText('1035_lexical_leg_bounded_rank.sql'), '    RETURN QUERY EXECUTE', "'WITH hits AS MATERIALIZED (SELECT c.id AS hid, ts_rank_cd", 'v_lex_terms, v_lex_cap;');
        assert.ok(norm(fn.src).includes(norm(pinned)), 'the 1035 lexical RETURN QUERY EXECUTE is kept');
        assert.ok(fn.src.includes('lexical-gather-bounded'));
        assert.deepEqual(fn.config, searchRpcConfig('hybrid_search_chunks'));
        assert.equal(fn.definer, false);
      });
    });

    describe('rag_bm25_search_chunks', () => {
      const bounded = { [FIRST_PASS]: '1' };

      test('default: with the first pass bounded, an unset or invalid gather is the 1036 result; with it unbounded, the 1026 result', async () => {
        for (const tokens of [BROAD, NARROW]) {
          const want = await withSettings(db, bounded, () => bm25(db, tenant, tokens));
          for (const value of ['0', '', 'on', '-5', '10000000']) {
            assert.deepEqual(await withSettings(db, { ...bounded, [GATHER]: value }, () => bm25(db, tenant, tokens)), want, `setting '${value}'`);
          }
        }
        const full = await bm25(db, tenant, BROAD);
        assert.deepEqual(await withSettings(db, { [GATHER]: String(H_TEST) }, () => bm25(db, tenant, BROAD)), full);
      });

      test('identity: with the sum of per-token matches at most H the rows, ranks and scores are the 1036 ones', async () => {
        const narrow = await withSettings(db, bounded, () => bm25(db, tenant, NARROW));
        assert.deepEqual(await withSettings(db, { ...bounded, [GATHER]: String(H_TEST) }, () => bm25(db, tenant, NARROW)), narrow);
        const broad = await withSettings(db, bounded, () => bm25(db, tenant, BROAD));
        assert.deepEqual(await withSettings(db, { ...bounded, [GATHER]: '1000000' }, () => bm25(db, tenant, BROAD)), broad);
        const sigma = await sigmaHits(db, tenant, BROAD);
        assert.deepEqual(await withSettings(db, { ...bounded, [GATHER]: String(sigma) }, () => bm25(db, tenant, BROAD)), broad, `H = ${sigma}`);
      });

      test('bound: a truncated call fetches about H heap rows plus the rescored and scored rows, no sequential scan', async () => {
        const sigma = await sigmaHits(db, tenant, BROAD);
        const unset = await withSettings(db, bounded, () => ioDuring(db, () => bm25(db, tenant, BROAD)));
        const gathered = await withSettings(db, { ...bounded, [GATHER]: String(H_TEST) }, () => ioDuring(db, () => bm25(db, tenant, BROAD)));
        const bound = Math.ceil(((unset.fetch / sigma) * (H_TEST + 1) + 2 * (M + CAP) + LIMIT) * 1.25);
        assert.ok(gathered.fetch <= bound, `heap rows ${gathered.fetch} > ${bound} (unset ${unset.fetch} for ${sigma} hits)`);
        assert.ok(gathered.fetch <= unset.fetch / 2, `heap rows ${gathered.fetch} not below half of ${unset.fetch}`);
        assert.equal(gathered.seq, 0, 'no sequential scan of document_chunks');
        assert.ok(gathered.gin < unset.gin, `GIN entries ${gathered.gin} not below ${unset.gin}`);
      });

      test('shape: the limit, ordered, exact BM25 by id; RARE rows kept; deterministic; clamp', async () => {
        const settings = { ...bounded, [GATHER]: String(H_TEST) };
        const rows = await withSettings(db, settings, () => bm25(db, tenant, BROAD));
        assert.equal(rows.length, LIMIT);
        assert.deepEqual(rows.map((r) => r.rank), rows.map((_, i) => i + 1));
        for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i - 1]!.score >= rows[i]!.score, 'scores do not increase');
        const ids = rows.map((r) => r.id);
        assert.equal((await matching(db, ids, BROAD)).size, LIMIT);
        const exact = await exactBm25(db, tenant, BROAD, ids);
        for (const r of rows) assert.equal(r.score, exact.get(r.id), `exact BM25 for ${r.id}`);
        const ref = await withSettings(db, bounded, () => bm25(db, tenant, BROAD));
        const got = new Set(ids);
        for (const id of await matching(db, ref.map((r) => r.id), [RARE])) assert.ok(got.has(id), `rare-token chunk ${id} kept`);
        assert.deepEqual(await withSettings(db, settings, () => bm25(db, tenant, BROAD)), rows, 'two calls agree');
        assert.deepEqual(await withSettings(db, { ...bounded, [GATHER]: '1' }, () => bm25(db, tenant, BROAD)), rows, "'1' is the first-pass bound");
      });

      test('no leak under truncation and parallel workers restored', async () => {
        const leaks = await leakChunkIds(db);
        const settings = { ...bounded, [GATHER]: String(H_TEST) };
        const open = await withSettings(db, settings, () => bm25(db, tenant, BROAD));
        const restricted = await withSettings(db, settings, () => bm25(db, tenant, BROAD, `, p_access_keys => ARRAY['all']`));
        const has = (rows: LexRow[], doc: string) => leaks.has(doc) && rows.some((r) => r.id === leaks.get(doc));
        assert.ok(has(open, LEAK_RESTRICTED), 'the restricted probe ranks in an unrestricted call');
        assert.ok(!has(restricted, LEAK_RESTRICTED), 'restricted document left out');
        for (const rows of [open, restricted]) {
          assert.ok(!has(rows, LEAK_SUPERSEDED), 'superseded version left out');
          assert.ok(!has(rows, LEAK_OTHER), 'other tenant left out');
        }
        await db.exec('BEGIN');
        try {
          await db.exec('SET LOCAL max_parallel_workers_per_gather = 2');
          await db.query('SELECT set_config($1, $2, true), set_config($3, $4, true)', [FIRST_PASS, '1', GATHER, String(H_TEST)]);
          await bm25(db, tenant, BROAD);
          const r = await db.query<{ v: string }>(`SELECT current_setting('max_parallel_workers_per_gather') AS v`);
          assert.equal(r.rows[0]?.v, '2');
        } finally {
          await db.exec('ROLLBACK');
        }
      });

      test('text pin and catalog: the 1036 first-pass block and final statement verbatim, marker, invoker, empty search_path', async () => {
        const fn = await prosrc(db, 'rag_bm25_search_chunks');
        const text = migrationText('1036_bm25_first_pass_bounded.sql');
        const pass = block(text, '  IF v_pre_cap IS NULL THEN', 'v_pass1 :=', '  END IF;');
        const final = block(text, '  RETURN QUERY EXECUTE', "'WITH q AS MATERIALIZED", 'v_anchor_keys, v_pre_cap;');
        assert.ok(norm(fn.src).includes(norm(pass)), 'the 1036 first-pass block is kept');
        assert.ok(norm(fn.src).includes(norm(final)), 'the 1036 final statement is kept');
        assert.ok(fn.src.includes('lexical-gather-bounded'));
        assert.deepEqual(fn.config, searchRpcConfig('rag_bm25_search_chunks'));
        assert.equal(fn.definer, false);
      });
    });

    test('both functions: EXECUTE for service_role only', async () => {
      const r = await db.query<{ name: string; role: string; ok: boolean }>(
        `SELECT p.proname AS name, r.role, has_function_privilege(r.role, p.oid, 'EXECUTE') AS ok
         FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace CROSS JOIN unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role)
         WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks') ORDER BY 1, 2`,
      );
      for (const row of r.rows) assert.equal(row.ok, row.role === 'service_role', `${row.name} for ${row.role}`);
      assert.equal(r.rows.length, 6);
    });
  });
}
