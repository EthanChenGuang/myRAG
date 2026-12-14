-- 1053 (single-tenant): match_document_chunks reads the legacy partial HNSW index under the dense profile scope (quick
-- legacy-rpc-profile). Run after 1053_legacy_dense_profile_scope.sql. Base body: 1049_halfvec_legacy_rpcs.single-tenant.sql (newest).
-- Added: one block under public.rag_dense_profile_scope_on() in front of the float4 query (marker dense-profile-scope); off runs the 1049
-- query unchanged. Same signature, SECURITY INVOKER, empty search_path, SET statement_timeout = '15s' and grants (service_role only).
-- Re-run rule and rollback: see the common file. Idempotent; not folded.

BEGIN;

DO $precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.match_document_chunks(public.vector, double precision, integer, text[], boolean, text)') IS NULL THEN
    RAISE EXCEPTION '1053: match_document_chunks with p_dense_storage is missing; apply 1049 first' USING ERRCODE = '55000';
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_dense_scope_ann_settings(integer)') IS NULL THEN
    RAISE EXCEPTION '1053: apply 1053_legacy_dense_profile_scope.sql first' USING ERRCODE = '55000';
  END IF;
END
$precheck$;

CREATE OR REPLACE FUNCTION public.match_document_chunks(
  query_embedding public.vector(1536),
  similarity_threshold double precision,
  match_count integer,
  p_access_keys text[] DEFAULT NULL,
  p_access_all boolean DEFAULT false,
  p_dense_storage text DEFAULT 'float4'
)
RETURNS TABLE (
  chunk_id uuid,
  document_id uuid,
  content text,
  similarity double precision
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '15s'
AS $$
DECLARE
  v_restrict boolean;
  v_status text;
  v_valid boolean;
BEGIN
  IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
    RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
  END IF;
  IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
    RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
  END IF;
  IF p_dense_storage IS NULL OR p_dense_storage NOT IN ('float4', 'halfvec') THEN
    RAISE EXCEPTION 'invalid_dense_storage: float4 or halfvec' USING ERRCODE = '22023';
  END IF;
  v_restrict := p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false);

  IF p_dense_storage = 'halfvec' THEN
    SELECT s.status INTO v_status FROM public.rag_halfvec_state s WHERE s.tenant_key = 's:default';
    SELECT COALESCE(bool_and(i.indisvalid AND i.indisready), false) INTO v_valid
      FROM pg_catalog.pg_index i
     WHERE i.indexrelid = pg_catalog.to_regclass('public.rag_chunk_halfvec_hnsw');
    IF v_status IS DISTINCT FROM 'ready' OR NOT v_valid THEN
      RAISE EXCEPTION 'halfvec_not_ready' USING ERRCODE = '55000';
    END IF;
    RETURN QUERY
    SELECT
      dc.id as chunk_id,
      dc.document_id,
      dc.content,
      1 - (h.embedding OPERATOR(public.<=>) query_embedding::public.halfvec(1536)) as similarity
    FROM public.rag_chunk_halfvec h
    JOIN public.document_chunks dc ON dc.id = h.chunk_id
    WHERE h.tenant_key = 's:default'
      AND 1 - (h.embedding OPERATOR(public.<=>) query_embedding::public.halfvec(1536)) > similarity_threshold
      AND dc.is_current AND dc.status = 'ready'
      AND (NOT v_restrict OR (dc.access_groups && p_access_keys
        AND EXISTS (SELECT 1 FROM public.documents d WHERE d.id = dc.document_id AND d.access_groups && p_access_keys)))
    ORDER BY similarity DESC
    LIMIT match_count;
    RETURN;
  END IF;

  IF public.rag_dense_profile_scope_on() THEN
    -- dense-profile-scope (1053): the float4 query with the literal legacy profile test, ordered by distance, so the legacy partial HNSW
    -- index (1051) can serve it. Every row the query below can return has chunking_profile_id = 'legacy' (0404 rag_chunks_profile_status).
    PERFORM public.rag_dense_scope_ann_settings(match_count);
    RETURN QUERY
    SELECT s.chunk_id, s.document_id, s.content, s.similarity
    FROM (
      SELECT
        dc.id as chunk_id,
        dc.document_id,
        dc.content,
        1 - (dc.embedding OPERATOR(public.<=>) query_embedding) as similarity
      FROM public.document_chunks dc
      WHERE dc.chunking_profile_id = 'legacy'
        AND dc.embedding IS NOT NULL
        AND 1 - (dc.embedding OPERATOR(public.<=>) query_embedding) > similarity_threshold
        AND dc.is_current AND dc.status = 'ready'
        AND (NOT v_restrict OR (dc.access_groups && p_access_keys
          AND EXISTS (SELECT 1 FROM public.documents d WHERE d.id = dc.document_id AND d.access_groups && p_access_keys)))
      ORDER BY dc.embedding OPERATOR(public.<=>) query_embedding
      LIMIT match_count
    ) s
    ORDER BY s.similarity DESC;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    dc.id as chunk_id,
    dc.document_id,
    dc.content,
    1 - (dc.embedding OPERATOR(public.<=>) query_embedding) as similarity
  FROM public.document_chunks dc
  WHERE dc.embedding IS NOT NULL
    AND 1 - (dc.embedding OPERATOR(public.<=>) query_embedding) > similarity_threshold
    AND dc.is_current AND dc.status = 'ready'
    AND (NOT v_restrict OR (dc.access_groups && p_access_keys
      AND EXISTS (SELECT 1 FROM public.documents d WHERE d.id = dc.document_id AND d.access_groups && p_access_keys)))
  ORDER BY similarity DESC
  LIMIT match_count;
END;
$$;

REVOKE ALL ON FUNCTION public.match_document_chunks(public.vector, double precision, integer, text[], boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_document_chunks(public.vector, double precision, integer, text[], boolean, text) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
