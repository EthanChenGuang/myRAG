-- 0428: a running backfill batch stops dispatching jobs once its actual cost reaches --budget (debug ingest-retry-budget).
-- Until now the batch budget metered only the premium-parse reservations (rag_reserve_batch_budget, spent_usd). The cost every parse
-- attempt records on its job (est_cost_usd, the "actual" of the end report) was never compared with the budget, so a batch whose
-- retries kept re-parsing ran past --budget to the end. rag_batch_budget_state reports the budget, the actual cost (the larger of
-- the summed job costs and the reservations) and whether it is spent; rag_batch_has_room, which both claim functions call before
-- they lease a job of a batch, now answers false for a running batch whose budget is spent, so neither the worker nor the Ray runner
-- dispatches another job. A job that is already leased finishes its slice. Batches without a budget, and batches that are not
-- running (the sample runs while the batch is sampling), keep the 0425 behaviour.
-- SECURITY DEFINER with an empty search_path and schema-qualified names. Server role only. Idempotent: CREATE OR REPLACE with the
-- 0352 signature of rag_batch_has_room, then guarded REVOKE and GRANT. Not folded into the setup files.

BEGIN;

CREATE OR REPLACE FUNCTION public.rag_batch_budget_state(p_batch_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_budget numeric;
  v_spent numeric;
  v_status text;
  v_jobs numeric;
  v_actual numeric;
BEGIN
  IF p_batch_id IS NULL THEN
    RAISE EXCEPTION 'backfill_refused: invalid_batch' USING ERRCODE = '22023';
  END IF;
  SELECT b.budget_usd, b.spent_usd, b.status INTO v_budget, v_spent, v_status
    FROM public.ingestion_batches b
   WHERE b.id = p_batch_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'backfill_refused: batch_not_found' USING ERRCODE = '22023';
  END IF;
  SELECT COALESCE(sum(COALESCE(j.est_cost_usd, 0)), 0) INTO v_jobs
    FROM public.ingestion_jobs j
   WHERE j.batch_id = p_batch_id
     AND j.deleted_at IS NULL;
  v_actual := GREATEST(v_jobs, COALESCE(v_spent, 0));
  RETURN jsonb_build_object(
    'budget_usd', v_budget,
    'actual_usd', v_actual,
    'status', v_status,
    'exhausted', v_budget IS NOT NULL AND v_status = 'running' AND v_actual >= v_budget
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rag_batch_has_room(p_batch_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_concurrency integer;
  v_budget numeric;
  v_spent numeric;
  v_status text;
  v_leased integer;
  v_actual numeric;
BEGIN
  IF p_batch_id IS NULL THEN
    RETURN true;
  END IF;
  SELECT b.concurrency, b.budget_usd, b.spent_usd, b.status INTO v_concurrency, v_budget, v_spent, v_status
    FROM public.ingestion_batches b
   WHERE b.id = p_batch_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF v_budget IS NOT NULL AND v_status = 'running' THEN
    SELECT COALESCE(sum(COALESCE(j.est_cost_usd, 0)), 0) INTO v_actual
      FROM public.ingestion_jobs j
     WHERE j.batch_id = p_batch_id
       AND j.deleted_at IS NULL;
    IF GREATEST(v_actual, COALESCE(v_spent, 0)) >= v_budget THEN
      RETURN false;
    END IF;
  END IF;
  SELECT count(*)::integer INTO v_leased
    FROM public.ingestion_jobs j
   WHERE j.batch_id = p_batch_id
     AND j.deleted_at IS NULL
     AND j.status IN ('preflight', 'parsing', 'checking', 'chunking', 'embedding')
     AND j.lease_until IS NOT NULL
     AND j.lease_until > now();
  RETURN v_leased < v_concurrency;
END;
$$;

DO $batch_budget_hard_stop_acl$
BEGIN
  IF to_regprocedure('public.rag_batch_budget_state(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_batch_budget_state(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_batch_budget_state(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_batch_has_room(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_batch_has_room(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_batch_has_room(uuid) TO service_role;
  END IF;
END
$batch_budget_hard_stop_acl$;

COMMIT;
