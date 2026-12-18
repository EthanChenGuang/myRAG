-- 1052 online apply, step 02 of 05: backfill one batch of rag_chunk_halfvec.chunking_profile_id. Run it again until the progress row reads
-- null_rows 0 and remaining_rows 0 (before step 03 and once more after it). Each run is its own short transaction.
-- Batch: at most 5000 copy rows (marker batch-size). Each updated row is re-inserted into the copy's HNSW index (about 3 ms a row on
-- legal), so a batch takes about 15 s, well under the 60 s statement timeout and the API's 125 s limit; about 9 runs for 40.8k rows.
-- Locks: RowExclusiveLock and row locks on rag_chunk_halfvec, AccessShareLock on document_chunks (the same lock a search takes): retrieval
-- readers never wait. Rows a concurrent writer holds are skipped (SKIP LOCKED); that writer's own copy write fills them through the step 01
-- trigger, and the next run picks up anything left. Idempotent and resumable: it only touches rows that are NULL or differ.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

WITH batch AS (
  SELECT h.chunk_id
  FROM public.rag_chunk_halfvec h
  JOIN public.document_chunks c ON c.id = h.chunk_id
  WHERE h.chunking_profile_id IS DISTINCT FROM c.chunking_profile_id
  ORDER BY h.chunk_id
  LIMIT 5000 /* batch-size */
  FOR UPDATE OF h SKIP LOCKED
)
UPDATE public.rag_chunk_halfvec h SET chunking_profile_id = c.chunking_profile_id
FROM batch b, public.document_chunks c
WHERE h.chunk_id = b.chunk_id AND c.id = h.chunk_id AND h.chunking_profile_id IS DISTINCT FROM c.chunking_profile_id;

COMMIT;

-- Progress (read only): copy rows whose chunking_profile_id is NULL or differs from the chunk's. Repeat 02 until both are 0.
SELECT
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec h WHERE h.chunking_profile_id IS NULL) AS null_rows,
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id
    WHERE h.chunking_profile_id IS DISTINCT FROM c.chunking_profile_id) AS remaining_rows,
  (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec) AS copy_rows;
