-- 1053 (multi-tenant): match_documents_by_workspace reads the legacy partial HNSW index under the dense profile scope (quick
-- legacy-rpc-profile). Run after 1053_legacy_dense_profile_scope.sql. Base body: 1049_halfvec_legacy_rpcs.multi-tenant.sql (newest).
-- Added: under public.rag_dense_profile_scope_on() (marker dense-profile-scope) the float4 no-keys query and the float4 keys query above
-- 1000 visible rows carry the literal legacy profile test; the exact keys query (at most 1000 visible rows) and the halfvec copy paths are
-- unchanged, and off runs the 1049 queries unchanged. Same signature, SECURITY DEFINER, empty search_path, SET statement_timeout = '15s'
-- and grants (service_role only). Re-run rule and rollback: see the common file. Idempotent; not folded.

BEGIN;

DO $precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.match_documents_by_workspace(public.vector, integer, double precision, uuid, uuid, text[], boolean, text)') IS NULL THEN
    RAISE EXCEPTION '1053: match_documents_by_workspace with p_dense_storage is missing; apply 1049 first' USING ERRCODE = '55000';
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_dense_scope_ann_settings(integer)') IS NULL THEN
    RAISE EXCEPTION '1053: apply 1053_legacy_dense_profile_scope.sql first' USING ERRCODE = '55000';
  END IF;
END
$precheck$;

CREATE OR REPLACE FUNCTION public.match_documents_by_workspace(
  p_query_embedding public.vector,
  p_match_count integer,
  p_min_similarity double precision,
  p_org_id uuid,
  p_user_id uuid,
  p_access_keys text[] DEFAULT NULL,
  p_access_all boolean DEFAULT false,
  p_dense_storage text DEFAULT 'float4'
)
RETURNS TABLE(id uuid, document_id uuid, content text, similarity double precision, metadata jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET statement_timeout = '15s'
AS $function$
DECLARE
  v_restrict boolean;
  v_visible integer;
  v_version text;
  v_key text;
  v_status text;
  v_valid boolean;
  v_query public.halfvec(1536);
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
    v_key := CASE WHEN p_org_id IS NOT NULL THEN 'o:' || p_org_id::text ELSE 'u:' || p_user_id::text END;
    SELECT s.status INTO v_status FROM public.rag_halfvec_state s WHERE s.tenant_key = v_key;
    SELECT COALESCE(bool_and(i.indisvalid AND i.indisready), false) INTO v_valid
      FROM pg_catalog.pg_index i
     WHERE i.indexrelid = pg_catalog.to_regclass('public.rag_chunk_halfvec_hnsw');
    IF v_key IS NULL OR v_status IS DISTINCT FROM 'ready' OR NOT v_valid THEN
      RAISE EXCEPTION 'halfvec_not_ready' USING ERRCODE = '55000';
    END IF;
    v_query := p_query_embedding::public.halfvec(1536);

    IF NOT v_restrict THEN
      RETURN QUERY
      SELECT
        dc.id,
        dc.document_id,
        dc.content,
        1 - (h.embedding OPERATOR(public.<=>) v_query) as similarity,
        dc.metadata
      FROM public.rag_chunk_halfvec h
      INNER JOIN public.document_chunks dc ON dc.id = h.chunk_id
      INNER JOIN public.documents d ON d.id = dc.document_id
      WHERE h.tenant_key = v_key
        AND dc.is_current AND dc.status = 'ready'
        AND 1 - (h.embedding OPERATOR(public.<=>) v_query) > p_min_similarity
        AND (
          (p_org_id IS NULL AND d.user_id = p_user_id AND d.organization_id IS NULL)
          OR
          (p_org_id IS NOT NULL AND d.organization_id = p_org_id)
        )
      ORDER BY h.embedding OPERATOR(public.<=>) v_query
      LIMIT p_match_count;
      RETURN;
    END IF;

    SELECT count(*)::integer INTO v_visible FROM (
      SELECT 1
      FROM public.rag_chunk_halfvec h
      INNER JOIN public.document_chunks dc ON dc.id = h.chunk_id
      INNER JOIN public.documents d ON d.id = dc.document_id
      WHERE h.tenant_key = v_key
        AND dc.is_current AND dc.status = 'ready'
        AND ((p_org_id IS NULL AND d.user_id = p_user_id AND d.organization_id IS NULL) OR (p_org_id IS NOT NULL AND d.organization_id = p_org_id))
        AND dc.access_groups && p_access_keys AND d.access_groups && p_access_keys
      LIMIT 1001
    ) s;

    IF v_visible <= 1000 THEN
      RETURN QUERY
      WITH hits AS MATERIALIZED (
        SELECT dc.id AS hid, h.embedding OPERATOR(public.<=>) v_query AS dist
        FROM public.rag_chunk_halfvec h
        INNER JOIN public.document_chunks dc ON dc.id = h.chunk_id
        INNER JOIN public.documents d ON d.id = dc.document_id
        WHERE h.tenant_key = v_key
          AND dc.is_current AND dc.status = 'ready'
          AND 1 - (h.embedding OPERATOR(public.<=>) v_query) > p_min_similarity
          AND ((p_org_id IS NULL AND d.user_id = p_user_id AND d.organization_id IS NULL) OR (p_org_id IS NOT NULL AND d.organization_id = p_org_id))
          AND dc.access_groups && p_access_keys AND d.access_groups && p_access_keys
      )
      SELECT c.id, c.document_id, c.content, (1 - h.dist)::double precision, c.metadata
      FROM hits h
      JOIN public.document_chunks c ON c.id = h.hid
      ORDER BY h.dist + 0, h.hid
      LIMIT p_match_count;
      RETURN;
    END IF;

    SELECT extversion INTO v_version FROM pg_catalog.pg_extension WHERE extname = 'vector';
    IF v_version IS NOT NULL AND (string_to_array(v_version, '.'))[1:2]::int[] >= ARRAY[0, 8] THEN
      PERFORM set_config('hnsw.iterative_scan', 'relaxed_order', true);
    END IF;
    PERFORM set_config('hnsw.ef_search', least(greatest(p_match_count * 2, 100), 1000)::text, true);

    RETURN QUERY
    WITH hits AS MATERIALIZED (
      SELECT dc.id AS hid, h.embedding OPERATOR(public.<=>) v_query AS dist
      FROM public.rag_chunk_halfvec h
      INNER JOIN public.document_chunks dc ON dc.id = h.chunk_id
      INNER JOIN public.documents d ON d.id = dc.document_id
      WHERE h.tenant_key = v_key
        AND dc.is_current AND dc.status = 'ready'
        AND 1 - (h.embedding OPERATOR(public.<=>) v_query) > p_min_similarity
        AND ((p_org_id IS NULL AND d.user_id = p_user_id AND d.organization_id IS NULL) OR (p_org_id IS NOT NULL AND d.organization_id = p_org_id))
        AND dc.access_groups && p_access_keys AND d.access_groups && p_access_keys
      ORDER BY h.embedding OPERATOR(public.<=>) v_query
      LIMIT p_match_count
    )
    SELECT c.id, c.document_id, c.content, (1 - h.dist)::double precision, c.metadata
    FROM hits h
    JOIN public.document_chunks c ON c.id = h.hid
    ORDER BY h.dist + 0, h.hid;
    RETURN;
  END IF;

  IF NOT v_restrict AND public.rag_dense_profile_scope_on() THEN
    -- dense-profile-scope (1053): the no-keys query with the literal legacy profile test, so the legacy partial HNSW index (1051) can
    -- serve it. Every row it can return has chunking_profile_id = 'legacy' (0404 rag_chunks_profile_status).
    PERFORM public.rag_dense_scope_ann_settings(p_match_count);
    RETURN QUERY
    SELECT s.id, s.document_id, s.content, s.similarity, s.metadata
    FROM (
      SELECT
        dc.id,
        dc.document_id,
        dc.content,
        1 - (dc.embedding OPERATOR(public.<=>) p_query_embedding) as similarity,
        dc.metadata,
        dc.embedding OPERATOR(public.<=>) p_query_embedding as dist
      FROM public.document_chunks dc
      INNER JOIN public.documents d ON d.id = dc.document_id
      WHERE dc.chunking_profile_id = 'legacy'
        AND dc.embedding IS NOT NULL
        AND dc.is_current AND dc.status = 'ready'
        AND 1 - (dc.embedding OPERATOR(public.<=>) p_query_embedding) > p_min_similarity
        AND (
          (p_org_id IS NULL AND d.user_id = p_user_id AND d.organization_id IS NULL)
          OR
          (p_org_id IS NOT NULL AND d.organization_id = p_org_id)
        )
      ORDER BY dc.embedding OPERATOR(public.<=>) p_query_embedding
      LIMIT p_match_count
    ) s
    ORDER BY s.dist;
    RETURN;
  END IF;

  IF NOT v_restrict THEN
    RETURN QUERY
    SELECT
      dc.id,
      dc.document_id,
      dc.content,
      1 - (dc.embedding OPERATOR(public.<=>) p_query_embedding) as similarity,
      dc.metadata
    FROM public.document_chunks dc
    INNER JOIN public.documents d ON d.id = dc.document_id
    WHERE dc.embedding IS NOT NULL
      AND dc.is_current AND dc.status = 'ready'
      AND 1 - (dc.embedding OPERATOR(public.<=>) p_query_embedding) > p_min_similarity
      AND (
        -- Personal workspace: user owns document and no organization
        (p_org_id IS NULL AND d.user_id = p_user_id AND d.organization_id IS NULL)
        OR
        -- Team workspace: document belongs to organization
        (p_org_id IS NOT NULL AND d.organization_id = p_org_id)
      )
    ORDER BY dc.embedding OPERATOR(public.<=>) p_query_embedding
    LIMIT p_match_count;
    RETURN;
  END IF;

  SELECT count(*)::integer INTO v_visible FROM (
    SELECT 1
    FROM public.document_chunks dc
    INNER JOIN public.documents d ON d.id = dc.document_id
    WHERE dc.embedding IS NOT NULL
      AND dc.is_current AND dc.status = 'ready'
      AND ((p_org_id IS NULL AND d.user_id = p_user_id AND d.organization_id IS NULL) OR (p_org_id IS NOT NULL AND d.organization_id = p_org_id))
      AND dc.access_groups && p_access_keys AND d.access_groups && p_access_keys
    LIMIT 1001
  ) s;

  IF v_visible <= 1000 THEN
    RETURN QUERY
    WITH hits AS MATERIALIZED (
      SELECT dc.id AS hid, dc.embedding OPERATOR(public.<=>) p_query_embedding AS dist
      FROM public.document_chunks dc
      INNER JOIN public.documents d ON d.id = dc.document_id
      WHERE dc.embedding IS NOT NULL
        AND dc.is_current AND dc.status = 'ready'
        AND 1 - (dc.embedding OPERATOR(public.<=>) p_query_embedding) > p_min_similarity
        AND ((p_org_id IS NULL AND d.user_id = p_user_id AND d.organization_id IS NULL) OR (p_org_id IS NOT NULL AND d.organization_id = p_org_id))
        AND dc.access_groups && p_access_keys AND d.access_groups && p_access_keys
    )
    SELECT c.id, c.document_id, c.content, (1 - h.dist)::double precision, c.metadata
    FROM hits h
    JOIN public.document_chunks c ON c.id = h.hid
    ORDER BY h.dist + 0, h.hid
    LIMIT p_match_count;
    RETURN;
  END IF;

  SELECT extversion INTO v_version FROM pg_catalog.pg_extension WHERE extname = 'vector';
  IF v_version IS NOT NULL AND (string_to_array(v_version, '.'))[1:2]::int[] >= ARRAY[0, 8] THEN
    PERFORM set_config('hnsw.iterative_scan', 'relaxed_order', true);
  END IF;
  PERFORM set_config('hnsw.ef_search', least(greatest(p_match_count * 2, 100), 1000)::text, true);

  IF public.rag_dense_profile_scope_on() THEN
    -- dense-profile-scope (1053): the keys ANN query with the literal legacy profile test (see the no-keys block above).
    RETURN QUERY
    WITH hits AS MATERIALIZED (
      SELECT dc.id AS hid, dc.embedding OPERATOR(public.<=>) p_query_embedding AS dist
      FROM public.document_chunks dc
      INNER JOIN public.documents d ON d.id = dc.document_id
      WHERE dc.chunking_profile_id = 'legacy'
        AND dc.embedding IS NOT NULL
        AND dc.is_current AND dc.status = 'ready'
        AND 1 - (dc.embedding OPERATOR(public.<=>) p_query_embedding) > p_min_similarity
        AND ((p_org_id IS NULL AND d.user_id = p_user_id AND d.organization_id IS NULL) OR (p_org_id IS NOT NULL AND d.organization_id = p_org_id))
        AND dc.access_groups && p_access_keys AND d.access_groups && p_access_keys
      ORDER BY dc.embedding OPERATOR(public.<=>) p_query_embedding
      LIMIT p_match_count
    )
    SELECT c.id, c.document_id, c.content, (1 - h.dist)::double precision, c.metadata
    FROM hits h
    JOIN public.document_chunks c ON c.id = h.hid
    ORDER BY h.dist + 0, h.hid;
    RETURN;
  END IF;

  RETURN QUERY
  WITH hits AS MATERIALIZED (
    SELECT dc.id AS hid, dc.embedding OPERATOR(public.<=>) p_query_embedding AS dist
    FROM public.document_chunks dc
    INNER JOIN public.documents d ON d.id = dc.document_id
    WHERE dc.embedding IS NOT NULL
      AND dc.is_current AND dc.status = 'ready'
      AND 1 - (dc.embedding OPERATOR(public.<=>) p_query_embedding) > p_min_similarity
      AND ((p_org_id IS NULL AND d.user_id = p_user_id AND d.organization_id IS NULL) OR (p_org_id IS NOT NULL AND d.organization_id = p_org_id))
      AND dc.access_groups && p_access_keys AND d.access_groups && p_access_keys
    ORDER BY dc.embedding OPERATOR(public.<=>) p_query_embedding
    LIMIT p_match_count
  )
  SELECT c.id, c.document_id, c.content, (1 - h.dist)::double precision, c.metadata
  FROM hits h
  JOIN public.document_chunks c ON c.id = h.hid
  ORDER BY h.dist + 0, h.hid;
END;
$function$;

REVOKE ALL ON FUNCTION public.match_documents_by_workspace(public.vector, integer, double precision, uuid, uuid, text[], boolean, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_documents_by_workspace(public.vector, integer, double precision, uuid, uuid, text[], boolean, text)
  TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
