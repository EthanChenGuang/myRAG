-- 1049 (single-tenant): match_document_chunks with p_dense_storage (phase 12 plan 12-05, role M3). Run after 1049_halfvec_legacy_rpcs.sql.
-- Base body: 0930_access_retrieval_functions.single-tenant.sql (newest). Added: the trailing p_dense_storage text DEFAULT 'float4', its
-- whitelist (invalid_dense_storage, 22023), the readiness refusal for 'halfvec' (halfvec_not_ready, 55000; tenant key 's:default') and the
-- copy path, which reads rag_chunk_halfvec with every predicate of the body. SECURITY INVOKER and the empty search_path are kept;
-- SET statement_timeout = '15s' restores what 1046 set. Re-run rule and rollback: see the common file. Idempotent; not folded.

BEGIN;

DO $precheck$
BEGIN
  IF pg_catalog.to_regclass('public.rag_chunk_halfvec') IS NULL OR pg_catalog.to_regclass('public.rag_halfvec_state') IS NULL THEN
    RAISE EXCEPTION '1049: public.rag_chunk_halfvec and public.rag_halfvec_state are missing; apply 1047 first' USING ERRCODE = '55000';
  END IF;
END
$precheck$;

DO $drop_overloads$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::pg_catalog.regprocedure AS signature
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'match_document_chunks'
  LOOP
    EXECUTE 'DROP FUNCTION ' || r.signature::text;
  END LOOP;
END
$drop_overloads$;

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
