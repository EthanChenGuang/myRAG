-- 1034: calibrated similarity floor (Phase 4 D-34, plan 04-48), common file.
-- Adds embedding_profiles.floor_calibration and floor_calibration_previous, and the writer
-- rag_record_similarity_floor, which stores a calibrated floor in score_calibration under
-- context_threshold_calibrated and context_threshold_translated_calibrated only.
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
  SELECT * INTO v_profile FROM public.embedding_profiles p WHERE p.id = p_profile_id FOR UPDATE;

  v_text := (p_evidence #>> '{values,context_threshold_calibrated}')::double precision;
  v_translated := (p_evidence #>> '{values,context_threshold_translated_calibrated}')::double precision;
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

NOTIFY pgrst, 'reload schema';

COMMIT;
