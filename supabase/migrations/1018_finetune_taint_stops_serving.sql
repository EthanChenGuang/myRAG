-- Phase 6.1 review H1: a taint (revoke or purge) stops every serving path of the version that is not the ACTIVE profile.
-- Replaces rag_finetune_version_taint_guard (last defined in 0654). On top of the 0654 evidence drop and binding deactivation:
--   * a non-active ft slot holding the version moves from backfilling to available, so ingestion stops dual-writing it and a
--     rollout candidate arm falls back to the incumbent (resolveRolloutQueryProfile);
--   * running re-embed runs of those slots become failed, so the runner stops at its next batch (run_not_running);
--   * an active embedding_profile rollout whose candidate is one of those slots is rolled back.
-- The active slot is still left to the operator's rollback (D-25, D-29). Not folded into the setup files; idempotent.
-- Re-run order: after re-running 0652 or 0654, re-run this file.

BEGIN;

CREATE OR REPLACE FUNCTION public.rag_finetune_version_taint_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_slots text[];
BEGIN
  IF NEW.status = 'tainted' AND OLD.status IS DISTINCT FROM 'tainted' THEN
    SELECT COALESCE(pg_catalog.array_agg(p.id ORDER BY p.id), ARRAY[]::text[]) INTO v_slots
    FROM public.embedding_profiles AS p
    WHERE p.id IN ('ft-a-1024', 'ft-b-1024') AND p.model = NEW.id;

    UPDATE public.embedding_profiles AS p
    SET eval_evidence = NULL
    WHERE p.id = ANY(v_slots) AND p.status <> 'active' AND p.eval_evidence IS NOT NULL;

    UPDATE public.embedding_profile_bindings AS b
    SET status = 'available'
    WHERE b.status IN ('active', 'backfilling') AND b.profile_id = ANY(v_slots);

    UPDATE public.embedding_profiles AS p
    SET status = 'available'
    WHERE p.id = ANY(v_slots) AND p.status = 'backfilling';

    UPDATE public.embedding_backfill_runs AS r
    SET status = 'failed', updated_at = pg_catalog.now()
    WHERE r.status = 'running' AND (r.profile_id = ANY(v_slots) OR r.derived_from = ANY(v_slots));

    IF pg_catalog.to_regclass('public.rag_rollouts') IS NOT NULL THEN
      UPDATE public.rag_rollouts AS r
      SET state = 'rolled_back', ended_at = pg_catalog.now(), ended_by = NULL
      WHERE r.state = 'active' AND r.kind = 'embedding_profile' AND (r.candidate_ref ->> 'embedding_profile_id') = ANY(v_slots);
    END IF;
  END IF;
  RETURN NULL;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_finetune_version_taint_guard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_finetune_version_taint_guard() TO service_role;

COMMIT;
