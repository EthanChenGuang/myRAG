-- 1064 online apply, step 04 of 04: rag_stamp_document_identifiers and rag_identifier_backfill_documents, their grants, then the
-- PostgREST schema reload. One short transaction. Function text is byte-equal to the 1064 file (tests/rag-db/identifier-stamp-online.test.mts).
-- Locks: none on documents or document_chunks (CREATE FUNCTION, REVOKE and GRANT touch the catalog only).
-- Refuses (55000) until steps 01 to 03 are in place, so the functions never exist without the column, the CHECK and the guard.
-- Idempotent: CREATE OR REPLACE with the same text, REVOKE and GRANT re-run as no-ops.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $precheck$
BEGIN
  IF NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_attribute a
       WHERE a.attrelid = 'public.documents'::pg_catalog.regclass AND a.attname = 'identifiers_patterns_stamp' AND NOT a.attisdropped)
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_constraint k
       WHERE k.conrelid = 'public.documents'::pg_catalog.regclass AND k.conname = 'documents_identifiers_patterns_stamp_check')
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_trigger t
       WHERE t.tgrelid = 'public.documents'::pg_catalog.regclass AND t.tgname = 'rag_guard_identifier_stamp' AND NOT t.tgisinternal) THEN
    RAISE EXCEPTION '1064 online: run steps 01 to 03 first' USING ERRCODE = '55000';
  END IF;
END
$precheck$;

CREATE OR REPLACE FUNCTION public.rag_stamp_document_identifiers(p_tenant_key text, p_document_id uuid, p_stamp text)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_count integer;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_document_id IS NULL THEN
    RAISE EXCEPTION 'document id is required' USING ERRCODE = '22023';
  END IF;
  IF p_stamp IS NULL OR p_stamp !~ '^v1:[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'stamp must be v1: followed by 64 hex characters' USING ERRCODE = '22023';
  END IF;

  UPDATE public.documents d
     SET identifiers_patterns_stamp = p_stamp
   WHERE d.id = p_document_id
     AND d.tenant_key = p_tenant_key
     AND d.identifiers_patterns_stamp IS DISTINCT FROM p_stamp;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_identifier_backfill_documents(p_tenant_key text, p_stamp text, p_after uuid, p_limit integer)
RETURNS TABLE (document_id uuid, version integer, is_current boolean, reason text)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
#variable_conflict use_column
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_stamp IS NULL OR p_stamp !~ '^v1:[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'stamp must be v1: followed by 64 hex characters' USING ERRCODE = '22023';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
    RAISE EXCEPTION 'limit must be within 1..1000' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT l.id, l.version, l.is_current, CASE WHEN l.unindexed THEN 'unindexed' ELSE 'stale' END
  FROM (
    SELECT d.id, d.version, d.is_current, d.identifiers_patterns_stamp,
           EXISTS (
             SELECT 1 FROM public.document_chunks c
             WHERE c.document_id = d.id AND c.tenant_key = p_tenant_key AND c.identifiers_norm IS NULL
           ) AS unindexed
    FROM public.documents d
    WHERE d.tenant_key = p_tenant_key
      AND d.status = 'ready'
      AND NOT d.provisional
      AND (d.is_current OR d.superseded_by IS NOT NULL)
      AND (p_after IS NULL OR d.id > p_after)
  ) l
  WHERE l.unindexed OR l.identifiers_patterns_stamp IS DISTINCT FROM p_stamp
  ORDER BY l.id
  LIMIT p_limit;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_stamp_document_identifiers(text, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_identifier_backfill_documents(text, text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_stamp_document_identifiers(text, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_identifier_backfill_documents(text, text, uuid, integer) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';

SELECT
  pg_catalog.to_regprocedure('public.rag_stamp_document_identifiers(text, uuid, text)') IS NOT NULL AS stamp_function,
  pg_catalog.to_regprocedure('public.rag_identifier_backfill_documents(text, text, uuid, integer)') IS NOT NULL AS listing_function;
