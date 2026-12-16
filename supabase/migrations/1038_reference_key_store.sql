-- 1038: reference key store (Phase 9, role 2, slug reference_key_store; CAP-07, CAP-10, D-12, D-26, D-39, D-43).
-- Adds:
--   rag_reference_keys            one row per chunk, role (holds | cites) and ordinal: tenant_key, chunk_id, document_id, doc_key and
--                                 unit_path text[] (1 to 8 elements of the form level=marker). Primary key (chunk_id, role, ordinal).
--   rag_reference_key_state       one row per indexed document version: stamp, held, cited and truncated key counts, built_at.
--   rag_write_reference_keys      the one writer: whole-document replace on the first call (p_first deletes every key row of the
--                                 document before the rows are inserted), later pages add rows, the state row is written on the last
--                                 call (p_last). p_stamp is checked on every call and stored only on the last one.
--   rag_reference_key_state_for   keyset listing (document id) of the tenant's ready, non-provisional, current or superseded documents
--                                 (the predicate of rag_index_backfill_documents, 0860) with their state row or NULLs.
-- Caps (ERRCODE 22023, equal to config/rag/reference-keys.json): 1000 rows per call; 64 held and 32 cited keys per chunk (ordinals
-- 0..63 and 0..31); a document key of 1..200 characters; 1..8 path elements, each level matching ^[a-z][a-z0-9_]{0,23}$ and a marker of
-- 1..40 characters with no '=' and no control character; stamp ^[A-Za-z0-9._:-]{1,128}$; page size 1..1000.
-- Redefines rag_purge_store_inventory() from its 1021 body (four rows added) and rag_access_readiness() from its 0986 body
-- (rag_reference_lookup, rag_reference_cited and rag_as_of_valid_chunks added to the optional functions); nothing else changes in either.
-- Security: RLS on and no policy on both tables, service role only; both functions SECURITY INVOKER with an empty search_path, the
-- tenant asserted first and named in every predicate, executable by service_role only on their exact signatures (no 0410 row).
-- Writing keys touches no chunk row (1033): the chunk table is only read to check membership; no index or trigger is added on it.
-- Purge: both tables cascade from documents (and the key rows from document_chunks); a lineage purge or a chunk delete removes them.
-- Re-run rules: after re-running 0728, 0747 or 1021, re-run this file; after re-running 0933, 0981 or 0986, re-run this file.
-- Common to single-tenant and multi-tenant (rag_assert_tenant_key decides the mode). Idempotent; not folded into the setup files.

BEGIN;

DO $reference_key_store_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_row_tenant_key_guard()') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_purge_store_inventory()') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_access_readiness()') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_access_enforced()') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_index_backfill_documents(text, text, uuid, integer)') IS NULL THEN
    RAISE EXCEPTION '1038: apply 0860, 0986 and 1021 first' USING ERRCODE = '55000';
  END IF;
END
$reference_key_store_precheck$;

CREATE TABLE IF NOT EXISTS public.rag_reference_keys (
  tenant_key text NOT NULL,
  chunk_id uuid NOT NULL REFERENCES public.document_chunks (id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES public.documents (id) ON DELETE CASCADE,
  role text NOT NULL,
  ordinal smallint NOT NULL,
  doc_key text NOT NULL,
  unit_path text[] NOT NULL,
  CONSTRAINT rag_reference_keys_pkey PRIMARY KEY (chunk_id, role, ordinal),
  CONSTRAINT rag_reference_keys_role_check CHECK (role IN ('holds', 'cites')),
  CONSTRAINT rag_reference_keys_ordinal_check CHECK (ordinal >= 0 AND ordinal <= CASE WHEN role = 'holds' THEN 63 ELSE 31 END),
  CONSTRAINT rag_reference_keys_doc_key_check CHECK (pg_catalog.char_length(doc_key) BETWEEN 1 AND 200),
  CONSTRAINT rag_reference_keys_unit_path_check CHECK (
    pg_catalog.cardinality(unit_path) BETWEEN 1 AND 8 AND pg_catalog.array_position(unit_path, NULL) IS NULL
  )
);

CREATE INDEX IF NOT EXISTS rag_reference_keys_holds_idx ON public.rag_reference_keys (tenant_key, doc_key, unit_path) WHERE role = 'holds';
CREATE INDEX IF NOT EXISTS rag_reference_keys_document_idx ON public.rag_reference_keys (tenant_key, document_id);

CREATE TABLE IF NOT EXISTS public.rag_reference_key_state (
  document_id uuid PRIMARY KEY REFERENCES public.documents (id) ON DELETE CASCADE,
  tenant_key text NOT NULL,
  stamp text NOT NULL,
  held_keys integer NOT NULL,
  cited_keys integer NOT NULL,
  truncated_keys integer NOT NULL,
  built_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT rag_reference_key_state_stamp_check CHECK (stamp ~ '^[A-Za-z0-9._:-]{1,128}$'),
  CONSTRAINT rag_reference_key_state_counts_check CHECK (held_keys >= 0 AND cited_keys >= 0 AND truncated_keys >= 0)
);

ALTER TABLE public.rag_reference_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rag_reference_key_state ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rag_reference_keys FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.rag_reference_key_state FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rag_reference_keys TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rag_reference_key_state TO service_role;

DROP TRIGGER IF EXISTS rag_reference_keys_tenant_key_guard ON public.rag_reference_keys;
CREATE TRIGGER rag_reference_keys_tenant_key_guard
  BEFORE INSERT OR UPDATE OF tenant_key ON public.rag_reference_keys
  FOR EACH ROW EXECUTE FUNCTION public.rag_row_tenant_key_guard();

DROP TRIGGER IF EXISTS rag_reference_key_state_tenant_key_guard ON public.rag_reference_key_state;
CREATE TRIGGER rag_reference_key_state_tenant_key_guard
  BEFORE INSERT OR UPDATE OF tenant_key ON public.rag_reference_key_state
  FOR EACH ROW EXECUTE FUNCTION public.rag_row_tenant_key_guard();

CREATE OR REPLACE FUNCTION public.rag_write_reference_keys(
  p_tenant_key text,
  p_document_id uuid,
  p_stamp text,
  p_rows jsonb,
  p_first boolean DEFAULT true,
  p_last boolean DEFAULT true,
  p_truncated integer DEFAULT 0
)
RETURNS TABLE (keys_written integer, keys_removed integer, state_written boolean)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
#variable_conflict use_column
DECLARE
  v_written integer := 0;
  v_removed integer := 0;
  v_held integer;
  v_cited integer;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_document_id IS NULL THEN
    RAISE EXCEPTION 'document id is required' USING ERRCODE = '22023';
  END IF;
  IF p_stamp IS NULL OR p_stamp !~ '^[A-Za-z0-9._:-]{1,128}$' THEN
    RAISE EXCEPTION 'stamp must match ^[A-Za-z0-9._:-]{1,128}$' USING ERRCODE = '22023';
  END IF;
  IF p_truncated IS NULL OR p_truncated < 0 THEN
    RAISE EXCEPTION 'truncated count must be 0 or more' USING ERRCODE = '22023';
  END IF;
  IF p_first IS NULL OR p_last IS NULL THEN
    RAISE EXCEPTION 'first and last flags are required' USING ERRCODE = '22023';
  END IF;
  IF p_rows IS NULL OR pg_catalog.jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'rows must be a JSON array' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.jsonb_array_length(p_rows) > 1000 THEN
    RAISE EXCEPTION 'at most 1000 rows per call' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.jsonb_array_elements(p_rows) r
    WHERE pg_catalog.jsonb_typeof(r) <> 'object'
       OR NOT (r ?& ARRAY['chunk_id', 'role', 'ordinal', 'doc_key', 'unit_path'])
       OR (SELECT pg_catalog.count(*) FROM pg_catalog.jsonb_object_keys(r) k) <> 5
       OR pg_catalog.jsonb_typeof(r -> 'chunk_id') IS DISTINCT FROM 'string'
       OR (r ->> 'chunk_id') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       OR pg_catalog.jsonb_typeof(r -> 'role') IS DISTINCT FROM 'string'
       OR (r ->> 'role') NOT IN ('holds', 'cites')
       OR pg_catalog.jsonb_typeof(r -> 'ordinal') IS DISTINCT FROM 'number'
       OR (r ->> 'ordinal') !~ '^[0-9]{1,2}$'
       OR (r ->> 'ordinal')::integer > CASE WHEN r ->> 'role' = 'holds' THEN 63 ELSE 31 END
       OR pg_catalog.jsonb_typeof(r -> 'doc_key') IS DISTINCT FROM 'string'
       OR pg_catalog.char_length(r ->> 'doc_key') NOT BETWEEN 1 AND 200
       OR pg_catalog.jsonb_typeof(r -> 'unit_path') IS DISTINCT FROM 'array'
       OR pg_catalog.jsonb_array_length(r -> 'unit_path') NOT BETWEEN 1 AND 8
       OR EXISTS (
         SELECT 1 FROM pg_catalog.jsonb_array_elements(r -> 'unit_path') e
         WHERE pg_catalog.jsonb_typeof(e) <> 'string'
            OR (e #>> '{}') !~ '^[a-z][a-z0-9_]{0,23}=[^=[:cntrl:]]{1,40}$'
       )
  ) THEN
    RAISE EXCEPTION 'each row needs exactly chunk_id, role (holds or cites), ordinal (0..63 holds, 0..31 cites), doc_key (1..200 characters) and unit_path (1..8 elements level=marker)' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.jsonb_array_elements(p_rows) r
    GROUP BY pg_catalog.lower(r ->> 'chunk_id'), r ->> 'role', r ->> 'ordinal'
    HAVING pg_catalog.count(*) > 1
  ) THEN
    RAISE EXCEPTION 'duplicate chunk, role and ordinal in one call' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.documents d WHERE d.id = p_document_id AND d.tenant_key = p_tenant_key) THEN
    RAISE EXCEPTION 'tenant_mismatch: document not found in tenant' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.jsonb_array_elements(p_rows) r
    WHERE NOT EXISTS (
      SELECT 1 FROM public.document_chunks c
      WHERE c.id = (r ->> 'chunk_id')::uuid AND c.document_id = p_document_id AND c.tenant_key = p_tenant_key
    )
  ) THEN
    RAISE EXCEPTION 'tenant_mismatch: chunk not in document' USING ERRCODE = '42501';
  END IF;

  IF p_first THEN
    DELETE FROM public.rag_reference_keys k
     WHERE k.tenant_key = p_tenant_key AND k.document_id = p_document_id;
    GET DIAGNOSTICS v_removed = ROW_COUNT;
  ELSIF EXISTS (
    SELECT 1
    FROM pg_catalog.jsonb_array_elements(p_rows) r
    JOIN public.rag_reference_keys k
      ON k.chunk_id = (r ->> 'chunk_id')::uuid AND k.role = r ->> 'role' AND k.ordinal = (r ->> 'ordinal')::smallint
    WHERE k.tenant_key = p_tenant_key AND k.document_id = p_document_id
  ) THEN
    RAISE EXCEPTION 'a key row of this chunk, role and ordinal is already written; start again with the first page' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.rag_reference_keys (tenant_key, chunk_id, document_id, role, ordinal, doc_key, unit_path)
  SELECT p_tenant_key,
         (r ->> 'chunk_id')::uuid,
         p_document_id,
         r ->> 'role',
         (r ->> 'ordinal')::smallint,
         r ->> 'doc_key',
         ARRAY(SELECT pg_catalog.jsonb_array_elements_text(r -> 'unit_path'))
  FROM pg_catalog.jsonb_array_elements(p_rows) r;
  GET DIAGNOSTICS v_written = ROW_COUNT;

  IF EXISTS (
    SELECT 1 FROM public.rag_reference_keys k
    WHERE k.tenant_key = p_tenant_key AND k.document_id = p_document_id
    GROUP BY k.chunk_id, k.role
    HAVING pg_catalog.count(*) > CASE WHEN k.role = 'holds' THEN 64 ELSE 32 END
  ) THEN
    RAISE EXCEPTION 'at most 64 held and 32 cited keys per chunk' USING ERRCODE = '22023';
  END IF;

  IF p_last THEN
    SELECT pg_catalog.count(*) FILTER (WHERE k.role = 'holds')::integer,
           pg_catalog.count(*) FILTER (WHERE k.role = 'cites')::integer
      INTO v_held, v_cited
    FROM public.rag_reference_keys k
    WHERE k.tenant_key = p_tenant_key AND k.document_id = p_document_id;

    INSERT INTO public.rag_reference_key_state AS s (document_id, tenant_key, stamp, held_keys, cited_keys, truncated_keys, built_at)
    VALUES (p_document_id, p_tenant_key, p_stamp, v_held, v_cited, p_truncated, pg_catalog.now())
    ON CONFLICT (document_id) DO UPDATE
      SET stamp = EXCLUDED.stamp,
          held_keys = EXCLUDED.held_keys,
          cited_keys = EXCLUDED.cited_keys,
          truncated_keys = EXCLUDED.truncated_keys,
          built_at = EXCLUDED.built_at
      WHERE s.tenant_key = p_tenant_key;
  END IF;

  RETURN QUERY SELECT v_written, v_removed, p_last;
END
$fn$;

CREATE OR REPLACE FUNCTION public.rag_reference_key_state_for(p_tenant_key text, p_after uuid, p_limit integer)
RETURNS TABLE (
  document_id uuid,
  version integer,
  is_current boolean,
  stamp text,
  held_keys integer,
  cited_keys integer,
  truncated_keys integer,
  built_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
#variable_conflict use_column
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
    RAISE EXCEPTION 'limit must be within 1..1000' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT d.id, d.version, d.is_current, s.stamp, s.held_keys, s.cited_keys, s.truncated_keys, s.built_at
  FROM public.documents d
  LEFT JOIN public.rag_reference_key_state s ON s.document_id = d.id AND s.tenant_key = p_tenant_key
  WHERE d.tenant_key = p_tenant_key
    AND d.status = 'ready'
    AND NOT d.provisional
    AND (d.is_current OR d.superseded_by IS NOT NULL)
    AND (p_after IS NULL OR d.id > p_after)
  ORDER BY d.id
  LIMIT p_limit;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_write_reference_keys(text, uuid, text, jsonb, boolean, boolean, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_reference_key_state_for(text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_write_reference_keys(text, uuid, text, jsonb, boolean, boolean, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_reference_key_state_for(text, uuid, integer) TO service_role;

-- rag_purge_store_inventory is copied whole from its newest body (1021) with only these additions: four rows (rag_reference_keys and
-- rag_reference_key_state, cascade; rag_reference_rule_sets and rag_reference_aliases, exempt). Security mode, volatility, empty
-- search_path and grants (service_role only) are unchanged. rag_purge_foreign_stores and rag_purge_verify are not redefined: cascading
-- foreign keys need no purge step.
CREATE OR REPLACE FUNCTION public.rag_purge_store_inventory()
RETURNS TABLE (relation text, store_id text, handling text, reason text)
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT v.relation, v.store_id, v.handling, v.reason
    FROM (VALUES
      ('documents', 'documents', 'purge_step', 'every version of the lineage is deleted by rag_purge_lineage (0727)'),
      ('document_chunks', 'chunks', 'purge_step', 'deleted explicitly by rag_purge_lineage; the single-tenant schema has no cascade'),
      ('ingestion_jobs', 'ingestion_jobs', 'purge_step', 'deleted by tenant and lineage or version id (0727)'),
      ('ingestion_jobs_archive', 'ingestion_jobs', 'purge_step', 'deleted by tenant and lineage or version id (0727)'),
      ('rag_parse_cache', 'parse_cache', 'purge_step', 'rows whose file hash no other lineage of the tenant shares are deleted (0727)'),
      ('rag_semantic_cache', 'semantic_cache', 'purge_step', 'invalidated by version id through rag_cache_invalidate (0727)'),
      ('rag_answer_records', 'answer_citations', 'purge_step', 'citation snapshots scrubbed by rag_purge_scrub_answer_records (0724)'),
      ('chats', 'chat_messages', 'purge_step', 'saved citations scrubbed by rag_purge_scrub_chats (0724)'),
      ('nango_sync_records', 'sync_records', 'purge_step', 'deleted by version id or connection and file id (0727)'),
      ('chunk_translations', 'translations', 'purge_step', 'rag_purge_hook_chunk_translations (0810) through rag_purge_foreign_stores'),
      ('chunk_translation_gaps', 'translation_gaps', 'purge_step', 'rag_purge_hook_chunk_translation_gaps (0820) through rag_purge_foreign_stores'),
      ('rag_table_rows', 'table_rows', 'purge_step', 'rag_purge_hook_table_rows (0852) through rag_purge_foreign_stores'),
      ('rag_dup_clusters', 'duplicate_groups', 'purge_step', 'rag_purge_hook_dup_clusters (0853) removes the members and marks the cluster for recompute'),
      ('rag_supersession_candidates', 'supersession', 'purge_step', 'rag_purge_hook_supersession (0806) through rag_purge_foreign_stores'),
      ('rag_supersession_links', 'supersession', 'purge_step', 'rag_purge_hook_supersession (0806) through rag_purge_foreign_stores'),
      ('rag_rebuild_items', 'rebuild', 'purge_step', 'rag_purge_hook_rebuild (0809) through rag_purge_foreign_stores'),
      ('rag_rebuild_saved_vectors', 'rebuild', 'purge_step', 'rag_purge_hook_rebuild (0809) through rag_purge_foreign_stores'),
      ('rag_recaption_items', 'recaption', 'purge_step', 'rag_purge_hook_recaption (0813) through rag_purge_foreign_stores'),
      ('chunk_embeddings', 'vectors', 'cascade', 'ON DELETE CASCADE from document_chunks; counted before the chunk delete'),
      ('embedding_backfill_gaps', 'vectors', 'cascade', 'ON DELETE CASCADE from document_chunks'),
      ('document_parents', 'parents', 'cascade', 'ON DELETE CASCADE from documents; counted before the delete'),
      ('chunking_build_gaps', 'chunks', 'cascade', 'ON DELETE CASCADE from documents'),
      ('chunk_translation_embeddings', 'translations', 'cascade', 'ON DELETE CASCADE from chunk_translations'),
      ('rag_golden_evidence_index', 'golden_items', 'purge_step', 'rag_purge_hook_golden_items (0976) through rag_purge_foreign_stores'),
      ('rag_judge_labels', 'golden_items', 'purge_step', 'answer-check labels of the purged evidence, cleared by rag_purge_hook_golden_items (0976)'),
      ('rag_lexical_stats_pending', 'lexical_stats', 'purge_step', 'staged signed deltas, folded by rag_purge_hook_lexical_stats (0903, 0905), which rag_purge_lineage runs after its chunk delete (0746)'),
      ('rag_lexical_df', 'lexical_stats', 'purge_step', 'per-tenant document frequencies (no document id); the purged chunks are folded out by rag_purge_hook_lexical_stats (0746)'),
      ('rag_injection_verdicts', 'injection_verdicts', 'purge_step', 'per-tenant semantic injection verdicts keyed by text hash (no document id, no text); rag_purge_hook_injection_verdicts (1021) folds out the hashes of the purged chunks through rag_purge_foreign_stores'),
      ('rag_lexical_corpus', 'lexical_stats', 'purge_step', 'per-tenant chunk count and length (no document id); the purged chunks are folded out by rag_purge_hook_lexical_stats (0746)'),
      ('rag_lexical_cluster_dirty', 'lexical_stats', 'purge_step', 'markers of clusters to reconcile (no document id), emptied by the compaction rag_purge_hook_lexical_stats runs (0905, 0746)'),
      ('rag_lexical_cluster_units', 'lexical_stats', 'purge_step', 'cluster unit ledger (chunk id, lexemes, length); rag_purge_hook_lexical_stats marks every row whose chunk is gone and reconciles it away (0905, 0746)'),
      ('rag_connector_document_access', 'access_labels', 'cascade', 'ON DELETE CASCADE from documents (0925)'),
      ('rag_connector_document_principals', 'access_labels', 'cascade', 'ON DELETE CASCADE from documents (0920)'),
      ('rag_dup_chunk_bands', 'duplicate_groups', 'cascade', 'ON DELETE CASCADE from document_chunks (0857); the clusters are purged by rag_purge_hook_dup_clusters'),
      ('rag_purge_audit', '', 'exempt', 'the purge''s own record; ids and hashes only, kept on purpose as the tombstone record (D-12, D-35)'),
      ('rag_admin_audit', '', 'exempt', 'admin action log; ids only, no document content (D-37)'),
      ('rag_lexical_stats_state', '', 'exempt', 'per-tenant lexical statistics settings and status (0900, 0905); no document reference'),
      ('rag_access_audit', '', 'exempt', 'access label and group change log (0920); ids, groups and reasons only, no document content (D-37)'),
      ('rag_access_security_events', '', 'exempt', 'access violation events (0920); tenant, user, chunk and document ids only, no content (D-37)'),
      ('rag_security_events', '', 'exempt', 'security finding events (0942); ids, rule ids and counts only, no content (D-37)'),
      ('vector_sync_purges', '', 'exempt', 'the purge''s own outbox record for external backends (0740); tenant, lineage and version ids only (D-45)'),
      ('vector_sync_outbox', '', 'exempt', 'ids only; the purge enqueues its own delete rows here for the external backends (D-45)'),
      ('chunking_build_runs', '', 'exempt', 'run cursor: one position id, no content; a resumed run skips missing rows (D-37)'),
      ('embedding_backfill_runs', '', 'exempt', 'run cursor: one position id, no content; a resumed run skips missing rows (D-37)'),
      ('rag_recaption_runs', '', 'exempt', 'run cursor: one position id, no content; a resumed run skips missing rows (D-37)'),
      ('rag_rebuild_runs', '', 'exempt', 'run header: counts and settings, no document content; its items are purged (D-37)'),
      ('rag_retrieval_log', '', 'exempt', 'ids only, 30 and 90 day retention'),
      ('rag_review_items', 'review_items', 'purge_step', 'the purged versions candidate and source ids are removed from candidates and snapshot by rag_purge_hook_review_items (0747); the masked query stays; an item left without ids is tagged source_purged (owner decision 12a)'),
      ('rag_upload_approval_exemptions', '', 'exempt', 'tenant and user configuration, not per-document data'),
      ('ingestion_batches', '', 'exempt', 'batch header and hold_publish flag, not per-document data'),
      ('rag_identifier_patterns', '', 'exempt', 'tenant settings, not per-document data'),
      ('rag_staged_attributes', 'doc_attributes', 'purge_step', 'keyed by (source, source_key), no document id; the rows of the purged documents are deleted by rag_purge_hook_doc_attributes (1009) through rag_purge_foreign_stores (0747)'),
      ('rag_finetune_consent', 'finetune', 'purge_step', 'one consent row per tenant, no document id: a document purge keeps it, a tenant purge deletes it, both through rag_purge_hook_finetune (0992, 0747)'),
      ('embedding_model_versions', 'finetune', 'purge_step', 'tenant_keys only, no document id: every version trained on the tenant is tainted by rag_purge_hook_finetune (0992) through rag_purge_foreign_stores (0747)'),
      ('rag_section_rule_sets', '', 'exempt', 'tenant rule data (Phase 3.3), not per-document data; removed with the tenant by rag_tenant_rule_data_delete (1009)'),
      ('rag_boilerplate_rules', '', 'exempt', 'tenant rule data (Phase 3.3), not per-document data; removed with the tenant by rag_tenant_rule_data_delete (1009)'),
      ('rag_attribute_definitions', '', 'exempt', 'tenant attribute schema (Phase 3.3), not per-document data; removed with the tenant by rag_tenant_rule_data_delete (1009)'),
      ('rag_attribute_header_templates', '', 'exempt', 'tenant header template (Phase 3.3), not per-document data; removed with the tenant by rag_tenant_rule_data_delete (1009)'),
      ('rag_reference_keys', 'reference_keys', 'cascade', 'ON DELETE CASCADE from document_chunks and documents (1038); a purged or deleted chunk takes its held and cited keys with it'),
      ('rag_reference_key_state', 'reference_keys', 'cascade', 'ON DELETE CASCADE from documents (1038); one stamp row per indexed document version'),
      ('rag_reference_rule_sets', '', 'exempt', 'tenant reference rules (Phase 9), not per-document data; removed with the tenant by rag_reference_tenant_data_delete'),
      ('rag_reference_aliases', '', 'exempt', 'tenant reference aliases (Phase 9), not per-document data; removed with the tenant by rag_reference_tenant_data_delete')
    ) AS v(relation, store_id, handling, reason)
   ORDER BY v.relation
$$;

REVOKE ALL ON FUNCTION public.rag_purge_store_inventory() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_purge_store_inventory() TO service_role;

-- rag_access_readiness is copied whole from its newest body (0986) with only this addition: rag_reference_lookup, rag_reference_cited
-- and rag_as_of_valid_chunks appended to the optional functions (Phase 9 readers; an absent name is skipped). Return type, volatility,
-- security mode, empty search_path, the required list, the table checks and the grants are unchanged.
CREATE OR REPLACE FUNCTION public.rag_access_readiness()
RETURNS TABLE (ready boolean, reasons text[], objects text[])
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_multi boolean;
  v_required text[];
  v_optional constant text[] := ARRAY[
    'hybrid_search_translations', 'rag_cache_check', 'rag_table_lookup', 'rag_identifier_resolve',
    'rag_identifier_candidates', 'rag_dup_cluster_sources', 'rag_bm25_search_chunks',
    'rag_attribute_filter_values', 'rag_attribute_documents', 'rag_tenant_doc_types',
    'rag_reference_lookup', 'rag_reference_cited', 'rag_as_of_valid_chunks'
  ];
  v_required_tables constant text[] := ARRAY['documents', 'document_chunks', 'document_parents'];
  v_optional_tables constant text[] := ARRAY['chunk_translations', 'rag_table_rows'];
  v_name text;
  v_overloads integer;
  v_missing_params integer;
  v_missing_guard integer;
  v_reasons text[] := ARRAY[]::text[];
  v_objects text[] := ARRAY[]::text[];
BEGIN
  BEGIN
    PERFORM public.rag_assert_tenant_key('s:default');
    v_multi := false;
  EXCEPTION WHEN others THEN
    v_multi := true;
  END;
  v_required := ARRAY['hybrid_search_chunks', 'rag_fetch_parents', 'rag_exact_id_documents', 'match_chunks_by_profile', 'rag_find_invoices',
    CASE WHEN v_multi THEN 'match_documents_by_workspace' ELSE 'match_document_chunks' END];

  FOREACH v_name IN ARRAY v_required || v_optional LOOP
    SELECT pg_catalog.count(*)::integer,
           pg_catalog.count(*) FILTER (
             WHERE p.proargnames IS NULL
                OR NOT ('p_access_keys' = ANY (p.proargnames) AND 'p_access_all' = ANY (p.proargnames))
           )::integer,
           pg_catalog.count(*) FILTER (WHERE pg_catalog.strpos(p.prosrc, 'access_scope_required') = 0)::integer
      INTO v_overloads, v_missing_params, v_missing_guard
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = v_name;

    IF v_overloads = 0 THEN
      IF v_name = ANY (v_required) THEN
        v_reasons := v_reasons || 'function_missing'::text;
        v_objects := v_objects || v_name;
      END IF;
      CONTINUE;
    END IF;
    IF v_overloads > 1 THEN
      v_reasons := v_reasons || 'function_overloaded'::text;
      v_objects := v_objects || v_name;
    END IF;
    IF v_missing_params > 0 THEN
      v_reasons := v_reasons || 'function_missing_access_parameters'::text;
      v_objects := v_objects || v_name;
    END IF;
    IF v_missing_guard > 0 THEN
      v_reasons := v_reasons || 'function_missing_guard'::text;
      v_objects := v_objects || v_name;
    END IF;
  END LOOP;

  FOREACH v_name IN ARRAY v_required_tables || v_optional_tables LOOP
    IF pg_catalog.to_regclass('public.' || v_name) IS NULL THEN
      IF v_name = ANY (v_required_tables) THEN
        v_reasons := v_reasons || 'table_missing'::text;
        v_objects := v_objects || v_name;
      END IF;
      CONTINUE;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_attribute a
      WHERE a.attrelid = pg_catalog.to_regclass('public.' || v_name) AND a.attname = 'access_groups' AND NOT a.attisdropped
    ) THEN
      v_reasons := v_reasons || 'table_missing_column'::text;
      v_objects := v_objects || v_name;
    END IF;
  END LOOP;

  RETURN QUERY SELECT pg_catalog.cardinality(v_reasons) = 0, v_reasons, v_objects;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_access_readiness() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_access_readiness() TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
