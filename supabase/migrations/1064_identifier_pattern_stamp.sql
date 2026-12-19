-- 1064: Identifier pattern stamp (debug rag-identifiers-pattern-change).
-- The 0860 listing behind npm run rag:identifiers (rag_index_backfill_documents, kind identifiers) takes only documents with a chunk whose
-- identifiers_norm is NULL, so after a tenant's identifier patterns change a run skips every document already indexed with older patterns.
-- This file records, per document version, the stamp of the patterns its identifiers were built with, and adds a listing that also takes
-- the versions whose stamp differs from the caller's:
--   documents.identifiers_patterns_stamp  'v1:' + 64 hex characters (sha256 of the built-in rule and the tenant's enabled patterns, computed
--                                          by the app); NULL means not stamped (indexed before 1064, never indexed, or patterns unavailable).
--                                          Holds a hash only. Clients cannot change it (0320 guard under its own trigger name).
--   rag_stamp_document_identifiers         sets the stamp on one version of the caller's tenant after its identifiers were written; returns
--                                          whether the row changed.
--   rag_identifier_backfill_documents      keyset listing (id order, 1..1000 rows) of the tenant's ready, non-provisional, current or
--                                          superseded versions with an unindexed chunk (reason 'unindexed') or a stamp other than
--                                          p_stamp (reason 'stale'), with the 0860 predicate otherwise unchanged.
-- Functions are SECURITY INVOKER with an empty search_path, assert the tenant key first, name the tenant in every predicate and are
-- service_role only. 0860 is not redefined, so no re-run rule; re-running 0860 or 0854 leaves 1064 in place. The 0603 semantic-cache
-- trigger compares is_current, status, version and tenant_key only, and the 0702/0742 vector sync triggers compare tenant, is_current,
-- status and access_groups, so writing the stamp flushes no cache and enqueues no sync. Purge: no new store (a column of documents).
-- Locks: ADD COLUMN (no default) is catalog only and the CHECK is added NOT VALID (enforced on every insert and update, existing rows are
-- all NULL, so no scan of documents runs under the ACCESS EXCLUSIVE lock); lock_timeout 5s makes an apply that cannot get the lock fail
-- with 55P03 instead of queueing every reader of documents behind it: run the file again. VALIDATE CONSTRAINT is optional and separate.
-- Operator note: the first rag:identifiers run after 1064 lists every version indexed before it (NULL stamp) as stale and re-extracts the
-- whole tenant (every chunk read; one documents UPDATE per version for the stamp). Run --dry-run first (it prints the count). Unchanged
-- identifiers are not rewritten (0860 compares), but where patterns really changed each changed chunk is a non-HOT update (GIN
-- identifiers index) that re-enters every index of document_chunks, HNSW included: use --batch-size and an off-peak window.
-- Idempotent; both deployment modes; not folded into the setup files.

BEGIN;

SET LOCAL lock_timeout = '5s';

DO $identifier_stamp_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_index_backfill_documents(text, text, uuid, integer)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_guard_ingest_state()') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_attribute a
       WHERE a.attrelid = pg_catalog.to_regclass('public.documents') AND a.attname = 'identifiers_norm' AND NOT a.attisdropped
     ) THEN
    RAISE EXCEPTION '1064: apply 0320, 0854 and 0860 first' USING ERRCODE = '55000';
  END IF;
END
$identifier_stamp_precheck$;

ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS identifiers_patterns_stamp text;

DO $identifier_stamp_check$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint k
    WHERE k.conrelid = 'public.documents'::regclass AND k.conname = 'documents_identifiers_patterns_stamp_check'
  ) THEN
    ALTER TABLE public.documents
      ADD CONSTRAINT documents_identifiers_patterns_stamp_check
      CHECK (identifiers_patterns_stamp IS NULL OR identifiers_patterns_stamp ~ '^v1:[0-9a-f]{64}$') NOT VALID;
  END IF;
END
$identifier_stamp_check$;

DROP TRIGGER IF EXISTS rag_guard_identifier_stamp ON public.documents;
CREATE TRIGGER rag_guard_identifier_stamp
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.rag_guard_ingest_state('identifiers_patterns_stamp');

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
