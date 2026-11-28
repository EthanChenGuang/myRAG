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
