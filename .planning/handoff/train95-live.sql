-- Train 95 owner desk: migrations 1034, 1035, 1036 (in this order).
-- Run with psql from the repository root:  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f .planning/handoff/train95-live.sql
-- Through the Management API (database/query) or the Supabase MCP, send each step's precondition query first, then the
-- migration file's text unchanged. Each file is idempotent and has its own 55000 precheck.
--
-- Which databases:
--   production   ppvywaxrycaxrtrrditl  1034, 1035, 1036 (owner in person; one combined migration via the Supabase MCP)
--   medical      fsgaeysipkukqoocgzbx  1034, 1035, 1036
--   legal        qxtrsysycjypvnamozzt  1034, 1036 only (1035 already applied 2026-12-06, handoff/legal-1035-desk.md;
--                                      re-running 1035 is harmless, it is idempotent)
--   finance      muqcvcufvtfwhmrhqdjc  1034, 1035, 1036
-- 1035 and 1036 need 1026 first (their precheck stops with 55000 otherwise). Where 1026 is applied after 1033, re-run 1033
-- (AGENTS.md publish-hot-flip rule) before 1035.
-- Nothing here changes behaviour by default: 1034 adds tables columns and functions that only RAG_REFUSAL_FLOOR_CALIBRATED=true
-- reads (default false); 1035 caps the ts_rank_cd lexical leg (same rows when matches <= cap); 1036 is inert until
-- rag.bm25_first_pass_limit is set.

\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------------------------------------------
-- 1. 1034 calibrated similarity floor (plan 04-48)
-- Precondition: embedding_profiles exists with score_calibration. Expect: true.
SELECT EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'embedding_profiles' AND column_name = 'score_calibration'
) AS pre_1034_ok;
\ir ../../supabase/migrations/1034_similarity_floor_calibration.sql
-- Verify: 3 functions, 2 columns.
SELECT count(*) AS fn_1034 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('rag_record_similarity_floor', 'rag_rollback_similarity_floor', 'rag_similarity_floor_status');
-- Rollback 1034 (only while no floor was recorded: floor_calibration IS NULL on every profile and score_calibration holds no
-- context_threshold_calibrated / context_threshold_translated_calibrated key; otherwise run rag:embedding rollback-floor first):
--   BEGIN;
--   DROP FUNCTION IF EXISTS public.rag_record_similarity_floor(text, jsonb, text);
--   DROP FUNCTION IF EXISTS public.rag_rollback_similarity_floor(text, text);
--   DROP FUNCTION IF EXISTS public.rag_similarity_floor_status(text);
--   ALTER TABLE public.embedding_profiles DROP COLUMN IF EXISTS floor_calibration_previous;
--   ALTER TABLE public.embedding_profiles DROP COLUMN IF EXISTS floor_calibration;
--   COMMIT;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. 1035 bounded ts_rank_cd lexical leg (debug lexical-leg-unbounded-rank). Skip on legal (already applied).
-- Precondition: the 1026 hybrid_search_chunks is in place. Expect: true.
SELECT EXISTS (
  SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'
    AND p.proargnames @> ARRAY['p_identifiers_norm', 'p_access_keys', 'p_access_all']::text[]
    AND strpos(p.prosrc, 'identifier-document-filter:begin') > 0
    AND strpos(p.prosrc, 'live-profile-filter') > 0
) AS pre_1035_ok;
\ir ../../supabase/migrations/1035_lexical_leg_bounded_rank.sql
-- Verify: exactly one overload, carrying the cap.
SELECT count(*) AS overloads, bool_and(strpos(p.prosrc, 'lexical_candidate_limit') > 0) AS capped
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks';
-- Rollback 1035: re-run 1026_medical_lexical_latency.sql (uncapped body), then 1033_publish_hot_flip.sql (1026-after-1033 rule).
-- Session-only rollback without DDL: SET rag.lexical_candidate_limit = '0'.

-- ---------------------------------------------------------------------------------------------------------------
-- 3. 1036 bounded BM25 first pass (debug bm25-first-pass-unbounded). Apply after 1035.
-- Precondition: the 1026 rag_bm25_search_chunks is in place. Expect: true.
SELECT EXISTS (
  SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'rag_bm25_search_chunks'
    AND p.proargnames @> ARRAY['p_identifiers_norm', 'p_access_keys', 'p_access_all', 'p_df_mode']::text[]
    AND strpos(p.prosrc, 'live-profile-filter') > 0
) AS pre_1036_ok;
\ir ../../supabase/migrations/1036_bm25_first_pass_bounded.sql
-- Verify: exactly one overload, reading the setting.
SELECT count(*) AS overloads, bool_and(strpos(p.prosrc, 'bm25_first_pass_limit') > 0) AS bounded
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'rag_bm25_search_chunks';
-- 1036 is inert until the setting is on. Turning it on (needs an eval gate before it becomes a default):
--   ALTER ROLE authenticator SET rag.bm25_first_pass_limit = '1';
-- Rollback 1036: ALTER ROLE authenticator RESET rag.bm25_first_pass_limit; for the body, re-run 1026, then 1033 (see above),
-- then 1035 (1026 re-run rule).
