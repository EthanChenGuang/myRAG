-- Site catch-up, legal database qxtrsysycjypvnamozzt (rag-leg, branch legal-site-release at 036062be), audit 2026-12-06 (.planning/handoff/site-db-audit-2026-12-06.md).
-- Brings the schema up to what main (022b1a6f7) expects, before the site moves from its release branch to main.
-- Owner desk only; nothing here was run by the audit. Run with psql from the repository root:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f .planning/handoff/site-catchup-legal.sql
-- Through the Management API (database/query) or the Supabase MCP, send each step's precondition query first, then the
-- migration file's text unchanged. Every file is idempotent.
-- Steps: 0993, 1023, 1024, 1025, 1027, 1034, 1036, 0410 (in this order). 1026, 1028-1033 and 1035 are present (1035 applied 2026-12-06, legal-1035-desk.md).
-- Nothing here changes behaviour by default (every new path sits behind a switch that is off); 1024 and 0410 only tighten grants.

\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------------------------------------------
-- 1. 0993_review_items_relabel_access_sets.sql
-- Precondition: rag_review_items and 0934's rag_caller_reads_access_sets exist. Expect: true.
SELECT to_regclass('public.rag_review_items') IS NOT NULL AND SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_caller_reads_access_sets') AS pre_0993_ok;
\ir ../../supabase/migrations/0993_review_items_relabel_access_sets.sql
-- Verify: Expect: true, true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_access_groups_propagate_review_items') AS fn_ok,
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'rag_documents_access_groups_propagate_review_items') AS trg_ok;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. 1023_source_recheck_access_groups.sql
-- Precondition: 0920-0922 access columns and rag_access_enforced exist. Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_access_enforced') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='document_chunks' AND column_name='access_groups') AS pre_1023_ok;
\ir ../../supabase/migrations/1023_source_recheck_access_groups.sql
-- Verify: Expect: true (rag_source_recheck takes p_access_keys and p_access_all).
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_source_recheck' AND p.proargnames @> ARRAY['p_access_keys','p_access_all']::text[]) AS recheck_access_ok;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. 1024_base_invoker_function_grants.sql
-- Precondition: none (every function is guarded with to_regprocedure).
\ir ../../supabase/migrations/1024_base_invoker_function_grants.sql
-- Verify: Expect: NULL (anon can execute none of the three sample functions).
SELECT string_agg(p.proname, ',') AS anon_exec FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
  AND p.proname IN ('set_last_updated_timestamp','update_document_url_by_filename','update_org_storage') AND has_function_privilege('anon', p.oid, 'EXECUTE');

-- ---------------------------------------------------------------------------------------------------------------
-- 4. 1025_source_reconcile_run_merge.sql
-- Precondition: 0729's pause_reason column exists. Expect: true.
SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='rag_source_reconcile_runs' AND column_name='pause_reason') AS pre_1025_ok;
\ir ../../supabase/migrations/1025_source_reconcile_run_merge.sql
-- Verify: Expect: md5 equals the one of the file body (compare with the prod database or a fresh re-run; it must differ from the 0721 body).
SELECT md5(prosrc) FROM pg_proc WHERE proname = 'rag_source_reconcile_run_record';

-- ---------------------------------------------------------------------------------------------------------------
-- 5. 1027_chunking_profile_retire_purge.sql
-- Precondition: chunking profile registry exists. Expect: true.
SELECT to_regclass('public.chunking_profiles') IS NOT NULL AS pre_1027_ok;
\ir ../../supabase/migrations/1027_chunking_profile_retire_purge.sql
-- Verify: Expect: true, true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_retire_chunking_profile') AS retire_ok, SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_chunking_usage_page') AS usage_ok;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. 1034_similarity_floor_calibration.sql
-- Precondition: embedding_profiles has score_calibration. Expect: true.
SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='embedding_profiles' AND column_name='score_calibration') AS pre_1034_ok;
\ir ../../supabase/migrations/1034_similarity_floor_calibration.sql
-- Verify: Expect: 3, 2.
SELECT (SELECT count(*) FROM pg_proc WHERE proname IN ('rag_record_similarity_floor','rag_rollback_similarity_floor','rag_similarity_floor_status')) AS fn_1034,
  (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='embedding_profiles' AND column_name IN ('floor_calibration','floor_calibration_previous')) AS col_1034;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. 1036_bm25_first_pass_bounded.sql
-- Precondition: the 1026 rag_bm25_search_chunks is in place, 1035 applied. Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_bm25_search_chunks' AND p.proargnames @> ARRAY['p_identifiers_norm','p_access_keys','p_access_all','p_df_mode']::text[] AND strpos(p.prosrc, 'live-profile-filter') > 0) AS pre_1036_ok;
\ir ../../supabase/migrations/1036_bm25_first_pass_bounded.sql
-- Verify: Expect: 1, true.
SELECT count(*) AS overloads, bool_and(strpos(p.prosrc, 'bm25_first_pass_limit') > 0) AS bounded FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'rag_bm25_search_chunks';

-- ---------------------------------------------------------------------------------------------------------------
-- 8. 0410_security_definer_rpc_grants.sql
-- Precondition: none; last step, it re-applies the service-role grants of every function above (main's copy covers 1034).
\ir ../../supabase/migrations/0410_security_definer_rpc_grants.sql
-- Verify: Expect: false (anon cannot run the 1034 writer).
SELECT has_function_privilege('anon', 'public.rag_record_similarity_floor(text, jsonb, text)', 'EXECUTE') AS anon_can_run_1034;
