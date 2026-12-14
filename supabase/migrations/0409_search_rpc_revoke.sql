-- 0409: Close anon/authenticated EXECUTE on SECURITY DEFINER tenant search RPCs (03-48 follow-up, D-08).
-- CREATE OR REPLACE in 0306 left prior grants on live DBs; the application calls these on the service-role client only.
-- Idempotent: safe to run more than once. Matches patches/2026-11-search-rpc-revoke-multi-tenant.sql.
-- Each function is guarded with to_regprocedure: the multi-tenant-only workspace and organisation search functions do not exist on single-tenant databases.

BEGIN;

DO $search_rpc_revoke$
BEGIN
  IF to_regprocedure('public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid, text[], boolean)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid, text[], boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid, text[], boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid, text[], boolean, text)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid, text[], boolean, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid, text[], boolean, text) TO service_role;
  END IF;
  IF to_regprocedure('public.match_document_chunks_by_org(uuid, vector, integer, double precision)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.match_document_chunks_by_org(uuid, vector, integer, double precision) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.match_document_chunks_by_org(uuid, vector, integer, double precision) TO service_role;
  END IF;
  IF to_regprocedure('public.get_documents_by_type_slug(uuid, text, text)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.get_documents_by_type_slug(uuid, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_documents_by_type_slug(uuid, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.get_documents_by_type_slug_workspace(uuid, uuid, text, text)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.get_documents_by_type_slug_workspace(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_documents_by_type_slug_workspace(uuid, uuid, text, text) TO service_role;
  END IF;
END
$search_rpc_revoke$;

-- 1047 (halfvec store) trigger functions: an upgraded database whose functions kept open grants is locked here too (0410 is not edited for 1047).
DO $halfvec_trigger_revoke$
BEGIN
  IF to_regprocedure('public.rag_chunk_halfvec_guard()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_chunk_halfvec_guard() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_chunk_halfvec_guard() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_halfvec_copy_sync()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_halfvec_copy_sync() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_halfvec_copy_sync() TO service_role;
  END IF;
  -- 1052 (halfvec profile scope) trigger functions.
  IF to_regprocedure('public.rag_chunk_halfvec_profile()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_chunk_halfvec_profile() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_chunk_halfvec_profile() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_chunk_halfvec_profile_follow()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_chunk_halfvec_profile_follow() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_chunk_halfvec_profile_follow() TO service_role;
  END IF;
END
$halfvec_trigger_revoke$;

NOTIFY pgrst, 'reload schema';

COMMIT;
