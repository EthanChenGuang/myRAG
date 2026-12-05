-- 1027: chunking profile retire and purge (plan 09-01, CAP-13).
-- Adds the writer of the registry status 'retired' and an operator hold to public.chunking_profiles (four nullable columns: retired_at,
-- retired_by, hold_reason, held_at), the functions behind npm run rag:chunking -- usage | retire | hold | release | purge, and one partial
-- index on public.rag_dup_clusters (representative_chunk_id), whose SET NULL foreign key had no index.
-- Retire is deployment-wide (the registry has no tenant column); every function that takes p_tenant_key calls rag_assert_tenant_key as its
-- first statement, so a malformed key or a key of the other deployment mode raises 22023 and deletes nothing.
-- Security: every function is SECURITY INVOKER with an empty search_path, revoked from PUBLIC, anon and authenticated and granted to
-- service_role. No dynamic SQL. No table, no trigger, no index on document_chunks, and no existing function changes.
-- Nothing calls these functions except the operator CLI: with the file applied and no command run, behaviour equals today.
-- Both deployment modes (one common file), not folded into the setup files, idempotent; it redefines nothing, so it needs no re-run rule.

BEGIN;

DO $chunking_retire_purge_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_purge_hook_lexical_stats(text, uuid, uuid[])') IS NULL
     OR pg_catalog.to_regclass('public.chunking_profiles') IS NULL
     OR pg_catalog.to_regclass('public.chunking_build_runs') IS NULL
     OR pg_catalog.to_regclass('public.ingestion_jobs') IS NULL
     OR pg_catalog.to_regclass('public.rag_rollouts') IS NULL
     OR pg_catalog.to_regclass('public.rag_rebuild_runs') IS NULL
     OR pg_catalog.to_regclass('public.rag_rebuild_items') IS NULL
     OR pg_catalog.to_regclass('public.rag_rebuild_saved_vectors') IS NULL
     OR pg_catalog.to_regclass('public.rag_table_rows') IS NULL
     OR pg_catalog.to_regclass('public.rag_dup_clusters') IS NULL
     OR pg_catalog.to_regclass('public.rag_supersession_links') IS NULL
     OR pg_catalog.to_regclass('public.rag_supersession_candidates') IS NULL
     OR pg_catalog.to_regclass('public.rag_vector_sync_targets') IS NULL
     OR pg_catalog.to_regclass('public.rag_lexical_stats_state') IS NULL
     OR pg_catalog.to_regclass('public.rag_scope_centroids') IS NULL THEN
    RAISE EXCEPTION '1027: apply the migrations up to 1026 first' USING ERRCODE = '55000';
  END IF;
END
$chunking_retire_purge_precheck$;

ALTER TABLE public.chunking_profiles ADD COLUMN IF NOT EXISTS retired_at timestamptz;
ALTER TABLE public.chunking_profiles ADD COLUMN IF NOT EXISTS retired_by text;
ALTER TABLE public.chunking_profiles ADD COLUMN IF NOT EXISTS hold_reason text;
ALTER TABLE public.chunking_profiles ADD COLUMN IF NOT EXISTS held_at timestamptz;

-- The SET NULL foreign key from rag_dup_clusters.representative_chunk_id had no index, so every deleted chunk scanned the table.
CREATE INDEX IF NOT EXISTS rag_dup_clusters_representative_chunk_idx
  ON public.rag_dup_clusters (representative_chunk_id)
  WHERE representative_chunk_id IS NOT NULL;

-- The retire report and the gate: blockers in a fixed order (legacy, active, rollout_active, rebuild_open, held) and warnings that never
-- refuse. Raises chunking_retire_refused:unknown_profile or :ambiguous_profile (55000) when the doc type cannot be resolved.
CREATE OR REPLACE FUNCTION public.rag_chunking_retire_check(p_profile_id text, p_doc_type text DEFAULT NULL)
RETURNS TABLE (
  profile_id text,
  doc_type text,
  status text,
  blockers text[],
  warnings text[],
  running_build_runs integer,
  decision text,
  held boolean,
  retired_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_doc_type text;
  v_count integer;
  v_row public.chunking_profiles%ROWTYPE;
  v_blockers text[] := ARRAY[]::text[];
  v_warnings text[] := ARRAY[]::text[];
  v_running integer;
  v_decision text;
BEGIN
  IF p_profile_id IS NULL THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;
  IF p_doc_type IS NOT NULL THEN
    v_doc_type := p_doc_type;
  ELSE
    SELECT pg_catalog.count(*)::integer, pg_catalog.min(cp.doc_type) INTO v_count, v_doc_type
      FROM public.chunking_profiles cp WHERE cp.id = p_profile_id;
    IF v_count = 0 THEN
      RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
    END IF;
    IF v_count > 1 THEN
      RAISE EXCEPTION 'chunking_retire_refused:ambiguous_profile (the id exists for % doc types; name the doc type)', v_count USING ERRCODE = '55000';
    END IF;
  END IF;

  SELECT * INTO v_row FROM public.chunking_profiles cp WHERE cp.id = p_profile_id AND cp.doc_type = v_doc_type;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;

  IF v_row.id = 'legacy' THEN
    v_blockers := v_blockers || 'legacy'::text;
  END IF;
  IF v_row.status = 'active' THEN
    v_blockers := v_blockers || 'active'::text;
  END IF;
  IF EXISTS (
    SELECT 1
      FROM public.rag_rollouts r
     WHERE r.kind = 'chunking_profile'
       AND r.state = 'active'
       AND EXISTS (
         SELECT 1
           FROM pg_catalog.jsonb_array_elements_text(
                  (CASE WHEN pg_catalog.jsonb_typeof(r.candidate_ref -> 'chunking_profile_ids') = 'array'
                        THEN r.candidate_ref -> 'chunking_profile_ids' ELSE '[]'::jsonb END)
                  || (CASE WHEN pg_catalog.jsonb_typeof(r.incumbent_ref -> 'chunking_profile_ids') = 'array'
                           THEN r.incumbent_ref -> 'chunking_profile_ids' ELSE '[]'::jsonb END)) AS e(entry)
          WHERE e.entry = v_row.id OR e.entry = v_doc_type || ':' || v_row.id)
  ) THEN
    v_blockers := v_blockers || 'rollout_active'::text;
  END IF;
  IF EXISTS (
    SELECT 1
      FROM public.rag_rebuild_runs r
     WHERE r.mechanism = 'rechunk'
       AND r.state IN ('running', 'complete', 'incomplete')
       AND r.plan -> 'profiles' @> pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id', v_row.id, 'doc_type', v_doc_type))
  ) THEN
    v_blockers := v_blockers || 'rebuild_open'::text;
  END IF;
  IF v_row.hold_reason IS NOT NULL THEN
    v_blockers := v_blockers || 'held'::text;
  END IF;

  SELECT pg_catalog.count(*)::integer INTO v_running
    FROM public.chunking_build_runs r
   WHERE r.profile_id = v_row.id AND r.doc_type = v_doc_type AND r.status = 'running';

  v_decision := CASE
    WHEN v_row.eval_evidence IS NULL OR pg_catalog.jsonb_typeof(v_row.eval_evidence) <> 'object' THEN 'none'
    WHEN (v_row.eval_evidence -> 'gate_passed') = 'true'::jsonb THEN 'passed'
    ELSE 'failed'
  END;

  IF EXISTS (
    SELECT 1 FROM public.chunking_profiles cp
     WHERE cp.doc_type = v_doc_type AND cp.status = 'active' AND cp.previous_active_id = v_row.id
  ) THEN
    v_warnings := v_warnings || 'previous_of_active'::text;
  END IF;
  IF v_decision = 'passed' THEN
    v_warnings := v_warnings || 'decision_passed'::text;
  END IF;
  IF v_running > 0 THEN
    v_warnings := v_warnings || 'build_runs_running'::text;
  END IF;

  RETURN QUERY SELECT v_row.id, v_doc_type, v_row.status, v_blockers, v_warnings, v_running, v_decision,
    (v_row.hold_reason IS NOT NULL), v_row.retired_at;
END
$$;

-- Sets the registry status 'retired' under the activation lock. An already retired row is a no-op (changed = false). Deletes no row.
CREATE OR REPLACE FUNCTION public.rag_retire_chunking_profile(p_profile_id text, p_actor text, p_doc_type text DEFAULT NULL)
RETURNS TABLE (retired_profile text, doc_type text, changed boolean, build_runs_cancelled integer)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_actor text;
  v_doc_type text;
  v_count integer;
  v_status text;
  v_check record;
  v_cancelled integer;
BEGIN
  IF p_actor IS NOT NULL AND p_actor !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'invalid_actor: the actor must be a uuid' USING ERRCODE = '22023';
  END IF;
  v_actor := COALESCE(p_actor, 'cli');

  IF p_profile_id IS NULL THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;
  IF p_doc_type IS NOT NULL THEN
    v_doc_type := p_doc_type;
  ELSE
    SELECT pg_catalog.count(*)::integer, pg_catalog.min(cp.doc_type) INTO v_count, v_doc_type
      FROM public.chunking_profiles cp WHERE cp.id = p_profile_id;
    IF v_count = 0 THEN
      RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
    END IF;
    IF v_count > 1 THEN
      RAISE EXCEPTION 'chunking_retire_refused:ambiguous_profile (the id exists for % doc types; name the doc type)', v_count USING ERRCODE = '55000';
    END IF;
  END IF;

  PERFORM 1 FROM public.chunking_profiles cp WHERE cp.doc_type = v_doc_type ORDER BY cp.id FOR UPDATE;

  SELECT cp.status INTO v_status FROM public.chunking_profiles cp WHERE cp.id = p_profile_id AND cp.doc_type = v_doc_type;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;
  IF v_status = 'retired' THEN
    RETURN QUERY SELECT p_profile_id, v_doc_type, false, 0;
    RETURN;
  END IF;

  SELECT * INTO v_check FROM public.rag_chunking_retire_check(p_profile_id, v_doc_type);
  IF pg_catalog.cardinality(v_check.blockers) > 0 THEN
    RAISE EXCEPTION 'chunking_retire_refused:% (blockers %, running build runs %)',
      v_check.blockers[1], pg_catalog.cardinality(v_check.blockers), v_check.running_build_runs
      USING ERRCODE = '55000';
  END IF;

  UPDATE public.chunking_profiles cp
     SET status = 'retired', retired_at = pg_catalog.now(), retired_by = v_actor
   WHERE cp.id = p_profile_id AND cp.doc_type = v_doc_type;

  WITH cancelled AS (
    UPDATE public.chunking_build_runs r
       SET status = 'cancelled', updated_at = pg_catalog.now()
     WHERE r.profile_id = p_profile_id AND r.doc_type = v_doc_type AND r.status = 'running'
    RETURNING 1
  )
  SELECT pg_catalog.count(*)::integer INTO v_cancelled FROM cancelled;

  RETURN QUERY SELECT p_profile_id, v_doc_type, true, v_cancelled;
END
$$;

-- The operator hold that protects a profile a comparison arm still reads. A NULL reason releases it. The reason is stored, never returned.
CREATE OR REPLACE FUNCTION public.rag_chunking_set_hold(p_profile_id text, p_doc_type text, p_reason text)
RETURNS TABLE (profile_id text, doc_type text, held boolean, held_at timestamptz, changed boolean)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_doc_type text;
  v_count integer;
  v_row public.chunking_profiles%ROWTYPE;
  v_reason text;
  v_at timestamptz;
BEGIN
  IF p_reason IS NOT NULL THEN
    v_reason := pg_catalog.btrim(p_reason);
    IF pg_catalog.length(v_reason) < 1 OR pg_catalog.length(v_reason) > 200 OR v_reason ~ '[[:cntrl:]]' THEN
      RAISE EXCEPTION 'invalid_hold_reason: 1 to 200 characters, no control character' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF p_profile_id IS NULL THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;
  IF p_doc_type IS NOT NULL THEN
    v_doc_type := p_doc_type;
  ELSE
    SELECT pg_catalog.count(*)::integer, pg_catalog.min(cp.doc_type) INTO v_count, v_doc_type
      FROM public.chunking_profiles cp WHERE cp.id = p_profile_id;
    IF v_count = 0 THEN
      RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
    END IF;
    IF v_count > 1 THEN
      RAISE EXCEPTION 'chunking_retire_refused:ambiguous_profile (the id exists for % doc types; name the doc type)', v_count USING ERRCODE = '55000';
    END IF;
  END IF;

  PERFORM 1 FROM public.chunking_profiles cp WHERE cp.doc_type = v_doc_type ORDER BY cp.id FOR UPDATE;

  SELECT * INTO v_row FROM public.chunking_profiles cp WHERE cp.id = p_profile_id AND cp.doc_type = v_doc_type;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chunking_retire_refused:unknown_profile' USING ERRCODE = '55000';
  END IF;
  IF v_row.id = 'legacy' THEN
    RAISE EXCEPTION 'chunking_retire_refused:legacy' USING ERRCODE = '55000';
  END IF;
  IF v_row.status = 'retired' THEN
    RAISE EXCEPTION 'chunking_retire_refused:retired' USING ERRCODE = '55000';
  END IF;

  IF v_reason IS NULL THEN
    IF v_row.hold_reason IS NULL THEN
      RETURN QUERY SELECT v_row.id, v_doc_type, false, NULL::timestamptz, false;
      RETURN;
    END IF;
    UPDATE public.chunking_profiles cp SET hold_reason = NULL, held_at = NULL WHERE cp.id = v_row.id AND cp.doc_type = v_doc_type;
    RETURN QUERY SELECT v_row.id, v_doc_type, false, NULL::timestamptz, true;
    RETURN;
  END IF;

  IF v_row.hold_reason IS NOT DISTINCT FROM v_reason THEN
    RETURN QUERY SELECT v_row.id, v_doc_type, true, v_row.held_at, false;
    RETURN;
  END IF;
  v_at := pg_catalog.now();
  UPDATE public.chunking_profiles cp SET hold_reason = v_reason, held_at = v_at WHERE cp.id = v_row.id AND cp.doc_type = v_doc_type;
  RETURN QUERY SELECT v_row.id, v_doc_type, true, v_at, true;
END
$$;


-- The class of a version as the usage report and the stale purge both read it: current, or the first match of failed, deleted, held,
-- in_flight, superseded, other. Reads no table.
CREATE OR REPLACE FUNCTION public.rag_chunking_version_class(p_status text, p_is_current boolean, p_superseded_by uuid, p_metadata jsonb)
RETURNS text
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_is_current THEN 'current'
    WHEN p_status = 'failed' THEN 'failed'
    WHEN p_status = 'deleted' THEN 'deleted'
    WHEN p_status IN ('pending_review', 'quarantined') OR COALESCE(p_metadata ? 'publish_hold', false) THEN 'held'
    WHEN p_status = 'processing' THEN 'in_flight'
    WHEN p_status = 'ready' AND p_superseded_by IS NOT NULL THEN 'superseded'
    ELSE 'other'
  END
$$;

-- The tenant keys that have a document row, after a strict cursor, in key order. It lists keys, so it takes none; service role only, as
-- rag_chunking_coverage is.
CREATE OR REPLACE FUNCTION public.rag_chunking_tenants(p_after text DEFAULT NULL, p_limit integer DEFAULT 200)
RETURNS TABLE (tenant_key text)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_after text := COALESCE(p_after, '');
BEGIN
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
    RAISE EXCEPTION 'invalid_limit: 1 to 1000' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
    SELECT DISTINCT d.tenant_key
      FROM public.documents d
     WHERE d.tenant_key > v_after
     ORDER BY d.tenant_key
     LIMIT p_limit;
END
$$;

-- One page of the usage report of one tenant: the next p_limit documents after a strict cursor, grouped by (profile, doc type, version
-- class). The doc type of a chunk is its own, or its document's when its own is NULL; parents take their document's doc type. One more
-- entry per class with a NULL profile id carries the distinct documents of that class that have a chunk or a parent. Counts only.
CREATE OR REPLACE FUNCTION public.rag_chunking_usage_page(p_tenant_key text, p_after uuid, p_limit integer)
RETURNS TABLE (documents integer, groups jsonb, next_after uuid, has_more boolean)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_after uuid := COALESCE(p_after, '00000000-0000-0000-0000-000000000000'::uuid);
  v_docs uuid[];
  v_last uuid;
  v_groups jsonb;
  v_more boolean;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 500 THEN
    RAISE EXCEPTION 'invalid_limit: 1 to 500' USING ERRCODE = '22023';
  END IF;

  SELECT pg_catalog.array_agg(x.id ORDER BY x.id) INTO v_docs
    FROM (SELECT d.id FROM public.documents d
           WHERE d.tenant_key = p_tenant_key AND d.id > v_after
           ORDER BY d.id LIMIT p_limit) x;
  v_docs := COALESCE(v_docs, ARRAY[]::uuid[]);
  v_last := v_docs[pg_catalog.cardinality(v_docs)];

  WITH page AS (
    SELECT d.id, d.doc_type, d.created_at,
           public.rag_chunking_version_class(d.status, d.is_current, d.superseded_by, d.metadata) AS cls
      FROM public.documents d
     WHERE d.tenant_key = p_tenant_key AND d.id = ANY (v_docs)
  ),
  ch AS (
    SELECT c.chunking_profile_id AS profile_id, COALESCE(c.doc_type, p.doc_type) AS doc_type, p.cls, p.id AS document_id,
           p.created_at, c.id AS chunk_id, (c.embedding IS NOT NULL) AS has_vector
      FROM page p
      JOIN public.document_chunks c ON c.document_id = p.id AND c.tenant_key = p_tenant_key
  ),
  ch_agg AS (
    SELECT ch.profile_id, ch.doc_type, ch.cls,
           pg_catalog.count(DISTINCT ch.document_id)::bigint AS docs,
           pg_catalog.count(*)::bigint AS chunks,
           pg_catalog.count(*) FILTER (WHERE ch.has_vector)::bigint AS with_vector,
           (SELECT pg_catalog.count(*) FROM public.chunk_embeddings e
             WHERE e.chunk_id IN (SELECT c2.chunk_id FROM ch c2
                                   WHERE c2.profile_id = ch.profile_id AND c2.doc_type = ch.doc_type AND c2.cls = ch.cls))::bigint AS embeddings,
           pg_catalog.min(ch.created_at) AS oldest,
           pg_catalog.array_agg(DISTINCT ch.document_id) AS doc_ids
      FROM ch
     GROUP BY ch.profile_id, ch.doc_type, ch.cls
  ),
  par AS (
    SELECT dp.chunking_profile_id AS profile_id, p.doc_type, p.cls,
           pg_catalog.count(*)::bigint AS parents,
           pg_catalog.min(p.created_at) AS oldest,
           pg_catalog.array_agg(DISTINCT p.id) AS doc_ids
      FROM page p
      JOIN public.document_parents dp ON dp.document_id = p.id AND dp.tenant_key = p_tenant_key
     GROUP BY dp.chunking_profile_id, p.doc_type, p.cls
  ),
  merged AS (
    SELECT COALESCE(c.profile_id, r.profile_id) AS profile_id,
           COALESCE(c.doc_type, r.doc_type) AS doc_type,
           COALESCE(c.cls, r.cls) AS cls,
           (SELECT pg_catalog.count(DISTINCT u) FROM pg_catalog.unnest(COALESCE(c.doc_ids, ARRAY[]::uuid[]) || COALESCE(r.doc_ids, ARRAY[]::uuid[])) AS u)::bigint AS docs,
           COALESCE(c.chunks, 0) AS chunks,
           COALESCE(c.with_vector, 0) AS with_vector,
           COALESCE(c.embeddings, 0) AS embeddings,
           COALESCE(r.parents, 0) AS parents,
           LEAST(c.oldest, r.oldest) AS oldest
      FROM ch_agg c
      FULL JOIN par r ON r.profile_id = c.profile_id AND r.doc_type = c.doc_type AND r.cls = c.cls
  )
  SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'profile_id', m.profile_id, 'doc_type', m.doc_type, 'version_class', m.cls,
           'documents', m.docs, 'chunks', m.chunks, 'chunks_with_vector', m.with_vector,
           'chunk_embeddings', m.embeddings, 'parents', m.parents, 'oldest_created_at', m.oldest)
           ORDER BY m.profile_id, m.doc_type, m.cls), '[]'::jsonb)
         || COALESCE((
           SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                    'profile_id', NULL, 'doc_type', NULL, 'version_class', k.cls, 'documents', k.docs, 'oldest_created_at', k.oldest)
                    ORDER BY k.cls)
             FROM (SELECT p.cls, pg_catalog.count(*)::bigint AS docs, pg_catalog.min(p.created_at) AS oldest
                     FROM page p
                    WHERE EXISTS (SELECT 1 FROM public.document_chunks c WHERE c.document_id = p.id AND c.tenant_key = p_tenant_key)
                       OR EXISTS (SELECT 1 FROM public.document_parents dp WHERE dp.document_id = p.id AND dp.tenant_key = p_tenant_key)
                    GROUP BY p.cls) k), '[]'::jsonb)
    INTO v_groups
    FROM merged m;

  v_more := v_last IS NOT NULL AND EXISTS (SELECT 1 FROM public.documents d WHERE d.tenant_key = p_tenant_key AND d.id > v_last);
  RETURN QUERY SELECT pg_catalog.cardinality(v_docs), v_groups, v_last, v_more;
END
$$;

-- Storage facts for the usage report: the HNSW indexes on document_chunks and chunk_embeddings (named <table>.<index>), four table sizes, the database size, and
-- three counts (enabled sync targets, tenants with lexical statistics, duplicate clusters). Catalog reads and counts only.
CREATE OR REPLACE FUNCTION public.rag_chunking_storage()
RETURNS TABLE (name text, kind text, value bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT t.relname::text || '.' || i.relname::text, 'hnsw_index', pg_catalog.pg_relation_size(i.oid)
    FROM pg_catalog.pg_index x
    JOIN pg_catalog.pg_class i ON i.oid = x.indexrelid
    JOIN pg_catalog.pg_class t ON t.oid = x.indrelid
    JOIN pg_catalog.pg_am am ON am.oid = i.relam
   WHERE am.amname = 'hnsw'
     AND x.indrelid IN ('public.document_chunks'::regclass, 'public.chunk_embeddings'::regclass)
  UNION ALL
  SELECT t.name, 'table', pg_catalog.pg_table_size(('public.' || t.name)::regclass)
    FROM (VALUES ('document_chunks'), ('document_parents'), ('chunk_embeddings'), ('rag_table_rows')) AS t(name)
  UNION ALL
  SELECT 'database', 'database', pg_catalog.pg_database_size(pg_catalog.current_database())
  UNION ALL
  SELECT 'sync_targets_enabled', 'sync_targets_enabled', (SELECT pg_catalog.count(*) FROM public.rag_vector_sync_targets t WHERE t.enabled)
  UNION ALL
  SELECT 'lexical_stats_tenants', 'lexical_stats_tenants', (SELECT pg_catalog.count(*) FROM public.rag_lexical_stats_state s)
  UNION ALL
  SELECT 'dup_clusters', 'dup_clusters', (SELECT pg_catalog.count(*) FROM public.rag_dup_clusters c)
$$;

-- One bounded batch of a purge for one tenant. p_apply = false counts, p_apply = true deletes the same id sets, so the dry counts equal the
-- deleted counts when nothing else writes. Stale scope: every chunk, parent, table row and saved rebuild vector of not-current versions
-- of the asked classes (failed, superseded); a failed version whose ingestion job can still be retried is never in scope and is counted
-- as excluded; a superseded version that a supersession link or pending candidate names, or that a rebuild
-- run not rolled back lists, is never in scope and is counted as excluded; superseded is refused while a rebuild_run rollout is active;
-- the documents row stays. Profile scope: every chunk of a retired profile (current and not-current versions), its parents
-- that no remaining chunk references, its table rows for documents that keep no chunk of it, and the saved rebuild vectors of the deleted
-- chunks. The six chunk-keyed stores go by cascade; the delete triggers handle the outbox, duplicate clusters, lexical statistics and scope
-- centroids. No purge hook is called. scope_centroids is the tenant's centroid row count before this call's deletes (report line only).
-- One call is one transaction; at the statement timeout it is rolled back whole (57014) and earlier calls stay done.
CREATE OR REPLACE FUNCTION public.rag_chunking_purge_batch(
  p_tenant_key text,
  p_scope text,
  p_profile_id text,
  p_doc_type text,
  p_classes text[],
  p_after uuid,
  p_limit integer,
  p_apply boolean
)
RETURNS TABLE (
  documents integer,
  chunks bigint,
  chunks_with_vector bigint,
  chunk_embeddings bigint,
  parents bigint,
  table_rows bigint,
  saved_vectors bigint,
  scope_centroids bigint,
  by_class jsonb,
  next_after uuid,
  has_more boolean
)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '120s'
AS $$
#variable_conflict use_column
DECLARE
  v_after uuid := COALESCE(p_after, '00000000-0000-0000-0000-000000000000'::uuid);
  v_status text;
  v_docs uuid[];
  v_chunks uuid[];
  v_parents uuid[];
  v_table_docs uuid[];
  v_last uuid;
  v_centroids bigint;
  v_chunk_count bigint;
  v_vector_count bigint;
  v_embedding_count bigint;
  v_table_count bigint;
  v_saved_count bigint;
  v_by_class jsonb;
  v_more boolean;
  v_excluded bigint;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_scope IS NULL OR p_scope NOT IN ('profile', 'stale') THEN
    RAISE EXCEPTION 'invalid_scope: profile or stale' USING ERRCODE = '22023';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 200 THEN
    RAISE EXCEPTION 'invalid_limit: 1 to 200' USING ERRCODE = '22023';
  END IF;
  IF p_apply IS NULL THEN
    RAISE EXCEPTION 'invalid_apply: true or false' USING ERRCODE = '22023';
  END IF;

  IF p_scope = 'stale' THEN
    IF p_profile_id IS NOT NULL OR p_doc_type IS NOT NULL THEN
      RAISE EXCEPTION 'invalid_scope: stale scope takes no profile id and no doc type' USING ERRCODE = '22023';
    END IF;
    IF p_classes IS NULL OR pg_catalog.cardinality(p_classes) = 0
       OR EXISTS (SELECT 1 FROM pg_catalog.unnest(p_classes) AS k(cls) WHERE k.cls IS NULL OR k.cls NOT IN ('failed', 'superseded')) THEN
      RAISE EXCEPTION 'invalid_class: classes are a non-empty subset of failed and superseded' USING ERRCODE = '22023';
    END IF;
    IF 'superseded' = ANY (p_classes) AND EXISTS (
      SELECT 1 FROM public.rag_rollouts r WHERE r.kind = 'rebuild_run' AND r.state = 'active'
    ) THEN
      RAISE EXCEPTION 'chunking_purge_refused:rollout_active (a rebuild_run rollout is active)' USING ERRCODE = '55000';
    END IF;
  ELSE
    IF p_profile_id IS NULL OR p_doc_type IS NULL OR p_classes IS NOT NULL THEN
      RAISE EXCEPTION 'invalid_scope: profile scope takes a profile id and a doc type and no classes' USING ERRCODE = '22023';
    END IF;
    IF p_profile_id = 'legacy' THEN
      RAISE EXCEPTION 'chunking_purge_refused:legacy' USING ERRCODE = '55000';
    END IF;
    SELECT cp.status INTO v_status FROM public.chunking_profiles cp WHERE cp.id = p_profile_id AND cp.doc_type = p_doc_type;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'chunking_purge_refused:unknown_profile' USING ERRCODE = '55000';
    END IF;
    IF v_status <> 'retired' THEN
      RAISE EXCEPTION 'chunking_purge_refused:not_retired (status %)', v_status USING ERRCODE = '55000';
    END IF;
  END IF;

  SELECT pg_catalog.count(*) INTO v_centroids FROM public.rag_scope_centroids sc WHERE sc.tenant_key = p_tenant_key;

  IF p_apply THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('rag_chunking_purge:' || p_tenant_key, 0));
  END IF;

  IF p_scope = 'stale' THEN
    -- A not-current version of the tenant whose class is asked, that is not protected, and that still has a chunk, a parent or a table row.
    -- Protected (counted as excluded): a version of a lineage a supersession link retires or names, a version a pending supersession
    -- candidate names, a version in rag_rebuild_items of a run that is not rolled back; a failed version whose ingestion job can still be
    -- retried (job failed or needs_review, not deleted): rag_retry_ingestion_job (1028, 1030) resumes that version from its job cursor,
    -- which can be past the write stage, so a purged version would publish without chunks.
    SELECT pg_catalog.array_agg(x.id ORDER BY x.id) INTO v_docs
      FROM (
        SELECT d.id
          FROM public.documents d
         WHERE d.tenant_key = p_tenant_key
           AND d.id > v_after
           AND NOT d.is_current
           AND public.rag_chunking_version_class(d.status, d.is_current, d.superseded_by, d.metadata) = ANY (p_classes)
           AND NOT (
             public.rag_chunking_version_class(d.status, d.is_current, d.superseded_by, d.metadata) = 'superseded'
             AND (
               EXISTS (SELECT 1 FROM public.rag_supersession_links l
                        WHERE l.tenant_key = p_tenant_key
                          AND (l.older_lineage_id = d.lineage_id OR l.older_document_id = d.id OR l.newer_document_id = d.id))
               OR EXISTS (SELECT 1 FROM public.rag_supersession_candidates sc
                           WHERE sc.tenant_key = p_tenant_key AND sc.status = 'pending'
                             AND (sc.document_id = d.id OR sc.candidate_document_id = d.id))
               OR EXISTS (SELECT 1 FROM public.rag_rebuild_items ri JOIN public.rag_rebuild_runs rr ON rr.id = ri.run_id
                           WHERE ri.tenant_key = p_tenant_key AND rr.state <> 'rolled_back'
                             AND (ri.document_id = d.id OR ri.new_document_id = d.id))))
           AND NOT (
             public.rag_chunking_version_class(d.status, d.is_current, d.superseded_by, d.metadata) = 'failed'
             AND EXISTS (SELECT 1 FROM public.ingestion_jobs j
                          WHERE j.tenant_key = p_tenant_key AND j.document_id = d.id AND j.deleted_at IS NULL
                            AND j.status IN ('failed', 'needs_review')))
           AND (EXISTS (SELECT 1 FROM public.document_chunks c WHERE c.document_id = d.id AND c.tenant_key = p_tenant_key)
             OR EXISTS (SELECT 1 FROM public.document_parents dp WHERE dp.document_id = d.id AND dp.tenant_key = p_tenant_key)
             OR EXISTS (SELECT 1 FROM public.rag_table_rows t WHERE t.document_id = d.id AND t.tenant_key = p_tenant_key))
         ORDER BY d.id
         LIMIT p_limit + 1) x;
    v_docs := COALESCE(v_docs, ARRAY[]::uuid[]);
    v_more := pg_catalog.cardinality(v_docs) > p_limit;
    v_docs := v_docs[1:p_limit];
    v_last := v_docs[pg_catalog.cardinality(v_docs)];

    SELECT COALESCE(pg_catalog.array_agg(c.id), ARRAY[]::uuid[]) INTO v_chunks
      FROM public.document_chunks c WHERE c.tenant_key = p_tenant_key AND c.document_id = ANY (v_docs);
    SELECT COALESCE(pg_catalog.array_agg(dp.id), ARRAY[]::uuid[]) INTO v_parents
      FROM public.document_parents dp WHERE dp.tenant_key = p_tenant_key AND dp.document_id = ANY (v_docs);
    v_table_docs := v_docs;
  ELSE
    SELECT pg_catalog.array_agg(x.id ORDER BY x.id) INTO v_docs
      FROM (
        SELECT d.id
          FROM public.documents d
         WHERE d.tenant_key = p_tenant_key
           AND d.id > v_after
           AND (
             EXISTS (
               SELECT 1 FROM public.document_chunks c
                WHERE c.document_id = d.id AND c.tenant_key = p_tenant_key
                  AND c.chunking_profile_id = p_profile_id AND c.chunking_profile_id <> 'legacy'
                  AND COALESCE(c.doc_type, d.doc_type) = p_doc_type)
             OR (d.doc_type = p_doc_type AND EXISTS (
               SELECT 1 FROM public.document_parents dp
                WHERE dp.document_id = d.id AND dp.tenant_key = p_tenant_key AND dp.chunking_profile_id = p_profile_id
                  AND NOT EXISTS (
                    SELECT 1 FROM public.document_chunks c
                     WHERE c.parent_id = dp.id
                       AND NOT (c.chunking_profile_id = p_profile_id AND COALESCE(c.doc_type, d.doc_type) = p_doc_type))))
           )
         ORDER BY d.id
         LIMIT p_limit + 1) x;
    v_docs := COALESCE(v_docs, ARRAY[]::uuid[]);
    v_more := pg_catalog.cardinality(v_docs) > p_limit;
    v_docs := v_docs[1:p_limit];
    v_last := v_docs[pg_catalog.cardinality(v_docs)];

    SELECT COALESCE(pg_catalog.array_agg(c.id), ARRAY[]::uuid[]) INTO v_chunks
      FROM public.document_chunks c
      JOIN public.documents d ON d.id = c.document_id
     WHERE c.tenant_key = p_tenant_key
       AND c.document_id = ANY (v_docs)
       AND c.chunking_profile_id = p_profile_id
       AND c.chunking_profile_id <> 'legacy'
       AND COALESCE(c.doc_type, d.doc_type) = p_doc_type;

    SELECT COALESCE(pg_catalog.array_agg(dp.id), ARRAY[]::uuid[]) INTO v_parents
      FROM public.document_parents dp
      JOIN public.documents d ON d.id = dp.document_id
     WHERE dp.tenant_key = p_tenant_key
       AND dp.document_id = ANY (v_docs)
       AND dp.chunking_profile_id = p_profile_id
       AND NOT EXISTS (SELECT 1 FROM public.document_chunks c WHERE c.parent_id = dp.id AND NOT (c.id = ANY (v_chunks)))
       AND (EXISTS (SELECT 1 FROM public.document_chunks c WHERE c.parent_id = dp.id) OR d.doc_type = p_doc_type);

    SELECT COALESCE(pg_catalog.array_agg(u.id), ARRAY[]::uuid[]) INTO v_table_docs
      FROM pg_catalog.unnest(v_docs) AS u(id)
     WHERE NOT EXISTS (
       SELECT 1 FROM public.document_chunks c
        WHERE c.document_id = u.id AND c.tenant_key = p_tenant_key
          AND c.chunking_profile_id = p_profile_id AND NOT (c.id = ANY (v_chunks)));
  END IF;

  SELECT pg_catalog.count(*), pg_catalog.count(*) FILTER (WHERE c.embedding IS NOT NULL)
    INTO v_chunk_count, v_vector_count
    FROM public.document_chunks c WHERE c.tenant_key = p_tenant_key AND c.id = ANY (v_chunks);
  SELECT pg_catalog.count(*) INTO v_embedding_count FROM public.chunk_embeddings e WHERE e.chunk_id = ANY (v_chunks);
  SELECT pg_catalog.count(*) INTO v_table_count
    FROM public.rag_table_rows t
   WHERE t.tenant_key = p_tenant_key AND t.document_id = ANY (v_table_docs)
     AND (p_scope = 'stale' OR t.chunking_profile_id = p_profile_id);
  SELECT pg_catalog.count(*) INTO v_saved_count
    FROM public.rag_rebuild_saved_vectors s
   WHERE s.tenant_key = p_tenant_key AND s.document_id = ANY (v_docs) AND (p_scope = 'stale' OR s.chunk_id = ANY (v_chunks));

  SELECT COALESCE(pg_catalog.jsonb_object_agg(k.cls, pg_catalog.jsonb_build_object(
           'documents', k.docs, 'chunks', k.chunks, 'chunks_with_vector', k.with_vector, 'parents', k.parents)), '{}'::jsonb)
    INTO v_by_class
    FROM (
      SELECT public.rag_chunking_version_class(d.status, d.is_current, d.superseded_by, d.metadata) AS cls,
             pg_catalog.count(DISTINCT d.id) AS docs,
             (SELECT pg_catalog.count(*) FROM public.document_chunks c
               WHERE c.id = ANY (v_chunks) AND c.document_id = ANY (pg_catalog.array_agg(d.id))) AS chunks,
             (SELECT pg_catalog.count(*) FROM public.document_chunks c
               WHERE c.id = ANY (v_chunks) AND c.embedding IS NOT NULL AND c.document_id = ANY (pg_catalog.array_agg(d.id))) AS with_vector,
             (SELECT pg_catalog.count(*) FROM public.document_parents dp
               WHERE dp.id = ANY (v_parents) AND dp.document_id = ANY (pg_catalog.array_agg(d.id))) AS parents
        FROM public.documents d
       WHERE d.id = ANY (v_docs)
       GROUP BY 1
    ) k;

  IF p_scope = 'stale' AND 'superseded' = ANY (p_classes) THEN
    SELECT pg_catalog.count(*) INTO v_excluded
      FROM public.documents d
     WHERE d.tenant_key = p_tenant_key
       AND d.id > v_after
       AND (NOT v_more OR d.id <= v_last)
       AND NOT d.is_current
       AND public.rag_chunking_version_class(d.status, d.is_current, d.superseded_by, d.metadata) = 'superseded'
       AND (
         EXISTS (SELECT 1 FROM public.rag_supersession_links l
                  WHERE l.tenant_key = p_tenant_key
                    AND (l.older_lineage_id = d.lineage_id OR l.older_document_id = d.id OR l.newer_document_id = d.id))
         OR EXISTS (SELECT 1 FROM public.rag_supersession_candidates sc
                     WHERE sc.tenant_key = p_tenant_key AND sc.status = 'pending'
                       AND (sc.document_id = d.id OR sc.candidate_document_id = d.id))
         OR EXISTS (SELECT 1 FROM public.rag_rebuild_items ri JOIN public.rag_rebuild_runs rr ON rr.id = ri.run_id
                     WHERE ri.tenant_key = p_tenant_key AND rr.state <> 'rolled_back'
                       AND (ri.document_id = d.id OR ri.new_document_id = d.id)))
       AND (EXISTS (SELECT 1 FROM public.document_chunks c WHERE c.document_id = d.id AND c.tenant_key = p_tenant_key)
         OR EXISTS (SELECT 1 FROM public.document_parents dp WHERE dp.document_id = d.id AND dp.tenant_key = p_tenant_key)
         OR EXISTS (SELECT 1 FROM public.rag_table_rows t WHERE t.document_id = d.id AND t.tenant_key = p_tenant_key));
    v_by_class := pg_catalog.jsonb_set(
      v_by_class, ARRAY['superseded'],
      COALESCE(v_by_class -> 'superseded', '{"documents": 0, "chunks": 0, "chunks_with_vector": 0, "parents": 0}'::jsonb)
        || pg_catalog.jsonb_build_object('excluded', v_excluded));
  END IF;

  IF p_scope = 'stale' AND 'failed' = ANY (p_classes) THEN
    SELECT pg_catalog.count(*) INTO v_excluded
      FROM public.documents d
     WHERE d.tenant_key = p_tenant_key
       AND d.id > v_after
       AND (NOT v_more OR d.id <= v_last)
       AND NOT d.is_current
       AND public.rag_chunking_version_class(d.status, d.is_current, d.superseded_by, d.metadata) = 'failed'
       AND EXISTS (SELECT 1 FROM public.ingestion_jobs j
                    WHERE j.tenant_key = p_tenant_key AND j.document_id = d.id AND j.deleted_at IS NULL
                      AND j.status IN ('failed', 'needs_review'))
       AND (EXISTS (SELECT 1 FROM public.document_chunks c WHERE c.document_id = d.id AND c.tenant_key = p_tenant_key)
         OR EXISTS (SELECT 1 FROM public.document_parents dp WHERE dp.document_id = d.id AND dp.tenant_key = p_tenant_key)
         OR EXISTS (SELECT 1 FROM public.rag_table_rows t WHERE t.document_id = d.id AND t.tenant_key = p_tenant_key));
    v_by_class := pg_catalog.jsonb_set(
      v_by_class, ARRAY['failed'],
      COALESCE(v_by_class -> 'failed', '{"documents": 0, "chunks": 0, "chunks_with_vector": 0, "parents": 0}'::jsonb)
        || pg_catalog.jsonb_build_object('excluded', v_excluded));
  END IF;

  IF p_apply THEN
    DELETE FROM public.rag_rebuild_saved_vectors s
     WHERE s.tenant_key = p_tenant_key AND s.document_id = ANY (v_docs) AND (p_scope = 'stale' OR s.chunk_id = ANY (v_chunks));
    DELETE FROM public.document_chunks c WHERE c.tenant_key = p_tenant_key AND c.id = ANY (v_chunks);
    DELETE FROM public.document_parents dp WHERE dp.tenant_key = p_tenant_key AND dp.id = ANY (v_parents);
    DELETE FROM public.rag_table_rows t
     WHERE t.tenant_key = p_tenant_key AND t.document_id = ANY (v_table_docs)
       AND (p_scope = 'stale' OR t.chunking_profile_id = p_profile_id);
  END IF;

  RETURN QUERY SELECT pg_catalog.cardinality(v_docs), v_chunk_count, v_vector_count, v_embedding_count,
    pg_catalog.cardinality(v_parents)::bigint, v_table_count, v_saved_count, v_centroids, v_by_class, v_last, v_more;
END
$$;

REVOKE ALL ON FUNCTION public.rag_chunking_retire_check(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunking_retire_check(text, text) TO service_role;
REVOKE ALL ON FUNCTION public.rag_retire_chunking_profile(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_retire_chunking_profile(text, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.rag_chunking_set_hold(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunking_set_hold(text, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.rag_chunking_version_class(text, boolean, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunking_version_class(text, boolean, uuid, jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.rag_chunking_tenants(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunking_tenants(text, integer) TO service_role;
REVOKE ALL ON FUNCTION public.rag_chunking_usage_page(text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunking_usage_page(text, uuid, integer) TO service_role;
REVOKE ALL ON FUNCTION public.rag_chunking_storage() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunking_storage() TO service_role;

REVOKE ALL ON FUNCTION public.rag_chunking_purge_batch(text, text, text, text, text[], uuid, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunking_purge_batch(text, text, text, text, text[], uuid, integer, boolean) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
