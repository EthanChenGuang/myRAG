-- Merge train 104f (PR #262): migration new on main with this train, with read-only pre-checks and checks.
-- Operator action (owner approval per site): apply on each live database, then run the checks. Nothing here was run on any site.
-- New in this train: 1063 (plans 04-60 / 04-62, rescoring match switch for the bounded lexical gather).
-- 1060 and 1061 are reserved placeholders (SELECT 1) and need no apply.
-- Common file (both deployment modes), idempotent, not folded into the setup files, service role only, its own BEGIN/COMMIT.
-- Paste the file whole into the SQL editor (or the Management API query endpoint) and run it.
--
-- Sites:
--   legal   qxtrsysycjypvnamozzt : only AFTER train 104d is applied there (1051 -> 1052 -> 1059 -> 1062, ops/owner-desk-104d).
--   finance muqcvcufvtfwhmrhqdjc : only AFTER train 104d is applied there (same chain).
--   medical fsgaeysipkukqoocgzbx : NOT APPLICABLE yet (lacks 1047, 1048, 1051, 1052, 1059; 1063's precheck would stop with 55000).
--   general ppvywaxrycaxrtrrditl : not touched by this desk.
--
-- Do NOT insert a lexical_rescore_match row. Without it (and without a session value) both lexical legs emit the HEAD SQL text
-- byte for byte; writing the row is a separate owner decision.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. supabase/migrations/1063_lexical_rescore_match.sql
--    Adds rag_runtime_settings key lexical_rescore_match (on | off) to the CHECK constraint (five keys: lexical_gather_limit,
--    bm25_first_pass_limit, dense_profile_scope, lexical_gather_term_order, lexical_rescore_match) and rewrites
--    rag_bm25_search_chunks and hybrid_search_chunks in place (pg_get_functiondef; marker lexical-rescore-match).
--    Read only when a gather bound cut a term; rows, ranks and scores are identical on and off.
--    Needs: 1044 (rag_runtime_settings), the 1048 BM25 body (markers lexical-gather-bounded, rs-fallback:first-pass,
--    halfvec-search) and the 1059 hybrid_search_chunks body (markers lexical-gather-bounded, rs-fallback:gather,
--    dense-profile-scope, lexical-gather-term-order). Otherwise it stops with 55000 and its BEGIN/COMMIT changes nothing.
--    Re-run rules: after re-running 1044, 1051 or 1059, re-run 1063; after re-running 1048 (or a file whose rule re-runs it),
--    re-run 1051, 1052, 1059 and then 1063. With a lexical_rescore_match row present, 1044/1051/1059 stop with 23514.
--    Rollback: DELETE the lexical_rescore_match row (off at once); to remove the code, re-run 1048, 1051, 1052 and 1059.

-- Pre-check 1063 (read only): expect every column true. If has_1051 / has_1052 / has_1059 is false, apply train 104d first.
SELECT to_regclass('public.rag_runtime_settings') IS NOT NULL AS has_1044_settings,
       EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'rag_bm25_search_chunks'
               AND strpos(p.prosrc, 'halfvec-search') > 0 AND strpos(p.prosrc, 'rs-fallback:first-pass') > 0
               AND strpos(p.prosrc, 'lexical-gather-bounded') > 0) AS bm25_has_1048_body,
       EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'hybrid_search_chunks'
               AND strpos(p.prosrc, 'dense-profile-scope') > 0) AS has_1051,
       to_regprocedure('public.rag_halfvec_profile_indexes()') IS NOT NULL AS has_1052,
       EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'hybrid_search_chunks'
               AND strpos(p.prosrc, 'lexical-gather-term-order') > 0
               AND strpos(p.prosrc, 'rs-fallback:gather') > 0) AS has_1059,
       (SELECT count(*) FROM public.rag_runtime_settings WHERE key = 'lexical_rescore_match') AS rescore_rows_before;
-- Expect: all true; rescore_rows_before 0.

-- Check 1063 (read only)
SELECT p.oid::regprocedure::text AS fn, p.prosecdef, p.proconfig,
       strpos(p.prosrc, 'lexical-rescore-match') > 0                 AS rescore_patched,
       strpos(p.prosrc, 'lexical-gather-bounded') > 0                AS keeps_1043,
       (strpos(p.prosrc, 'rs-fallback:gather') > 0
        OR strpos(p.prosrc, 'rs-fallback:first-pass') > 0)           AS keeps_1044_fallback,
       strpos(p.prosrc, 'lexical-gather-term-order') > 0             AS keeps_1059,
       has_function_privilege('service_role', p.oid, 'EXECUTE')      AS sr_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE')     AS auth_exec,
       has_function_privilege('anon', p.oid, 'EXECUTE')              AS anon_exec
FROM pg_proc p
WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks')
ORDER BY 1;
-- Expect: both functions rescore_patched, keeps_1043, keeps_1044_fallback true; hybrid_search_chunks keeps_1059 true
--   (rag_bm25_search_chunks keeps_1059 false: 1059 does not touch it); prosecdef false; proconfig holds search_path="" and
--   statement_timeout=15s; sr_exec true, auth_exec false, anon_exec false.
SELECT pg_get_constraintdef(c.oid) LIKE '%lexical_rescore_match%'      AS constraint_knows_1063_key,
       pg_get_constraintdef(c.oid) LIKE '%lexical_gather_term_order%'  AS constraint_keeps_1059_key,
       pg_get_constraintdef(c.oid) LIKE '%dense_profile_scope%'        AS constraint_keeps_1051_key
FROM pg_constraint c WHERE c.conname = 'rag_runtime_settings_known';
SELECT count(*) AS rescore_rows FROM public.rag_runtime_settings WHERE key = 'lexical_rescore_match';
-- Expect: three constraint columns true; rescore_rows 0 (off).
