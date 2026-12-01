-- Train 60 live SQL (ci/merge-train-60, PR #170, head be9de174; train 59 is on main and adds no migration).
-- NONE of these files is applied live until the owner starts it. This file is the order and the checks only.
-- Migrations added by train 60 (numbers checked free on origin/main and train 59b; scripts/ci/check-migration-numbers.mjs passes):
--   0428_batch_budget_hard_stop.sql                     debug/ingest-retry-budget @ 59cac3cf   (common file only)
--   0927_access_review_fixes.sql + .<mode>.sql          debug/04.3-review-fixes @ fe0178e9     (common file, then the mode file)
--   1018_finetune_taint_stops_serving.sql               debug/06.1-review-fixes-2 @ 8d48dfb3   (common file only)
--   1020_finetune_export_volatile.sql                   debug/finetune-export-volatile @ fd55b98f (common file only; standalone block at the end)
-- No other branch in the train (quick/finetune-data-regex included) touches supabase/. All three are idempotent, not folded into the setup files, service_role only.
--
-- Prerequisites (on the live project before applying):
--   0428 needs 0352 and 0425 (ingestion_batches, ingestion_jobs.est_cost_usd, rag_batch_has_room) -- folded into the setup files.
--   0927 needs 0920..0926 (Phase 4.3 access block; 0926 common + mode file for the policy helpers).
--   1018 needs 0651..0654 (Phase 6.1 fine-tune) and 0744 (rag_rollouts).
--
-- Apply order (each file in one transaction, as the files already BEGIN/COMMIT where they do):
--   1. supabase/migrations/0428_batch_budget_hard_stop.sql
--   2. supabase/migrations/0927_access_review_fixes.sql
--   3. supabase/migrations/0927_access_review_fixes.single-tenant.sql  OR  0927_access_review_fixes.multi-tenant.sql (the project's mode)
--   4. supabase/migrations/0410_security_definer_rpc_grants.sql        (AGENTS.md: re-run 0410 after the 09xx access block)
--   5. supabase/migrations/1018_finetune_taint_stops_serving.sql
-- Re-run rules (AGENTS.md): after re-running 0352, 0425 or a setup file, re-run 0428; after re-running 0923, re-run 0927 (then 0410);
-- after re-running 0926, re-run 0927's mode file; after re-running 0652 or 0654, re-run 1018.
-- App side: the train's code reads rag_batch_budget_state when present and warns once (monitoring as before) when 0428 is missing,
-- so the app may deploy before or after 0428. 0927 and 1018 change only SQL bodies and policies.

-- ---------------------------------------------------------------- verification (read-only)

-- V0428-a: both functions exist with an empty search_path and SECURITY DEFINER.
SELECT p.proname, p.prosecdef, p.proconfig
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('rag_batch_budget_state', 'rag_batch_has_room')
ORDER BY 1;
-- expect 2 rows, prosecdef = true, proconfig = {search_path=""}

-- V0428-b: rag_batch_has_room carries the 0428 body (reads the budget state).
SELECT position('rag_batch_budget_state' IN pg_get_functiondef('public.rag_batch_has_room(uuid)'::regprocedure)) > 0 AS has_0428_body;
-- expect true

-- V0428-c: server role only.
SELECT r.rolname, has_function_privilege(r.rolname, 'public.rag_batch_budget_state(uuid)', 'EXECUTE') AS budget_state,
       has_function_privilege(r.rolname, 'public.rag_batch_has_room(uuid)', 'EXECUTE') AS has_room
FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated', 'service_role') ORDER BY 1;
-- expect anon false/false, authenticated false/false, service_role true/true

-- V0927-a: the upload label is written on the requested version only (0927 body).
SELECT position('upload' IN pg_get_functiondef(
  'public.rag_set_document_access_groups(text, uuid[], text[], uuid, text, text)'::regprocedure)) > 0 AS has_0927_body;
-- expect true; also compare the body with the file text if in doubt

-- V0927-b: six restrictive write policies (UPDATE and DELETE on three tables), to anon and authenticated.
SELECT tablename, policyname, permissive, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
  AND policyname IN ('rag_access_groups_restrict_update', 'rag_access_groups_restrict_delete')
ORDER BY tablename, policyname;
-- expect 6 rows: documents, document_chunks, document_parents x {UPDATE, DELETE}, permissive = 'RESTRICTIVE', roles {anon,authenticated}

-- V0927-c: server role only on the setter.
SELECT r.rolname, has_function_privilege(r.rolname,
  'public.rag_set_document_access_groups(text, uuid[], text[], uuid, text, text)', 'EXECUTE') AS can_execute
FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated', 'service_role') ORDER BY 1;
-- expect anon false, authenticated false, service_role true

-- V0927-d (as service_role): access readiness unchanged (still ready where it was ready before).
SELECT public.rag_access_readiness();

-- V1018-a: the taint guard carries the 1018 body (slots back to available, runs failed, rollouts rolled back).
SELECT position('rolled_back' IN pg_get_functiondef('public.rag_finetune_version_taint_guard()'::regprocedure)) > 0
   AND position('backfilling' IN pg_get_functiondef('public.rag_finetune_version_taint_guard()'::regprocedure)) > 0 AS has_1018_body;
-- expect true

-- V1018-b: the trigger that calls it is still attached (the file replaces the function only).
SELECT tgname, tgrelid::regclass FROM pg_trigger
WHERE tgfoid = 'public.rag_finetune_version_taint_guard()'::regprocedure AND NOT tgisinternal;
-- expect rag_finetune_version_taint_guard (0652) on public.embedding_model_versions

-- V1018-c: server role only.
SELECT r.rolname, has_function_privilege(r.rolname, 'public.rag_finetune_version_taint_guard()', 'EXECUTE') AS can_execute
FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated', 'service_role') ORDER BY 1;
-- expect anon false, authenticated false, service_role true

-- ================================================================ 1020 (standalone block)
-- 1020_finetune_export_volatile.sql   debug/finetune-export-volatile @ fd55b98f (folded into train 60; common file only)
-- Runnable on its own and ahead of the files above (planned: applied to the medical project first, on an owner start).
-- It does not depend on 0428, 0927 or 1018, and 1018 does not define rag_finetune_export_vectors, so the order between them does not
-- matter. Prerequisite: 0653 (rag_finetune_export_vectors; folded into the setup files). The file is a guarded
-- ALTER FUNCTION ... VOLATILE (body, signature, SECURITY DEFINER, search_path and grants unchanged) plus NOTIFY pgrst.
-- Re-run rule (AGENTS.md): after re-running 0653 or a setup file, re-run 1020.
-- Apply:
--   supabase/migrations/1020_finetune_export_volatile.sql

-- V1020-a: the export function is VOLATILE ('v'), still SECURITY DEFINER with an empty search_path.
SELECT p.proname, p.provolatile, p.prosecdef, p.proconfig
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'rag_finetune_export_vectors';
-- expect 1 row: provolatile = 'v', prosecdef = true, proconfig = {search_path=""}

-- V1020-b: server role only (unchanged from 0653/0410).
SELECT r.rolname, has_function_privilege(r.rolname,
  'public.rag_finetune_export_vectors(text, text, text, uuid, integer)', 'EXECUTE') AS can_execute
FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated', 'service_role') ORDER BY 1;
-- expect anon false, authenticated false, service_role true
