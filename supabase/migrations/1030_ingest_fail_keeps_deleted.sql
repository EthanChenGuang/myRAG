-- 1030: a failed ingestion job never moves or revives a version deleted at the source (HR-01, review of quick 261205-igf).
--
-- Since LR-01 a writer refusal fails its job terminally (rag_fail_ingestion_job with p_retryable false). A non-current version
-- soft-deleted at the source while its slice ran was then set to failed by the ledger fail, and rag_retry_ingestion_job (1028)
-- moved that failed version back to processing, so content deleted at the source could be published again.
--
-- rag_fail_ingestion_job (body from 0810, unchanged otherwise): the terminal document status update skips a deleted version.
-- rag_retry_ingestion_job (body from 1028, unchanged otherwise): a job whose version is deleted is refused with
--   ingest_refused: document_deleted (SQLSTATE 22023) before any write; the job stays failed and no audit row is written.
--
-- Common file only (no tenancy difference), service role only, idempotent, not folded into the setup files.
-- Re-run this file after re-running 0353, 0422, 0425, 0426, 0801, 0810, 1028 or a setup file (each of them defines one of these
-- functions), after 1029 when both run. 0410 lists the same grants, which this file applies itself, so 0410 needs no re-run after it.

BEGIN;

CREATE OR REPLACE FUNCTION public.rag_fail_ingestion_job(
  p_job_id uuid,
  p_worker text,
  p_error_class text,
  p_retryable boolean,
  p_last_error text DEFAULT NULL
)
RETURNS public.ingestion_jobs
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_job public.ingestion_jobs%ROWTYPE;
  v_new_retries integer;
  v_terminal boolean;
  v_last text;
BEGIN
  IF p_error_class IS NULL OR btrim(p_error_class) = '' THEN
    RAISE EXCEPTION 'ingest_refused: invalid_error_class' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_job FROM public.ingestion_jobs WHERE id = p_job_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ingest_refused: job_not_found' USING ERRCODE = '22023';
  END IF;
  PERFORM public.rag_ingest_assert_job_lease(v_job, p_worker);

  v_new_retries := v_job.retries + 1;
  v_terminal := (NOT p_retryable) OR v_new_retries > v_job.max_retries;
  v_last := COALESCE(NULLIF(btrim(p_last_error), ''), p_error_class);

  IF v_terminal THEN
    PERFORM public.rag_release_job_reservations(p_job_id);
    UPDATE public.ingestion_jobs j
       SET status = 'failed',
           error_class = p_error_class,
           error = v_last,
           dead_letter_at = CASE
             WHEN p_retryable AND v_new_retries > j.max_retries THEN now()
             ELSE NULL
           END,
           retries = v_new_retries,
           locked_by = NULL,
           lease_until = NULL,
           runner = NULL,
           run_after = NULL,
           updated_at = now()
     WHERE j.id = p_job_id
     RETURNING j.* INTO v_job;
    IF v_job.document_id IS NOT NULL AND v_job.kind <> 'translate' THEN
      UPDATE public.documents d
         SET status = 'failed', processing_status = 'failed'
       WHERE d.id = v_job.document_id AND d.tenant_key = v_job.tenant_key AND NOT d.is_current AND d.status <> 'deleted';
    END IF;
  ELSE
    PERFORM public.rag_release_job_reservations(p_job_id);
    UPDATE public.ingestion_jobs j
       SET status = 'queued',
           error_class = p_error_class,
           error = v_last,
           retries = v_new_retries,
           run_after = now() + (30 * power(2::numeric, j.retries)) * interval '1 second',
           locked_by = NULL,
           lease_until = NULL,
           runner = NULL,
           updated_at = now()
     WHERE j.id = p_job_id
     RETURNING j.* INTO v_job;
  END IF;

  PERFORM public.rag_ingest_broadcast_job(v_job);
  RETURN v_job;
END;
$$;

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
  -- 1030: a version deleted at the source is never resumed; the refusal comes before any write (job, document, audit).
  IF v_job.document_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.documents d
     WHERE d.id = v_job.document_id AND d.tenant_key = v_job.tenant_key AND d.status = 'deleted'
  ) THEN
    RAISE EXCEPTION 'ingest_refused: document_deleted' USING ERRCODE = '22023';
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

REVOKE ALL ON FUNCTION public.rag_fail_ingestion_job(uuid, text, text, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_fail_ingestion_job(uuid, text, text, boolean, text) TO service_role;
REVOKE ALL ON FUNCTION public.rag_retry_ingestion_job(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_retry_ingestion_job(uuid, uuid) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
