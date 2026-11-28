-- Train 47 live SQL (ci/merge-train-47 @ 2a3869a00). Apply after train 44 is live (sql/train44-live.sql: 0747, 1015, 1012, 1013, 1014, 0906, 0410).
-- One file, common to both modes: 0748 has no .single-tenant / .multi-tenant variant, so single-tenant and multi-tenant projects apply
--   the same text.
-- Order: 0748 only. No 0410 re-run: 0748 grants its own function and 0410 is unchanged on this train.
-- Source: 0748 = exec/07-54 (plan 07-54, SEC-12, RET-06; 07-VERIFICATION IW-2). exec/plan-deferred-six, exec/plan-0631-update,
--   quick/retro-train-fixes and exec/05.2.1-27 add no SQL.
-- Migration numbers: check-migration-numbers passes on the train. 0748 is the next free 07xx number after 0747.
-- Dependencies: none to apply. 0748 reads pg_catalog only and never raises; on a database without the Phase 7 sync functions (0702,
--   0705, 0742) or rag_validate_chunks_for_groups it still applies, and the function reports function_missing / column_missing.
-- App compatibility: apply before deploying the train-47 app where RAG_DOC_ACCESS_GROUPS=on and an external backend is effective
--   (RAG_PIPELINE=v2 with RAG_RETRIEVAL_BACKEND or RAG_RETRIEVAL_BACKEND_VOICE not pgvector): there the access startup check reads
--   rag_vector_sync_access_readiness() and fails closed without it (vector_sync_readiness_unavailable, retrieval blocked). With access
--   groups off, or pgvector the only effective backend, a missing function is ignored; `npm run rag:vector-sync -- status` prints
--   "access groups: not available". Production defaults (access groups off, pgvector) are unaffected either way. No default is flipped,
--   no row is written or enqueued.
-- DROP sections: none. No table, column, constraint, index, policy, trigger or function is dropped or re-created.
-- CREATE OR REPLACE: one new function, public.rag_vector_sync_access_readiness() (STABLE, SECURITY INVOKER, search_path ''), which
--   replaces nothing that exists before this train. Grants: REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role.
--   Also NOTIFY pgrst, 'reload schema'.
-- Rehearsed on PGlite on a full database (setup file plus every migration on main 3f26dcaf), both modes, applied twice in a row:
--   the pre-train database has no rag_vector_sync_access_readiness(); both passes succeed in both modes (the second is a no-op
--   CREATE OR REPLACE); the Verify block returns 1 function row (security_definer false, search_path="", service_role true, anon and
--   authenticated false) and ready true with empty reasons and objects.

-- ==== supabase/migrations/0748_vector_sync_access_readiness.sql
-- 0748: Phase 7 readiness report for the 0742 effect (SEC-12, RET-06; plan 07-54, 07-VERIFICATION IW-2).
-- rag_vector_sync_access_readiness() answers whether the vector sync still carries document access groups: re-running 0702, 0705 or a
-- setup file silently drops what 0742 added, and group relabels then stop reaching Weaviate and Qdrant. It returns
-- (ready, reasons, objects) like rag_access_readiness (0933): reasons and objects are parallel arrays, one entry per finding.
--   function_missing               rag_vector_sync_document_rows, rag_vector_sync_chunk_row, rag_vector_sync_chunks_update,
--                                  rag_vector_sync_documents_update or rag_validate_chunks_for_groups does not exist
--   read_omits_access_groups       a read function (0705) has no access_groups output
--   trigger_ignores_access_groups  an UPDATE trigger function (0702) does not compare access_groups
--   column_missing                 documents.access_groups or document_chunks.access_groups does not exist (object: the table)
-- The predicates are those of tests/rag-db/vector-sync-access-groups-drift.test.mts. The repair is re-running 0742.
-- Read-only: STABLE, SECURITY INVOKER, search_path '', reads pg_catalog only (never a row of a content table), writes and enqueues nothing,
-- never raises on a database without the Phase 7 sync functions. Service role only.
-- Redefines no existing function and edits no other migration, so it adds no re-run rule. Not folded into the setup files. Idempotent.

BEGIN;

CREATE OR REPLACE FUNCTION public.rag_vector_sync_access_readiness()
RETURNS TABLE (ready boolean, reasons text[], objects text[])
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_reads constant text[] := ARRAY['rag_vector_sync_chunk_row', 'rag_vector_sync_document_rows'];
  v_triggers constant text[] := ARRAY['rag_vector_sync_chunks_update', 'rag_vector_sync_documents_update'];
  v_tables constant text[] := ARRAY['documents', 'document_chunks'];
  v_name text;
  v_count integer;
  v_bad integer;
  v_reasons text[] := ARRAY[]::text[];
  v_objects text[] := ARRAY[]::text[];
BEGIN
  FOREACH v_name IN ARRAY v_reads || v_triggers || ARRAY['rag_validate_chunks_for_groups']::text[] LOOP
    SELECT pg_catalog.count(*)::integer,
           pg_catalog.count(*) FILTER (
             WHERE (v_name = ANY (v_reads) AND NOT ('access_groups' = ANY (coalesce(p.proargnames, '{}'::text[]))))
                OR (v_name = ANY (v_triggers) AND pg_catalog.strpos(p.prosrc, 'o.access_groups') = 0)
           )::integer
      INTO v_count, v_bad
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = v_name;

    IF v_count = 0 THEN
      v_reasons := v_reasons || 'function_missing'::text;
      v_objects := v_objects || v_name;
    ELSIF v_bad > 0 THEN
      v_reasons := v_reasons || CASE WHEN v_name = ANY (v_reads) THEN 'read_omits_access_groups' ELSE 'trigger_ignores_access_groups' END;
      v_objects := v_objects || v_name;
    END IF;
  END LOOP;

  FOREACH v_name IN ARRAY v_tables LOOP
    IF NOT EXISTS (
      SELECT 1
        FROM pg_catalog.pg_attribute a
        JOIN pg_catalog.pg_class c ON c.oid = a.attrelid
        JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relname = v_name AND a.attname = 'access_groups' AND NOT a.attisdropped
    ) THEN
      v_reasons := v_reasons || 'column_missing'::text;
      v_objects := v_objects || v_name;
    END IF;
  END LOOP;

  RETURN QUERY SELECT pg_catalog.cardinality(v_reasons) = 0, v_reasons, v_objects;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_vector_sync_access_readiness() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_vector_sync_access_readiness() TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- ==== Verify (read-only; run after the apply)

-- 1. The function exists with an empty search_path, SECURITY INVOKER, and only service_role may execute it.
SELECT p.proname, p.prosecdef AS security_definer,
       pg_catalog.array_to_string(p.proconfig, ',') AS config,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role_exec,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_exec
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'rag_vector_sync_access_readiness';
-- Expect 1 row: security_definer false, config 'search_path=""', service_role_exec true, anon_exec false, authenticated_exec false.

-- 2. The 0742 effect is in place (run as service_role).
SET ROLE service_role;
SELECT ready, reasons, objects FROM public.rag_vector_sync_access_readiness();
RESET ROLE;
-- Expect ready true, reasons {}, objects {} on a database where 0742 was applied after 0702 and 0705. Any other answer names the
-- function or table to repair; the repair is re-running 0742.
