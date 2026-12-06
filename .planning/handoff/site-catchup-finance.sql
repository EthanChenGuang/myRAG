-- Site catch-up, finance database muqcvcufvtfwhmrhqdjc (finance site, branch finance-site-release at 036062be), audit 2026-12-06 (.planning/handoff/site-db-audit-2026-12-06.md).
-- Brings the schema up to what main (022b1a6f7) expects, before the site moves from its release branch to main.
-- Owner desk only; nothing here was run by the audit. Run with psql from the repository root:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f .planning/handoff/site-catchup-finance.sql
-- Through the Management API (database/query) or the Supabase MCP, send each step's precondition query first, then the
-- migration file's text unchanged. Every file is idempotent.
-- Steps: 1026, 1027, 1033, 1034, 1035, 1036, 0410 (in this order). 1028-1032 are present. 1026 must run before 1033 (1033 redefines the 1026 index; the 1026-after-1033 rule does not
-- apply because 1033 was never applied here: reloptions are empty and idx_document_chunks_tenant_current_id still names is_current).
-- Nothing here changes behaviour by default (every new path sits behind a switch that is off); 1024 and 0410 only tighten grants.

\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------------------------------------------
-- 1. 1026_medical_lexical_latency.sql
-- Precondition: 0936's hybrid_search_chunks and 0938's rag_bm25_search_chunks (p_df_mode) are in place. Expect: true.
-- Live table: build idx_document_chunks_live_profile with CREATE INDEX CONCURRENTLY first (see the file header); 1033 below redefines it anyway.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks' AND strpos(p.prosrc, 'identifier-document-filter:begin') > 0)
  AND SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_bm25_search_chunks' AND p.proargnames @> ARRAY['p_df_mode']::text[]) AS pre_1026_ok;
\ir ../../supabase/migrations/1026_medical_lexical_latency.sql
-- Verify: Expect: true, true.
SELECT bool_and(strpos(prosrc, 'live-profile-filter') > 0) AS bodies_ok, to_regclass('public.idx_document_chunks_live_profile') IS NOT NULL AS idx_ok
FROM pg_proc WHERE proname IN ('hybrid_search_chunks','rag_bm25_search_chunks');

-- ---------------------------------------------------------------------------------------------------------------
-- 2. 1027_chunking_profile_retire_purge.sql
-- Precondition: chunking profile registry exists. Expect: true.
SELECT to_regclass('public.chunking_profiles') IS NOT NULL AS pre_1027_ok;
\ir ../../supabase/migrations/1027_chunking_profile_retire_purge.sql
-- Verify: Expect: true, true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_retire_chunking_profile') AS retire_ok, SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_chunking_usage_page') AS usage_ok;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. 1033_publish_hot_flip.sql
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
-- 4. 1034_similarity_floor_calibration.sql
-- Precondition: embedding_profiles has score_calibration. Expect: true.
SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='embedding_profiles' AND column_name='score_calibration') AS pre_1034_ok;
\ir ../../supabase/migrations/1034_similarity_floor_calibration.sql
-- Verify: Expect: 3, 2.
SELECT (SELECT count(*) FROM pg_proc WHERE proname IN ('rag_record_similarity_floor','rag_rollback_similarity_floor','rag_similarity_floor_status')) AS fn_1034,
  (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='embedding_profiles' AND column_name IN ('floor_calibration','floor_calibration_previous')) AS col_1034;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. 1035_lexical_leg_bounded_rank.sql
-- Precondition: the 1026 hybrid_search_chunks is in place. Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks' AND p.proargnames @> ARRAY['p_identifiers_norm','p_access_keys','p_access_all']::text[] AND strpos(p.prosrc, 'identifier-document-filter:begin') > 0 AND strpos(p.prosrc, 'live-profile-filter') > 0) AS pre_1035_ok;
\ir ../../supabase/migrations/1035_lexical_leg_bounded_rank.sql
-- Verify: Expect: 1, true.
SELECT count(*) AS overloads, bool_and(strpos(p.prosrc, 'lexical_candidate_limit') > 0) AS capped FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'hybrid_search_chunks';

-- ---------------------------------------------------------------------------------------------------------------
-- 6. 1036_bm25_first_pass_bounded.sql
-- Precondition: the 1026 rag_bm25_search_chunks is in place, 1035 applied. Expect: true.
SELECT SELECT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'rag_bm25_search_chunks' AND p.proargnames @> ARRAY['p_identifiers_norm','p_access_keys','p_access_all','p_df_mode']::text[] AND strpos(p.prosrc, 'live-profile-filter') > 0) AS pre_1036_ok;
\ir ../../supabase/migrations/1036_bm25_first_pass_bounded.sql
-- Verify: Expect: 1, true.
SELECT count(*) AS overloads, bool_and(strpos(p.prosrc, 'bm25_first_pass_limit') > 0) AS bounded FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'rag_bm25_search_chunks';

-- ---------------------------------------------------------------------------------------------------------------
-- 7. 0410_security_definer_rpc_grants.sql
-- Precondition: none; last step, it re-applies the service-role grants of every function above (main's copy covers 1034).
\ir ../../supabase/migrations/0410_security_definer_rpc_grants.sql
-- Verify: Expect: false (anon cannot run the 1034 writer).
SELECT has_function_privilege('anon', 'public.rag_record_similarity_floor(text, jsonb, text)', 'EXECUTE') AS anon_can_run_1034;
