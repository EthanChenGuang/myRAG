-- Train 60 (round of 2026-12-04) live SQL: ci/merge-train-60, head 888391537 (built on main e918d65a; PR not opened yet, train 59 first).
-- File name: handoff/train60-live.sql belongs to the earlier train 60 (PR #170, applied; see train60-live-applied.md) and is left as it is.
-- NONE of these files is applied live until the owner starts it. This file is the order and the checks only.
-- Migrations added by this train (numbers free on origin/main and origin/ci/merge-train-59c; no collision, nothing renumbered):
--   0993_review_items_relabel_access_sets.sql   fix/review-access-sets-recompute @ 45c64ab3   (common file only; trigger + backfill)
--   1023_source_recheck_access_groups.sql       exec/quick-batch-security-gaps @ 494f209b     (common file only)
--   0410_security_definer_rpc_grants.sql        gains guarded grant entries for both (re-run it last)
-- No other branch in the train touches supabase/. Both files are idempotent, not folded into the setup files, service_role only.
--
-- Prerequisites (on the live project before applying):
--   0993 needs 0990 (rag_review_access_sets, review_items hardening), 0934 (rag_caller_reads_access_sets) and 0920..0923 (access_groups).
--        The trigger is created only when public.rag_review_items exists; if it does not, the file is a no-op for the trigger.
--   1023 needs 0723 (rag_source_recheck) and 0920..0922 (access_groups columns, rag_access_enforced).
--
-- Apply order (each file is one BEGIN/COMMIT transaction):
--   1. supabase/migrations/0993_review_items_relabel_access_sets.sql   (after 0990)
--   2. supabase/migrations/1023_source_recheck_access_groups.sql
--   3. supabase/migrations/0410_security_definer_rpc_grants.sql
-- Re-run rules: after re-running 0990 nothing (0990 does not touch documents triggers); after re-creating rag_review_items, re-run 0993;
-- after re-running 0723 or a setup file that defines rag_source_recheck, re-run 1023, then 0410.
-- App side and timing:
--   1023: with RAG_DOC_ACCESS_GROUPS off the app's RPC arguments are byte-identical to today, so app and SQL may go in either order.
--   With RAG_DOC_ACCESS_GROUPS=on, apply 1023 and deploy the train's app together: the new app sends p_access_keys (an old database
--   lacks the 4-argument signature), and with the enforcement flag set the new body refuses a call without keys (access_scope_required).
--   0993: SQL only; the backfill appends current labels to items already written and adds nothing on a re-run.

-- ---------------------------------------------------------------- verification (read-only)

-- V0993-a: trigger function exists, SECURITY INVOKER, empty search_path.
SELECT p.proname, p.prosecdef, p.proconfig
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'rag_access_groups_propagate_review_items';
-- expect 1 row, prosecdef = false, proconfig = {search_path=""}

-- V0993-b: the trigger is on documents (only when rag_review_items exists).
SELECT tgname, tgenabled, pg_get_triggerdef(t.oid) LIKE '%AFTER UPDATE OF access_groups ON public.documents%' AS shape_ok
FROM pg_trigger t WHERE t.tgrelid = 'public.documents'::regclass AND tgname = 'rag_documents_access_groups_propagate_review_items';
-- expect 1 row, tgenabled = 'O', shape_ok = true (0 rows only if to_regclass('public.rag_review_items') IS NULL)

-- V0993-c: server role only.
SELECT r.rolname, has_function_privilege(r.rolname, 'public.rag_access_groups_propagate_review_items()', 'EXECUTE') AS can_execute
FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated', 'service_role') ORDER BY 1;
-- expect anon false, authenticated false, service_role true

-- V1023-a: exactly one rag_source_recheck overload, the 4-argument one, SECURITY DEFINER, empty search_path.
SELECT p.oid::regprocedure AS signature, p.prosecdef, p.proconfig
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'rag_source_recheck';
-- expect 1 row: rag_source_recheck(text,uuid[],text[],boolean), prosecdef = true, proconfig = {search_path=""}

-- V1023-b: server role only.
SELECT r.rolname, has_function_privilege(r.rolname, 'public.rag_source_recheck(text, uuid[], text[], boolean)', 'EXECUTE') AS can_execute
FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated', 'service_role') ORDER BY 1;
-- expect anon false, authenticated false, service_role true

-- V1023-c: the body carries the 1023 access checks.
SELECT position('access_scope_required' IN pg_get_functiondef('public.rag_source_recheck(text, uuid[], text[], boolean)'::regprocedure)) > 0
   AND position('access_keys_empty' IN pg_get_functiondef('public.rag_source_recheck(text, uuid[], text[], boolean)'::regprocedure)) > 0 AS has_1023_body;
-- expect true
