-- Owner desk: live fix for debug medical-lexical-latency (branch fix/medical-lexical-latency, migration 1026).
-- Target: the medical Supabase project fsgaeysipkukqoocgzbx (Vercel rag-med) only. Not for production myRAG or legal.
-- Checked read-only on 2026-12-04: hybrid_search_chunks there is byte-identical to 0936 and rag_bm25_search_chunks has the 0938 body
-- (md5 of prosrc e376bd84501c2cb1219aad3637b48900), so 1026's precheck passes and its bodies replace exactly those.
-- Run the steps in order, each on its own (step 1 cannot run inside a transaction).

-- Step 1: the partial index, built without blocking writes (about 400k index entries, roughly 15-20 MB).
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_document_chunks_live_profile
  ON public.document_chunks (tenant_key, chunking_profile_id)
  WHERE is_current AND status IN ('ready', 'variant') AND lexical_tsv IS NOT NULL;

-- Step 1 check: the index is valid (expect one row, indisvalid = true). If false, DROP INDEX CONCURRENTLY it and repeat step 1.
SELECT indexrelid::regclass, indisvalid FROM pg_index WHERE indexrelid = 'public.idx_document_chunks_live_profile'::regclass;

-- Step 2: apply supabase/migrations/1026_medical_lexical_latency.sql from the branch, as one batch (it has its own BEGIN/COMMIT; its
-- CREATE INDEX IF NOT EXISTS is a no-op after step 1).

-- Step 3 (read-only check, rolled back): the long-question lexical leg. Before: 65-68 s (Seq Scan on document_chunks, 461k rows read,
-- 1.3M buffers). Expect a scan of idx_document_chunks_live_profile and a few seconds at most, cold.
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

-- Step 4 (not SQL; Vercel env of the rag-med preview, after the running compare session has finished): RAG_HNSW_ITERATIVE_SCAN=relaxed_order.
-- It fixes the dense under-return (HNSW candidates post-filtered by tenant and chunking profile; 58 of 75 returned for a stored vector,
-- 1 of 75 in the failing trace); measured on this database: 75 of 75 at the same latency (83-86 ms warm). pgvector here is 0.8.2.

-- Rollback (only if needed): re-run 0932, 0936 and 0938 in that order (the documented order), then
-- DROP INDEX CONCURRENTLY IF EXISTS public.idx_document_chunks_live_profile;
