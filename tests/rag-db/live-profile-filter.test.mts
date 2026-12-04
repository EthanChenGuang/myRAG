import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

/**
 * 1026 (debug medical-lexical-latency): on a table where most rows are variant chunks of inactive chunking profiles and stale rows, the
 * lexical leg of hybrid_search_chunks and rag_bm25_search_chunks starts from idx_document_chunks_live_profile (the request's live rows)
 * instead of reading every row that matches the OR tsquery, and returns exactly the rows the profile test admits. Neutral generated tokens
 * only (D-41).
 */
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const LEGACY = 'openai-3-small-1536';
const TOKEN = 'wlpf';
/** Only in each document's first chunk of every profile, so each equality case stays below the limit. */
const RARE = 'wlpz';
const INACTIVE = ['p-lpf-a', 'p-lpf-b', 'p-lpf-c'];
const DOCS = 60;
const LIVE_PER_DOC = 3;
const VARIANT_PER_DOC = 10;
const STALE_PER_DOC = 10;
/** Documents (by series number) that have no rows of p-lpf-a, so an override to it falls back to their legacy rows. */
const NO_A_EVERY = 7;

async function seed(db: PGlite, tenant: string): Promise<void> {
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [FIXTURE_USER_ID, 'fixture-user@example.invalid']);
  for (const id of INACTIVE) {
    await db.query(
      `INSERT INTO public.chunking_profiles (id, doc_type, child_tokens, parent_mode, parent_tokens, status, preset)
       VALUES ($1, 'general', 256, 'none', NULL, 'building', 'custom')`,
      [id],
    );
  }
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
     SELECT ('00000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'lpf-' || g || '.txt', 'neutral sample', '{}'::jsonb, $1::uuid,
       'general', 'en', 'chat_upload', 'ready', true, 1
     FROM generate_series(1, ${DOCS}) AS g`,
    [FIXTURE_USER_ID],
  );
  const doc = `('00000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid`;
  const text = `'${TOKEN}' || CASE WHEN i = 0 THEN ' ${RARE}' ELSE '' END || ' w' || (g % 13) || ' w' || (i % 11) || ' w' || ((g * i) % 17)`;
  const insert = (profile: string, perDoc: number, status: string, current: boolean, where = 'true') =>
    db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
         chunk_kind, status, is_current, provisional)
       SELECT gen_random_uuid(), ${doc}, ${text}, '{}'::jsonb, i, ${text}, 'en', 'general', $1, 'text', $2, $3, false
       FROM generate_series(1, ${DOCS}) AS g CROSS JOIN generate_series(0, ${perDoc - 1}) AS i WHERE ${where}`,
      [profile, status, current],
    );
  await insert('legacy', LIVE_PER_DOC, 'ready', true);
  for (const id of INACTIVE) {
    await insert(id, VARIANT_PER_DOC, 'ready', true, id === 'p-lpf-a' ? `g % ${NO_A_EVERY} <> 0` : 'true');
    await insert(id, STALE_PER_DOC, 'failed', false);
  }
  await insert('legacy', STALE_PER_DOC, 'failed', false);
  const owner = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM public.document_chunks WHERE tenant_key = $1', [tenant]);
  assert.ok(owner.rows[0]!.n > DOCS * LIVE_PER_DOC * 10, 'the seeded rows belong to the tenant');

  // Lexical statistics for rag_bm25_search_chunks: the member rows of the tenant (as rag:lexstats builds them).
  const member = `c.tenant_key = $1 AND c.is_current AND c.status IN ('ready', 'variant') AND c.lexical_tsv IS NOT NULL`;
  await db.query(
    `INSERT INTO public.rag_lexical_corpus (tenant_key, corpus, chunking_profile_id, language, chunk_count, total_len)
     SELECT $1, 'chunks', c.chunking_profile_id, COALESCE(c.language, 'und'), count(*), sum(public.rag_lexical_dl(c.lexical_tsv))
     FROM public.document_chunks c WHERE ${member} GROUP BY 3, 4`,
    [tenant],
  );
  await db.query(
    `INSERT INTO public.rag_lexical_df (tenant_key, corpus, lexeme, chunking_profile_id, language, df)
     SELECT $1, 'chunks', x.lexeme, c.chunking_profile_id, COALESCE(c.language, 'und'), count(*)
     FROM public.document_chunks c CROSS JOIN LATERAL unnest(tsvector_to_array(c.lexical_tsv)) AS x(lexeme) WHERE ${member} GROUP BY 3, 4, 5`,
    [tenant],
  );
  await db.query(
    `INSERT INTO public.rag_lexical_stats_state (tenant_key, status, rebuilt_at) VALUES ($1, 'ready', now())
     ON CONFLICT (tenant_key) DO UPDATE SET status = 'ready', rebuilt_at = now()`,
    [tenant],
  );
  await db.exec('ANALYZE public.document_chunks; ANALYZE public.documents;');
  // The hosted Supabase planner setting (random_page_cost 1.1), so the plan shape matches a hosted database rather than PGlite's default 4.
  await db.exec('SET random_page_cost = 1.1;');
}

/** The rows the profile test admits, written out: each doc type's effective profile, else its legacy rows when the document has none. */
async function expectedIds(db: PGlite, tenant: string, effective: string): Promise<string[]> {
  const rows = await db.query<{ id: string }>(
    `SELECT c.id::text AS id FROM public.document_chunks c
     WHERE c.tenant_key = $1 AND c.is_current AND c.status IN ('ready', 'variant') AND c.lexical_tsv @@ to_tsquery('simple', $3)
       AND (c.chunking_profile_id = $2
         OR ($2 <> 'legacy' AND c.chunking_profile_id = 'legacy' AND NOT EXISTS (
           SELECT 1 FROM public.document_chunks c2 WHERE c2.document_id = c.document_id AND c2.is_current AND c2.chunking_profile_id = $2)))`,
    [tenant, effective, RARE],
  );
  return rows.rows.map((r) => r.id).sort();
}

const COMMON = [TOKEN, 'w1', 'w2', 'w3', 'w4', 'w5'];

async function hybridIds(db: PGlite, tenant: string, override: string | null, tokens: string[], limit = 200): Promise<string[]> {
  const rows = await db.query<{ id: string }>(
    `SELECT chunk_id::text AS id FROM public.hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => NULL,
       p_lexical_tokens => $4::text[], p_dense_limit => 0, p_lexical_limit => ${limit},
       p_chunking_override => $3::jsonb) WHERE leg = 'lexical'`,
    [tenant, LEGACY, override ? JSON.stringify({ general: override }) : null, tokens],
  );
  return rows.rows.map((r) => r.id).sort();
}

/** p_candidate_limit 0 lifts the first-pass cap (equality cases); the plan case sends the app's cap for a limit of 75 (bm25CandidateLimit). */
async function bm25Ids(db: PGlite, tenant: string, override: string | null, tokens: string[], limit = 200, candidates = 0): Promise<string[]> {
  const rows = await db.query<{ id: string }>(
    `SELECT chunk_id::text AS id FROM public.rag_bm25_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => NULL,
       p_lexical_tokens => $4::text[], p_lexical_limit => ${limit}, p_candidate_limit => ${candidates},
       p_chunking_override => $3::jsonb)`,
    [tenant, LEGACY, override ? JSON.stringify({ general: override }) : null, tokens],
  );
  return rows.rows.map((r) => r.id).sort();
}

/** Scans of document_chunks and of the live-profile index made by one call. */
async function scansDuring(db: PGlite, call: () => Promise<unknown>): Promise<{ seq: number; live: number }> {
  const read = async () => {
    await db.query('SELECT pg_stat_force_next_flush()');
    const t = await db.query<{ n: string }>("SELECT seq_scan::text AS n FROM pg_stat_user_tables WHERE relname = 'document_chunks'");
    const i = await db.query<{ n: string }>(
      "SELECT idx_scan::text AS n FROM pg_stat_user_indexes WHERE indexrelname = 'idx_document_chunks_live_profile'",
    );
    return { seq: Number(t.rows[0]?.n ?? 0), live: Number(i.rows[0]?.n ?? -1) };
  };
  const first = await read();
  await call();
  const second = await read();
  return { seq: second.seq - first.seq, live: first.live < 0 ? -1 : second.live - first.live };
}

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`1026 live-profile filter (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      await seed(db, tenant);
    });

    after(async () => {
      await db?.close();
    });

    test('the partial index exists with the live-row predicate', async () => {
      const rows = await db.query<{ def: string }>(
        "SELECT pg_get_indexdef(indexrelid) AS def FROM pg_index WHERE indexrelid = 'public.idx_document_chunks_live_profile'::regclass",
      );
      assert.match(rows.rows[0]?.def ?? '', /\(tenant_key, chunking_profile_id\) WHERE \(is_current AND \(status = ANY \(ARRAY\['ready'::text, 'variant'::text\]\)\) AND \(lexical_tsv IS NOT NULL\)\)/);
    });

    test('both search functions carry the live-profile test', async () => {
      const rows = await db.query<{ proname: string }>(
        "SELECT proname FROM pg_proc WHERE proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks') AND strpos(prosrc, 'live-profile-filter') > 0",
      );
      assert.deepEqual(rows.rows.map((r) => r.proname).sort(), ['hybrid_search_chunks', 'rag_bm25_search_chunks']);
    });

    test('hybrid lexical leg reads the live rows through the index, not the whole table', async () => {
      const scans = await scansDuring(db, () => hybridIds(db, tenant, null, COMMON, 75));
      assert.equal(scans.seq, 0, 'no sequential scan of document_chunks');
      assert.ok(scans.live > 0, 'idx_document_chunks_live_profile was used');
    });

    test('BM25 lexical leg reads the live rows through the index, not the whole table', async () => {
      const scans = await scansDuring(db, () => bm25Ids(db, tenant, null, COMMON, 75, 500));
      assert.equal(scans.seq, 0, 'no sequential scan of document_chunks');
      assert.ok(scans.live > 0, 'idx_document_chunks_live_profile was used');
    });

    for (const override of [null, 'p-lpf-a', 'p-lpf-b']) {
      test(`same rows as the profile test admits (override ${override ?? 'none'})`, async () => {
        const expected = await expectedIds(db, tenant, override ?? 'legacy');
        assert.ok(expected.length > 0 && expected.length <= 200, `non-vacuous case below the limit (${expected.length})`);
        assert.deepEqual(await hybridIds(db, tenant, override, [RARE]), expected);
        assert.deepEqual(await bm25Ids(db, tenant, override, [RARE]), expected);
      });
    }
  });
}
