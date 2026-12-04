-- Train 61 live SQL (ci/merge-train-61, head 47e18083; main at dc4947cf, train 60 merged).
-- NONE of this is applied live until the owner starts it. This file is the order and the checks only.
-- Migration added by train 61 (number checked free on origin/main: 0993 and 1023 came with train 60; check-migration-numbers.mjs passes):
--   1024_base_invoker_function_grants.sql   exec/quick-batch-low-gaps @ 92ed44f4 (common file only; idempotent; not folded into the setup files)
-- 0410 gains a matching 1024 block after its 0993 and 1023 entries, so re-running 0410 keeps the 1024 state.
-- exec/quick-batch-test-gaps (5fa8e13e) touches no SQL.
--
-- Effect: seven base-schema SECURITY INVOKER functions lose the hosted default EXECUTE for anon (grants only, no body change):
--   service_role only: set_last_updated_timestamp(), update_document_url_by_filename(text, text), update_org_storage(), update_updated_at_column()
--   authenticated + service_role (lose PUBLIC and anon): check_storage_quota(uuid, bigint), get_user_workspace_summary(), get_workspace_type(uuid)
--   Each is guarded with to_regprocedure; the multi-tenant-only functions are skipped in single-tenant mode.
--
-- Apply order (each file BEGINs and COMMITs itself):
--   1. supabase/migrations/1024_base_invoker_function_grants.sql
--   2. supabase/migrations/0410_security_definer_rpc_grants.sql   (re-run, grants only, idempotent)
-- Re-run rule: re-running 0410 alone keeps 1024's grants (same block). Re-running a setup file restores the default grants: re-run 1024 (or 0410) after it.

-- ---------------------------------------------------------------- verification (read-only)

-- V1024-a: no anon or PUBLIC EXECUTE on the seven functions (expect anon_exec = false for every row that exists).
SELECT p.oid::regprocedure AS fn,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('set_last_updated_timestamp', 'update_document_url_by_filename', 'update_org_storage', 'update_updated_at_column',
                    'check_storage_quota', 'get_user_workspace_summary', 'get_workspace_type')
ORDER BY 1;
-- Expected: anon_exec false everywhere; auth_exec true only for check_storage_quota, get_user_workspace_summary, get_workspace_type;
-- service_exec true everywhere.
