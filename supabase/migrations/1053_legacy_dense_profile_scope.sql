-- 1053: legacy dense RPCs read the legacy partial HNSW index under the dense profile scope (quick legacy-rpc-profile; follow-up B of
-- hnsw-profile-isolation, step 1). 1051 lets the dense leg of hybrid_search_chunks read one partial HNSW index per chunking profile, but
-- the legacy dense RPCs (RAG_PIPELINE=legacy chat and voice, and the media and general-overview stages of every pipeline, all through
-- vectorSearch in src/lib/rag/backend/supabase-rpc.ts) still read document_chunks.embedding without a profile test.
-- Those RPCs return status = 'ready' rows only, and the trigger rag_chunks_profile_status (0404, BEFORE INSERT OR UPDATE OF status,
-- chunking_profile_id) turns every 'ready' row of another chunking profile into 'variant'; so every row they can return has
-- chunking_profile_id = 'legacy', and adding the literal test dc.chunking_profile_id = 'legacy' leaves their filter unchanged while letting
-- the planner read the 1051 partial index of legacy (idx_dc_emb_p_legacy_<hash>, rag_dense_profile_indexes) instead of the full index.
-- The mode files rebuild match_document_chunks (single-tenant) and match_documents_by_workspace (multi-tenant) from their 1049 bodies; the
-- only addition is one block under public.rag_dense_profile_scope_on() (rag_runtime_settings key dense_profile_scope, 1051; marker
-- dense-profile-scope) in front of each float4 ANN-capable query: single-tenant, its float4 query; multi-tenant, the no-keys query and
-- the keys query above 1000 visible rows. The block runs the same query with the literal profile test, ordered by distance (so an HNSW
-- index can serve it), after public.rag_dense_scope_ann_settings (hnsw.iterative_scan = relaxed_order on pgvector 0.8 and later,
-- hnsw.ef_search = least(greatest(match_count * 2, 100), 1000), transaction-local, as the 1049 multi-tenant ANN branch sets them).
-- Single-tenant note: the 1049 float4 query orders by its similarity alias, which no HNSW index can serve, so today it is an exact scan of
-- every ready row; with the switch on it becomes an ANN read of the legacy partial index (recall can change; off stays exact).
-- The exact keys query (at most 1000 visible rows) and every halfvec copy path (rag_chunk_halfvec has no profile column) are unchanged.
-- With the switch off (no dense_profile_scope row, the default) each function runs its 1049 query text unchanged.
-- Signatures, security modes, the empty search_path, SET statement_timeout = '15s', result columns and grants are those of 1049
-- (CREATE OR REPLACE keeps the EXECUTE grants: service_role only).
-- Re-run rules: after re-running 1049 (its common file, then the mode file), re-run this file and then its mode file. A later redefinition
-- of either function starts from these bodies. Re-running 1051 needs nothing here.
-- Rollback: DELETE the dense_profile_scope row (the 1049 queries return at once); to remove the code, re-run 1049 (common file, then the
-- mode file; 1049 carries the 15 s timeout itself) and then 0410.
-- Idempotent; common file for both deployment modes, then the mode file; not folded into the setup files; service role only.

BEGIN;

DO $precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_dense_profile_scope_on()') IS NULL THEN
    RAISE EXCEPTION '1053: public.rag_dense_profile_scope_on() is missing; apply 1051 first' USING ERRCODE = '55000';
  END IF;
END
$precheck$;

CREATE OR REPLACE FUNCTION public.rag_dense_scope_ann_settings(p_match_count integer)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_version text;
BEGIN
  SELECT e.extversion INTO v_version FROM pg_catalog.pg_extension e WHERE e.extname = 'vector';
  IF v_version IS NOT NULL AND (pg_catalog.string_to_array(v_version, '.'))[1:2]::int[] >= ARRAY[0, 8] THEN
    PERFORM pg_catalog.set_config('hnsw.iterative_scan', 'relaxed_order', true);
  END IF;
  PERFORM pg_catalog.set_config('hnsw.ef_search', LEAST(GREATEST(COALESCE(p_match_count, 0) * 2, 100), 1000)::text, true);
END;
$$;

REVOKE ALL ON FUNCTION public.rag_dense_scope_ann_settings(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_dense_scope_ann_settings(integer) TO service_role;

COMMIT;
