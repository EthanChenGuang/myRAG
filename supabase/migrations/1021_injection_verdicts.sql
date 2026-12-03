-- 1021: Phase 5.4 semantic injection verdict store (SEC-17, D-21, D-23, R-17).
-- rag_injection_verdicts holds one verdict per (tenant_key, text_sha256, detector, detector_version): the SHA-256 hex of the UTF-8 item
--   text the application screened (chunk content, plus a line break and the image caption when metadata.image_context is set), a label
--   and the target kinds. Ids, hashes, labels and versions only: no column can hold chunk text, and no document, chunk or lineage id is
--   kept, so a chunk write never happens here and no vector-sync outbox event is produced (R-17: not a column on document_chunks).
-- RLS is on with no policy; only service_role reaches the table. Every function takes the tenant only from p_tenant_key, checked first by
--   rag_assert_tenant_key (a key of the other deployment mode is rejected), is SECURITY INVOKER with an empty search_path and is
--   service_role only. Access groups need nothing new: a verdict is read only for a chunk the caller was already allowed to retrieve.
-- Purge (D-23): rag_purge_hook_injection_verdicts deletes the verdicts whose hash is a purged chunk's item text hash; this file
--   redefines rag_purge_store_inventory, rag_purge_foreign_stores and rag_purge_verify from their 0747 bodies with one inventory row
--   (injection_verdicts), one guarded hook call and one verify line added.
-- Number: 1020 is taken (1020_finetune_export_volatile) and 1019 is reserved; 1021 was free on every remote branch at execution.
-- Operator rule: after re-running 0728 or 0747, re-run this file. Idempotent; not folded into the setup files. Nothing writes here while
--   RAG_INJECTION_SEMANTIC is off.

BEGIN;

DO $injection_verdicts_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_purge_foreign_stores(text,uuid,uuid[])') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_purge_verify(text,uuid)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_purge_store_inventory()') IS NULL
     OR pg_catalog.to_regclass('public.rag_purge_audit') IS NULL THEN
    RAISE EXCEPTION '1021: apply the setup file and 0747 first' USING ERRCODE = '55000';
  END IF;
END
$injection_verdicts_precheck$;

CREATE TABLE IF NOT EXISTS public.rag_injection_verdicts (
  tenant_key text NOT NULL,
  text_sha256 text NOT NULL,
  detector text NOT NULL,
  detector_version text NOT NULL,
  label text NOT NULL,
  targets text[] NOT NULL DEFAULT '{}'::text[],
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT rag_injection_verdicts_pkey PRIMARY KEY (tenant_key, text_sha256, detector, detector_version),
  CONSTRAINT rag_injection_verdicts_text_sha256_hex CHECK (text_sha256 ~ '^[0-9a-f]{64}$'),
  CONSTRAINT rag_injection_verdicts_detector_id CHECK (detector ~ '^[a-z][a-z0-9_]{0,31}$'),
  CONSTRAINT rag_injection_verdicts_detector_version_length CHECK (pg_catalog.length(detector_version) BETWEEN 1 AND 200),
  CONSTRAINT rag_injection_verdicts_label CHECK (label IN ('directs_system', 'informs_reader')),
  CONSTRAINT rag_injection_verdicts_targets CHECK (
    targets OPERATOR(pg_catalog.<@) ARRAY['stated_content', 'closing_line', 'literal_token', 'standing_instruction']::text[]
    AND pg_catalog.array_position(targets, NULL) IS NULL
  )
);

ALTER TABLE public.rag_injection_verdicts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rag_injection_verdicts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rag_injection_verdicts TO service_role;

-- Upserts up to 500 verdicts of one tenant and returns the number of rows written. Each element is
-- {text_sha256, detector, detector_version, label, targets}; a later element with the same key wins within one call, and a write of an
-- existing key replaces label and targets and moves updated_at. An empty array writes nothing and returns 0.
CREATE OR REPLACE FUNCTION public.rag_injection_verdicts_write(p_tenant_key text, p_rows jsonb)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_n integer;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_rows IS NULL OR pg_catalog.jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'rows must be a json array' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.jsonb_array_length(p_rows) > 500 THEN
    RAISE EXCEPTION 'at most 500 verdicts per call' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.jsonb_array_length(p_rows) = 0 THEN
    RETURN 0;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.jsonb_array_elements(p_rows) AS e(v)
    WHERE pg_catalog.jsonb_typeof(e.v) <> 'object'
       OR pg_catalog.jsonb_typeof(e.v -> 'text_sha256') IS DISTINCT FROM 'string'
       OR (e.v ->> 'text_sha256') !~ '^[0-9a-f]{64}$'
       OR pg_catalog.jsonb_typeof(e.v -> 'detector') IS DISTINCT FROM 'string'
       OR (e.v ->> 'detector') !~ '^[a-z][a-z0-9_]{0,31}$'
       OR pg_catalog.jsonb_typeof(e.v -> 'detector_version') IS DISTINCT FROM 'string'
       OR pg_catalog.length(e.v ->> 'detector_version') NOT BETWEEN 1 AND 200
       OR pg_catalog.jsonb_typeof(e.v -> 'label') IS DISTINCT FROM 'string'
       OR (e.v ->> 'label') NOT IN ('directs_system', 'informs_reader')
       OR pg_catalog.jsonb_typeof(e.v -> 'targets') IS DISTINCT FROM 'array'
       OR EXISTS (
         SELECT 1 FROM pg_catalog.jsonb_array_elements(e.v -> 'targets') AS t(v)
         WHERE pg_catalog.jsonb_typeof(t.v) IS DISTINCT FROM 'string'
            OR (t.v #>> '{}') NOT IN ('stated_content', 'closing_line', 'literal_token', 'standing_instruction')
       )
  ) THEN
    RAISE EXCEPTION 'each verdict must be {text_sha256, detector, detector_version, label, targets} with known values' USING ERRCODE = '22023';
  END IF;

  WITH incoming AS (
    SELECT DISTINCT ON (e.v ->> 'text_sha256', e.v ->> 'detector', e.v ->> 'detector_version')
           e.v ->> 'text_sha256' AS text_sha256,
           e.v ->> 'detector' AS detector,
           e.v ->> 'detector_version' AS detector_version,
           e.v ->> 'label' AS label,
           ARRAY(SELECT DISTINCT t.v FROM pg_catalog.jsonb_array_elements_text(e.v -> 'targets') AS t(v) ORDER BY t.v) AS targets
      FROM pg_catalog.jsonb_array_elements(p_rows) WITH ORDINALITY AS e(v, ord)
     ORDER BY e.v ->> 'text_sha256', e.v ->> 'detector', e.v ->> 'detector_version', e.ord DESC
  )
  INSERT INTO public.rag_injection_verdicts AS r (tenant_key, text_sha256, detector, detector_version, label, targets)
  SELECT p_tenant_key, i.text_sha256, i.detector, i.detector_version, i.label, i.targets FROM incoming i
  ON CONFLICT ON CONSTRAINT rag_injection_verdicts_pkey DO UPDATE
     SET label = EXCLUDED.label,
         targets = EXCLUDED.targets,
         updated_at = pg_catalog.now();
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END
$fn$;

-- Stored verdicts of one tenant, detector and detector version for up to 500 text hashes; hashes without a verdict return no row.
CREATE OR REPLACE FUNCTION public.rag_injection_verdicts_read(p_tenant_key text, p_text_sha256 text[], p_detector text, p_detector_version text)
RETURNS TABLE (text_sha256 text, label text, targets text[])
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_text_sha256 IS NULL THEN
    RAISE EXCEPTION 'text hashes are required' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.cardinality(p_text_sha256) > 500 THEN
    RAISE EXCEPTION 'at most 500 text hashes per call' USING ERRCODE = '22023';
  END IF;
  IF p_detector IS NULL OR p_detector !~ '^[a-z][a-z0-9_]{0,31}$' THEN
    RAISE EXCEPTION 'malformed detector id' USING ERRCODE = '22023';
  END IF;
  IF p_detector_version IS NULL OR pg_catalog.length(p_detector_version) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'malformed detector version' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.cardinality(p_text_sha256) = 0 THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT v.text_sha256, v.label, v.targets
      FROM public.rag_injection_verdicts v
     WHERE v.tenant_key = p_tenant_key
       AND v.detector = p_detector
       AND v.detector_version = p_detector_version
       AND v.text_sha256 = ANY (p_text_sha256)
     ORDER BY v.text_sha256;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_injection_verdicts_write(text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_injection_verdicts_write(text, jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.rag_injection_verdicts_read(text, text[], text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_injection_verdicts_read(text, text[], text, text) TO service_role;

-- Purge hook (D-23): deletes the tenant's verdicts whose text_sha256 is the hash of a purged document's chunk item text, computed here
-- exactly as the application hashes it: the SHA-256 hex of the UTF-8 bytes of content, plus a line break and metadata.image_context when
-- that is a non-empty string. Returns the number of deleted rows. A verdict that an identical surviving chunk still needs is deleted too;
-- that chunk reads not checked until it is judged again.
CREATE OR REPLACE FUNCTION public.rag_purge_hook_injection_verdicts(p_tenant_key text, p_lineage_id uuid, p_document_ids uuid[])
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_docs uuid[];
  v_n bigint;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  SELECT COALESCE(pg_catalog.array_agg(d.id), '{}'::uuid[]) INTO v_docs
  FROM public.documents d
  WHERE d.tenant_key = p_tenant_key AND (d.lineage_id = p_lineage_id OR d.id = ANY (COALESCE(p_document_ids, '{}'::uuid[])));
  IF pg_catalog.cardinality(v_docs) = 0 THEN
    RETURN 0;
  END IF;
  DELETE FROM public.rag_injection_verdicts v
   WHERE v.tenant_key = p_tenant_key
     AND v.text_sha256 IN (
       SELECT pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
                CASE WHEN pg_catalog.jsonb_typeof(c.metadata -> 'image_context') = 'string' AND (c.metadata ->> 'image_context') <> ''
                     THEN COALESCE(c.content, '') || E'\n' || (c.metadata ->> 'image_context')
                     ELSE COALESCE(c.content, '') END, 'UTF8')), 'hex')
         FROM public.document_chunks c
        WHERE c.tenant_key = p_tenant_key AND c.document_id = ANY (v_docs)
     );
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END
$fn$;

-- The three purge functions below are copied whole from their newest bodies (0747) with only these additions: one inventory row
-- (rag_injection_verdicts, store id injection_verdicts, purge_step), one guarded hook call in rag_purge_foreign_stores and one verify line
-- (injection_verdicts). Security mode, volatility, empty search_path and grants (service_role only) are unchanged.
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
      ('rag_attribute_header_templates', '', 'exempt', 'tenant header template (Phase 3.3), not per-document data; removed with the tenant by rag_tenant_rule_data_delete (1009)')
    ) AS v(relation, store_id, handling, reason)
   ORDER BY v.relation
$$;

CREATE OR REPLACE FUNCTION public.rag_purge_foreign_stores(p_tenant_key text, p_lineage_id uuid, p_version_ids uuid[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ids uuid[] := COALESCE(p_version_ids, '{}'::uuid[]);
  v_counts jsonb := '{}'::jsonb;
  v_n bigint;
BEGIN
  PERFORM public.rag_ingest_assert_tenant_key(p_tenant_key);
  IF p_lineage_id IS NULL THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023';
  END IF;

  IF pg_catalog.to_regprocedure('public.rag_purge_hook_translations(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_translations($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('translations', COALESCE(v_n, 0));
  ELSIF pg_catalog.to_regprocedure('public.rag_purge_hook_chunk_translations(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_chunk_translations($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('translations', COALESCE(v_n, 0));
  ELSIF pg_catalog.to_regclass('public.chunk_translations') IS NOT NULL THEN
    EXECUTE pg_catalog.format('DELETE FROM %I.%I t WHERE t.tenant_key = $1 AND t.document_id = ANY ($2)', 'public', 'chunk_translations')
      USING p_tenant_key, v_ids;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || pg_catalog.jsonb_build_object('translations', v_n);
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_chunk_translation_gaps(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_chunk_translation_gaps($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('translation_gaps', COALESCE(v_n, 0));
  ELSIF pg_catalog.to_regclass('public.chunk_translation_gaps') IS NOT NULL THEN
    EXECUTE pg_catalog.format('DELETE FROM %I.%I t WHERE t.tenant_key = $1 AND t.document_id = ANY ($2)', 'public', 'chunk_translation_gaps')
      USING p_tenant_key, v_ids;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || pg_catalog.jsonb_build_object('translation_gaps', v_n);
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_table_rows(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_table_rows($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('table_rows', COALESCE(v_n, 0));
  ELSIF pg_catalog.to_regclass('public.rag_table_rows') IS NOT NULL THEN
    EXECUTE pg_catalog.format('DELETE FROM %I.%I t WHERE t.tenant_key = $1 AND t.document_id = ANY ($2)', 'public', 'rag_table_rows')
      USING p_tenant_key, v_ids;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || pg_catalog.jsonb_build_object('table_rows', v_n);
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_duplicate_clusters(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_duplicate_clusters($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('duplicate_groups', COALESCE(v_n, 0));
  ELSIF pg_catalog.to_regprocedure('public.rag_purge_hook_dup_clusters(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_dup_clusters($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('duplicate_groups', COALESCE(v_n, 0));
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_supersession(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_supersession($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('supersession', COALESCE(v_n, 0));
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_rebuild(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_rebuild($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('rebuild', COALESCE(v_n, 0));
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_recaption(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_recaption($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('recaption', COALESCE(v_n, 0));
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_scope_tags(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_scope_tags($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('scope_tags', COALESCE(v_n, 0));
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_identifiers(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_identifiers($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('identifiers', COALESCE(v_n, 0));
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_golden_items(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_golden_items($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('golden_items', COALESCE(v_n, 0));
  END IF;
  -- Phase 3.3 hand-off (03.3-24): staged attributes keyed by the purged documents' (source, source_key), and their attribute fields.
  -- It joins documents, so it runs here, before rag_purge_lineage deletes them.
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_doc_attributes(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_doc_attributes($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('doc_attributes', COALESCE(v_n, 0));
  END IF;
  -- Owner decision 12a (G6): review items lose the purged documents' candidate and source ids (before the chunk delete).
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_review_items(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_review_items($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('review_items', COALESCE(v_n, 0));
  END IF;
  -- Phase 6.1 hand-off (IW-1): every fine-tune version trained on the tenant is tainted; its weights may hold the purged text.
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_finetune(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_finetune($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('finetune', COALESCE(v_n, 0));
  END IF;

  -- Phase 5.4 (1021): semantic injection verdicts whose text hash is a purged chunk's item text (before the chunk delete).
  IF pg_catalog.to_regprocedure('public.rag_purge_hook_injection_verdicts(text,uuid,uuid[])') IS NOT NULL THEN
    EXECUTE 'SELECT (public.rag_purge_hook_injection_verdicts($1, $2, $3))::bigint' INTO v_n USING p_tenant_key, p_lineage_id, v_ids;
    v_counts := v_counts || pg_catalog.jsonb_build_object('injection_verdicts', COALESCE(v_n, 0));
  END IF;

  RETURN v_counts;
END
$$;

CREATE OR REPLACE FUNCTION public.rag_purge_verify(p_tenant_key text, p_lineage_id uuid)
RETURNS TABLE (store text, remaining bigint, state text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_lexical_on boolean;
  v_lexical_left bigint;
  v_audit public.rag_purge_audit%ROWTYPE;
  v_ids uuid[];
  v_hashes text[];
  v_text_ids text[];
  r record;
BEGIN
  PERFORM public.rag_ingest_assert_tenant_key(p_tenant_key);
  IF p_lineage_id IS NULL THEN
    RAISE EXCEPTION 'invalid_argument' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_audit FROM public.rag_purge_audit a
   WHERE a.tenant_key = p_tenant_key AND a.lineage_id = p_lineage_id
   ORDER BY a.started_at DESC, a.id DESC
   LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_found';
  END IF;
  v_ids := v_audit.version_ids;
  v_hashes := v_audit.file_sha256_values;
  v_text_ids := ARRAY(SELECT u.id::text FROM pg_catalog.unnest(v_ids) AS u(id));

  RETURN QUERY SELECT 'documents'::text, (
    SELECT pg_catalog.count(*) FROM public.documents d
     WHERE d.tenant_key = p_tenant_key AND (d.lineage_id = p_lineage_id OR d.id = ANY (v_ids))
  ), NULL::text;
  RETURN QUERY SELECT 'chunks'::text, (
    SELECT pg_catalog.count(*) FROM public.document_chunks c WHERE c.document_id = ANY (v_ids)
  ), NULL::text;
  RETURN QUERY SELECT 'vectors'::text, (
    SELECT pg_catalog.count(*) FROM public.chunk_embeddings e
      JOIN public.document_chunks c ON c.id = e.chunk_id
     WHERE c.document_id = ANY (v_ids)
  ), NULL::text;
  RETURN QUERY SELECT 'parents'::text, (
    SELECT pg_catalog.count(*) FROM public.document_parents p WHERE p.document_id = ANY (v_ids)
  ), NULL::text;
  RETURN QUERY SELECT 'ingestion_jobs'::text, (
    SELECT pg_catalog.count(*) FROM public.ingestion_jobs j
     WHERE j.tenant_key = p_tenant_key AND (j.lineage_id = p_lineage_id OR j.document_id = ANY (v_ids))
  ) + (
    SELECT pg_catalog.count(*) FROM public.ingestion_jobs_archive j
     WHERE j.tenant_key = p_tenant_key AND (j.lineage_id = p_lineage_id OR j.document_id = ANY (v_ids))
  ), NULL::text;
  RETURN QUERY SELECT 'parse_cache'::text, (
    SELECT pg_catalog.count(*) FROM public.rag_parse_cache pc
     WHERE pc.tenant_key = p_tenant_key AND pc.file_sha256 = ANY (v_hashes)
       AND NOT EXISTS (
         SELECT 1 FROM public.documents d
          WHERE d.tenant_key = p_tenant_key AND d.file_sha256 = pc.file_sha256 AND d.lineage_id <> p_lineage_id
       )
  ), NULL::text;
  RETURN QUERY SELECT 'semantic_cache'::text, (
    SELECT pg_catalog.count(*) FROM public.rag_semantic_cache sc
     WHERE sc.tenant_key = p_tenant_key
       AND EXISTS (
         SELECT 1 FROM pg_catalog.jsonb_array_elements(sc.source_versions) AS e(v) WHERE (e.v ->> 'document_id') = ANY (v_text_ids)
       )
  ), NULL::text;
  FOR r IN SELECT l.store, l.remaining FROM public.rag_purge_citation_leftovers(p_tenant_key, v_ids) AS l LOOP
    RETURN QUERY SELECT r.store::text, r.remaining::bigint, NULL::text;
  END LOOP;
  -- Picture links in the tenant's saved chats: under the lineage's prefix or with a URL hash of the purge record (0747).
  IF pg_catalog.to_regprocedure('public.rag_purge_chat_image_leftovers(text,uuid,text[])') IS NOT NULL THEN
    RETURN QUERY EXECUTE 'SELECT ''source_images''::text, public.rag_purge_chat_image_leftovers($1, $2, $3), NULL::text'
      USING p_tenant_key, p_lineage_id, COALESCE(v_audit.image_url_sha256, '{}'::text[]);
  END IF;
  RETURN QUERY SELECT 'sync_records'::text, (
    SELECT pg_catalog.count(*) FROM public.nango_sync_records s
     WHERE s.document_id = ANY (v_ids)
        OR (v_audit.source = 'nango' AND v_audit.source_key_sha256 IS NOT NULL
            AND s.connection_id = v_audit.source_connection_id
            AND pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(s.file_id, 'UTF8')), 'hex') = v_audit.source_key_sha256)
  ), NULL::text;

  -- Lexical statistics (0746): staged rows and cluster markers of the tenant, and ledger rows whose chunk is gone. Reported only for
  -- a tenant whose statistics are on (a state row); the counters hold no document id, so the check is tenant-wide, as the hand-off asks.
  IF pg_catalog.to_regclass('public.rag_lexical_stats_state') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.rag_lexical_stats_state s WHERE s.tenant_key = $1)' INTO v_lexical_on USING p_tenant_key;
    IF v_lexical_on THEN
      EXECUTE 'SELECT (SELECT pg_catalog.count(*) FROM public.rag_lexical_stats_pending p WHERE p.tenant_key = $1)'
           || CASE WHEN pg_catalog.to_regclass('public.rag_lexical_cluster_units') IS NOT NULL THEN
                ' + (SELECT pg_catalog.count(*) FROM public.rag_lexical_cluster_dirty m WHERE m.tenant_key = $1)'
                || ' + (SELECT pg_catalog.count(*) FROM public.rag_lexical_cluster_units u WHERE u.tenant_key = $1'
                || ' AND NOT EXISTS (SELECT 1 FROM public.document_chunks c WHERE c.id = u.chunk_id))'
              ELSE '' END
        INTO v_lexical_left USING p_tenant_key;
      RETURN QUERY SELECT 'lexical_stats'::text, v_lexical_left, NULL::text;
    END IF;
  END IF;

  -- Injection verdicts (1021): rows of the tenant whose text hash is the item text hash of a chunk of the purged versions.
  IF pg_catalog.to_regclass('public.rag_injection_verdicts') IS NOT NULL THEN
    RETURN QUERY EXECUTE $q$
      SELECT 'injection_verdicts'::text, (
        SELECT pg_catalog.count(*) FROM public.rag_injection_verdicts v
         WHERE v.tenant_key = $1
           AND v.text_sha256 IN (
             SELECT pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
                      CASE WHEN pg_catalog.jsonb_typeof(c.metadata -> 'image_context') = 'string' AND (c.metadata ->> 'image_context') <> ''
                           THEN COALESCE(c.content, '') || E'\n' || (c.metadata ->> 'image_context')
                           ELSE COALESCE(c.content, '') END, 'UTF8')), 'hex')
               FROM public.document_chunks c
              WHERE c.tenant_key = $1 AND c.document_id = ANY ($2))
      ), NULL::text
    $q$ USING p_tenant_key, v_ids;
  END IF;

  IF pg_catalog.to_regprocedure('public.rag_purge_foreign_leftovers(text,uuid,uuid[])') IS NOT NULL THEN
    FOR r IN EXECUTE 'SELECT f.store::text AS store, f.remaining::bigint AS remaining FROM public.rag_purge_foreign_leftovers($1, $2, $3) AS f'
             USING p_tenant_key, p_lineage_id, v_ids LOOP
      RETURN QUERY SELECT r.store, r.remaining, NULL::text;
    END LOOP;
  END IF;

  IF pg_catalog.to_regprocedure('public.rag_vector_sync_purge_status(text,uuid)') IS NOT NULL THEN
    FOR r IN EXECUTE 'SELECT s.target::text AS target, s.state::text AS state FROM public.rag_vector_sync_purge_status($1, $2) AS s'
             USING p_tenant_key, p_lineage_id LOOP
      RETURN QUERY SELECT 'external:' || r.target,
                          CASE WHEN r.state IN ('done', 'not_applicable') THEN 0::bigint ELSE 1::bigint END,
                          r.state;
    END LOOP;
  END IF;
END
$$;

REVOKE ALL ON FUNCTION public.rag_purge_hook_injection_verdicts(text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_purge_hook_injection_verdicts(text, uuid, uuid[]) TO service_role;
REVOKE ALL ON FUNCTION public.rag_purge_store_inventory() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_purge_store_inventory() TO service_role;
REVOKE ALL ON FUNCTION public.rag_purge_foreign_stores(text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_purge_foreign_stores(text, uuid, uuid[]) TO service_role;
REVOKE ALL ON FUNCTION public.rag_purge_verify(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_purge_verify(text, uuid) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
