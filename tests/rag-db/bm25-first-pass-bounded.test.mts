import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

/**
 * 1036 (debug bm25-first-pass-unbounded): with RAG_LEXICAL_SCORING=bm25 the first pass of rag_bm25_search_chunks detoasted every row
 * matching the OR tsquery and scored it with sum(idf * ts_rank) before its candidate cap, so the call grew with the matches. With the
 * session setting rag.bm25_first_pass_limit set to a positive M, the matches are found term by term from the GIN index, ids only, and at
 * most max(M, p_candidate_limit) of them (the rarest terms first, by the stored idf) go through the first pass; the final candidates still
 * get exact BM25. Unset, the 1026 query runs unchanged. Neutral generated tokens only (D-41).
 */
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const CHUNKS = 3000;
const WORDS = 600;
/** In about two of three chunks, so a question with it matches several candidate caps of rows. */
const COMMON = 'wbfc';
/** In every 40th chunk only. */
const RARE = 'wbfr';
/** In every 9th chunk only. */
const MID = 'wbfm';
const LIMIT = 75;
const CAND = 500;
const K1 = 1.2;
const B = 0.75;

async function seed(db: PGlite, tenant: string): Promise<void> {
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [FIXTURE_USER_ID, 'fixture-user@example.invalid']);
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
     SELECT ('00000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'bfp-' || g || '.txt', 'neutral sample', '{}'::jsonb, $1::uuid,
       'general', 'en', 'chat_upload', 'ready', true, 1
     FROM generate_series(1, 30) AS g`,
    [FIXTURE_USER_ID],
  );
  // Long chunks of a wide generated vocabulary, so each lexical_tsv is stored out of line (TOAST); the marker tokens repeat a
  // chunk-dependent number of times so the scores differ.
  await db.query(
    `WITH words AS (
       SELECT g, string_agg('wbf' || ((g * 7919 + i * 104729 + (i * i) % 613) % 40000)::text
         || CASE WHEN g % 3 <> 0 AND i % (5 + g % 23) = 0 THEN ' ${COMMON}' ELSE '' END
         || CASE WHEN g % 40 = 0 AND i % (50 + g % 7) = 0 THEN ' ${RARE}' ELSE '' END
         || CASE WHEN g % 9 = 0 AND i % (30 + g % 11) = 0 THEN ' ${MID}' ELSE '' END, ' ' ORDER BY i) AS body
       FROM generate_series(1, ${CHUNKS}) AS g CROSS JOIN generate_series(1, ${WORDS}) AS i GROUP BY g
     )
     INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
       chunk_kind, status, is_current, provisional)
     SELECT ('00000000-0000-4000-9000-' || lpad(g::text, 12, '0'))::uuid,
       ('00000000-0000-4000-8000-' || lpad((1 + g % 30)::text, 12, '0'))::uuid, 'neutral chunk ' || g, '{}'::jsonb, g, body, 'en', 'general',
       'legacy', 'text', 'ready', true, false
     FROM words`,
  );
  await db.query('SELECT public.rag_lexstats_enable($1)', [tenant]);
  await db.query('SELECT public.rag_lexstats_rebuild($1)', [tenant]);
  // VACUUM flushes the GIN pending list (the index was built on an empty table), as autovacuum does on a live database.
  await db.exec('VACUUM ANALYZE public.document_chunks');
  await db.exec('ANALYZE public.documents');
  await db.exec('SET random_page_cost = 1.1;');
}

interface LexRow {
  id: string;
  rank: number;
  score: number;
}

async function bm25(db: PGlite, tenant: string, tokens: string[], limit = LIMIT, cand = CAND): Promise<LexRow[]> {
  const rows = await db.query<LexRow>(
    `SELECT chunk_id::text AS id, rank, lexical_score AS score FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => $2,
       p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_lexical_limit => ${limit}, p_k1 => ${K1}, p_b => ${B},
       p_candidate_limit => ${cand}) ORDER BY rank`,
    [tenant, LEGACY, tokens],
  );
  return rows.rows;
}

/** Request statistics as the function reads them: N, avgdl and the per-token idf of the tenant's legacy corpus. */
const STATS = `
  st AS (SELECT sum(lc.chunk_count)::double precision AS n, sum(lc.total_len)::double precision / sum(lc.chunk_count) AS avgdl
         FROM public.rag_lexical_corpus lc WHERE lc.tenant_key = $1 AND lc.corpus = 'chunks' AND lc.chunking_profile_id = 'legacy'),
  q AS MATERIALIZED (SELECT t.tok, ln(1 + (st.n - x.df + 0.5) / (x.df + 0.5)) AS idf, quote_literal(t.tok)::tsquery AS tsq
         FROM (SELECT DISTINCT u AS tok FROM unnest($2::text[]) AS u) AS t CROSS JOIN st
         CROSS JOIN LATERAL (SELECT LEAST(GREATEST(COALESCE(sum(d.df), 0)::double precision, 1), st.n) AS df FROM public.rag_lexical_df d
           WHERE d.tenant_key = $1 AND d.corpus = 'chunks' AND d.lexeme = t.tok AND d.chunking_profile_id = 'legacy') AS x
         ORDER BY t.tok)`;

/** Exact BM25 of one chunk against the question (the second pass of rag_bm25_search_chunks). */
const EXACT = `(SELECT sum(q.idf * u.tf * (${K1} + 1) / (u.tf + ${K1} * (1 - ${B} + ${B} * u.dl / st.avgdl)))
    FROM (SELECT x.lexeme, cardinality(x.positions)::double precision AS tf, (sum(cardinality(x.positions)) OVER ())::double precision AS dl
          FROM unnest(c.lexical_tsv) AS x(lexeme, positions, weights)) u JOIN q ON q.tok = u.lexeme)`;

/** The 1026 two-pass query written out for this fixture: pass 1 over every match, the candidate cap, exact BM25, the limit. */
async function reference(db: PGlite, tenant: string, tokens: string[], limit = LIMIT, cand = CAND): Promise<LexRow[]> {
  const rows = await db.query<LexRow>(
    `WITH ${STATS},
     cand AS MATERIALIZED (SELECT c.id AS hid, (SELECT sum(q.idf * ts_rank(c.lexical_tsv, q.tsq, 0)) FROM q) AS s1
       FROM public.document_chunks c WHERE c.tenant_key = $1 AND c.is_current AND c.status = 'ready'
         AND c.lexical_tsv @@ public.rag_lexical_tsquery($2::text[]) ORDER BY s1 DESC, c.id LIMIT NULLIF(${cand}, 0)),
     scored AS (SELECT cand.hid, ${EXACT} AS score FROM cand JOIN public.document_chunks c ON c.id = cand.hid CROSS JOIN st)
     SELECT s.hid::text AS id, (row_number() OVER (ORDER BY s.score DESC, s.hid))::int AS rank, s.score::real AS score
     FROM scored s ORDER BY s.score DESC, s.hid LIMIT ${limit}`,
    [tenant, tokens],
  );
  return rows.rows;
}

/** Exact BM25 of the given chunks, by id. */
async function exactScores(db: PGlite, tenant: string, tokens: string[], ids: string[]): Promise<Map<string, number>> {
  const rows = await db.query<{ id: string; score: number }>(
    `WITH ${STATS}
     SELECT c.id::text AS id, (${EXACT})::real AS score FROM public.document_chunks c CROSS JOIN st WHERE c.id = ANY ($3::uuid[])`,
    [tenant, tokens, ids],
  );
  return new Map(rows.rows.map((r) => [r.id, r.score]));
}

async function matchCount(db: PGlite, tenant: string, tokens: string[]): Promise<number> {
  const rows = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM public.document_chunks c
     WHERE c.tenant_key = $1 AND c.is_current AND c.lexical_tsv @@ public.rag_lexical_tsquery($2::text[])`,
    [tenant, tokens],
  );
  return rows.rows[0]!.n;
}

/** TOAST blocks of document_chunks touched (hit or read) and sequential scans of it during one call. */
async function ioDuring(db: PGlite, call: () => Promise<unknown>): Promise<{ toast: number; seq: number }> {
  const read = async () => {
    await db.query('SELECT pg_stat_force_next_flush()');
    const r = await db.query<{ toast: string; seq: string }>(
      `SELECT (COALESCE(io.toast_blks_hit, 0) + COALESCE(io.toast_blks_read, 0))::text AS toast, t.seq_scan::text AS seq
       FROM pg_statio_user_tables io JOIN pg_stat_user_tables t ON t.relid = io.relid WHERE io.relname = 'document_chunks'`,
    );
    return { toast: Number(r.rows[0]?.toast ?? 0), seq: Number(r.rows[0]?.seq ?? 0) };
  };
  const first = await read();
  await call();
  const second = await read();
  return { toast: second.toast - first.toast, seq: second.seq - first.seq };
}

async function withSetting<T>(db: PGlite, value: string, run: () => Promise<T>): Promise<T> {
  await db.query(`SELECT set_config('rag.bm25_first_pass_limit', $1, false)`, [value]);
  try {
    return await run();
  } finally {
    await db.exec('RESET rag.bm25_first_pass_limit');
  }
}

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`1036 bounded BM25 first pass (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      await seed(db, tenant);
    });

    after(async () => {
      await db?.close();
    });

    test('the fixture is non-vacuous: out-of-line lexical_tsv, ready statistics, the common question matches several caps', async () => {
      const toasted = await db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM public.document_chunks WHERE tenant_key = $1 AND pg_column_size(lexical_tsv) > 2000`,
        [tenant],
      );
      assert.ok(toasted.rows[0]!.n >= CHUNKS * 0.9, `lexical_tsv out of line (${toasted.rows[0]!.n})`);
      const state = await db.query<{ status: string }>('SELECT status FROM public.rag_lexical_stats_state WHERE tenant_key = $1', [tenant]);
      assert.equal(state.rows[0]?.status, 'ready');
      assert.ok((await matchCount(db, tenant, [COMMON, MID, RARE])) >= 3 * CAND);
      const small = await matchCount(db, tenant, [MID, RARE]);
      assert.ok(small > LIMIT && small <= CAND, `the rare question stays within the candidate cap (${small})`);
    });

    test('unset, the result is the 1026 two-pass query (today)', async () => {
      for (const tokens of [[COMMON, MID, RARE], [MID, RARE]]) {
        assert.deepEqual(await bm25(db, tenant, tokens), await reference(db, tenant, tokens));
      }
    });

    test('a non-numeric or zero setting keeps the 1026 query', async () => {
      const tokens = [COMMON, MID, RARE];
      const want = await reference(db, tenant, tokens);
      for (const value of ['0', 'on', '-5', '']) {
        assert.deepEqual(await withSetting(db, value, () => bm25(db, tenant, tokens)), want, `setting '${value}'`);
      }
    });

    test('bounded: a question matching several caps reads the lexical_tsv of about the candidate cap of rows, no sequential scan', async () => {
      const tokens = [COMMON, MID, RARE];
      const matches = await matchCount(db, tenant, tokens);
      const all = await ioDuring(db, () => bm25(db, tenant, tokens));
      const bounded = await withSetting(db, '1', () => ioDuring(db, () => bm25(db, tenant, tokens)));
      assert.ok(all.toast > 0, 'scoring every match reads TOAST');
      // Unset: pass 1 reads every match and pass 2 the candidates again. Bounded: the candidates only (pass 2), with room for page sharing.
      const bound = Math.ceil(((all.toast * CAND) / (matches + CAND)) * 1.25);
      assert.ok(bounded.toast <= bound, `TOAST blocks ${bounded.toast} > ${bound} (unset: ${all.toast} for ${matches} matches)`);
      assert.equal(bounded.seq, 0, 'no sequential scan of document_chunks');
    });

    test('bounded: the limit comes back, ordered, each row a match scored with exact BM25', async () => {
      const tokens = [COMMON, MID, RARE];
      const rows = await withSetting(db, '1', () => bm25(db, tenant, tokens));
      assert.equal(rows.length, LIMIT);
      assert.deepEqual(rows.map((r) => r.rank), rows.map((_, i) => i + 1));
      for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i - 1]!.score >= rows[i]!.score, 'scores do not increase');
      const exact = await exactScores(db, tenant, tokens, rows.map((r) => r.id));
      for (const r of rows) assert.equal(r.score, exact.get(r.id), `exact BM25 for ${r.id}`);
      const matched = await db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM public.document_chunks WHERE id = ANY ($1::uuid[]) AND lexical_tsv @@ public.rag_lexical_tsquery($2::text[])`,
        [rows.map((r) => r.id), tokens],
      );
      assert.equal(matched.rows[0]!.n, LIMIT);
      // The rows holding the rarest term are pre-selected first, so every chunk with it that the reference returns is kept.
      const ref = await reference(db, tenant, tokens);
      const rareRef = await db.query<{ id: string }>(
        `SELECT id::text AS id FROM public.document_chunks WHERE id = ANY ($1::uuid[]) AND lexical_tsv @@ quote_literal($2)::tsquery`,
        [ref.map((r) => r.id), RARE],
      );
      const got = new Set(rows.map((r) => r.id));
      for (const r of rareRef.rows) assert.ok(got.has(r.id), `rare-term chunk ${r.id} kept`);
    });

    test('bounded with no more matches than the bound: the rows, ranks and scores are the 1026 ones', async () => {
      const small = [MID, RARE];
      await withSetting(db, '1', async () => {
        assert.deepEqual(await bm25(db, tenant, small), await reference(db, tenant, small));
        assert.deepEqual(await bm25(db, tenant, small, 200), await reference(db, tenant, small, 200));
      });
      const tokens = [COMMON, MID, RARE];
      const want = await reference(db, tenant, tokens);
      assert.deepEqual(await withSetting(db, '100000', () => bm25(db, tenant, tokens)), want);
    });

    test('bounded with p_candidate_limit = 0 (no candidate cap) scores at most the bound', async () => {
      const tokens = [COMMON, MID, RARE];
      const rows = await withSetting(db, String(CAND), () => bm25(db, tenant, tokens, LIMIT, 0));
      assert.equal(rows.length, LIMIT);
      const exact = await exactScores(db, tenant, tokens, rows.map((r) => r.id));
      for (const r of rows) assert.equal(r.score, exact.get(r.id));
    });
  });
}
