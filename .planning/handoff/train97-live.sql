-- Train 97 owner desk: migration 1042 (plan 04-53 Task 1), then the legal tenant's BM25 statistics recovery.
-- Run with psql from the repository root:  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f .planning/handoff/train97-live.sql
-- Through the Management API (database/query) or the Supabase MCP, send the precondition query first, then the migration
-- file's text unchanged. The file is idempotent, one transaction, and has its own 55000 precheck (0905 missing).
--
-- Which databases (legal first, as 04-53-T1-SUMMARY.md asks):
--   legal        qxtrsysycjypvnamozzt  1042, then the recovery below (step 2)
--   medical      fsgaeysipkukqoocgzbx  1042
--   production   ppvywaxrycaxrtrrditl  1042 (owner in person)
--   finance      muqcvcufvtfwhmrhqdjc  1042
-- 1042 changes only proconfig of rag_lexstats_rebuild(text) and rag_lexstats_check(text) (statement_timeout 120s); bodies,
-- search_path and grants stay those of 0905. Nothing changes behaviour by default: both functions run only from
-- `npm run rag:lexstats` and the publish/relex hooks under RAG_LEXICAL_SCORING=bm25.
-- Re-run rule: after re-running 0901, 0902, 0903 or 0905, re-run 1042 (CREATE OR REPLACE resets a function's SET clauses).

\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------------------------------------------
-- 1. 1042 lexstats statement timeouts
-- Precondition: the 0905 functions exist. Expect: true.
SELECT pg_catalog.to_regprocedure('public.rag_lexstats_rebuild(text)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_lexstats_check(text)') IS NOT NULL AS pre_1042_ok;
\ir ../../supabase/migrations/1042_lexstats_timeouts.sql
-- Verify: two rows, each proconfig holding statement_timeout=120s.
SELECT p.oid::regprocedure AS fn, p.proconfig
FROM pg_catalog.pg_proc p
WHERE p.oid IN ('public.rag_lexstats_rebuild(text)'::regprocedure, 'public.rag_lexstats_check(text)'::regprocedure);
-- Rollback 1042 (bodies untouched):
--   ALTER FUNCTION public.rag_lexstats_rebuild(text) RESET statement_timeout;
--   ALTER FUNCTION public.rag_lexstats_check(text) RESET statement_timeout;
--   NOTIFY pgrst, 'reload schema';

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Legal only (qxtrsysycjypvnamozzt): recovery of the tenant left at 'building' by the failed enable (57014 at 8 s).
-- Shell, from the repository root, with the legal project's env (never in this file):
--   npm run rag:lexstats -- status --tenant <legal key>    # expect: building
--   npm run rag:lexstats -- enable --tenant <legal key>    # do NOT run disable first; enable rebuilds whenever the state is
--                                                          # not ready, then checks. Expect exit 0, state ready.
--   npm run rag:lexstats -- check  --tenant <legal key>    # expect clean
-- If enable fails again with 57014: PostgREST did not hoist the setting (assumption A5) or the tenant needs more than 120 s;
-- report it (the paged rebuild is the deferred fix). Do not raise the timeout here.
