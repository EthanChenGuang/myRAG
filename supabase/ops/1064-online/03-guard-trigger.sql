-- 1064 online apply, step 03 of 04: the client-write guard on the stamp (0320 pattern, its own trigger name). One short transaction.
-- Locks: CREATE TRIGGER takes ShareRowExclusiveLock on documents, which does not conflict with retrieval reads (AccessShareLock); writers of
-- documents wait only for this sub-second transaction (lock_timeout 5s). No DROP TRIGGER (the migration's DROP TRIGGER IF EXISTS takes
-- AccessExclusiveLock): an existing trigger with the 1064 definition is left in place, one with another definition stops the step (55000).

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $guard_trigger$
DECLARE
  v_def text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.documents'::pg_catalog.regclass AND a.attname = 'identifiers_patterns_stamp' AND NOT a.attisdropped
  ) THEN
    RAISE EXCEPTION '1064 online: run step 01 first' USING ERRCODE = '55000';
  END IF;
  SELECT pg_catalog.replace(pg_catalog.pg_get_triggerdef(t.oid), 'public.', '') INTO v_def
  FROM pg_catalog.pg_trigger t
  WHERE t.tgrelid = 'public.documents'::pg_catalog.regclass AND t.tgname = 'rag_guard_identifier_stamp' AND NOT t.tgisinternal;
  IF v_def IS NULL THEN
    EXECUTE 'CREATE TRIGGER rag_guard_identifier_stamp
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.rag_guard_ingest_state(''identifiers_patterns_stamp'')';
  ELSIF v_def <> 'CREATE TRIGGER rag_guard_identifier_stamp BEFORE UPDATE ON documents FOR EACH ROW EXECUTE FUNCTION rag_guard_ingest_state(''identifiers_patterns_stamp'')' THEN
    RAISE EXCEPTION '1064 online: trigger rag_guard_identifier_stamp exists with another definition' USING ERRCODE = '55000';
  END IF;
END
$guard_trigger$;

COMMIT;

SELECT t.tgname, t.tgenabled
FROM pg_catalog.pg_trigger t
WHERE t.tgrelid = 'public.documents'::pg_catalog.regclass AND t.tgname = 'rag_guard_identifier_stamp' AND NOT t.tgisinternal;
