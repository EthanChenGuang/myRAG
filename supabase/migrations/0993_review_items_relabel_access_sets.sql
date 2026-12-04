-- 0993: review items follow a document relabel (Phase 4.3 follow-up, verify 04.3 G6 / NF-3 residual; SEC-13, D-25, A-06).
-- Gap closed: rag_review_items.access_sets was computed once, when the item was written (0984, 0988, 0990), and no relabel trigger touched
-- it, so after rag_set_document_access_groups narrowed a document an expert covered by the old label still read the item (its masked
-- query and candidates) through the restrictive policy rag_review_items_access_sets.
-- rag_access_groups_propagate_review_items(): AFTER UPDATE OF access_groups ON documents, when the label changed. Every review item of the
-- document's tenant that names the document (candidates[].document_id, snapshot.document_ids, or snapshot.chunk_ids of its chunks) and
-- already carries access_sets gets the document's new label appended as one more set, normalised by rag_review_access_sets (0990, not
-- strict: a malformed or empty label becomes the group key nobody holds). rag_caller_reads_access_sets (0934) requires the caller to
-- cover every set, so the new set narrows the item at once. The stored sets have no per-document provenance (log sets and label sets
-- are merged at write time), so an old, wider set is kept, never removed: a relabel never widens an item; a widened document's items
-- stay at their narrower sets, readable by tenant admins. NULL rows (written with access off) stay NULL: 0990's policy already fails
-- them closed while access is enforced. Every status is covered, exported items included (the writer is the trusted service role or
-- owner, which rag_review_items_guard lets through).
-- SECURITY INVOKER (clients cannot change a document label: rag_documents_access_guard), empty search_path, service_role only. The
-- trigger exists only when rag_review_items exists; re-run this file after creating it. Common file: nothing differs by mode.
-- Backfill (WR-01): after the trigger, items narrowed before this file was applied get the current labels of their documents appended
-- the same way; sets already held are skipped, so a re-run adds nothing.
-- Not folded into the setup files. Idempotent. Re-running 0990 later keeps this trigger (0990 does not touch documents triggers).

BEGIN;

CREATE OR REPLACE FUNCTION public.rag_access_groups_propagate_review_items()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_doc text := NEW.id::text;
  v_label jsonb := pg_catalog.jsonb_build_array(pg_catalog.to_jsonb(coalesce(NEW.access_groups, '{}'::text[])));
BEGIN
  IF NEW.tenant_key IS NULL THEN
    RETURN NULL;
  END IF;
  UPDATE public.rag_review_items AS i
  SET access_sets = public.rag_review_access_sets(i.tenant_key, i.access_sets || v_label, NULL, false)
  WHERE i.tenant_key = NEW.tenant_key
    AND i.access_sets IS NOT NULL
    AND pg_catalog.jsonb_typeof(i.access_sets) = 'array'
    AND (
      EXISTS (
        SELECT 1 FROM pg_catalog.jsonb_array_elements(CASE WHEN pg_catalog.jsonb_typeof(i.candidates) = 'array' THEN i.candidates ELSE '[]'::jsonb END) AS c
        WHERE pg_catalog.jsonb_typeof(c) = 'object' AND pg_catalog.lower(c ->> 'document_id') = v_doc
      )
      OR EXISTS (
        SELECT 1 FROM pg_catalog.jsonb_array_elements(CASE WHEN pg_catalog.jsonb_typeof(i.snapshot -> 'document_ids') = 'array' THEN i.snapshot -> 'document_ids' ELSE '[]'::jsonb END) AS e
        WHERE pg_catalog.lower(e #>> '{}') = v_doc
      )
      OR EXISTS (
        SELECT 1
        FROM pg_catalog.jsonb_array_elements(CASE WHEN pg_catalog.jsonb_typeof(i.snapshot -> 'chunk_ids') = 'array' THEN i.snapshot -> 'chunk_ids' ELSE '[]'::jsonb END) AS e
        JOIN public.document_chunks ch ON ch.id::text = pg_catalog.lower(e #>> '{}')
        WHERE ch.document_id = NEW.id
      )
    );
  RETURN NULL;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_access_groups_propagate_review_items() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_access_groups_propagate_review_items() TO service_role;

DO $trigger$
BEGIN
  DROP TRIGGER IF EXISTS rag_documents_access_groups_propagate_review_items ON public.documents;
  IF to_regclass('public.rag_review_items') IS NULL
     OR to_regprocedure('public.rag_review_access_sets(text, jsonb, uuid[], boolean)') IS NULL THEN
    RAISE NOTICE '[0993] rag_review_items or rag_review_access_sets is missing (apply 0534, 0934, 0984 first); trigger skipped';
    RETURN;
  END IF;
  CREATE TRIGGER rag_documents_access_groups_propagate_review_items
    AFTER UPDATE OF access_groups ON public.documents
    FOR EACH ROW
    WHEN (OLD.access_groups IS DISTINCT FROM NEW.access_groups)
    EXECUTE FUNCTION public.rag_access_groups_propagate_review_items();

  -- Backfill (WR-01): items whose documents were relabelled before this file was applied. Each item that already carries access_sets
  -- gets the current label of every document it names appended, each label normalised by rag_review_access_sets(..., false) like the
  -- trigger. A set the item already holds is skipped, so a re-run adds nothing; an item already holding the unknown key (admin only) is
  -- left as it is. Append only: never widens. NULL rows stay NULL.
  WITH items AS (
    SELECT i.id, i.tenant_key, i.candidates, i.snapshot,
      public.rag_review_access_sets(i.tenant_key, i.access_sets, NULL, false) AS sets
    FROM public.rag_review_items AS i
    WHERE i.access_sets IS NOT NULL AND pg_catalog.jsonb_typeof(i.access_sets) = 'array'
  ), named AS (
    SELECT it.id, it.tenant_key, pg_catalog.lower(c ->> 'document_id') AS doc
    FROM items AS it,
      pg_catalog.jsonb_array_elements(CASE WHEN pg_catalog.jsonb_typeof(it.candidates) = 'array' THEN it.candidates ELSE '[]'::jsonb END) AS c
    WHERE pg_catalog.jsonb_typeof(c) = 'object'
    UNION
    SELECT it.id, it.tenant_key, pg_catalog.lower(e #>> '{}')
    FROM items AS it,
      pg_catalog.jsonb_array_elements(CASE WHEN pg_catalog.jsonb_typeof(it.snapshot -> 'document_ids') = 'array' THEN it.snapshot -> 'document_ids' ELSE '[]'::jsonb END) AS e
    UNION
    SELECT it.id, it.tenant_key, ch.document_id::text
    FROM items AS it,
      pg_catalog.jsonb_array_elements(CASE WHEN pg_catalog.jsonb_typeof(it.snapshot -> 'chunk_ids') = 'array' THEN it.snapshot -> 'chunk_ids' ELSE '[]'::jsonb END) AS e
      JOIN public.document_chunks ch ON ch.id::text = pg_catalog.lower(e #>> '{}')
  ), additions AS (
    SELECT n.id, pg_catalog.jsonb_agg(DISTINCT ns.value) AS added
    FROM named AS n
      JOIN public.documents d ON d.id::text = n.doc AND d.tenant_key = n.tenant_key
      JOIN items AS it ON it.id = n.id
      CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(public.rag_review_access_sets(
        n.tenant_key,
        pg_catalog.jsonb_build_array(pg_catalog.to_jsonb(coalesce(d.access_groups, '{}'::text[]))),
        NULL,
        false)) AS ns(value)
    WHERE NOT EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(it.sets) AS h(value) WHERE h.value = ns.value)
      AND NOT EXISTS (
        SELECT 1 FROM pg_catalog.jsonb_array_elements(it.sets) AS h(value)
        WHERE h.value = '["g:00000000-0000-0000-0000-000000000000"]'::jsonb
      )
    GROUP BY n.id
  )
  UPDATE public.rag_review_items AS i
  SET access_sets = public.rag_review_access_sets(i.tenant_key, i.access_sets || a.added, NULL, false)
  FROM additions AS a
  WHERE i.id = a.id;
END
$trigger$;

COMMIT;
