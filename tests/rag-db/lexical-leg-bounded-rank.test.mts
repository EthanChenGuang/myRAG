import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

/**
 * 1035 (debug lexical-leg-unbounded-rank): with RAG_LEXICAL_SCORING=ts_rank_cd the lexical leg of hybrid_search_chunks read and ranked
 * every row matching the OR tsquery before its LIMIT. On a tenant whose chunks all belong to the one live profile (1026 does not narrow
 * it) a common question matches most of the table. The leg now finds the matches term by term from the GIN index, ids only, and reads and
 * ranks at most min(2000, max(500, 5 x limit)) of them; with no more matches than that cap the rows, ranks and scores are the 1026 ones.
 * Neutral generated tokens only (D-41).
 */
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const CHUNKS = 1500;
const WORDS = 600;
/** In about two of three chunks, so a question with it matches far more rows than the cap of 500 (limit 75). */
const COMMON = 'wlbc';
/** In every 40th chunk only. */
const RARE = 'wlbr';
/** In every 9th chunk only. */
const MID = 'wlbm';
const LIMIT = 75;
const CAP = 500;

async function seed(db: PGlite): Promise<void> {
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [FIXTURE_USER_ID, 'fixture-user@example.invalid']);
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
     SELECT ('00000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'lbr-' || g || '.txt', 'neutral sample', '{}'::jsonb, $1::uuid,
       'general', 'en', 'chat_upload', 'ready', true, 1
     FROM generate_series(1, 30) AS g`,
    [FIXTURE_USER_ID],
  );
  // Long chunks of a wide generated vocabulary, so each lexical_tsv is stored out of line (TOAST) as on a real corpus; the marker tokens
  // repeat a chunk-dependent number of times so ts_rank_cd scores differ.
  await db.query(
    `WITH words AS (
       SELECT g, string_agg('wlb' || ((g * 7919 + i * 104729 + (i * i) % 613) % 40000)::text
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

async function lexical(db: PGlite, tenant: string, tokens: string[], limit = LIMIT): Promise<LexRow[]> {
  const rows = await db.query<LexRow>(
    `SELECT chunk_id::text AS id, rank, lexical_score AS score FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2,
       p_query_embedding => NULL, p_lexical_tokens => $3::text[], p_dense_limit => 0, p_lexical_limit => ${limit}) WHERE leg = 'lexical'
     ORDER BY rank`,
    [tenant, LEGACY, tokens],
  );
  return rows.rows;
}

/** The 1026 lexical leg written out: every match of the OR tsquery ranked with ts_rank_cd. */
async function reference(db: PGlite, tenant: string, tokens: string[], limit = LIMIT): Promise<LexRow[]> {
  const rows = await db.query<LexRow>(
    `SELECT h.id::text AS id, (row_number() OVER (ORDER BY h.score DESC, h.id))::int AS rank, h.score::real AS score
     FROM (SELECT c.id, ts_rank_cd(c.lexical_tsv, public.rag_lexical_tsquery($2::text[]), 1) AS score FROM public.document_chunks c
       WHERE c.tenant_key = $1 AND c.is_current AND c.status = 'ready' AND c.lexical_tsv @@ public.rag_lexical_tsquery($2::text[])
       ORDER BY score DESC, c.id LIMIT ${limit}) AS h
     ORDER BY rank`,
    [tenant, tokens],
  );
  return rows.rows;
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

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`1035 bounded lexical leg (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      await seed(db);
    });

    after(async () => {
      await db?.close();
    });

    test('the fixture is non-vacuous: lexical_tsv is stored out of line and the common question matches several caps of rows', async () => {
      const toasted = await db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM public.document_chunks WHERE tenant_key = $1 AND pg_column_size(lexical_tsv) > 2000`,
        [tenant],
      );
      assert.ok(toasted.rows[0]!.n >= CHUNKS * 0.9, `lexical_tsv out of line (${toasted.rows[0]!.n})`);
      assert.ok((await matchCount(db, tenant, [COMMON, MID, RARE])) >= 2 * CAP);
      const small = await matchCount(db, tenant, [MID, RARE]);
      assert.ok(small > LIMIT && small <= CAP, `the rare question stays within the cap (${small})`);
    });

    test('a question matching far more rows than the cap reads the lexical_tsv of at most about the cap of them', async () => {
      const tokens = [COMMON, MID, RARE];
      const matches = await matchCount(db, tenant, tokens);
      const all = await ioDuring(db, () => reference(db, tenant, tokens));
      const leg = await ioDuring(db, () => lexical(db, tenant, tokens));
      assert.ok(all.toast > 0, 'ranking every match reads TOAST');
      // Proportional to the rows ranked: the cap's share of the matches, with room for page sharing.
      const bound = Math.ceil((all.toast * CAP) / matches * 1.25);
      assert.ok(leg.toast <= bound, `TOAST blocks ${leg.toast} > ${bound} (all matches: ${all.toast} for ${matches} rows)`);
      assert.equal(leg.seq, 0, 'no sequential scan of document_chunks');
    });

    test('the capped leg still returns the limit, ordered by ts_rank_cd, each row a match', async () => {
      const tokens = [COMMON, MID, RARE];
      const rows = await lexical(db, tenant, tokens);
      assert.equal(rows.length, LIMIT);
      assert.deepEqual(rows.map((r) => r.rank), rows.map((_, i) => i + 1));
      for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i - 1]!.score >= rows[i]!.score, 'scores do not increase');
      const matched = await db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM public.document_chunks WHERE id = ANY ($1::uuid[]) AND lexical_tsv @@ public.rag_lexical_tsquery($2::text[])`,
        [rows.map((r) => r.id), tokens],
      );
      assert.equal(matched.rows[0]!.n, LIMIT);
    });

    test('within the cap the rows, ranks and scores are the 1026 ones', async () => {
      const tokens = [MID, RARE];
      assert.deepEqual(await lexical(db, tenant, tokens), await reference(db, tenant, tokens));
      assert.deepEqual(await lexical(db, tenant, tokens, 200), await reference(db, tenant, tokens, 200));
    });

    test('rag.lexical_candidate_limit = 0 ranks every match (the operator rollback)', async () => {
      const tokens = [COMMON, MID, RARE];
      await db.exec(`SET rag.lexical_candidate_limit = '0'`);
      try {
        assert.deepEqual(await lexical(db, tenant, tokens), await reference(db, tenant, tokens));
      } finally {
        await db.exec('RESET rag.lexical_candidate_limit');
      }
    });

    test('a cap set above the match count ranks every match', async () => {
      const tokens = [COMMON, MID, RARE];
      await db.exec(`SET rag.lexical_candidate_limit = '100000'`);
      try {
        assert.deepEqual(await lexical(db, tenant, tokens), await reference(db, tenant, tokens));
      } finally {
        await db.exec('RESET rag.lexical_candidate_limit');
      }
    });
  });
}
