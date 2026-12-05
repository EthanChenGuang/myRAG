-- train80-live.sql: owner desk file for merge train 80 (exec/11-02, exec/09-01, fix/large-version-publish-timeout).
-- Prepared by the train 80 builder; NOT run by it. Apply only after the train PR is merged to main.
--
-- Scope of this desk:
--   * LEGAL project (multi-tenant): migration 1031 (large-version writer timeouts). Precondition: 1029 and 1030 are live.
--   * Migration 1027 (chunking profile retire and purge, plan 09-01) is NOT applied on any project at this desk (09-01: not now).
--     It is merged into main only. When it is applied later, apply it as the file on main (it includes the train 80 fix that keeps
--     failed versions with a retryable ingestion job out of purge --stale, quick 261205-t80).
--   * MEDICAL and FINANCE projects: 1028, 1029, 1030 and 1031 come at a later desk, in that order. Nothing here touches them.
--   * exec/11-02 is a corpus upload record (documentation only); no SQL.
--
-- Section below: verbatim from .planning/debug/large-version-publish-timeout/train-live.sql (legal; precondition, 1031, read-backs).

-- train-live.sql: migration 1031 for the LEGAL project (multi-tenant). Owner desk only; prepared by debug session
-- large-version-publish-timeout, NOT run by it. Apply after branch fix/large-version-publish-timeout is merged to main.
-- The file changes only function settings (proconfig): no body, table, role setting or data changes, and no app half, so it is safe
-- before or after any app deploy. Run it as one script through the Management API (postgres role).
--
-- Order: (0) precondition check; (1) 1031 verbatim; (2) read-only checks; (3) then the owner's decision-46 step (re-queue the 6 failed
-- jobs with rag_retry_ingestion_job and run the worker), which is not part of this file.
--
-- Re-run rule: CREATE OR REPLACE resets SET clauses, so re-run 1031 after re-running any file that defines one of the 14 functions
-- (0310, 0313, 0314, 0319, 0353, 0357, 0359, 0408, 0422, 0424,
-- 0425, 0801, 0803, 0804, 0806, 0807, 0812, 0818, 1028, 1029, 1030 or a setup file).
--
-- Other projects: harmless everywhere (a higher ceiling on 14 service-role writers). medical: recommended before any document over
-- about 2,400 chunks is ingested through the unified pipeline; finance: with its Phase 11 bulk ingest; production: with the next desk batch.
--
-- Precondition CHECKED (orchestrator, read-only, 2026-12-05): the legal project's PostgREST OpenAPI root reports 17.1, so >= 12.2.
-- Original note: the project's PostgREST must be 12.2 or later (it hoists a function's statement_timeout into
-- the request). On an older PostgREST the setting does nothing for direct RPC calls (no harm), and the publish would still time out.

-- (0) precondition, read-only. Expected: 1029 and 1030 live (true, true; 1029 implies 1028) and no statement_timeout set yet (0).
SELECT pg_get_functiondef('public.rag_set_document_fields(uuid,text,jsonb)'::regprocedure) LIKE '%invalid_status_transition%' AS has_1029,
       pg_get_functiondef('public.rag_retry_ingestion_job(uuid,uuid)'::regprocedure) LIKE '%document_deleted%' AS has_1030,
       (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
          AND EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'statement_timeout=%')
          AND p.proname IN ('rag_publish_document_version', 'rag_mark_document_failed', 'rag_set_document_effective_dates')) AS already_set;
-- If has_1029 or has_1030 is false, stop and report to the orchestrator.

-- (1) migration 1031, verbatim from supabase/migrations/1031_large_version_writer_timeouts.sql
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

-- (2) read-only checks. Expected: 14 rows, each with statement_timeout=60s and search_path="" ; role settings unchanged
-- (authenticator still statement_timeout=8s, service_role without its own value).
SELECT p.oid::regprocedure AS fn, p.proconfig
FROM pg_proc p
WHERE p.pronamespace = 'public'::regnamespace
  AND EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c = 'statement_timeout=60s')
ORDER BY 1;
SELECT rolname, rolconfig FROM pg_roles WHERE rolname IN ('authenticator', 'service_role');
