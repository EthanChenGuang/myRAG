-- 1033: a publish that supersedes a large version ran past its 60 s writer timeout (debug legal-supersede-publish; legal 10-05, A02
-- version 3: 3,284 new chunks superseding 3,253, SQLSTATE 57014). rag_publish_document_version swaps versions in one statement: it sets
-- is_current and status on every chunk of the new version and demotes the previous version (is_current false, embedding NULL, D-58).
-- Retrieval decides visibility on each chunk row, so the swap stays one statement. Its cost was not the swap itself but the way each row
-- was rewritten: an UPDATE is HOT (the new row version stays on its page and keeps its index entries) only when no column named by any
-- index (key, expression or predicate) changes and the page has room. The partial indexes of 1022 (idx_document_chunks_tenant_current_id)
-- and 1026 (idx_document_chunks_live_profile) name is_current and status in their predicates, and document_chunks had fillfactor 100, so
-- every flipped row was inserted into every index again, the HNSW index included (about 15 ms a row on the legal project; 44 to 55 s for
-- a 2,400 to 3,250-chunk first version, past 60 s with the demotion of an equally large previous version on top).
-- This file:
--   * sets fillfactor 50 on document_chunks: pages written from now on keep half their space free, so the flip of every row on a page fits
--     in place (rows already written keep their pages; see the owner desk record for a version written before this file);
--   * redefines the two indexes without is_current and status, under their own names (a re-run of 1022 or 1026, whose CREATE INDEX IF NOT
--     EXISTS then finds the name, changes nothing):
--       idx_document_chunks_tenant_current_id (tenant_key, id) WHERE embedding IS NOT NULL AND id IS NOT NULL: the legacy-column branch
--       of rag_finetune_export_vectors (1022) states c.embedding IS NOT NULL, so its keyset page still reads only rows with vectors; a
--       superseded version has none (D-58). A version that is processing or failed with vectors is read and filtered (bounded by the
--       limit); the chunk_embeddings branch no longer has a partial index of its own.
--       idx_document_chunks_live_profile (tenant_key, chunking_profile_id) WHERE lexical_tsv IS NOT NULL (only where 1026 is applied): the
--       lexical legs of 1026 still start from the request's live profiles; rows of other versions of those profiles are filtered on the
--       heap (is_current and status stay in the queries).
--   * stops with 55000 if any other index on document_chunks names is_current or status, since that index alone would make every flip a
--     non-HOT update again.
-- The demotion keeps D-58 in the same statement: setting embedding NULL changes an indexed column, so a demoted row is still rewritten
-- into the btree and GIN indexes, but not into HNSW (NULL is not indexed); moving the clearing out would make a demotion without room an
-- HNSW insert instead. Bodies, grants and the 1031/1032 writer timeouts are unchanged; no function is redefined.
-- Measured (PGlite, real pgvector HNSW, 600-chunk versions, see the debug record): first publish 2,395 ms before, 71 ms after; the HOT
-- share of a publish is 0 before and every flipped row after (tests/rag-db/publish-hot-flip.test.mts).
-- Live databases: the index rebuilds below take a write lock on document_chunks for the length of a btree build (seconds for some 60k
-- rows). On a large live table build each one first with CREATE INDEX CONCURRENTLY under a temporary name, DROP INDEX CONCURRENTLY the old
-- one and rename the new one; this file then finds the new definitions and skips them. ALTER TABLE ... SET (fillfactor) takes a SHARE
-- UPDATE EXCLUSIVE lock and rewrites nothing.
-- Re-run rule: after re-running 1022 or 1026 on a database where the index was dropped in between, or applying 1026 after this file, re-run
-- this file. A later migration must not add an index on document_chunks that names is_current or status (the test above fails).
-- Common file (both deployment modes); idempotent; not folded into the setup files.

BEGIN;

DO $hot_flip_precheck$
BEGIN
  IF pg_catalog.to_regclass('public.document_chunks') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_publish_document_version(uuid, text)') IS NULL THEN
    RAISE EXCEPTION '1033: apply the setup file and the publish migrations first' USING ERRCODE = '55000';
  END IF;
END
$hot_flip_precheck$;

ALTER TABLE public.document_chunks SET (fillfactor = 50);

DO $hot_flip_indexes$
DECLARE
  v_def text;
BEGIN
  v_def := (SELECT pg_catalog.pg_get_indexdef(i.indexrelid) FROM pg_catalog.pg_index i
            WHERE i.indexrelid = pg_catalog.to_regclass('public.idx_document_chunks_tenant_current_id'));
  IF v_def IS NOT NULL AND v_def ~ '\m(is_current|status)\M' THEN
    DROP INDEX public.idx_document_chunks_tenant_current_id;
  END IF;
  CREATE INDEX IF NOT EXISTS idx_document_chunks_tenant_current_id ON public.document_chunks (tenant_key, id)
    WHERE embedding IS NOT NULL AND id IS NOT NULL;

  v_def := (SELECT pg_catalog.pg_get_indexdef(i.indexrelid) FROM pg_catalog.pg_index i
            WHERE i.indexrelid = pg_catalog.to_regclass('public.idx_document_chunks_live_profile'));
  IF v_def IS NOT NULL AND v_def ~ '\m(is_current|status)\M' THEN
    DROP INDEX public.idx_document_chunks_live_profile;
    CREATE INDEX idx_document_chunks_live_profile ON public.document_chunks (tenant_key, chunking_profile_id)
      WHERE lexical_tsv IS NOT NULL;
  END IF;

  v_def := (
    SELECT pg_catalog.string_agg(c.relname, ', ' ORDER BY c.relname)
    FROM pg_catalog.pg_index i JOIN pg_catalog.pg_class c ON c.oid = i.indexrelid
    WHERE i.indrelid = 'public.document_chunks'::pg_catalog.regclass
      AND pg_catalog.pg_get_indexdef(i.indexrelid) ~ '\m(is_current|status)\M'
  );
  IF v_def IS NOT NULL THEN
    RAISE EXCEPTION '1033: index % on document_chunks names is_current or status, so a publish cannot flip its rows in place', v_def
      USING ERRCODE = '55000', HINT = 'Redefine it without those columns (in key, expression or predicate), then re-run 1033.';
  END IF;
END
$hot_flip_indexes$;

COMMIT;
