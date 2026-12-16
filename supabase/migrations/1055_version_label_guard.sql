-- 1055: client roles cannot change documents.version_label through the table (security quick quick-sec-guards; found by the Phase 9 planning
-- run, 09-PLAN-INDEX.md "Found outside the phase").
-- 0941 added version_label, an admin-set name rendered into context block headers, with its service-role setter rag_set_document_version_label,
-- but no column guard: with the documents UPDATE policies a signed-in owner (single-tenant) or organization member (multi-tenant) could PATCH it
-- directly. This file attaches the 0320 guard function rag_guard_ingest_state to that column under its own trigger name, as 0937 and 1001 do for
-- the Phase 3.2 and 3.3 columns: a role other than service_role, postgres or supabase_admin that changes it gets 42501. The setter runs as
-- service_role and passes. No new function, so 0410 is unchanged. Common file, both deployment modes; not folded into the setup files.
-- Idempotent (DROP TRIGGER IF EXISTS, then CREATE TRIGGER).
-- Re-run rule: re-running 0320 or 0941 (or a setup file) leaves this trigger in place; if documents is ever recreated, re-run 1055.

BEGIN;

DO $version_label_guard_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_guard_ingest_state()') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_attribute a
       WHERE a.attrelid = 'public.documents'::regclass AND a.attname = 'version_label' AND NOT a.attisdropped
     ) THEN
    RAISE EXCEPTION '1055: apply 0320 and 0941 first' USING ERRCODE = '55000';
  END IF;
END
$version_label_guard_precheck$;

DROP TRIGGER IF EXISTS rag_guard_version_label ON public.documents;
CREATE TRIGGER rag_guard_version_label
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.rag_guard_ingest_state('version_label');

NOTIFY pgrst, 'reload schema';

COMMIT;
