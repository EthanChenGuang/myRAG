-- 1031: statement_timeout of 60 s on 14 writers of the ingest, approval and retry path that change every chunk of one version (debug
-- large-version-publish-timeout). Not covered (train 80 REVIEW HR-01, HR-02, follow-up): other whole-version writers (supersession
-- confirm and undo, document scope, attribute and access-group setters, provisional marks) and the multi-version publishes of rebuild
-- activate and rollback and of rollouts.
-- Cause: a whole-version UPDATE of document_chunks is a non-HOT update (is_current and status sit in partial index predicates), so every
-- chunk row is inserted into the HNSW index again (m 64, ef_construction 200). Live that costs about 3.4 ms a row, so under the 8 s
-- statement_timeout the service role inherits from authenticator, versions of about 2,400 chunks or more fail with 57014 in the publish,
-- the effective-date writer and the failure marker.
-- PostgREST (12.2 and later) hoists a function's statement_timeout into the request transaction, so a direct RPC of these functions runs
-- under 60 s; a SET on a function called from another function does not move the running statement's timer, so the functions that call
-- the publish from SQL (deferred publish, upload approval, quarantine release) carry the value too. 60 s matches maxDuration of the
-- internal ingest routes and leaves room for about 15,000 chunks at the live cost. Role settings are unchanged.
-- ALTER FUNCTION changes only proconfig: every body stays the one of its newest file (1028, 1029, 1030 and older). Both deployment modes
-- (one common file), not folded into the setup files, idempotent. Re-run rule: CREATE OR REPLACE resets a function's SET clauses, so after
-- re-running any file that defines one of these functions (0310, 0313, 0314, 0319, 0353, 0357, 0359, 0408, 0422, 0424,
-- 0425, 0801, 0803, 0804, 0806, 0807, 0812, 0818, 1028, 1029, 1030 or a setup file), re-run 1031.

BEGIN;

DO $large_version_writer_timeouts$
DECLARE
  v_signature text;
BEGIN
  FOREACH v_signature IN ARRAY ARRAY[
    'public.rag_publish_document_version(uuid,text)',
    'public.rag_publish_deferred_ingestion_job(uuid,text)',
    'public.rag_approve_upload(uuid,uuid)',
    'public.rag_release_quarantine_reasons(uuid,uuid)',
    'public.rag_reject_upload(uuid,uuid)',
    'public.rag_set_document_fields(uuid,text,jsonb)',
    'public.rag_mark_document_failed(uuid,text,text)',
    'public.rag_set_document_effective_dates(uuid,text,date,date,text,real,uuid)',
    'public.rag_hold_document_for_review(uuid,text)',
    'public.rag_set_upload_scopes(uuid,text,text[])',
    'public.rag_retry_ingestion_job(uuid,uuid)',
    'public.rag_soft_delete_document(text,uuid,text)',
    'public.rag_write_chunks(uuid,text,jsonb,jsonb,boolean,integer)',
    'public.rag_write_profile_chunks(uuid,text,text,jsonb,jsonb,jsonb,boolean,integer)'
  ] LOOP
    IF pg_catalog.to_regprocedure(v_signature) IS NULL THEN
      RAISE EXCEPTION '1031: % is missing; apply the migrations up to 1030 first', v_signature USING ERRCODE = '55000';
    END IF;
  END LOOP;
END
$large_version_writer_timeouts$;

ALTER FUNCTION public.rag_publish_document_version(uuid, text) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_publish_deferred_ingestion_job(uuid, text) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_approve_upload(uuid, uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_release_quarantine_reasons(uuid, uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_reject_upload(uuid, uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_set_document_fields(uuid, text, jsonb) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_mark_document_failed(uuid, text, text) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_set_document_effective_dates(uuid, text, date, date, text, real, uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_hold_document_for_review(uuid, text) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_set_upload_scopes(uuid, text, text[]) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_retry_ingestion_job(uuid, uuid) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_soft_delete_document(text, uuid, text) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_write_chunks(uuid, text, jsonb, jsonb, boolean, integer) SET statement_timeout = '60s';
ALTER FUNCTION public.rag_write_profile_chunks(uuid, text, text, jsonb, jsonb, jsonb, boolean, integer) SET statement_timeout = '60s';

COMMIT;

-- PostgREST reads the hoisted settings from its schema cache.
NOTIFY pgrst, 'reload schema';
