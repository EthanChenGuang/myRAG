-- 1041: rag_as_of_valid_chunks, the as-of check for candidate chunks (plan 09-22, CAP-05, D-27, D-35).
-- Under an effective as-of date D the search stage sends its capped candidates here in place of rag_source_recheck. An id is kept when its
-- chunk and its document are in the tenant, the chunk is ready (or a variant) and the document ready, the caller's access groups cover both
-- (the 1023 guards: access_scope_required while enforcement is on and no keys are sent, access_keys_empty for an empty key array), the
-- version is the current one or a readable superseded one (rag_version_history_ok, chunk not provisional), and the version is valid on D
-- by the registered period rule (rag_version_period_ok with D as both ends).
-- Security: SECURITY INVOKER with an empty search_path, schema-qualified names, revoked from PUBLIC, anon and authenticated and granted to
-- service_role on its exact signature; rag_assert_tenant_key is its first statement. At most 500 ids a call.
-- It redefines nothing and adds no table, column or index, so it needs no re-run rule. One common file for both deployment modes, not
-- folded into the setup files, idempotent. Nothing calls it while RAG_AS_OF_FILTER is off.

BEGIN;

DO $as_of_valid_chunks_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_access_enforced()') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_version_history_ok(uuid,text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_version_period_ok(uuid,text,date,date)') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid = 'public.documents'::regclass
                     AND a.attname = 'access_groups' AND NOT a.attisdropped)
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid = 'public.document_chunks'::regclass
                     AND a.attname = 'access_groups' AND NOT a.attisdropped) THEN
    RAISE EXCEPTION '1041: apply the migrations up to 1033 first' USING ERRCODE = '55000';
  END IF;
END
$as_of_valid_chunks_precheck$;

CREATE OR REPLACE FUNCTION public.rag_as_of_valid_chunks(
  p_tenant_key text,
  p_chunk_ids uuid[],
  p_as_of date,
  p_access_keys text[] DEFAULT NULL,
  p_access_all boolean DEFAULT false
)
RETURNS TABLE (chunk_id uuid)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_restrict boolean;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);

  IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
    RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
  END IF;
  IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
    RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
  END IF;

  IF p_as_of IS NULL THEN
    RAISE EXCEPTION 'invalid_argument: p_as_of is required' USING ERRCODE = '22023';
  END IF;

  IF COALESCE(pg_catalog.cardinality(p_chunk_ids), 0) > 500 THEN
    RAISE EXCEPTION 'invalid_argument: rag_as_of_valid_chunks takes at most 500 ids' USING ERRCODE = '22023';
  END IF;

  IF COALESCE(pg_catalog.cardinality(p_chunk_ids), 0) = 0 THEN
    RETURN;
  END IF;

  v_restrict := p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false);

  RETURN QUERY
  SELECT c.id
    FROM public.document_chunks c
    JOIN public.documents d ON d.id = c.document_id
   WHERE c.id = ANY(p_chunk_ids)
     AND c.tenant_key = p_tenant_key
     AND d.tenant_key = p_tenant_key
     AND ((d.is_current AND c.is_current)
          OR (NOT c.is_current AND NOT c.provisional AND public.rag_version_history_ok(c.document_id, p_tenant_key)))
     AND c.status IN ('ready', 'variant')
     AND d.status = 'ready'
     AND public.rag_version_period_ok(c.document_id, p_tenant_key, p_as_of, p_as_of)
     AND (NOT v_restrict OR (c.access_groups OPERATOR(pg_catalog.&&) p_access_keys AND d.access_groups OPERATOR(pg_catalog.&&) p_access_keys))
   ORDER BY c.id;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_as_of_valid_chunks(text, uuid[], date, text[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_as_of_valid_chunks(text, uuid[], date, text[], boolean) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
