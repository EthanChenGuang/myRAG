-- 1064 online apply, step 01 of 04: documents.identifiers_patterns_stamp. One short transaction.
-- Locks: ADD COLUMN (nullable, no default) is catalog only: AccessExclusiveLock on documents for a moment, no table rewrite, no scan.
-- lock_timeout 5s bounds the wait in the lock queue (and so the wait of every reader queued behind it): on 55P03 wait and send it again.
-- Inert: no reader or writer uses the column until step 04 and an app deploy that calls rag_stamp_document_identifiers.
-- Idempotent: re-running is a no-op once applied.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_index_backfill_documents(text, text, uuid, integer)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_guard_ingest_state()') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_attribute a
       WHERE a.attrelid = pg_catalog.to_regclass('public.documents') AND a.attname = 'identifiers_norm' AND NOT a.attisdropped
     ) THEN
    RAISE EXCEPTION '1064: apply 0320, 0854 and 0860 first' USING ERRCODE = '55000';
  END IF;
END
$precheck$;

ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS identifiers_patterns_stamp text;

COMMIT;

SELECT EXISTS (
  SELECT 1 FROM pg_catalog.pg_attribute a
  WHERE a.attrelid = 'public.documents'::pg_catalog.regclass AND a.attname = 'identifiers_patterns_stamp' AND NOT a.attisdropped
) AS column_present;
