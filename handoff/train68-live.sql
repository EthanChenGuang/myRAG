-- Train 68 live SQL (ci/merge-train-68, head 500a14a5; built on main b7742282; train 67 / PR #196 not yet merged).
-- NONE of this is applied live until the owner starts it. This file is the order and the checks only.
-- Migration added by train 68 (number used once across origin branches; check-migration-numbers.mjs passes):
--   1025_source_reconcile_run_merge.sql   exec/quick-063-owner-decisions (common file only; idempotent; not folded into the setup files)
-- Every other train 68 branch touches no SQL body (exec/quick-docs-rerun-order edits comment lines only in 0944, 0950, 0967, 0974;
-- nothing to re-apply for those).
--
-- Effect: rag_source_reconcile_run_record (0721) is redefined with the same signature, grants and checks. An awaiting_confirmation
-- record for a connection that already has an unexpired share-pause awaiting run (pause_reason not purge_daily_cap) of the same tenant
-- merges its candidate file ids into that open run (capped at 2000) instead of inserting a second run; expires_at is never extended.
-- Every other status inserts exactly as 0721 did. SECURITY DEFINER, search_path '', service_role only.
--
-- Prerequisites: 0721 (the function and rag_source_reconcile_runs) and 0729 (pause_reason column) are applied.
-- Apply order (each file BEGINs and COMMITs itself):
--   1. supabase/migrations/1025_source_reconcile_run_merge.sql
--   2. supabase/migrations/0410_security_definer_rpc_grants.sql   (re-run, grants only, idempotent)
-- Re-run rule: re-running 0721 puts back the inserting body; re-run 1025 after it, then 0410.

-- ---------------------------------------------------------------- verification (read-only)

-- V1025-pre: 0729's column exists (expect one row).
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'rag_source_reconcile_runs' AND column_name = 'pause_reason';

-- V1025-a: the merge body is live (expect has_merge = true, definer = true, search_path_empty = true).
SELECT p.oid::regprocedure AS fn,
       p.prosrc LIKE '%purge_daily_cap%' AS has_merge,
       p.prosecdef AS definer,
       COALESCE(array_to_string(p.proconfig, ','), '') IN ('search_path=""', 'search_path=') AS search_path_empty
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'rag_source_reconcile_run_record';

-- V1025-b: grants (expect anon_exec false, auth_exec false, service_exec true).
SELECT has_function_privilege('anon', 'public.rag_source_reconcile_run_record(text, uuid, text, text, jsonb, text[])', 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', 'public.rag_source_reconcile_run_record(text, uuid, text, text, jsonb, text[])', 'EXECUTE') AS auth_exec,
       has_function_privilege('service_role', 'public.rag_source_reconcile_run_record(text, uuid, text, text, jsonb, text[])', 'EXECUTE') AS service_exec;

-- V1025-c: at most one open share-pause run per connection going forward (informational; pre-existing duplicates are not merged).
SELECT connection_id, count(*) AS open_share_pause_runs
FROM public.rag_source_reconcile_runs
WHERE status = 'awaiting_confirmation' AND pause_reason IS DISTINCT FROM 'purge_daily_cap' AND expires_at > now()
GROUP BY connection_id HAVING count(*) > 1;
