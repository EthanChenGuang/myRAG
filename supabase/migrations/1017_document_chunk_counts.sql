-- 1017: chunk counts for the document list in one statement (.planning/debug/documents-chunk-count.md).
-- rag_document_chunk_counts returns, for each given document id that has any, the number of its current, ready chunks: the same
-- predicate GET /api/documents applied with one HEAD count request per document (document_id, is_current = true, status = 'ready').
-- Ids without such a chunk are left out (the caller reads them as 0).
--   * scope: the caller passes only ids it already selected under the tenant and access-group filters of the documents table; the
--     function adds no scope of its own and returns nothing but those ids and integer counts, exactly as the per-document requests did.
--   * at most 1000 ids per call (22023 document_ids_too_many); the route sends batches.
-- Security: SECURITY INVOKER with an empty search_path, revoked from PUBLIC, anon and authenticated, granted to service_role.
-- Uses idx_document_chunks_document_id. Common file (both deployment modes). Idempotent; not folded into the setup files; redefines
-- nothing from an earlier migration.

BEGIN;

CREATE OR REPLACE FUNCTION public.rag_document_chunk_counts(p_document_ids uuid[])
RETURNS TABLE (document_id uuid, chunk_count integer)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
#variable_conflict use_column
BEGIN
  IF p_document_ids IS NULL OR pg_catalog.cardinality(p_document_ids) = 0 THEN
    RETURN;
  END IF;
  IF pg_catalog.cardinality(p_document_ids) > 1000 THEN
    RAISE EXCEPTION 'document_ids_too_many' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
    SELECT c.document_id, pg_catalog.count(*)::integer
    FROM public.document_chunks c
    WHERE c.document_id = ANY (p_document_ids)
      AND c.is_current = true
      AND c.status = 'ready'
    GROUP BY c.document_id;
END
$function$;

REVOKE ALL ON FUNCTION public.rag_document_chunk_counts(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_document_chunk_counts(uuid[]) TO service_role;

COMMIT;
