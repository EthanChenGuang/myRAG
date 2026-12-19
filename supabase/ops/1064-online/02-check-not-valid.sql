-- 1064 online apply, step 02 of 04: the stamp CHECK, added NOT VALID. One short transaction.
-- Locks: ADD CONSTRAINT ... NOT VALID takes AccessExclusiveLock on documents for a moment and scans nothing (existing rows are not
-- checked; every later insert and update is). lock_timeout 5s: on 55P03 wait and send it again. VALIDATE is the optional step 05.
-- Idempotent: an existing constraint of that name is left as it is.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $stamp_check$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.documents'::pg_catalog.regclass AND a.attname = 'identifiers_patterns_stamp' AND NOT a.attisdropped
  ) THEN
    RAISE EXCEPTION '1064 online: run step 01 first' USING ERRCODE = '55000';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint k
    WHERE k.conrelid = 'public.documents'::pg_catalog.regclass AND k.conname = 'documents_identifiers_patterns_stamp_check'
  ) THEN
    ALTER TABLE public.documents
      ADD CONSTRAINT documents_identifiers_patterns_stamp_check
      CHECK (identifiers_patterns_stamp IS NULL OR identifiers_patterns_stamp ~ '^v1:[0-9a-f]{64}$') NOT VALID;
  END IF;
END
$stamp_check$;

COMMIT;

SELECT k.conname, k.convalidated
FROM pg_catalog.pg_constraint k
WHERE k.conrelid = 'public.documents'::pg_catalog.regclass AND k.conname = 'documents_identifiers_patterns_stamp_check';
