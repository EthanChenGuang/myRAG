-- 1024: base-schema SECURITY INVOKER functions lose the hosted default EXECUTE for anon (grant review, Legal 10-04).
-- Hosted Supabase grants EXECUTE on every new public function to anon and authenticated. 0410 covers SECURITY DEFINER functions only, so seven
-- invoker functions of the base schema kept the client grant. None is called by a signed-out client:
--   - trigger functions set_last_updated_timestamp, update_updated_at_column, update_org_storage: EXECUTE is checked when a trigger is created,
--     not when it fires, so revoking it from clients changes no write path; service_role only.
--   - update_document_url_by_filename: an operator helper that writes documents.metadata by file name; no app path calls it; service_role only.
--   - check_storage_quota, get_workspace_type, get_user_workspace_summary (multi-tenant only): read helpers under the caller's RLS; they keep
--     authenticated and lose PUBLIC and anon.
-- 0410 carries the same entries, so re-running 0410 keeps this state. Each function is guarded with to_regprocedure (the four multi-tenant
-- functions do not exist in single-tenant mode). Idempotent. Not folded into the setup files.

BEGIN;

DO $base_invoker_grants$
BEGIN
  IF to_regprocedure('public.set_last_updated_timestamp()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.set_last_updated_timestamp() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.set_last_updated_timestamp() TO service_role;
  END IF;
  IF to_regprocedure('public.update_document_url_by_filename(text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.update_document_url_by_filename(text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.update_document_url_by_filename(text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.update_org_storage()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.update_org_storage() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.update_org_storage() TO service_role;
  END IF;
  IF to_regprocedure('public.update_updated_at_column()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.update_updated_at_column() TO service_role;
  END IF;
  IF to_regprocedure('public.check_storage_quota(uuid, bigint)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.check_storage_quota(uuid, bigint) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.check_storage_quota(uuid, bigint) TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.get_user_workspace_summary()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_user_workspace_summary() FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.get_user_workspace_summary() TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.get_workspace_type(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_workspace_type(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.get_workspace_type(uuid) TO authenticated, service_role;
  END IF;
END
$base_invoker_grants$;

NOTIFY pgrst, 'reload schema';

COMMIT;
