-- Merge train 104d (PR #260): migrations new on main with this train, in number order, each with a read-only check.
-- Operator action (owner approval per site): apply on each live database, then run the checks. Nothing here was run on any site.
-- New in this train: 1059 (plan 04-56, tenant-aware gather term order), 1062 (plan 04-59, lexical index advice).
-- Order: 1059, then 1062. They are independent (1062 redefines nothing); number order.
-- Both are common files (both deployment modes), idempotent, not folded into the setup files, service role only, each in its own
-- BEGIN/COMMIT. Paste each file whole into the SQL editor (or the Management API query endpoint) and run it.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. supabase/migrations/1059_lexical_gather_term_order.sql
--    Adds rag_runtime_settings key lexical_gather_term_order (pg_stats | tenant_df) to the 1044 CHECK constraint, the helper
--    rag_lexical_gather_term_order (SECURITY INVOKER, empty search_path, service role only) and rewrites hybrid_search_chunks in
--    place (marker lexical-gather-term-order). Inert: no row (and no session value) keeps the 1043 pg_stats order byte for byte,
--    and it is read only while the gather bound (lexical_gather_limit) is set. Do NOT insert a lexical_gather_term_order row:
--    the 04-56 bench gate read FAIL (TO-5); turning it on is a separate owner decision.
--    Needs 1044 (rag_runtime_settings), 0900 (lexical statistics tables) and the 1048 body with 1051 and 1052 applied; the
--    precheck stops with 55000 and changes nothing otherwise ("apply 1048, 1051 and 1052 first").
--    Re-run rules: after re-running 1044 or 1051, re-run 1059; after re-running 1048 (or 1026, 0932, 0936, 0938, 1035, 1036,
--    1043, 1044, 1046), re-run 1051, 1052 and then 1059.
--    Sites: general, medical, legal, finance — each where 1051 and 1052 are applied (pre-check below).

-- Pre-check 1059 (read only): expect all true.
SELECT to_regclass('public.rag_runtime_settings') IS NOT NULL AS has_1044_settings,
       to_regclass('public.rag_lexical_df') IS NOT NULL AND to_regclass('public.rag_lexical_corpus') IS NOT NULL AS has_0900_stats,
       EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'hybrid_search_chunks'
               AND strpos(p.prosrc, 'dense-profile-scope') > 0) AS has_1051,
       to_regprocedure('public.rag_halfvec_profile_indexes()') IS NOT NULL AS has_1052;

-- Check 1059 (read only)
SELECT p.oid::regprocedure::text AS fn, p.prosecdef, p.proconfig,
       strpos(p.prosrc, 'lexical-gather-term-order') > 0             AS term_order_patched,
       strpos(p.prosrc, 'rs-fallback:gather') > 0                    AS keeps_1044_fallback,
       strpos(p.prosrc, 'dense-profile-scope') > 0                   AS keeps_1051,
       has_function_privilege('service_role', p.oid, 'EXECUTE')      AS sr_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE')     AS auth_exec,
       has_function_privilege('anon', p.oid, 'EXECUTE')              AS anon_exec
FROM pg_proc p
WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('hybrid_search_chunks', 'rag_lexical_gather_term_order')
ORDER BY 1;
-- Expect: hybrid_search_chunks: term_order_patched, keeps_1044_fallback, keeps_1051 true; proconfig holds search_path="" and
--   statement_timeout=15s. rag_lexical_gather_term_order: prosecdef false, proconfig {search_path=""}, term_order_patched false.
--   Both: sr_exec true, auth_exec false, anon_exec false.
SELECT pg_get_constraintdef(c.oid) LIKE '%lexical_gather_term_order%' AS constraint_knows_key
FROM pg_constraint c WHERE c.conname = 'rag_runtime_settings_known';
SELECT count(*) AS term_order_rows FROM public.rag_runtime_settings WHERE key = 'lexical_gather_term_order';
-- Expect: constraint_knows_key true; term_order_rows 0 (off).

-- ---------------------------------------------------------------------------------------------------------------
-- 2. supabase/migrations/1062_lexical_index_advice.sql
--    Adds rag_lexical_index_advice() (read-only report: STABLE, SECURITY INVOKER, empty search_path, statement_timeout 60s,
--    service role only). Redefines nothing, no table, column or index, no re-run rule. Needs document_chunks.lexical_tsv (0401)
--    and chunking_profile_id; precheck 55000 otherwise. Sites: all four.

-- Check 1062 (read only)
SELECT p.oid::regprocedure::text AS fn, p.prosecdef, p.provolatile, p.proconfig,
       has_function_privilege('service_role', p.oid, 'EXECUTE')  AS sr_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
       has_function_privilege('anon', p.oid, 'EXECUTE')          AS anon_exec
FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'rag_lexical_index_advice';
-- Expect: one row; prosecdef false; provolatile 's'; proconfig {search_path="", statement_timeout=60s}; sr_exec true,
--   auth_exec false, anon_exec false.

-- The advice itself (read only; counts in the 0 / 1 / 2+ form, never a tenant key). Run as the service role (SQL editor is fine):
SELECT tenants, profiles, counts_source, counts_complete, btree_gin_installed, index_present, index_valid, advice
FROM public.rag_lexical_index_advice();
-- Same report from the app host: npm run rag:lexstats -- index

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Index 1045 (idx_document_chunks_lexical_tenant_profile): build it only where the advice reads build_1045 (more than one
--    tenant or chunking profile holds lexical text), and rebuild it where it reads invalid_rebuild. Keep 0401 everywhere.
--    Follow .planning/quick/261208-lpgin-lexical-narrow-gin/OWNER-APPLY.md (btree_gin in schema extensions, then
--    CREATE INDEX CONCURRENTLY, one statement at a time, outside a transaction, from the SQL editor: the Management API's
--    ~2 minute limit can leave an INVALID index). The advice row's create_sql and drop_sql print the exact statements.
--    Afterwards re-run the advice query: expect advice = present.
