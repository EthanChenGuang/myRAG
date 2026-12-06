-- train75-live.sql: merge train 75 (PR "Merge train 75"), owner desk only. NOT applied by the train builder; nothing here was run live.
-- Target: the LEGAL project qxtrsysycjypvnamozzt (multi-tenant). Apply only after the train-75 PR is merged to main and the app
-- half (src/lib/rag/ingest/writer.ts, callbacks/common.ts) is deployed to the legal deployment, or together with it: the SQL is
-- compatible with the old app, so SQL-first is also safe.
-- Body below = live-fix.sql from the debug session (migration 1028 verbatim, then read-only checks). Run it as one script.
--
-- Re-run rule: re-run 1028 after re-running 0422, 0425 or 0801, or a setup file (each puts back an older body of
-- rag_set_document_fields or rag_retry_ingestion_job). 0410 only re-grants and needs no 1028 re-run.
--
-- Other projects (1028 replaces two service-role functions with bodies that give the same result for every call that already worked;
-- the only behaviour change is that rag_retry_ingestion_job also resumes a FAILED, non-current version):
--   medical  fsgaeysipkukqoocgzbx: harmless; recommended at the next desk session, not urgent. It runs the same unified ingest
--            callbacks, so a large (1,400+ chunk) document resumed after a slice timeout would hit the same 8 s timeout and the
--            same retry dead end; no such failure is recorded there.
--   finance: harmless; needed before its bulk ingest (Phase 11) if that runs the queued unified pipeline (RAG_INGEST_ASYNC=on),
--            same reason as legal. Apply it with the project's other pending migrations.
--   production: harmless; not needed while production writes with the legacy ingestion pipeline / RAG_INGEST_ASYNC=off
--            (neither function's changed path is reached on a resumed slice or a ledger retry). Apply with the next prod desk batch
--            so the bodies stay level with main.
-- Precondition on every project (read-only, run first): 0801 and 0422 bodies are live and rag_admin_tenant_keys exists.
SELECT to_regprocedure('public.rag_admin_tenant_keys(uuid)') IS NOT NULL AS has_admin_tenant_keys,
       to_regprocedure('public.rag_ingest_mirror_processing_status(text)') IS NOT NULL AS has_mirror_status,
       to_regprocedure('public.rag_retry_ingestion_job(uuid,uuid)') IS NOT NULL AS has_retry,
       EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'document_chunks'
               AND column_name = 'doc_type') AS chunks_have_doc_type;
-- expected: true, true, true, true. If any is false, stop and report to the orchestrator.

-- live-fix.sql: owner desk, legal project (multi-tenant). Prepared by debug session legal-ingest-advance-500; NOT run by it.
-- Run only after branch fix/legal-ingest-advance is merged to main (the app half ships with the same merge).
-- Order: (1) apply migration 1028 below, verbatim from supabase/migrations/1028_ingest_retry_resume.sql;
--        (2) run the read-only checks at the end; (3) then the owner's decision-46 step (re-queue the 21 jobs with
--        rag_retry_ingestion_job, which now puts each failed version back into processing), which is not part of this file.
-- Note for step 3: on the four versions with 1,440-1,837 written chunks the retry also sets those chunks back to processing in one
-- statement; run it through the Management API (postgres role, no 8 s API statement timeout), as plan 10-05 did.

-- 1028: a resumed ingest slice no longer rewrites every chunk it already wrote, and a retried job can resume its version.
--
-- rag_set_document_fields (body from 0801, unchanged otherwise): the mirror of doc_type, doc_date, language, parser_used and status
-- onto document_chunks now updates only the chunk rows whose values differ. A resumed advance slice runs the chunk, enrich and
-- extract stages again and sends the same document fields; before this file each call rewrote every chunk already written (each
-- row update re-indexes the vector and lexical indexes and fires the chunk triggers), which on versions with 1,400 or more
-- written chunks ran past the 8 s statement timeout of the API role and failed the slice. A row whose values already match is left
-- as it is, so the outcome of every call is the same as before.
--
-- rag_retry_ingestion_job (body from 0422): when the job's document version is failed (never the current version), the retry puts
-- the version back into processing (document row and its chunks) and drops the recorded failure reason, so the re-queued job can
-- parse and advance again; before, parse-external and advance refused it with document_not_processing.
--
-- Not folded into the setup files. Re-run this file after re-running 0425, 0801 or 0422, or a setup file. Service role only.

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

CREATE OR REPLACE FUNCTION public.rag_retry_ingestion_job(p_job_id uuid, p_actor uuid)
RETURNS public.ingestion_jobs
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_keys text[];
  v_job public.ingestion_jobs%ROWTYPE;
BEGIN
  v_keys := public.rag_admin_tenant_keys(p_actor);
  SELECT * INTO v_job FROM public.ingestion_jobs j
   WHERE j.id = p_job_id AND j.deleted_at IS NULL AND j.tenant_key = ANY (v_keys)
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ingest_refused: job_not_found' USING ERRCODE = '22023';
  END IF;
  IF v_job.status NOT IN ('failed', 'needs_review') THEN
    RAISE EXCEPTION 'ingest_refused: invalid_status_for_retry' USING ERRCODE = '22023';
  END IF;

  UPDATE public.ingestion_jobs j
     SET status = 'queued',
         retries = 0,
         run_after = NULL,
         error_class = NULL,
         error = NULL,
         dead_letter_at = NULL,
         locked_by = NULL,
         lease_until = NULL,
         runner = NULL,
         updated_at = now()
   WHERE j.id = p_job_id
   RETURNING j.* INTO v_job;

  -- The version the job writes resumes with it: a failed, non-current version of the job's tenant goes back to processing.
  IF v_job.document_id IS NOT NULL THEN
    UPDATE public.documents d
       SET status = 'processing',
           processing_status = public.rag_ingest_mirror_processing_status(v_job.status),
           processing_state = d.processing_state - 'failure_reason'
     WHERE d.id = v_job.document_id
       AND d.tenant_key = v_job.tenant_key
       AND d.status = 'failed'
       AND d.is_current IS NOT TRUE;
    IF FOUND THEN
      UPDATE public.document_chunks c
         SET status = 'processing'
       WHERE c.document_id = v_job.document_id AND c.status = 'failed';
    END IF;
  END IF;

  INSERT INTO public.rag_admin_audit (action, document_id, lineage_id, tenant_key, version, actor, rule_ids)
  VALUES (
    'retry_ingestion_job',
    COALESCE(v_job.document_id, v_job.id),
    v_job.lineage_id,
    v_job.tenant_key,
    v_job.version,
    p_actor,
    ARRAY[]::text[]
  );

  RETURN v_job;
END;
$$;

REVOKE ALL ON FUNCTION public.rag_set_document_fields(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_set_document_fields(uuid, text, jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.rag_retry_ingestion_job(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_retry_ingestion_job(uuid, uuid) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- (2) Read-only checks after the apply: both bodies carry the 1028 changes, grants unchanged.
SELECT position('IS DISTINCT FROM (d.doc_type, d.doc_date, d.language, d.parser_used, d.status)' IN pg_get_functiondef('public.rag_set_document_fields(uuid,text,jsonb)'::regprocedure)) > 0 AS setter_skips_unchanged_chunks;
SELECT position('rag_ingest_mirror_processing_status(v_job.status)' IN pg_get_functiondef('public.rag_retry_ingestion_job(uuid,uuid)'::regprocedure)) > 0 AS retry_resumes_version;
SELECT r.rolname, has_function_privilege(r.rolname, 'public.rag_set_document_fields(uuid,text,jsonb)', 'EXECUTE') AS setter,
       has_function_privilege(r.rolname, 'public.rag_retry_ingestion_job(uuid,uuid)', 'EXECUTE') AS retry
  FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated', 'service_role');
-- expected: true, true; anon and authenticated false/false, service_role true/true.
