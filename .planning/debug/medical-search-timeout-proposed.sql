-- medical-search-timeout: PROPOSED, NOT APPLIED. Owner decision after the owner-desk output
-- (.planning/debug/medical-search-timeout-owner-desk.sql). Medical database only (ref fsgaeysipkukqoocgzbx).
--
-- P1 (only if desk block 1 shows hybrid_search_chunks calls running past 15 s, i.e. searches the app already gave up on):
-- let the database end a search when the app has stopped waiting. The app aborts the search stage at 15 s
-- (src/lib/rag/config.ts, LEGACY_STANDARD.search), but an aborted HTTP request does not cancel the PostgREST query, so a slow
-- search keeps its connection and disk bandwidth until it finishes. A function-level statement_timeout is hoisted by PostgREST
-- (12.2+) into the request, as migrations 1031/1032 rely on. 14 s stays under the app's 15 s so the app still sees a clean error.
-- Caveat (same as 1031): CREATE OR REPLACE of either function drops the setting; re-run this after re-running 1026, 1035, 1036, 1043
-- or any file that redefines them. Rollback: ALTER FUNCTION ... RESET statement_timeout.
DO $p1$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS fn FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET statement_timeout = %L', r.fn, '14s');
  END LOOP;
END
$p1$;

-- P2 (only if desk block 3 shows has_1035_bounded_rank = false): apply the owner-desk SQL of train 95
-- (origin/main de8a327f: migrations 1034, 1035, 1036) and, if the gather is still the cost, train 98 (origin/main 15ec5230,
-- migration 1043, setting-gated; turning rag.lexical_gather_limit on is a separate eval-gated owner decision). Not repeated here.

-- Env-only mitigation (Vercel, project rag-med, production; owner action, no SQL): RAG_LEXICAL_SEARCH=false restores the
-- dense-only search that answered on 2026-12-03 (0.7-1 s warm). It was set to true in production with RAG_RERANKER=voyage
-- about 2026-12-06 22:00Z, the change that precedes this outage. Needs a redeploy (env read at build/start).

-- P1b (owner-desk Q4: rag_chunking_coverage() 1279 calls, mean 14.1 s): bound the coverage scan on the database too. After the
-- startup fix on fix/medical-search-timeout only the admin chunking-profiles route calls it on medical; with this bound that route
-- answers an error instead of a 14 s+ scan. Rollback: ALTER FUNCTION public.rag_chunking_coverage() RESET statement_timeout.
-- ALTER FUNCTION public.rag_chunking_coverage() SET statement_timeout = '5s';
