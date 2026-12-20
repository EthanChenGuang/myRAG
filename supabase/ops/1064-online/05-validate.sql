-- 1064 online apply, optional step 05: VALIDATE the stamp CHECK. Separate, any later time; a plain 1064 apply leaves it NOT VALID too, and
-- the CHECK is enforced on every insert and update either way. One transaction.
-- Locks: VALIDATE CONSTRAINT takes ShareUpdateExclusiveLock on documents: reads and writes of documents keep running while it scans the
-- table (it waits for, and blocks, only other DDL, VACUUM and index builds on documents). statement_timeout 60s; a 57014 rolls it back with
-- nothing changed (the constraint stays NOT VALID): skip it, the end state is still the 1064 one.
-- Idempotent: a validated constraint is left alone.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $stamp_validate$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint k
    WHERE k.conrelid = 'public.documents'::pg_catalog.regclass AND k.conname = 'documents_identifiers_patterns_stamp_check'
  ) THEN
    RAISE EXCEPTION '1064 online: run step 02 first' USING ERRCODE = '55000';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint k
    WHERE k.conrelid = 'public.documents'::pg_catalog.regclass AND k.conname = 'documents_identifiers_patterns_stamp_check'
      AND NOT k.convalidated
  ) THEN
    EXECUTE 'ALTER TABLE public.documents VALIDATE CONSTRAINT documents_identifiers_patterns_stamp_check';
  END IF;
END
$stamp_validate$;

COMMIT;

SELECT k.conname, k.convalidated
FROM pg_catalog.pg_constraint k
WHERE k.conrelid = 'public.documents'::pg_catalog.regclass AND k.conname = 'documents_identifiers_patterns_stamp_check';
