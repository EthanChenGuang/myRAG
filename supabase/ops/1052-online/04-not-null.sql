-- 1052 online apply, step 04 of 05: chunking_profile_id NOT NULL without a long AccessExclusiveLock. Three short transactions on
-- rag_chunk_halfvec only (document_chunks is read with AccessShareLock):
--   a) refuse unless step 02 left nothing (55000), then ADD CONSTRAINT ... CHECK NOT VALID (brief lock, no scan);
--   b) VALIDATE CONSTRAINT (ShareUpdateExclusiveLock: readers and writers of the copy keep running while it scans ~40k rows);
--   c) SET NOT NULL (skips its scan because the valid CHECK proves it) and DROP the helper CHECK: the end state is the 1052 one.
-- Idempotent: once the column is NOT NULL every part is a no-op.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $nn_add$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid = 'public.rag_chunk_halfvec'::pg_catalog.regclass
             AND a.attname = 'chunking_profile_id' AND a.attnotnull) THEN
    RETURN;
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_chunk_halfvec_profile_follow()') IS NULL OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger t WHERE t.tgrelid = 'public.document_chunks'::pg_catalog.regclass
      AND t.tgname = 'rag_chunk_halfvec_profile_follow' AND NOT t.tgisinternal) THEN
    RAISE EXCEPTION '1052 online: run steps 01 and 03 first' USING ERRCODE = '55000';
  END IF;
  IF EXISTS (SELECT 1 FROM public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id
             WHERE h.chunking_profile_id IS DISTINCT FROM c.chunking_profile_id)
     OR EXISTS (SELECT 1 FROM public.rag_chunk_halfvec h WHERE h.chunking_profile_id IS NULL) THEN
    RAISE EXCEPTION '1052 online: backfill not finished; run step 02 until remaining_rows is 0' USING ERRCODE = '55000';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint k WHERE k.conrelid = 'public.rag_chunk_halfvec'::pg_catalog.regclass
                 AND k.conname = 'rag_chunk_halfvec_profile_nn_online') THEN
    EXECUTE 'ALTER TABLE public.rag_chunk_halfvec ADD CONSTRAINT rag_chunk_halfvec_profile_nn_online CHECK (chunking_profile_id IS NOT NULL) NOT VALID';
  END IF;
END
$nn_add$;
COMMIT;

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $nn_validate$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_constraint k WHERE k.conrelid = 'public.rag_chunk_halfvec'::pg_catalog.regclass
             AND k.conname = 'rag_chunk_halfvec_profile_nn_online' AND NOT k.convalidated) THEN
    EXECUTE 'ALTER TABLE public.rag_chunk_halfvec VALIDATE CONSTRAINT rag_chunk_halfvec_profile_nn_online';
  END IF;
END
$nn_validate$;
COMMIT;

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $nn_set$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid = 'public.rag_chunk_halfvec'::pg_catalog.regclass
                 AND a.attname = 'chunking_profile_id' AND a.attnotnull) THEN
    EXECUTE 'ALTER TABLE public.rag_chunk_halfvec ALTER COLUMN chunking_profile_id SET NOT NULL';
  END IF;
  EXECUTE 'ALTER TABLE public.rag_chunk_halfvec DROP CONSTRAINT IF EXISTS rag_chunk_halfvec_profile_nn_online';
END
$nn_set$;
COMMIT;

-- Progress (read only): copy rows whose chunking_profile_id is NULL or differs from the chunk's. Repeat 02 until both are 0.
SELECT
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec h WHERE h.chunking_profile_id IS NULL) AS null_rows,
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id
    WHERE h.chunking_profile_id IS DISTINCT FROM c.chunking_profile_id) AS remaining_rows,
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec) AS copy_rows;
