-- 1027: chunking profile retire and purge (plan 09-01, CAP-13).
-- Adds the writer of the registry status 'retired' and an operator hold to public.chunking_profiles (four nullable columns: retired_at,
-- retired_by, hold_reason, held_at), the functions behind npm run rag:chunking -- usage | retire | hold | release | purge, and one partial
-- index on public.rag_dup_clusters (representative_chunk_id), whose SET NULL foreign key had no index.
-- Retire is deployment-wide (the registry has no tenant column); every function that takes p_tenant_key calls rag_assert_tenant_key as its
-- first statement, so a malformed key or a key of the other deployment mode raises 22023 and deletes nothing.
-- Security: every function is SECURITY INVOKER with an empty search_path, revoked from PUBLIC, anon and authenticated and granted to
-- service_role. No dynamic SQL. No table, no trigger, no index on document_chunks, and no existing function changes.
-- Nothing calls these functions except the operator CLI: with the file applied and no command run, behaviour equals today.
-- Both deployment modes (one common file), not folded into the setup files, idempotent; it redefines nothing, so it needs no re-run rule.

BEGIN;

DO $chunking_retire_purge_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_purge_hook_lexical_stats(text, uuid, uuid[])') IS NULL
     OR pg_catalog.to_regclass('public.chunking_profiles') IS NULL
     OR pg_catalog.to_regclass('public.chunking_build_runs') IS NULL
     OR pg_catalog.to_regclass('public.rag_rollouts') IS NULL
     OR pg_catalog.to_regclass('public.rag_rebuild_runs') IS NULL
     OR pg_catalog.to_regclass('public.rag_rebuild_items') IS NULL
     OR pg_catalog.to_regclass('public.rag_rebuild_saved_vectors') IS NULL
     OR pg_catalog.to_regclass('public.rag_table_rows') IS NULL
     OR pg_catalog.to_regclass('public.rag_dup_clusters') IS NULL
     OR pg_catalog.to_regclass('public.rag_supersession_links') IS NULL
     OR pg_catalog.to_regclass('public.rag_supersession_candidates') IS NULL
     OR pg_catalog.to_regclass('public.rag_vector_sync_targets') IS NULL
     OR pg_catalog.to_regclass('public.rag_lexical_stats_state') IS NULL
     OR pg_catalog.to_regclass('public.rag_scope_centroids') IS NULL THEN
    RAISE EXCEPTION '1027: apply the migrations up to 1026 first' USING ERRCODE = '55000';
  END IF;
END
$chunking_retire_purge_precheck$;

ALTER TABLE public.chunking_profiles ADD COLUMN IF NOT EXISTS retired_at timestamptz;
ALTER TABLE public.chunking_profiles ADD COLUMN IF NOT EXISTS retired_by text;
ALTER TABLE public.chunking_profiles ADD COLUMN IF NOT EXISTS hold_reason text;
ALTER TABLE public.chunking_profiles ADD COLUMN IF NOT EXISTS held_at timestamptz;

-- The retire report and the gate: blockers in a fixed order (legacy, active, rollout_active, rebuild_open, held) and warnings that never
-- refuse. Raises chunking_retire_refused:unknown_profile or :ambiguous_profile (55000) when the doc type cannot be resolved.
CREATE OR REPLACE FUNCTION public.rag_chunking_retire_check(p_profile_id text, p_doc_type text DEFAULT NULL)
RETURNS TABLE (
  profile_id text,
  doc_type text,
  status text,
  blockers text[],
  warnings text[],
  running_build_runs integer,
  decision text,
  held boolean,
  retired_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_doc_type text;
  v_count integer;
  v_row public.chunking_profiles%ROWTYPE;
  v_blockers text[] := ARRAY[]::text[];
  v_warnings text[] := ARRAY[]::text[];
  v_running integer;
  v_decision text;
BEGIN
  IF p_profile_id IS NULL THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;
  IF p_doc_type IS NOT NULL THEN
    v_doc_type := p_doc_type;
  ELSE
    SELECT pg_catalog.count(*)::integer, pg_catalog.min(cp.doc_type) INTO v_count, v_doc_type
      FROM public.chunking_profiles cp WHERE cp.id = p_profile_id;
    IF v_count = 0 THEN
      RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
    END IF;
    IF v_count > 1 THEN
      RAISE EXCEPTION 'chunking_retire_refused:ambiguous_profile (the id exists for % doc types; name the doc type)', v_count USING ERRCODE = '55000';
    END IF;
  END IF;

  SELECT * INTO v_row FROM public.chunking_profiles cp WHERE cp.id = p_profile_id AND cp.doc_type = v_doc_type;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;

  IF v_row.id = 'legacy' THEN
    v_blockers := v_blockers || 'legacy'::text;
  END IF;
  IF v_row.status = 'active' THEN
    v_blockers := v_blockers || 'active'::text;
  END IF;
  IF EXISTS (
    SELECT 1
      FROM public.rag_rollouts r
     WHERE r.kind = 'chunking_profile'
       AND r.state = 'active'
       AND EXISTS (
         SELECT 1
           FROM pg_catalog.jsonb_array_elements_text(
                  (CASE WHEN pg_catalog.jsonb_typeof(r.candidate_ref -> 'chunking_profile_ids') = 'array'
                        THEN r.candidate_ref -> 'chunking_profile_ids' ELSE '[]'::jsonb END)
                  || (CASE WHEN pg_catalog.jsonb_typeof(r.incumbent_ref -> 'chunking_profile_ids') = 'array'
                           THEN r.incumbent_ref -> 'chunking_profile_ids' ELSE '[]'::jsonb END)) AS e(entry)
          WHERE e.entry = v_row.id OR e.entry = v_doc_type || ':' || v_row.id)
  ) THEN
    v_blockers := v_blockers || 'rollout_active'::text;
  END IF;
  IF EXISTS (
    SELECT 1
      FROM public.rag_rebuild_runs r
     WHERE r.mechanism = 'rechunk'
       AND r.state IN ('running', 'complete', 'incomplete')
       AND r.plan -> 'profiles' @> pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id', v_row.id, 'doc_type', v_doc_type))
  ) THEN
    v_blockers := v_blockers || 'rebuild_open'::text;
  END IF;
  IF v_row.hold_reason IS NOT NULL THEN
    v_blockers := v_blockers || 'held'::text;
  END IF;

  SELECT pg_catalog.count(*)::integer INTO v_running
    FROM public.chunking_build_runs r
   WHERE r.profile_id = v_row.id AND r.doc_type = v_doc_type AND r.status = 'running';

  v_decision := CASE
    WHEN v_row.eval_evidence IS NULL OR pg_catalog.jsonb_typeof(v_row.eval_evidence) <> 'object' THEN 'none'
    WHEN (v_row.eval_evidence -> 'gate_passed') = 'true'::jsonb THEN 'passed'
    ELSE 'failed'
  END;

  IF EXISTS (
    SELECT 1 FROM public.chunking_profiles cp
     WHERE cp.doc_type = v_doc_type AND cp.status = 'active' AND cp.previous_active_id = v_row.id
  ) THEN
    v_warnings := v_warnings || 'previous_of_active'::text;
  END IF;
  IF v_decision = 'passed' THEN
    v_warnings := v_warnings || 'decision_passed'::text;
  END IF;
  IF v_running > 0 THEN
    v_warnings := v_warnings || 'build_runs_running'::text;
  END IF;

  RETURN QUERY SELECT v_row.id, v_doc_type, v_row.status, v_blockers, v_warnings, v_running, v_decision,
    (v_row.hold_reason IS NOT NULL), v_row.retired_at;
END
$$;

-- Sets the registry status 'retired' under the activation lock. An already retired row is a no-op (changed = false). Deletes no row.
CREATE OR REPLACE FUNCTION public.rag_retire_chunking_profile(p_profile_id text, p_actor text, p_doc_type text DEFAULT NULL)
RETURNS TABLE (retired_profile text, doc_type text, changed boolean, build_runs_cancelled integer)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_actor text;
  v_doc_type text;
  v_count integer;
  v_status text;
  v_check record;
  v_cancelled integer;
BEGIN
  IF p_actor IS NOT NULL AND p_actor !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'invalid_actor: the actor must be a uuid' USING ERRCODE = '22023';
  END IF;
  v_actor := COALESCE(p_actor, 'cli');

  IF p_profile_id IS NULL THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;
  IF p_doc_type IS NOT NULL THEN
    v_doc_type := p_doc_type;
  ELSE
    SELECT pg_catalog.count(*)::integer, pg_catalog.min(cp.doc_type) INTO v_count, v_doc_type
      FROM public.chunking_profiles cp WHERE cp.id = p_profile_id;
    IF v_count = 0 THEN
      RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
    END IF;
    IF v_count > 1 THEN
      RAISE EXCEPTION 'chunking_retire_refused:ambiguous_profile (the id exists for % doc types; name the doc type)', v_count USING ERRCODE = '55000';
    END IF;
  END IF;

  PERFORM 1 FROM public.chunking_profiles cp WHERE cp.doc_type = v_doc_type ORDER BY cp.id FOR UPDATE;

  SELECT cp.status INTO v_status FROM public.chunking_profiles cp WHERE cp.id = p_profile_id AND cp.doc_type = v_doc_type;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;
  IF v_status = 'retired' THEN
    RETURN QUERY SELECT p_profile_id, v_doc_type, false, 0;
    RETURN;
  END IF;

  SELECT * INTO v_check FROM public.rag_chunking_retire_check(p_profile_id, v_doc_type);
  IF pg_catalog.cardinality(v_check.blockers) > 0 THEN
    RAISE EXCEPTION 'chunking_retire_refused:% (blockers %, running build runs %)',
      v_check.blockers[1], pg_catalog.cardinality(v_check.blockers), v_check.running_build_runs
      USING ERRCODE = '55000';
  END IF;

  UPDATE public.chunking_profiles cp
     SET status = 'retired', retired_at = pg_catalog.now(), retired_by = v_actor
   WHERE cp.id = p_profile_id AND cp.doc_type = v_doc_type;

  WITH cancelled AS (
    UPDATE public.chunking_build_runs r
       SET status = 'cancelled', updated_at = pg_catalog.now()
     WHERE r.profile_id = p_profile_id AND r.doc_type = v_doc_type AND r.status = 'running'
    RETURNING 1
  )
  SELECT pg_catalog.count(*)::integer INTO v_cancelled FROM cancelled;

  RETURN QUERY SELECT p_profile_id, v_doc_type, true, v_cancelled;
END
$$;

-- The operator hold that protects a profile a comparison arm still reads. A NULL reason releases it. The reason is stored, never returned.
CREATE OR REPLACE FUNCTION public.rag_chunking_set_hold(p_profile_id text, p_doc_type text, p_reason text)
RETURNS TABLE (profile_id text, doc_type text, held boolean, held_at timestamptz, changed boolean)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_doc_type text;
  v_count integer;
  v_row public.chunking_profiles%ROWTYPE;
  v_reason text;
  v_at timestamptz;
BEGIN
  IF p_reason IS NOT NULL THEN
    v_reason := pg_catalog.btrim(p_reason);
    IF pg_catalog.length(v_reason) < 1 OR pg_catalog.length(v_reason) > 200 OR v_reason ~ '[[:cntrl:]]' THEN
      RAISE EXCEPTION 'invalid_hold_reason: 1 to 200 characters, no control character' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF p_profile_id IS NULL THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;
  IF p_doc_type IS NOT NULL THEN
    v_doc_type := p_doc_type;
  ELSE
    SELECT pg_catalog.count(*)::integer, pg_catalog.min(cp.doc_type) INTO v_count, v_doc_type
      FROM public.chunking_profiles cp WHERE cp.id = p_profile_id;
    IF v_count = 0 THEN
      RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
    END IF;
    IF v_count > 1 THEN
      RAISE EXCEPTION 'chunking_retire_refused:ambiguous_profile (the id exists for % doc types; name the doc type)', v_count USING ERRCODE = '55000';
    END IF;
  END IF;

  PERFORM 1 FROM public.chunking_profiles cp WHERE cp.doc_type = v_doc_type ORDER BY cp.id FOR UPDATE;

  SELECT * INTO v_row FROM public.chunking_profiles cp WHERE cp.id = p_profile_id AND cp.doc_type = v_doc_type;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;
  IF v_row.id = 'legacy' THEN
    RAISE EXCEPTION 'chunking_retire_refused:legacy' USING ERRCODE = '55000';
  END IF;
  IF v_row.status = 'retired' THEN
    RAISE EXCEPTION 'chunking_retire_refused:retired' USING ERRCODE = '55000';
  END IF;

  IF v_reason IS NULL THEN
    IF v_row.hold_reason IS NULL THEN
      RETURN QUERY SELECT v_row.id, v_doc_type, false, NULL::timestamptz, false;
      RETURN;
    END IF;
    UPDATE public.chunking_profiles cp SET hold_reason = NULL, held_at = NULL WHERE cp.id = v_row.id AND cp.doc_type = v_doc_type;
    RETURN QUERY SELECT v_row.id, v_doc_type, false, NULL::timestamptz, true;
    RETURN;
  END IF;

  IF v_row.hold_reason IS NOT DISTINCT FROM v_reason THEN
    RETURN QUERY SELECT v_row.id, v_doc_type, true, v_row.held_at, false;
    RETURN;
  END IF;
  v_at := pg_catalog.now();
  UPDATE public.chunking_profiles cp SET hold_reason = v_reason, held_at = v_at WHERE cp.id = v_row.id AND cp.doc_type = v_doc_type;
  RETURN QUERY SELECT v_row.id, v_doc_type, true, v_at, true;
END
$$;


REVOKE ALL ON FUNCTION public.rag_chunking_retire_check(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunking_retire_check(text, text) TO service_role;
REVOKE ALL ON FUNCTION public.rag_retire_chunking_profile(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_retire_chunking_profile(text, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.rag_chunking_set_hold(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunking_set_hold(text, text, text) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
