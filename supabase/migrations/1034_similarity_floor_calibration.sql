-- 1034: calibrated similarity floor (Phase 4 D-34, plan 04-48), common file.
-- Adds embedding_profiles.floor_calibration and floor_calibration_previous and three functions:
-- rag_record_similarity_floor (stores a calibrated floor in score_calibration under
-- context_threshold_calibrated and context_threshold_translated_calibrated only, behind an
-- EMB-05-style gate), rag_rollback_similarity_floor and rag_similarity_floor_status.
-- No reader of the two keys exists on a request path; context_threshold and
-- context_threshold_translated are never written.
-- Service role only. Idempotent; not folded into the setup files; redefines no existing function,
-- so it has no re-run rule. SECURITY DEFINER because embedding_profiles has row level security
-- without policies (as the 0425 body of rag_record_eval_evidence).

BEGIN;

ALTER TABLE public.embedding_profiles ADD COLUMN IF NOT EXISTS floor_calibration jsonb;
ALTER TABLE public.embedding_profiles ADD COLUMN IF NOT EXISTS floor_calibration_previous jsonb;

CREATE OR REPLACE FUNCTION public.rag_record_similarity_floor(p_profile_id text, p_evidence jsonb, p_actor text)
 RETURNS TABLE(profile_id text, context_threshold_calibrated double precision, context_threshold_translated_calibrated double precision, calibration_id text, recorded_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
DECLARE
  v_profile public.embedding_profiles%ROWTYPE;
  v_text double precision;
  v_translated double precision;
  v_id text;
  v_at timestamptz := pg_catalog.now();
  v_calibration jsonb;
BEGIN
  IF p_actor IS NULL OR pg_catalog.btrim(p_actor) = '' THEN
    RAISE EXCEPTION 'floor_refused: actor_required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_profile FROM public.embedding_profiles p WHERE p.id = p_profile_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'floor_refused: unknown_profile' USING ERRCODE = '22023';
  END IF;

  IF p_evidence IS NULL OR pg_catalog.jsonb_typeof(p_evidence) <> 'object'
     OR (p_evidence -> 'kind') IS DISTINCT FROM '"similarity_floor"'::jsonb
     OR (p_evidence -> 'schema_version') IS DISTINCT FROM '1'::jsonb THEN
    RAISE EXCEPTION 'floor_refused: invalid_evidence' USING ERRCODE = '22023';
  END IF;
  IF (p_evidence -> 'source') IS DISTINCT FROM '"live"'::jsonb
     OR (p_evidence -> 'population') IS DISTINCT FROM '"real"'::jsonb THEN
    RAISE EXCEPTION 'floor_refused: fixture_evidence' USING ERRCODE = '55000';
  END IF;
  IF (p_evidence -> 'status') IS DISTINCT FROM '"calibrated"'::jsonb THEN
    RAISE EXCEPTION 'floor_refused: not_calibrated' USING ERRCODE = '55000';
  END IF;
  IF (p_evidence #> '{gate,passed}') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION 'floor_refused: gate_not_passed' USING ERRCODE = '55000';
  END IF;
  IF (p_evidence #> '{profile,id}') IS DISTINCT FROM pg_catalog.to_jsonb(v_profile.id)
     OR (p_evidence #> '{profile,model}') IS DISTINCT FROM pg_catalog.to_jsonb(v_profile.model)
     OR (p_evidence #> '{profile,dims}') IS DISTINCT FROM pg_catalog.to_jsonb(v_profile.dims) THEN
    RAISE EXCEPTION 'floor_refused: profile_mismatch' USING ERRCODE = '55000';
  END IF;
  IF pg_catalog.jsonb_typeof(p_evidence #> '{values,context_threshold_calibrated}') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION 'floor_refused: threshold_out_of_range' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(pg_catalog.jsonb_typeof(p_evidence #> '{values,context_threshold_translated_calibrated}'), 'null') NOT IN ('null', 'number') THEN
    RAISE EXCEPTION 'floor_refused: threshold_out_of_range' USING ERRCODE = '22023';
  END IF;

  v_text := (p_evidence #>> '{values,context_threshold_calibrated}')::double precision;
  v_translated := (p_evidence #>> '{values,context_threshold_translated_calibrated}')::double precision;
  IF NOT (v_text > 0 AND v_text < 1) OR (v_translated IS NOT NULL AND NOT (v_translated > 0 AND v_translated < 1)) THEN
    RAISE EXCEPTION 'floor_refused: threshold_out_of_range' USING ERRCODE = '22023';
  END IF;
  IF v_profile.status <> 'active' AND v_profile.storage <> 'legacy_column' THEN
    RAISE EXCEPTION 'floor_refused: profile_not_serving' USING ERRCODE = '55000';
  END IF;

  v_id := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_evidence::text, 'UTF8')), 'hex');

  v_calibration := (v_profile.score_calibration - 'context_threshold_calibrated' - 'context_threshold_translated_calibrated')
    || pg_catalog.jsonb_build_object('context_threshold_calibrated', v_text);
  IF v_translated IS NOT NULL THEN
    v_calibration := v_calibration || pg_catalog.jsonb_build_object('context_threshold_translated_calibrated', v_translated);
  END IF;

  UPDATE public.embedding_profiles p
     SET score_calibration = v_calibration,
         floor_calibration_previous = p.floor_calibration,
         floor_calibration = pg_catalog.jsonb_build_object(
           'calibration_id', v_id,
           'recorded_at', v_at,
           'recorded_by', p_actor,
           'values', pg_catalog.jsonb_build_object(
             'context_threshold_calibrated', v_text,
             'context_threshold_translated_calibrated', v_translated),
           'evidence', p_evidence)
   WHERE p.id = p_profile_id;

  RETURN QUERY SELECT p_profile_id, v_text, v_translated, v_id, v_at;
END
$function$;

REVOKE ALL ON FUNCTION public.rag_record_similarity_floor(text, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_record_similarity_floor(text, jsonb, text) TO service_role;

CREATE OR REPLACE FUNCTION public.rag_rollback_similarity_floor(p_profile_id text, p_actor text)
 RETURNS TABLE(profile_id text, restored_calibration_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
DECLARE
  v_profile public.embedding_profiles%ROWTYPE;
  v_previous jsonb;
  v_calibration jsonb;
BEGIN
  IF p_actor IS NULL OR pg_catalog.btrim(p_actor) = '' THEN
    RAISE EXCEPTION 'floor_refused: actor_required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_profile FROM public.embedding_profiles p WHERE p.id = p_profile_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'floor_refused: unknown_profile' USING ERRCODE = '22023';
  END IF;
  IF v_profile.floor_calibration IS NULL THEN
    RAISE EXCEPTION 'floor_refused: nothing_to_roll_back' USING ERRCODE = '55000';
  END IF;

  v_previous := v_profile.floor_calibration_previous;
  v_calibration := v_profile.score_calibration - 'context_threshold_calibrated' - 'context_threshold_translated_calibrated';
  IF v_previous IS NOT NULL THEN
    IF pg_catalog.jsonb_typeof(v_previous #> '{values,context_threshold_calibrated}') = 'number' THEN
      v_calibration := v_calibration
        || pg_catalog.jsonb_build_object('context_threshold_calibrated', v_previous #> '{values,context_threshold_calibrated}');
    END IF;
    IF pg_catalog.jsonb_typeof(v_previous #> '{values,context_threshold_translated_calibrated}') = 'number' THEN
      v_calibration := v_calibration
        || pg_catalog.jsonb_build_object('context_threshold_translated_calibrated', v_previous #> '{values,context_threshold_translated_calibrated}');
    END IF;
  END IF;

  UPDATE public.embedding_profiles p
     SET score_calibration = v_calibration,
         floor_calibration = v_previous,
         floor_calibration_previous = NULL
   WHERE p.id = p_profile_id;

  RETURN QUERY SELECT p_profile_id, v_previous ->> 'calibration_id';
END
$function$;

REVOKE ALL ON FUNCTION public.rag_rollback_similarity_floor(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_rollback_similarity_floor(text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.rag_similarity_floor_status(p_profile_id text DEFAULT NULL)
 RETURNS TABLE(id text, model text, dims integer, status text, storage text,
               context_threshold double precision, context_threshold_translated double precision,
               context_threshold_calibrated double precision, context_threshold_translated_calibrated double precision,
               calibration_id text, recorded_at timestamp with time zone, recorded_by text, has_previous boolean,
               fitted_on jsonb, gate_spec_sha256 text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path = ''
AS $function$
  SELECT p.id, p.model, p.dims, p.status, p.storage,
         CASE WHEN pg_catalog.jsonb_typeof(p.score_calibration -> 'context_threshold') = 'number'
              THEN (p.score_calibration ->> 'context_threshold')::double precision END,
         CASE WHEN pg_catalog.jsonb_typeof(p.score_calibration -> 'context_threshold_translated') = 'number'
              THEN (p.score_calibration ->> 'context_threshold_translated')::double precision END,
         CASE WHEN pg_catalog.jsonb_typeof(p.score_calibration -> 'context_threshold_calibrated') = 'number'
              THEN (p.score_calibration ->> 'context_threshold_calibrated')::double precision END,
         CASE WHEN pg_catalog.jsonb_typeof(p.score_calibration -> 'context_threshold_translated_calibrated') = 'number'
              THEN (p.score_calibration ->> 'context_threshold_translated_calibrated')::double precision END,
         p.floor_calibration ->> 'calibration_id',
         (p.floor_calibration ->> 'recorded_at')::timestamp with time zone,
         p.floor_calibration ->> 'recorded_by',
         p.floor_calibration_previous IS NOT NULL,
         p.floor_calibration #> '{evidence,fitted_on}',
         p.floor_calibration #>> '{evidence,gate,spec_sha256}'
    FROM public.embedding_profiles p
   WHERE p_profile_id IS NULL OR p.id = p_profile_id
   ORDER BY p.id
$function$;

REVOKE ALL ON FUNCTION public.rag_similarity_floor_status(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_similarity_floor_status(text) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
