-- 1052 online apply, step 01 of 05: column, trigger functions, the copy's BEFORE trigger. One short transaction.
-- Locks: ADD COLUMN (nullable, no default: catalog only) and CREATE TRIGGER take a brief lock on rag_chunk_halfvec only. Nothing here
-- touches public.document_chunks (no DROP TRIGGER: the 1052 DROP TRIGGER IF EXISTS on document_chunks is what took AccessExclusiveLock).
-- Inert: the new trigger fills chunking_profile_id on copy writes; no reader reads the column until step 05 and the dense_profile_scope row.
-- Idempotent: re-running is a no-op once applied. lock_timeout 5s: on 55P03 wait and run the step again.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $precheck$
BEGIN
  IF pg_catalog.to_regclass('public.rag_chunk_halfvec') IS NULL OR pg_catalog.to_regclass('public.rag_halfvec_state') IS NULL THEN
    RAISE EXCEPTION '1052: apply 1047 first' USING ERRCODE = '55000';
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_dense_hits_sql(text, text, text, text, boolean)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_dense_profile_scope_on()') IS NULL THEN
    RAISE EXCEPTION '1052: apply 1051 first' USING ERRCODE = '55000';
  END IF;
END
$precheck$;

ALTER TABLE public.rag_chunk_halfvec ADD COLUMN IF NOT EXISTS chunking_profile_id text;

CREATE OR REPLACE FUNCTION public.rag_chunk_halfvec_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile text;
BEGIN
  SELECT c.chunking_profile_id INTO v_profile FROM public.document_chunks c WHERE c.id = NEW.chunk_id;
  IF v_profile IS NULL THEN
    RAISE EXCEPTION 'rag_chunk_halfvec: chunk has no chunking_profile_id' USING ERRCODE = '23502';
  END IF;
  NEW.chunking_profile_id := v_profile;
  RETURN NEW;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_chunk_halfvec_profile() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunk_halfvec_profile() TO service_role;

CREATE OR REPLACE FUNCTION public.rag_chunk_halfvec_profile_follow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  UPDATE public.rag_chunk_halfvec h SET chunking_profile_id = NEW.chunking_profile_id
  WHERE h.chunk_id = NEW.id AND h.chunking_profile_id IS DISTINCT FROM NEW.chunking_profile_id;
  RETURN NULL;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_chunk_halfvec_profile_follow() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunk_halfvec_profile_follow() TO service_role;

DO $profile_trigger$
DECLARE
  v_foid oid;
BEGIN
  SELECT t.tgfoid INTO v_foid FROM pg_catalog.pg_trigger t
  WHERE t.tgrelid = 'public.rag_chunk_halfvec'::pg_catalog.regclass AND t.tgname = 'rag_chunk_halfvec_profile' AND NOT t.tgisinternal;
  IF v_foid IS NULL THEN
    EXECUTE 'CREATE TRIGGER rag_chunk_halfvec_profile
  BEFORE INSERT OR UPDATE ON public.rag_chunk_halfvec
  FOR EACH ROW EXECUTE FUNCTION public.rag_chunk_halfvec_profile()';
  ELSIF v_foid <> 'public.rag_chunk_halfvec_profile()'::pg_catalog.regprocedure THEN
    RAISE EXCEPTION '1052 online: trigger rag_chunk_halfvec_profile exists with another function' USING ERRCODE = '55000';
  END IF;
END
$profile_trigger$;

COMMIT;

-- Progress (read only): copy rows whose chunking_profile_id is NULL or differs from the chunk's. Repeat 02 until both are 0.
SELECT
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec h WHERE h.chunking_profile_id IS NULL) AS null_rows,
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id
    WHERE h.chunking_profile_id IS DISTINCT FROM c.chunking_profile_id) AS remaining_rows,
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec) AS copy_rows;
