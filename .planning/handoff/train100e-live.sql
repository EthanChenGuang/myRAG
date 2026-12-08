-- Merge train 100e: migrations new on main with this train, in number order, each with a read-only check.
-- Operator action (owner approval per site): apply on each live database, then run the checks.
-- New in this train: 1044 (quick gather-limit-default), 1045 (quick 261208-lpgin), 1046 (quick 261208-srt). 1041 (I-8b) is not merged yet; it is
-- added here, in number order before 1044, when it joins the train.
-- 1044, 1045 and 1046 are independent: 1045 redefines no function; 1044 rewrites two bodies from pg_get_functiondef, which keeps
-- any SET clause, so a later re-run of 1044 keeps 1046's statement_timeout; 1046 only ALTERs proconfig. Apply in number order.

-- ---------------------------------------------------------------------------------------------------------------
-- 1041 (I-8b): pending, not in this train yet.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. supabase/migrations/1044_lexical_gather_default.sql
--    Needs 1036 and 1043 applied (precheck 55000 otherwise). Common file, idempotent, not folded.
--    Adds public.rag_runtime_settings (empty) and patches hybrid_search_chunks / rag_bm25_search_chunks in place to read it.
--    Inert until the owner inserts rows (.planning/quick/gather-limit-default/OWNER-APPLY.md, step 2); no row = unchanged search.
--    Re-run rule: after re-running 1043 (or 1026, 0932, 0936, 0938, 1035, 1036), re-run 1044.

-- Check 1044 (read only)
SELECT p.proname,
       strpos(p.prosrc, 'rs-fallback:gather') > 0     AS gather_patched,
       strpos(p.prosrc, 'rs-fallback:first-pass') > 0 AS fp_patched,
       p.prosecdef, p.proconfig,
       has_function_privilege('anon', p.oid, 'EXECUTE')          AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks');
-- Expect: gather_patched = true on both; fp_patched = true on rag_bm25_search_chunks only; prosecdef = false;
-- proconfig = {search_path=""} before 1046, {search_path="",statement_timeout=15s} after it; anon_exec = auth_exec = false.

SELECT c.relrowsecurity,
       (SELECT count(*) FROM pg_policy p WHERE p.polrelid = c.oid)  AS policies,
       has_table_privilege('anon', c.oid, 'SELECT')                 AS anon_sel,
       has_table_privilege('authenticated', c.oid, 'SELECT')        AS auth_sel,
       has_table_privilege('service_role', c.oid, 'SELECT')         AS sr_sel,
       has_table_privilege('service_role', c.oid, 'INSERT')         AS sr_ins
FROM pg_class c WHERE c.oid = 'public.rag_runtime_settings'::regclass;
-- Expect: true, 0, false, false, true, false.

-- ---------------------------------------------------------------------------------------------------------------
-- 2. supabase/migrations/1045_lexical_narrow_gin.sql
--    Needs 0401 (lexical_tsv) and the chunking profile column. Common file, idempotent, redefines nothing, no re-run rule.
--    Adds btree_gin (schema extensions) and idx_document_chunks_lexical_tenant_profile; the old 0401 index is kept.
--
--    MEDICAL (fsgaeysipkukqoocgzbx) and any live table with writes: do NOT run the file as is first. Its CREATE INDEX runs inside
--    BEGIN/COMMIT and takes a SHARE lock on document_chunks for the whole build. Build the index first with
--    CREATE INDEX CONCURRENTLY (outside any transaction, one statement per request through the Management API) as in
--    .planning/quick/261208-lpgin-lexical-narrow-gin/OWNER-APPLY.md; then run 1045, which finds the valid index and skips it
--    (an INVALID leftover from a failed concurrent build is dropped and rebuilt by the file, under the lock).
--    Same procedure is recommended on general, legal and finance.

-- Check 1045 (read only)
SELECT c.relname, i.indisvalid, pg_size_pretty(pg_relation_size(c.oid)) AS size, pg_get_indexdef(c.oid) AS def
FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
WHERE i.indrelid = 'public.document_chunks'::regclass
  AND c.relname IN ('idx_document_chunks_lexical_tsv', 'idx_document_chunks_lexical_tenant_profile');
-- Expect: both rows, indisvalid = true; the new definition names tenant_key, chunking_profile_id, lexical_tsv and
-- WHERE (lexical_tsv IS NOT NULL), and neither is_current nor status (1033 rule).

SELECT extname, n.nspname AS schema FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE extname = 'btree_gin';
-- Expect: one row (schema extensions on Supabase).

-- ---------------------------------------------------------------------------------------------------------------
-- 3. supabase/migrations/1046_search_rpc_statement_timeout.sql
--    ALTER FUNCTION ... SET statement_timeout = '15s' on every overload of hybrid_search_chunks, rag_bm25_search_chunks,
--    hybrid_search_translations, match_chunks_by_profile, match_document_chunks, match_documents_by_workspace.
--    Common file, idempotent, not folded; bodies and grants unchanged. Short ALTERs (brief ACCESS EXCLUSIVE on pg_proc rows only).
--    Re-run rule: after re-running any file that CREATE OR REPLACEs one of these functions (list in the file header, incl. 1043),
--    re-run 1046. Pre-checks and rollback: .planning/quick/261208-srt-search-rpc-timeout/OWNER-APPLY.md.

-- Check 1046 (read only)
SELECT p.oid::regprocedure::text AS fn, p.proconfig
FROM pg_proc p
WHERE p.pronamespace = 'public'::regnamespace
  AND p.proname IN ('hybrid_search_chunks','rag_bm25_search_chunks','hybrid_search_translations',
                    'match_chunks_by_profile','match_document_chunks','match_documents_by_workspace')
ORDER BY 1;
-- Expect: every row's proconfig holds search_path="" and statement_timeout=15s (any order).
