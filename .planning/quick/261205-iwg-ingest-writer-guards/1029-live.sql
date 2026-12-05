-- 1029-live.sql: owner desk only. Prepared by quick 261205-iwg (branch exec/quick-ingest-gaps); NOTHING here was run live.
-- Apply only after the merge train carrying exec/quick-ingest-gaps is merged to main. The SQL is compatible with the deployed app
-- (every status move the current app makes through rag_set_document_fields stays allowed), so SQL-first is also safe; the app half
-- (callbacks/advance.ts, callbacks/common.ts, writer.ts) ships with the deploy.
--
-- PRECONDITION: migration 1028 must already be live on the project (this body is 1028's rag_set_document_fields plus the guard).
-- Re-run rule: re-run 1029 after re-running 0310, 0425, 0801, 1028 or a setup file.
--
-- Which projects:
--   legal   qxtrsysycjypvnamozzt (multi-tenant): needed; apply right after train75-live.sql (1028). Large resumed versions there are
--           also the ones rag_mark_document_failed rewrote in full.
--   medical fsgaeysipkukqoocgzbx: recommended with its 1028 apply at the next desk session; not urgent.
--   finance: before its bulk ingest (Phase 11) if that runs the queued unified pipeline, together with 1028.
--   production: not needed while it writes with the legacy pipeline / RAG_INGEST_ASYNC=off; apply with the next prod desk batch
--           after 1028 so the bodies stay level with main.
--
-- (1) Read-only precondition: 1028 is live.
SELECT position('IS DISTINCT FROM (d.doc_type, d.doc_date, d.language, d.parser_used, d.status)'
                IN pg_get_functiondef('public.rag_set_document_fields(uuid,text,jsonb)'::regprocedure)) > 0 AS has_1028_setter;
-- expected: true. If false, apply train75-live.sql (1028) first.

-- (2) Migration 1029, verbatim from supabase/migrations/1029_ingest_writer_guards.sql:
-- 1029: ingest writer guards (quick batch after debug session legal-ingest-advance-500).
--
-- rag_set_document_fields (body from 1028, unchanged otherwise): a status-transition guard in SQL. Before, only the TypeScript callers
-- kept the status moves in order; the function accepted any of processing, quarantined, failed, deleted and pending_review on a
-- version in any status, so a stale or resumed slice could move a failed or deleted version back to processing, or a published one
-- to failed or deleted. Allowed now (a status equal to the row's own is always accepted and changes nothing):
--   processing     -> quarantined, failed, deleted, pending_review   (scan quarantine, content duplicate, publish hold)
--   pending_review -> quarantined, failed, deleted
--   ready          -> quarantined                                     (security rescan of a published version)
--   quarantined    -> failed, deleted
--   failed, deleted: no move from here (rag_retry_ingestion_job resumes a failed version).
-- Any other move raises invalid_status_transition (SQLSTATE 22023) and changes nothing. ready stays refused as before (invalid_status).
--
-- rag_mark_document_failed (body from 0425, unchanged otherwise): the chunk statement updates only the chunks not already failed;
-- before, it rewrote every chunk of the version (each row update re-indexes the vector and lexical indexes and fires the chunk
-- triggers), which on large versions can run past the API role's statement timeout. It also gets a status guard, after the
-- current-version refusal: before, a non-current deleted version (soft-deleted at the source while a slice ran) was moved to failed,
-- and rag_retry_ingestion_job (1028) then put it back to processing, so it could be published again.
--   processing, quarantined -> failed           (as before; chunks only where not already failed)
--   deleted, failed         -> no-op            (writes nothing on the row or its chunks; returns the version's own status)
--   ready, pending_review   -> invalid_status_transition (SQLSTATE 22023), writes nothing
--
-- Common file only (no tenancy difference), service role only, idempotent, not folded into the setup files.
-- Re-run this file after re-running 0310, 0425, 0801, 1028 or a setup file (each of them redefines one of these two functions).
-- 1028 must be applied first: re-running 1028 alone drops the status guard again.

BEGIN;

CREATE OR REPLACE FUNCTION public.rag_set_document_fields(p_document_id uuid, p_tenant_key text, p_fields jsonb)
 RETURNS TABLE(document_id uuid, status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
DECLARE
  field_name text;
  allowed text[] := ARRAY[
    'content_hash', 'language', 'doc_date', 'doc_type', 'doc_type_origin', 'parser_used', 'parser_version',
    'processing_profile_id', 'processing_profile_version', 'original_path', 'source_provider', 'source_file_id',
    'source_connection_id', 'status', 'metadata',
    'invoice_number', 'supplier_name', 'supplier_tax_id', 'issue_date', 'gross_total', 'currency',
    'content',
    'languages', 'ingest_fingerprint', 'hidden_text_check'
  ];
  doc public.documents%ROWTYPE;
  issue date;
BEGIN
  SELECT * INTO doc FROM public.documents d WHERE d.id = p_document_id AND d.tenant_key = p_tenant_key FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'tenant_mismatch' USING DETAIL = 'document not found in tenant';
  END IF;
  IF p_fields IS NULL OR jsonb_typeof(p_fields) <> 'object' THEN
    RAISE EXCEPTION 'invalid_fields: p_fields must be a JSON object';
  END IF;
  FOR field_name IN SELECT jsonb_object_keys(p_fields) LOOP
    IF NOT (field_name = ANY (allowed)) THEN
      RAISE EXCEPTION 'invalid_field: %', field_name;
    END IF;
  END LOOP;
  IF p_fields ? 'status' AND (jsonb_typeof(p_fields -> 'status') <> 'string'
      OR (p_fields ->> 'status') NOT IN ('processing', 'quarantined', 'failed', 'deleted', 'pending_review')) THEN
    RAISE EXCEPTION 'invalid_status: %', p_fields ->> 'status';
  END IF;
  -- 1029: the status moves this setter may make. Publishing (ready), approval and release (back to processing) and retry have their own
  -- functions; a terminal version (failed, deleted) is never moved from here. Sending the status the row already has changes nothing.
  IF p_fields ? 'status' AND (p_fields ->> 'status') IS DISTINCT FROM doc.status AND NOT (
       (doc.status = 'processing' AND (p_fields ->> 'status') IN ('quarantined', 'failed', 'deleted', 'pending_review'))
    OR (doc.status = 'pending_review' AND (p_fields ->> 'status') IN ('quarantined', 'failed', 'deleted'))
    OR (doc.status = 'ready' AND (p_fields ->> 'status') = 'quarantined')
    OR (doc.status = 'quarantined' AND (p_fields ->> 'status') IN ('failed', 'deleted'))
  ) THEN
    RAISE EXCEPTION 'invalid_status_transition: % -> %', doc.status, p_fields ->> 'status' USING ERRCODE = '22023';
  END IF;
  IF p_fields ? 'metadata' AND jsonb_typeof(p_fields -> 'metadata') <> 'object' THEN
    RAISE EXCEPTION 'invalid_metadata: metadata must be a JSON object';
  END IF;

  IF p_fields ? 'languages' THEN
    IF jsonb_typeof(p_fields -> 'languages') <> 'array' THEN
      RAISE EXCEPTION 'invalid_field: languages';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_fields -> 'languages') AS l(value) WHERE jsonb_typeof(l.value) <> 'string') THEN
      RAISE EXCEPTION 'invalid_field: languages';
    END IF;
  END IF;
  IF p_fields ? 'ingest_fingerprint' AND jsonb_typeof(p_fields -> 'ingest_fingerprint') NOT IN ('string', 'null') THEN
    RAISE EXCEPTION 'invalid_field: ingest_fingerprint';
  END IF;
  IF p_fields ? 'hidden_text_check' AND jsonb_typeof(p_fields -> 'hidden_text_check') <> 'null'
      AND (jsonb_typeof(p_fields -> 'hidden_text_check') <> 'string'
           OR (p_fields ->> 'hidden_text_check') NOT IN ('clean', 'hidden_found', 'not_checked')) THEN
    RAISE EXCEPTION 'invalid_field: hidden_text_check';
  END IF;
  IF p_fields ? 'content' AND jsonb_typeof(p_fields -> 'content') <> 'string' THEN
    RAISE EXCEPTION 'invalid_field: content';
  END IF;
  IF p_fields ? 'invoice_number' AND jsonb_typeof(p_fields -> 'invoice_number') <> 'null'
      AND (jsonb_typeof(p_fields -> 'invoice_number') <> 'string' OR length(p_fields ->> 'invoice_number') > 64) THEN
    RAISE EXCEPTION 'invalid_field: invoice_number';
  END IF;
  IF p_fields ? 'supplier_name' AND jsonb_typeof(p_fields -> 'supplier_name') <> 'null'
      AND (jsonb_typeof(p_fields -> 'supplier_name') <> 'string' OR length(p_fields ->> 'supplier_name') > 300) THEN
    RAISE EXCEPTION 'invalid_field: supplier_name';
  END IF;
  IF p_fields ? 'supplier_tax_id' AND jsonb_typeof(p_fields -> 'supplier_tax_id') <> 'null'
      AND (jsonb_typeof(p_fields -> 'supplier_tax_id') <> 'string' OR length(p_fields ->> 'supplier_tax_id') > 64) THEN
    RAISE EXCEPTION 'invalid_field: supplier_tax_id';
  END IF;
  IF p_fields ? 'currency' AND jsonb_typeof(p_fields -> 'currency') <> 'null'
      AND (jsonb_typeof(p_fields -> 'currency') <> 'string' OR (p_fields ->> 'currency') !~ '^[A-Z]{3}$') THEN
    RAISE EXCEPTION 'invalid_field: currency';
  END IF;
  IF p_fields ? 'gross_total' AND jsonb_typeof(p_fields -> 'gross_total') <> 'null'
      AND (jsonb_typeof(p_fields -> 'gross_total') <> 'string' OR (p_fields ->> 'gross_total') !~ '^-?[0-9]{1,16}(\.[0-9]{1,4})?$') THEN
    RAISE EXCEPTION 'invalid_field: gross_total';
  END IF;
  IF p_fields ? 'issue_date' AND jsonb_typeof(p_fields -> 'issue_date') <> 'null' THEN
    IF jsonb_typeof(p_fields -> 'issue_date') <> 'string' OR (p_fields ->> 'issue_date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
      RAISE EXCEPTION 'invalid_field: issue_date';
    END IF;
    BEGIN
      issue := (p_fields ->> 'issue_date')::date;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'invalid_field: issue_date';
    END;
  END IF;

  UPDATE public.documents d SET
    content_hash = CASE WHEN p_fields ? 'content_hash' THEN p_fields ->> 'content_hash' ELSE d.content_hash END,
    language = CASE WHEN p_fields ? 'language' THEN p_fields ->> 'language' ELSE d.language END,
    doc_date = CASE WHEN p_fields ? 'doc_date' THEN (p_fields ->> 'doc_date')::date ELSE d.doc_date END,
    doc_type = CASE WHEN p_fields ? 'doc_type' THEN p_fields ->> 'doc_type' ELSE d.doc_type END,
    doc_type_origin = CASE WHEN p_fields ? 'doc_type_origin' THEN p_fields ->> 'doc_type_origin' ELSE d.doc_type_origin END,
    parser_used = CASE WHEN p_fields ? 'parser_used' THEN p_fields ->> 'parser_used' ELSE d.parser_used END,
    parser_version = CASE WHEN p_fields ? 'parser_version' THEN p_fields ->> 'parser_version' ELSE d.parser_version END,
    processing_profile_id = CASE WHEN p_fields ? 'processing_profile_id' THEN p_fields ->> 'processing_profile_id' ELSE d.processing_profile_id END,
    processing_profile_version = CASE WHEN p_fields ? 'processing_profile_version' THEN (p_fields ->> 'processing_profile_version')::integer ELSE d.processing_profile_version END,
    original_path = CASE WHEN p_fields ? 'original_path' THEN p_fields ->> 'original_path' ELSE d.original_path END,
    source_provider = CASE WHEN p_fields ? 'source_provider' THEN p_fields ->> 'source_provider' ELSE d.source_provider END,
    source_file_id = CASE WHEN p_fields ? 'source_file_id' THEN p_fields ->> 'source_file_id' ELSE d.source_file_id END,
    source_connection_id = CASE WHEN p_fields ? 'source_connection_id' THEN p_fields ->> 'source_connection_id' ELSE d.source_connection_id END,
    status = CASE WHEN p_fields ? 'status' THEN p_fields ->> 'status' ELSE d.status END,
    metadata = CASE WHEN p_fields ? 'metadata' THEN COALESCE(d.metadata, '{}'::jsonb) || (p_fields -> 'metadata') ELSE d.metadata END,
    invoice_number = CASE WHEN p_fields ? 'invoice_number' THEN p_fields ->> 'invoice_number' ELSE d.invoice_number END,
    supplier_name = CASE WHEN p_fields ? 'supplier_name' THEN p_fields ->> 'supplier_name' ELSE d.supplier_name END,
    supplier_tax_id = CASE WHEN p_fields ? 'supplier_tax_id' THEN p_fields ->> 'supplier_tax_id' ELSE d.supplier_tax_id END,
    issue_date = CASE WHEN p_fields ? 'issue_date' THEN (p_fields ->> 'issue_date')::date ELSE d.issue_date END,
    gross_total = CASE WHEN p_fields ? 'gross_total' THEN (p_fields ->> 'gross_total')::numeric(20, 4) ELSE d.gross_total END,
    currency = CASE WHEN p_fields ? 'currency' THEN p_fields ->> 'currency' ELSE d.currency END,
    content = CASE WHEN p_fields ? 'content' THEN p_fields ->> 'content' ELSE d.content END,
    languages = CASE WHEN p_fields ? 'languages' THEN ARRAY(SELECT jsonb_array_elements_text(p_fields -> 'languages')) ELSE d.languages END,
    ingest_fingerprint = CASE WHEN p_fields ? 'ingest_fingerprint' THEN p_fields ->> 'ingest_fingerprint' ELSE d.ingest_fingerprint END,
    hidden_text_check = CASE WHEN p_fields ? 'hidden_text_check' THEN p_fields ->> 'hidden_text_check' ELSE d.hidden_text_check END
  WHERE d.id = p_document_id;

  IF p_fields ?| ARRAY['doc_type', 'doc_date', 'language', 'parser_used', 'status'] THEN
    UPDATE public.document_chunks c SET
      doc_type = d.doc_type,
      doc_date = d.doc_date,
      language = d.language,
      parser_used = d.parser_used,
      status = d.status,
      metadata = COALESCE(c.metadata, '{}'::jsonb)
        || jsonb_build_object('doc_type', d.doc_type, 'language', d.language, 'parser_used', d.parser_used)
    FROM public.documents d
    WHERE d.id = p_document_id AND c.document_id = d.id
      AND (
        (c.doc_type, c.doc_date, c.language, c.parser_used, c.status)
          IS DISTINCT FROM (d.doc_type, d.doc_date, d.language, d.parser_used, d.status)
        OR NOT (COALESCE(c.metadata, '{}'::jsonb)
          @> jsonb_build_object('doc_type', d.doc_type, 'language', d.language, 'parser_used', d.parser_used))
      );
  END IF;

  RETURN QUERY SELECT d.id, d.status FROM public.documents d WHERE d.id = p_document_id;
END
$function$;

CREATE OR REPLACE FUNCTION public.rag_mark_document_failed(p_document_id uuid, p_tenant_key text, p_reason text)
 RETURNS TABLE(document_id uuid, status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
DECLARE
  doc public.documents%ROWTYPE;
BEGIN
  SELECT * INTO doc FROM public.documents d WHERE d.id = p_document_id AND d.tenant_key = p_tenant_key FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'tenant_mismatch' USING DETAIL = 'document not found in tenant';
  END IF;
  IF doc.is_current THEN
    RAISE EXCEPTION 'document_is_current' USING DETAIL = 'a current version is not marked failed';
  END IF;
  -- 1029: a deleted or already failed version is left as it is; a published or held version is never failed from here.
  IF doc.status IN ('deleted', 'failed') THEN
    RETURN QUERY SELECT p_document_id, doc.status;
    RETURN;
  END IF;
  IF doc.status IN ('ready', 'pending_review') THEN
    RAISE EXCEPTION 'invalid_status_transition: % -> failed', doc.status USING ERRCODE = '22023';
  END IF;
  UPDATE public.documents d
  SET status = 'failed',
      processing_status = 'failed',
      processing_state = COALESCE(d.processing_state, '{}'::jsonb) || jsonb_build_object('failure_reason', left(COALESCE(p_reason, ''), 1000))
  WHERE d.id = p_document_id;
  UPDATE public.document_chunks c SET status = 'failed'
  WHERE c.document_id = p_document_id AND c.status IS DISTINCT FROM 'failed';
  RETURN QUERY SELECT p_document_id, 'failed'::text;
END
$function$;

REVOKE ALL ON FUNCTION public.rag_set_document_fields(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_set_document_fields(uuid, text, jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.rag_mark_document_failed(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_mark_document_failed(uuid, text, text) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- (3) Read-only checks after the apply.
SELECT position('invalid_status_transition' IN pg_get_functiondef('public.rag_set_document_fields(uuid,text,jsonb)'::regprocedure)) > 0 AS setter_has_status_guard,
       position('IS DISTINCT FROM (d.doc_type, d.doc_date, d.language, d.parser_used, d.status)'
                IN pg_get_functiondef('public.rag_set_document_fields(uuid,text,jsonb)'::regprocedure)) > 0 AS setter_keeps_1028_mirror,
       position('c.status IS DISTINCT FROM ''failed'''
                IN pg_get_functiondef('public.rag_mark_document_failed(uuid,text,text)'::regprocedure)) > 0 AS mark_failed_skips_failed_chunks,
       position('invalid_status_transition'
                IN pg_get_functiondef('public.rag_mark_document_failed(uuid,text,text)'::regprocedure)) > 0 AS mark_failed_has_status_guard;
SELECT r.rolname,
       has_function_privilege(r.rolname, 'public.rag_set_document_fields(uuid,text,jsonb)', 'EXECUTE') AS setter,
       has_function_privilege(r.rolname, 'public.rag_mark_document_failed(uuid,text,text)', 'EXECUTE') AS mark_failed
  FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated', 'service_role');
-- expected: true, true, true, true; anon and authenticated false/false, service_role true/true.
