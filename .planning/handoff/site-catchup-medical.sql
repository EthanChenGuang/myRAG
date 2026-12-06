-- Site catch-up, medical database fsgaeysipkukqoocgzbx (rag-med, branch medical-site-release at 036062be (train 69)), audit 2026-12-06 (.planning/handoff/site-db-audit-2026-12-06.md).
-- Brings the schema up to what main (022b1a6f7) expects, before the site moves from its release branch to main.
-- Owner desk only; nothing here was run by the audit. Run with psql from the repository root:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f .planning/handoff/site-catchup-medical.sql
-- Through the Management API (database/query) or the Supabase MCP, send each step's precondition query first, then the
-- migration file's text unchanged. Every file is idempotent.
-- Steps: 0993, 1021, 1023, 1024, 1025, 1028, 1029, 1030, 1031, 1032, 1033, 1034, 1035, 1036, 0410 (in this order). 1026 and 1027 are present. 1033 is the heavy step: document_chunks holds about 289,000 rows here; build its two indexes
-- CONCURRENTLY first (file header). 1028 -> 1029 -> 1030 -> 1031 -> 1032 is the AGENTS.md re-run order; never stop after 1028.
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
-- 2. 1021_injection_verdicts.sql
-- Precondition: 0747's purge inventory is in place. Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_purge_store_inventory') AND SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_purge_foreign_stores') AS pre_1021_ok;
\ir ../../supabase/migrations/1021_injection_verdicts.sql
-- Verify: Expect: true, 3.
SELECT to_regclass('public.rag_injection_verdicts') IS NOT NULL AS table_ok,
  (SELECT count(*) FROM pg_proc WHERE proname IN ('rag_injection_verdicts_write','rag_injection_verdicts_read','rag_purge_hook_injection_verdicts')) AS fn_1021;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. 1023_source_recheck_access_groups.sql
-- Precondition: 0920-0922 access columns and rag_access_enforced exist. Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_access_enforced') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='document_chunks' AND column_name='access_groups') AS pre_1023_ok;
\ir ../../supabase/migrations/1023_source_recheck_access_groups.sql
-- Verify: Expect: true (rag_source_recheck takes p_access_keys and p_access_all).
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_source_recheck' AND p.proargnames @> ARRAY['p_access_keys','p_access_all']::text[]) AS recheck_access_ok;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. 1024_base_invoker_function_grants.sql
-- Precondition: none (every function is guarded with to_regprocedure).
\ir ../../supabase/migrations/1024_base_invoker_function_grants.sql
-- Verify: Expect: NULL (anon can execute none of the three sample functions).
SELECT string_agg(p.proname, ',') AS anon_exec FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
  AND p.proname IN ('set_last_updated_timestamp','update_document_url_by_filename','update_org_storage') AND has_function_privilege('anon', p.oid, 'EXECUTE');

-- ---------------------------------------------------------------------------------------------------------------
-- 5. 1025_source_reconcile_run_merge.sql
-- Precondition: 0729's pause_reason column exists. Expect: true.
SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='rag_source_reconcile_runs' AND column_name='pause_reason') AS pre_1025_ok;
\ir ../../supabase/migrations/1025_source_reconcile_run_merge.sql
-- Verify: Expect: md5 equals the one of the file body (compare with the prod database or a fresh re-run; it must differ from the 0721 body).
SELECT md5(prosrc) FROM pg_proc WHERE proname = 'rag_source_reconcile_run_record';

-- ---------------------------------------------------------------------------------------------------------------
-- 6. 1028_ingest_retry_resume.sql
-- Precondition: rag_set_document_fields and rag_retry_ingestion_job exist. Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_set_document_fields') AND SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_retry_ingestion_job') AS pre_1028_ok;
\ir ../../supabase/migrations/1028_ingest_retry_resume.sql
-- Verify: with 1029 below (1028 alone is never a finished state).

-- ---------------------------------------------------------------------------------------------------------------
-- 7. 1029_ingest_writer_guards.sql
-- Precondition: 1028 applied just above (never 1028 alone). Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_mark_document_failed') AS pre_1029_ok;
\ir ../../supabase/migrations/1029_ingest_writer_guards.sql
-- Verify: Expect: true (status-transition guard in rag_set_document_fields).
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_set_document_fields' AND strpos(p.prosrc, 'invalid_status_transition') > 0) AS guard_ok;

-- ---------------------------------------------------------------------------------------------------------------
-- 8. 1030_ingest_fail_keeps_deleted.sql
-- Precondition: 1029 applied just above. Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_fail_ingestion_job') AND SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_advance_ingestion_job') AS pre_1030_ok;
\ir ../../supabase/migrations/1030_ingest_fail_keeps_deleted.sql
-- Verify: Expect: true (retry refuses a deleted version).
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_retry_ingestion_job' AND strpos(p.prosrc, 'document_deleted') > 0) AS retry_ok;

-- ---------------------------------------------------------------------------------------------------------------
-- 9. 1031_large_version_writer_timeouts.sql
-- Precondition: none (after 1028-1030, which reset SET clauses).
\ir ../../supabase/migrations/1031_large_version_writer_timeouts.sql
-- Verify: Expect: 0 (every one of the 14 writers carries statement_timeout).
SELECT count(*) AS without_timeout FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN ('rag_approve_upload','rag_hold_document_for_review','rag_mark_document_failed','rag_publish_deferred_ingestion_job','rag_publish_document_version','rag_reject_upload','rag_release_quarantine_reasons','rag_retry_ingestion_job','rag_set_document_effective_dates','rag_set_document_fields','rag_set_upload_scopes','rag_soft_delete_document','rag_write_chunks','rag_write_profile_chunks')
  AND NOT coalesce(array_to_string(proconfig, ',') LIKE '%statement_timeout%', false);

-- ---------------------------------------------------------------------------------------------------------------
-- 10. 1032_whole_version_writer_timeouts.sql
-- Precondition: 1031 applied (or present). Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_publish_document_version' AND array_to_string(p.proconfig, ',') LIKE '%statement_timeout%') AS pre_1032_ok;
\ir ../../supabase/migrations/1032_whole_version_writer_timeouts.sql
-- Verify: Expect: 4, 0.
SELECT (SELECT count(*) FROM pg_proc WHERE proname IN ('rag_rebuild_page_begin','rag_rebuild_page_room','rag_rebuild_page_spend','rag_rollout_rebuild_sync_page')) AS page_fns,
  (SELECT count(*) FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN ('rag_rebuild_activate','rag_rebuild_rollback','rag_set_document_scopes','rag_set_document_access_groups','rag_connector_apply_access','rag_rollout_start','rag_confirm_supersession','rag_undo_supersession')
     AND NOT coalesce(array_to_string(proconfig, ',') LIKE '%statement_timeout%', false)) AS without_timeout;

-- ---------------------------------------------------------------------------------------------------------------
-- 11. 1033_publish_hot_flip.sql
-- Precondition: 1026 index in place; no index on document_chunks other than the two 1033 redefines names is_current or status. Expect: true, NULL.
-- Live table: build the two indexes CONCURRENTLY under temporary names first (file header; .planning/debug/legal-supersede-publish/train-live.sql).
SELECT to_regclass('public.idx_document_chunks_live_profile') IS NOT NULL AS pre_1033_ok,
  (SELECT string_agg(indexrelid::regclass::text, ',') FROM pg_index WHERE indrelid = 'public.document_chunks'::regclass
     AND pg_get_indexdef(indexrelid) ~ 'is_current|status'
     AND indexrelid::regclass::text NOT IN ('idx_document_chunks_live_profile','idx_document_chunks_tenant_current_id')) AS other_blocking_idx;
\ir ../../supabase/migrations/1033_publish_hot_flip.sql
-- Verify: Expect: {fillfactor=50}, NULL.
SELECT (SELECT reloptions::text FROM pg_class WHERE oid = 'public.document_chunks'::regclass) AS reloptions,
  (SELECT string_agg(indexrelid::regclass::text, ',') FROM pg_index WHERE indrelid = 'public.document_chunks'::regclass AND pg_get_indexdef(indexrelid) ~ 'is_current|status') AS idx_naming_flip_cols;

-- ---------------------------------------------------------------------------------------------------------------
-- 12. 1034_similarity_floor_calibration.sql
-- Precondition: embedding_profiles has score_calibration. Expect: true.
SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='embedding_profiles' AND column_name='score_calibration') AS pre_1034_ok;
\ir ../../supabase/migrations/1034_similarity_floor_calibration.sql
-- Verify: Expect: 3, 2.
SELECT (SELECT count(*) FROM pg_proc WHERE proname IN ('rag_record_similarity_floor','rag_rollback_similarity_floor','rag_similarity_floor_status')) AS fn_1034,
  (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='embedding_profiles' AND column_name IN ('floor_calibration','floor_calibration_previous')) AS col_1034;

-- ---------------------------------------------------------------------------------------------------------------
-- 13. 1035_lexical_leg_bounded_rank.sql
-- Precondition: the 1026 hybrid_search_chunks is in place. Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks' AND p.proargnames @> ARRAY['p_identifiers_norm','p_access_keys','p_access_all']::text[] AND strpos(p.prosrc, 'identifier-document-filter:begin') > 0 AND strpos(p.prosrc, 'live-profile-filter') > 0) AS pre_1035_ok;
\ir ../../supabase/migrations/1035_lexical_leg_bounded_rank.sql
-- Verify: Expect: 1, true.
SELECT count(*) AS overloads, bool_and(strpos(p.prosrc, 'lexical_candidate_limit') > 0) AS capped FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'hybrid_search_chunks';

-- ---------------------------------------------------------------------------------------------------------------
-- 14. 1036_bm25_first_pass_bounded.sql
-- Precondition: the 1026 rag_bm25_search_chunks is in place, 1035 applied. Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_bm25_search_chunks' AND p.proargnames @> ARRAY['p_identifiers_norm','p_access_keys','p_access_all','p_df_mode']::text[] AND strpos(p.prosrc, 'live-profile-filter') > 0) AS pre_1036_ok;
\ir ../../supabase/migrations/1036_bm25_first_pass_bounded.sql
-- Verify: Expect: 1, true.
SELECT count(*) AS overloads, bool_and(strpos(p.prosrc, 'bm25_first_pass_limit') > 0) AS bounded FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'rag_bm25_search_chunks';

-- ---------------------------------------------------------------------------------------------------------------
-- 15. 0410_security_definer_rpc_grants.sql
-- Precondition: none; last step, it re-applies the service-role grants of every function above (main's copy covers 1034).
\ir ../../supabase/migrations/0410_security_definer_rpc_grants.sql
-- Verify: Expect: false (anon cannot run the 1034 writer).
SELECT has_function_privilege('anon', 'public.rag_record_similarity_floor(text, jsonb, text)', 'EXECUTE') AS anon_can_run_1034;
