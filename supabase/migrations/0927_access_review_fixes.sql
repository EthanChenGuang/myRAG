-- 0927: fixes from the Phase 4.3 code review (04.3-REVIEW.md, H1). Common file; the mode files carry H2.
-- H1: an upload's label (actor kind system, reason upload) is written on the requested version only, never on the rest of its lineage. A
-- new version joins a lineage by tenant, source and source key alone, so an uploader who cannot see the lineage could otherwise relabel the
-- published restricted version (and its chunks, through the propagate triggers) to everyone or to their own group. Older versions keep
-- their own label; the new version still inherits the current label when no choice is made (rag_documents_access_inherit, D-19). Admin and
-- connector calls are unchanged: they relabel every version of the lineage (RESEARCH Pitfall 6). The body is 0923's with only those
-- lines changed. Not folded into the setup files. Idempotent (CREATE OR REPLACE). Re-run after 0923; re-run 0410 after it.

BEGIN;

CREATE OR REPLACE FUNCTION public.rag_set_document_access_groups(
  p_tenant_key text,
  p_document_ids uuid[],
  p_keys text[],
  p_actor uuid,
  p_actor_kind text,
  p_reason text
)
RETURNS TABLE (document_id uuid, outcome text, before_groups text[], after_groups text[])
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
#variable_conflict use_column
DECLARE
  v_keys text[];
  v_key text;
  v_lineage record;
  v_before text[];
  v_changed integer;
  v_outcome text;
  v_upload boolean := p_actor_kind = 'system' AND p_reason = 'upload';
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_actor_kind IS NULL OR p_actor_kind NOT IN ('admin', 'connector', 'system') THEN
    RAISE EXCEPTION 'invalid_actor_kind' USING ERRCODE = '22023';
  END IF;

  SELECT pg_catalog.array_agg(k.key ORDER BY k.key COLLATE "C")
    INTO v_keys
  FROM (
    SELECT DISTINCT pg_catalog.lower(pg_catalog.btrim(raw.key)) AS key
    FROM pg_catalog.unnest(p_keys) AS raw(key)
    WHERE raw.key IS NOT NULL AND pg_catalog.btrim(raw.key) <> ''
  ) k;
  IF v_keys IS NULL OR pg_catalog.cardinality(v_keys) = 0 THEN
    RAISE EXCEPTION 'empty_access' USING ERRCODE = '22023';
  END IF;
  FOREACH v_key IN ARRAY v_keys LOOP
    IF v_key !~ '^(all|[gu]:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$' THEN
      RAISE EXCEPTION 'invalid_access_key' USING ERRCODE = '22023';
    END IF;
  END LOOP;
  IF 'all' = ANY (v_keys) THEN
    v_keys := ARRAY['all']::text[];
  END IF;
  FOREACH v_key IN ARRAY v_keys LOOP
    IF pg_catalog.left(v_key, 2) = 'g:' AND NOT EXISTS (
      SELECT 1 FROM public.rag_access_groups g WHERE g.id = pg_catalog.substr(v_key, 3)::uuid AND g.tenant_key = p_tenant_key
    ) THEN
      RAISE EXCEPTION 'unknown_group' USING ERRCODE = '22023';
    END IF;
    IF pg_catalog.left(v_key, 2) = 'u:' AND NOT public.rag_access_user_in_tenant(p_tenant_key, pg_catalog.substr(v_key, 3)::uuid) THEN
      RAISE EXCEPTION 'unknown_user' USING ERRCODE = '22023';
    END IF;
  END LOOP;

  CREATE TEMP TABLE IF NOT EXISTS _rag_access_set_targets (req_id uuid PRIMARY KEY, lineage uuid) ON COMMIT DROP;
  TRUNCATE pg_temp._rag_access_set_targets;
  INSERT INTO pg_temp._rag_access_set_targets (req_id, lineage)
  SELECT r.id, COALESCE(d.lineage_id, d.id)
  FROM (SELECT DISTINCT x.id FROM pg_catalog.unnest(p_document_ids) AS x(id) WHERE x.id IS NOT NULL) r
  LEFT JOIN public.documents d ON d.id = r.id AND d.tenant_key = p_tenant_key;

  RETURN QUERY
  SELECT t.req_id, 'not_found'::text, NULL::text[], NULL::text[]
  FROM pg_temp._rag_access_set_targets t WHERE t.lineage IS NULL;

  FOR v_lineage IN
    SELECT t.lineage, pg_catalog.min(t.req_id::text)::uuid AS first_id
    FROM pg_temp._rag_access_set_targets t
    WHERE t.lineage IS NOT NULL
    GROUP BY t.lineage
    ORDER BY t.lineage
  LOOP
    PERFORM 1 FROM public.documents d
    WHERE (d.lineage_id = v_lineage.lineage OR d.id = v_lineage.lineage) AND d.tenant_key = p_tenant_key
    FOR UPDATE;

    IF v_upload THEN
      SELECT d.access_groups INTO v_before
      FROM public.documents d
      WHERE d.id = v_lineage.first_id AND d.tenant_key = p_tenant_key;
    ELSE
      SELECT d.access_groups INTO v_before
      FROM public.documents d
      WHERE (d.lineage_id = v_lineage.lineage OR d.id = v_lineage.lineage) AND d.tenant_key = p_tenant_key
      ORDER BY d.is_current DESC, d.version DESC NULLS LAST
      LIMIT 1;
    END IF;

    IF p_actor_kind = 'admin' AND EXISTS (
      SELECT 1 FROM public.nango_sync_records r
      JOIN public.documents d ON d.id = r.document_id
      WHERE (d.lineage_id = v_lineage.lineage OR d.id = v_lineage.lineage) AND d.tenant_key = p_tenant_key
    ) THEN
      v_outcome := 'skipped_connector';
    ELSE
      UPDATE public.documents d
      SET access_groups = v_keys
      WHERE (d.lineage_id = v_lineage.lineage OR d.id = v_lineage.lineage)
        AND d.tenant_key = p_tenant_key
        AND d.access_groups IS DISTINCT FROM v_keys
        AND (NOT v_upload OR d.id IN (SELECT t.req_id FROM pg_temp._rag_access_set_targets t WHERE t.lineage = v_lineage.lineage));
      GET DIAGNOSTICS v_changed = ROW_COUNT;
      IF v_changed > 0 THEN
        v_outcome := 'changed';
        INSERT INTO public.rag_access_audit (tenant_key, action, actor, actor_kind, document_id, lineage_id, before_groups, after_groups, reason)
        VALUES (p_tenant_key, 'document_set', p_actor, p_actor_kind, v_lineage.first_id, v_lineage.lineage, v_before, v_keys, p_reason);
      ELSE
        v_outcome := 'unchanged';
      END IF;
    END IF;

    RETURN QUERY
    SELECT t.req_id, v_outcome, v_before,
      CASE WHEN v_outcome = 'skipped_connector' THEN NULL::text[] ELSE v_keys END
    FROM pg_temp._rag_access_set_targets t WHERE t.lineage = v_lineage.lineage;
  END LOOP;

  TRUNCATE pg_temp._rag_access_set_targets;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_set_document_access_groups(text, uuid[], text[], uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_set_document_access_groups(text, uuid[], text[], uuid, text, text) TO service_role;

COMMIT;
