-- 1052 online apply, step 03 of 05: the AFTER UPDATE OF chunking_profile_id trigger on document_chunks. One short transaction.
-- Locks: CREATE TRIGGER takes ShareRowExclusiveLock on document_chunks, which does not conflict with the AccessShareLock of retrieval reads;
-- chunk writers wait only for this sub-second transaction (lock_timeout 5s bounds the wait in the queue). No DROP TRIGGER: an existing
-- trigger with the 1052 function is left in place. After this step run step 02 again until remaining_rows is 0 (catch-up for a chunk
-- whose profile changed during the backfill; no writer changes a chunk's profile today).

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $follow_trigger$
DECLARE
  v_foid oid;
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_chunk_halfvec_profile_follow()') IS NULL THEN
    RAISE EXCEPTION '1052 online: run step 01 first' USING ERRCODE = '55000';
  END IF;
  SELECT t.tgfoid INTO v_foid FROM pg_catalog.pg_trigger t
  WHERE t.tgrelid = 'public.document_chunks'::pg_catalog.regclass AND t.tgname = 'rag_chunk_halfvec_profile_follow' AND NOT t.tgisinternal;
  IF v_foid IS NULL THEN
    EXECUTE 'CREATE TRIGGER rag_chunk_halfvec_profile_follow
  AFTER UPDATE OF chunking_profile_id ON public.document_chunks
  FOR EACH ROW WHEN (OLD.chunking_profile_id IS DISTINCT FROM NEW.chunking_profile_id)
  EXECUTE FUNCTION public.rag_chunk_halfvec_profile_follow()';
  ELSIF v_foid <> 'public.rag_chunk_halfvec_profile_follow()'::pg_catalog.regprocedure THEN
    RAISE EXCEPTION '1052 online: trigger rag_chunk_halfvec_profile_follow exists with another function' USING ERRCODE = '55000';
  END IF;
END
$follow_trigger$;

COMMIT;

-- Progress (read only): copy rows whose chunking_profile_id is NULL or differs from the chunk's. Repeat 02 until both are 0.
SELECT
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec h WHERE h.chunking_profile_id IS NULL) AS null_rows,
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id
    WHERE h.chunking_profile_id IS DISTINCT FROM c.chunking_profile_id) AS remaining_rows,
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec) AS copy_rows;
