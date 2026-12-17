-- 1047: half-precision copy store for the legacy embedding profile (phase 12, plan 12-02, role M1; VEC-02, VEC-03, VEC-04, VEC-08;
-- D-03, D-04, D-05, D-06, D-10, D-13, D-22, D-23). Owner decision Q1-iii (plan 12-01) builds it.
-- Adds public.rag_chunk_halfvec: one row per chunk (chunk_id primary key, ON DELETE CASCADE from document_chunks), the chunk's tenant_key
-- and embedding halfvec(1536), with the HNSW index rag_chunk_halfvec_hnsw (halfvec_cosine_ops, m = 64, ef_construction = 200), built
-- here while the table is empty, and the btree rag_chunk_halfvec_tenant_idx (tenant_key, chunk_id). The profile id openai-3-small-1536
-- is kept and document_chunks.embedding (float4) stays the source of truth: the copy is a plain cast (embedding::halfvec(1536), never
-- normalised) maintained by the row trigger rag_chunk_halfvec_sync (AFTER INSERT OR UPDATE OF embedding, tenant_key ON document_chunks),
-- so every float4 writer is covered without being edited and the one provider call of today stays the only one. Every row with a float4
-- value is copied, not only current and ready rows (D-23): approval, retry and deferred publish make earlier rows current without
-- touching embedding. A NULL value (the D-58 demotion, a soft delete) removes the copy row; an identical value changes nothing (both
-- values are NOT NULL, so the distinct check is pgvector's <> named by schema under the empty search_path); a tenant
-- key change moves the copy row or removes it when the new tenant is not enabled. No index is added to document_chunks and the trigger
-- names neither is_current nor status, so the 1033 publish flip stays a HOT update.
-- Adds public.rag_halfvec_state, the write-side switch per tenant (converting | ready | disabled): with no row nothing is written (off
-- equals today). Written only by rag_halfvec_enable and rag_halfvec_disable here (and rag_halfvec_mark_ready of a later plan of the
-- phase); rag_halfvec_status reads it with the copy index's validity.
-- Security: RLS on with no policy on both tables, every privilege revoked from PUBLIC, anon and authenticated, service_role only. The
-- three state functions are SECURITY INVOKER with an empty search_path, assert the tenant key first and are granted to service_role
-- only. The two trigger functions (rag_chunk_halfvec_guard, rag_halfvec_copy_sync) are SECURITY DEFINER with an empty search_path,
-- because the writing role has no grant on the copy table, and are revoked from PUBLIC, anon and authenticated and granted to
-- service_role in this file (the 0901 pattern) and again in 0409, which locks an upgraded database that kept open grants. The guard rewrites tenant_key from the chunk on every insert and update of the copy table (the 0308 pattern).
-- Purge: copy rows go with their chunk by the foreign key cascade; rag_purge_store_inventory() is redefined from its newest body (1038)
-- with two rows, rag_chunk_halfvec (cascade) and rag_halfvec_state (exempt).
-- Re-run rule: after re-running the file that last defined rag_purge_store_inventory (1038), re-run this file; after re-running this file,
-- re-run 1050, 1057 and then 1058 (1057 redefines the inventory on this body with its paged-run rows; 1058 its page body). Rollback, once the read
-- switch is float4 on every deployment: DROP TRIGGER rag_chunk_halfvec_sync ON public.document_chunks; DROP TABLE
-- public.rag_chunk_halfvec, public.rag_halfvec_state; then re-run 1038.
-- Idempotent; one common file for both deployment modes; not folded into the setup files.

BEGIN;

DO $halfvec_store_precheck$
BEGIN
  IF pg_catalog.to_regtype('public.halfvec') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_row_tenant_key_guard()') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_purge_store_inventory()') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_attribute a
       WHERE a.attrelid = pg_catalog.to_regclass('public.document_chunks') AND a.attname = 'embedding' AND NOT a.attisdropped
     ) THEN
    RAISE EXCEPTION '1047: needs pgvector 0.7.0 or later in schema public (type halfvec), document_chunks.embedding, rag_assert_tenant_key, rag_row_tenant_key_guard and rag_purge_store_inventory (apply the earlier migrations first)'
      USING ERRCODE = '55000';
  END IF;
END
$halfvec_store_precheck$;

-- The copy table and its indexes. The table is new and empty when the indexes are first built, so the HNSW build is instant.
CREATE TABLE IF NOT EXISTS public.rag_chunk_halfvec (
  chunk_id uuid PRIMARY KEY REFERENCES public.document_chunks (id) ON DELETE CASCADE,
  tenant_key text NOT NULL,
  embedding public.halfvec(1536) NOT NULL
);

CREATE INDEX IF NOT EXISTS rag_chunk_halfvec_hnsw ON public.rag_chunk_halfvec
  USING hnsw (embedding public.halfvec_cosine_ops) WITH (m = 64, ef_construction = 200);
CREATE INDEX IF NOT EXISTS rag_chunk_halfvec_tenant_idx ON public.rag_chunk_halfvec (tenant_key, chunk_id);

ALTER TABLE public.rag_chunk_halfvec ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.rag_chunk_halfvec FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rag_chunk_halfvec TO service_role;

CREATE OR REPLACE FUNCTION public.rag_chunk_halfvec_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_tenant text;
BEGIN
  SELECT c.tenant_key INTO v_tenant FROM public.document_chunks c WHERE c.id = NEW.chunk_id;
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'rag_chunk_halfvec: chunk has no tenant_key' USING ERRCODE = '23502';
  END IF;
  NEW.tenant_key := v_tenant;
  RETURN NEW;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_chunk_halfvec_guard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunk_halfvec_guard() TO service_role;

DROP TRIGGER IF EXISTS rag_chunk_halfvec_guard ON public.rag_chunk_halfvec;
CREATE TRIGGER rag_chunk_halfvec_guard
  BEFORE INSERT OR UPDATE ON public.rag_chunk_halfvec
  FOR EACH ROW EXECUTE FUNCTION public.rag_chunk_halfvec_guard();

-- The per-tenant state: the write-side switch.
CREATE TABLE IF NOT EXISTS public.rag_halfvec_state (
  tenant_key text PRIMARY KEY,
  status text NOT NULL,
  enabled_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  converted_at timestamptz,
  ready_at timestamptz,
  disabled_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT rag_halfvec_state_status_check CHECK (status IN ('converting', 'ready', 'disabled'))
);

ALTER TABLE public.rag_halfvec_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.rag_halfvec_state FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rag_halfvec_state TO service_role;

DROP TRIGGER IF EXISTS rag_halfvec_state_tenant_key_guard ON public.rag_halfvec_state;
CREATE TRIGGER rag_halfvec_state_tenant_key_guard
  BEFORE INSERT OR UPDATE OF tenant_key ON public.rag_halfvec_state
  FOR EACH ROW EXECUTE FUNCTION public.rag_row_tenant_key_guard();

-- The sync trigger: keeps the copy equal to the cast of the float4 value for enabled tenants (converting or ready).
CREATE OR REPLACE FUNCTION public.rag_halfvec_copy_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_status text;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.tenant_key IS DISTINCT FROM NEW.tenant_key THEN
    DELETE FROM public.rag_chunk_halfvec h WHERE h.chunk_id = NEW.id;
  END IF;

  SELECT s.status INTO v_status FROM public.rag_halfvec_state s WHERE s.tenant_key = NEW.tenant_key;
  IF v_status IS NULL OR v_status NOT IN ('converting', 'ready') THEN
    RETURN NULL;
  END IF;

  IF NEW.embedding IS NULL THEN
    DELETE FROM public.rag_chunk_halfvec h WHERE h.chunk_id = NEW.id;
    RETURN NULL;
  END IF;

  INSERT INTO public.rag_chunk_halfvec AS h (chunk_id, tenant_key, embedding)
  VALUES (NEW.id, NEW.tenant_key, NEW.embedding::public.halfvec(1536))
  ON CONFLICT (chunk_id) DO UPDATE SET embedding = EXCLUDED.embedding, tenant_key = EXCLUDED.tenant_key
  WHERE h.embedding OPERATOR(public.<>) EXCLUDED.embedding OR h.tenant_key IS DISTINCT FROM EXCLUDED.tenant_key;
  RETURN NULL;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_halfvec_copy_sync() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_copy_sync() TO service_role;

DROP TRIGGER IF EXISTS rag_chunk_halfvec_sync ON public.document_chunks;
CREATE TRIGGER rag_chunk_halfvec_sync
  AFTER INSERT OR UPDATE OF embedding, tenant_key ON public.document_chunks
  FOR EACH ROW EXECUTE FUNCTION public.rag_halfvec_copy_sync();

-- State functions (service_role only).
CREATE OR REPLACE FUNCTION public.rag_halfvec_enable(p_tenant_key text)
RETURNS TABLE (status text, enabled_at timestamptz)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
#variable_conflict use_column
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  INSERT INTO public.rag_halfvec_state AS s (tenant_key, status, enabled_at, updated_at)
  VALUES (p_tenant_key, 'converting', pg_catalog.now(), pg_catalog.now())
  ON CONFLICT (tenant_key) DO UPDATE SET
    status = 'converting',
    enabled_at = pg_catalog.now(),
    converted_at = NULL,
    ready_at = NULL,
    updated_at = pg_catalog.now()
  WHERE s.status = 'disabled';
  RETURN QUERY SELECT s.status, s.enabled_at FROM public.rag_halfvec_state s WHERE s.tenant_key = p_tenant_key;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_halfvec_enable(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_enable(text) TO service_role;

CREATE OR REPLACE FUNCTION public.rag_halfvec_disable(p_tenant_key text)
RETURNS TABLE (status text, disabled_at timestamptz)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
#variable_conflict use_column
DECLARE
  v_status text;
  v_at timestamptz;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  UPDATE public.rag_halfvec_state s
     SET status = 'disabled', disabled_at = pg_catalog.now(), updated_at = pg_catalog.now()
   WHERE s.tenant_key = p_tenant_key
  RETURNING s.status, s.disabled_at INTO v_status, v_at;
  IF v_status IS NULL THEN
    RETURN QUERY SELECT 'absent'::text, NULL::timestamptz;
    RETURN;
  END IF;
  RETURN QUERY SELECT v_status, v_at;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_halfvec_disable(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_disable(text) TO service_role;

CREATE OR REPLACE FUNCTION public.rag_halfvec_status(p_tenant_key text)
RETURNS TABLE (
  status text,
  enabled_at timestamptz,
  converted_at timestamptz,
  ready_at timestamptz,
  disabled_at timestamptz,
  index_valid boolean
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
#variable_conflict use_column
DECLARE
  v_valid boolean;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  SELECT COALESCE(bool_and(i.indisvalid AND i.indisready), false) INTO v_valid
    FROM pg_catalog.pg_index i
   WHERE i.indexrelid = pg_catalog.to_regclass('public.rag_chunk_halfvec_hnsw');
  RETURN QUERY
    SELECT COALESCE(s.status, 'absent'), s.enabled_at, s.converted_at, s.ready_at, s.disabled_at, v_valid
      FROM (SELECT 1) AS one
      LEFT JOIN public.rag_halfvec_state s ON s.tenant_key = p_tenant_key;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_halfvec_status(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_status(text) TO service_role;

-- rag_purge_store_inventory is copied whole from its newest body (1038) with only these additions: rag_chunk_halfvec (cascade) and
-- rag_halfvec_state (exempt). Security mode, volatility, empty search_path and grants (service_role only) are unchanged.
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
      ('rag_reference_aliases', '', 'exempt', 'tenant reference aliases (Phase 9), not per-document data; removed with the tenant by rag_reference_tenant_data_delete'),
      ('rag_chunk_halfvec', 'vectors', 'cascade', 'ON DELETE CASCADE from document_chunks (1047); the half-precision copy of a chunk''s float4 vector goes with its chunk'),
      ('rag_halfvec_state', '', 'exempt', 'per-tenant half-precision copy settings and status (1047); no document reference')
    ) AS v(relation, store_id, handling, reason)
   ORDER BY v.relation
$$;

REVOKE ALL ON FUNCTION public.rag_purge_store_inventory() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_purge_store_inventory() TO service_role;

COMMIT;
