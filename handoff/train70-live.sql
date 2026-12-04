-- Train 70 live SQL (ci/merge-train-70, built on main 036062be). Migration added by train 70:
--   1026_medical_lexical_latency.sql   fix/medical-lexical-latency @ 98c6400db (common file, both modes; idempotent; not folded)
-- Number 1026 is used once across the train's branches (11-08, 10-10, quick-med-feature-compare carry no migration).
-- NONE of this is applied live until the owner starts it. Owner desk, MEDICAL project only:
--   Supabase project fsgaeysipkukqoocgzbx (Vercel rag-med). Not production myRAG, not legal, not finance (see the end of this file).
-- Read-only check on 2026-12-04 (debug session): hybrid_search_chunks there is the 0936 body and rag_bm25_search_chunks the 0938 body,
-- so 1026's precheck (55000 otherwise) passes and its bodies replace exactly those.
-- Effect: both lexical queries add `c.chunking_profile_id = ANY(<request's effective profiles, + legacy>)`, implied by the existing EXISTS,
-- so they return the same rows; the new partial index lets the lexical leg start from the request's live rows instead of a sequential
-- scan (65-68 s measured on the long question). The dense query is unchanged (the index predicate names lexical_tsv, which it never tests).
-- Run each step on its own, in order. Step 1 cannot run inside a transaction (do not wrap it in BEGIN).

-- ---------------------------------------------------------------- Step 1: partial index, built without blocking writes
-- About 400k index entries, roughly 15-20 MB.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_live_profile
  ON public.document_chunks (tenant_key, chunking_profile_id)
  WHERE is_current AND status IN ('ready', 'variant') AND lexical_tsv IS NOT NULL;

-- Step 1 check (expect one row, indisvalid = true). If false: DROP INDEX CONCURRENTLY public.idx_document_chunks_live_profile; then repeat step 1.
SELECT indexrelid::regclass AS index, indisvalid
FROM pg_index WHERE indexrelid = 'public.idx_document_chunks_live_profile'::regclass;

-- ---------------------------------------------------------------- Step 2: apply 1026
-- Paste supabase/migrations/1026_medical_lexical_latency.sql (from main once train 70 merges) as ONE batch. It has its own BEGIN/COMMIT;
-- its CREATE INDEX IF NOT EXISTS is a no-op after step 1. It sets its own grants (service_role only); no 0410 re-run is needed
-- (0410 and 1024 do not list these two functions).

-- Step 2 check (expect two rows, each overloads = 1, live_profile = true, anon_exec = false, auth_exec = false, service_exec = true).
SELECT p.proname,
       count(*) OVER (PARTITION BY p.proname) AS overloads,
       pg_catalog.strpos(p.prosrc, 'live-profile-filter') > 0 AS live_profile,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks');

-- ---------------------------------------------------------------- Step 3: timing check (read-only, rolled back)
-- The long-question lexical leg. Before: 65-68 s (Seq Scan on document_chunks, 461k rows, 1.3M buffers).
-- Expect: legs returned and a few seconds at most, cold (well under the 16 s search timeout).
BEGIN;
SELECT pg_catalog.set_config('my.t0', pg_catalog.clock_timestamp()::text, true);
CREATE TEMP TABLE _r ON COMMIT DROP AS
SELECT leg, count(*) AS n
FROM public.hybrid_search_chunks(
  'o:83d6f698-2623-49e5-9188-ad3326198cfa', 'openai-3-small-1536', NULL,
  ARRAY['quali','effetti','indesiderati','piu','comuni','cosa','devo','fare','se','dimentico','prendere','dose','medicinale'],
  0, 75)
GROUP BY leg;
SELECT (SELECT json_agg(_r) FROM _r) AS legs,
  round((extract(epoch FROM pg_catalog.clock_timestamp() - current_setting('my.t0')::timestamptz) * 1000)::numeric) AS ms;
ROLLBACK;

-- Optional plan check (rolled back): expect "idx_document_chunks_live_profile" in the lexical part, no Seq Scan on document_chunks.
-- BEGIN; EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM public.hybrid_search_chunks(<same arguments as step 3>); ROLLBACK;

-- Not SQL (Vercel env of the rag-med preview, after any running compare session has finished): RAG_HNSW_ITERATIVE_SCAN=relaxed_order.
-- Fixes the dense under-return (75 of 75 measured at the same latency; pgvector 0.8.2 there). Separate from 1026.

-- ---------------------------------------------------------------- Step 4: rollback (only if needed)
-- 1026 replaces both functions; to undo, re-run the files that define the previous bodies, in the documented order, each as one batch:
--   supabase/migrations/0932_access_bm25_search.sql, then 0936_identifier_document_filter.sql, then 0938_bm25_search_df_mode.sql
-- (never 0936 alone: its precheck stops with 55000 while 0938's p_df_mode is in place; start from 0932). Then, on its own:
-- DROP INDEX CONCURRENTLY IF EXISTS public.idx_document_chunks_live_profile;
-- Rollback check: the Step 2 query shows live_profile = false for both rows, and the Step 1 query errors (index gone).

-- ---------------------------------------------------------------- Other projects
-- 1026 is needed on every project once it turns on the lexical leg (RAG_PIPELINE=v2 with RAG_LEXICAL_SEARCH=true), and matters most where
-- the table holds variant chunks of inactive chunking profiles or many stale rows:
--   production myRAG  - lexical search is OFF today (legacy / no lexical leg): 1026 harmless now; apply before flipping lexical on.
--   legal site        - apply before its lexical search is turned on (or now: harmless while the leg is off).
--   finance site      - same as legal.
-- Harmless now because: the dense query is byte-for-byte the 0936 one; the lexical queries return the same rows (the added test is implied
-- by the existing EXISTS); the only standing cost is one small partial index (rows with a lexical_tsv only) on document_chunks writes.
-- Each project uses the same order: step 1 (CONCURRENTLY), step 2, step 2 check. Prerequisite: 0936 and 0938 applied there (1026's
-- precheck stops with 55000 otherwise: apply the 0932 -> 0936 -> 0938 chain first). Operator rule from here on: after re-running 0936 or
-- 0938 (or any file whose rules re-run them), re-run 1026.
