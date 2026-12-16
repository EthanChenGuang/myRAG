-- 1054: rag_source_recheck keeps superseded versions admitted by the request's version scope (debug d47-recheck-version-scope, D-47).
-- The 1023 body gains p_version_scope jsonb DEFAULT NULL, the argument hybrid_search_chunks takes (validated the same way: an object with
-- mode current, all or range, range dates YYYY-MM-DD, from not later than to; 22023 otherwise). NULL or mode current returns exactly what
-- 1023 returned. With mode all or range a chunk of a superseded version is also returned when it is not current, not provisional, ready (or
-- a variant) and rag_version_history_ok says its document is a readable superseded version (ready, not provisional, superseded by a version
-- of other content), and for range when rag_version_period_ok says the version's period overlaps the range. Deleted, quarantined, failed
-- and pending versions and chunks are still dropped; tenant and access-group checks are those of 1023. Every rag_source_recheck overload is
-- dropped by catalog lookup first, so exactly one exists. SECURITY DEFINER (as in 0723 and 1023), empty search_path, service_role only.
-- Re-run notes: re-running 0723, 1023 (or a setup file that defines rag_source_recheck) puts back an older body without p_version_scope;
-- re-run this file after it, then 0410. Needs 0856 (rag_version_history_ok, rag_version_period_ok) and 0920-0922. Idempotent; common file
-- for both deployment modes; not folded into the setup files.

BEGIN;

DO $source_recheck_version_scope_precheck$
BEGIN
  IF pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_access_enforced()') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_version_history_ok(uuid,text)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_version_period_ok(uuid,text,date,date)') IS NULL THEN
    RAISE EXCEPTION '1054: apply 0856 and 0920-0922 first' USING ERRCODE = '55000';
  END IF;
END
$source_recheck_version_scope_precheck$;

DO $drop$
DECLARE
  v_sig regprocedure;
BEGIN
  FOR v_sig IN SELECT p.oid::regprocedure FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'public' AND p.proname = 'rag_source_recheck'
  LOOP
    EXECUTE pg_catalog.format('DROP FUNCTION %s', v_sig);
  END LOOP;
END
$drop$;

CREATE FUNCTION public.rag_source_recheck(
  p_tenant_key text,
  p_chunk_ids uuid[],
  p_access_keys text[] DEFAULT NULL,
  p_access_all boolean DEFAULT false,
  p_version_scope jsonb DEFAULT NULL
)
RETURNS TABLE (chunk_id uuid)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_restrict boolean;
  v_scope_mode text := 'current';
  v_range_from date;
  v_range_to date;
  v_part text;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);

  IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
    RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
  END IF;
  IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
    RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
  END IF;

  IF p_version_scope IS NOT NULL THEN
    IF pg_catalog.jsonb_typeof(p_version_scope) <> 'object'
       OR pg_catalog.jsonb_typeof(p_version_scope -> 'mode') IS DISTINCT FROM 'string'
       OR EXISTS (SELECT 1 FROM pg_catalog.jsonb_object_keys(p_version_scope) AS k(name) WHERE k.name NOT IN ('mode', 'from', 'to')) THEN
      RAISE EXCEPTION 'invalid_version_scope: an object with mode current, all or range' USING ERRCODE = '22023';
    END IF;
    v_scope_mode := p_version_scope ->> 'mode';
    IF v_scope_mode NOT IN ('current', 'all', 'range') THEN
      RAISE EXCEPTION 'invalid_version_scope: unknown mode' USING ERRCODE = '22023';
    END IF;
    IF v_scope_mode <> 'range' AND (p_version_scope ? 'from' OR p_version_scope ? 'to') THEN
      RAISE EXCEPTION 'invalid_version_scope: from and to need mode range' USING ERRCODE = '22023';
    END IF;
    FOREACH v_part IN ARRAY ARRAY['from', 'to'] LOOP
      CONTINUE WHEN NOT p_version_scope ? v_part;
      IF pg_catalog.jsonb_typeof(p_version_scope -> v_part) <> 'string'
         OR (p_version_scope ->> v_part) !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
        RAISE EXCEPTION 'invalid_version_scope: dates are YYYY-MM-DD' USING ERRCODE = '22023';
      END IF;
      BEGIN
        IF v_part = 'from' THEN v_range_from := (p_version_scope ->> v_part)::date; ELSE v_range_to := (p_version_scope ->> v_part)::date; END IF;
      EXCEPTION WHEN others THEN
        RAISE EXCEPTION 'invalid_version_scope: dates are YYYY-MM-DD' USING ERRCODE = '22023';
      END;
    END LOOP;
    IF v_range_from IS NOT NULL AND v_range_to IS NOT NULL AND v_range_from > v_range_to THEN
      RAISE EXCEPTION 'invalid_version_scope: from is later than to' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF COALESCE(pg_catalog.cardinality(p_chunk_ids), 0) > 500 THEN
    RAISE EXCEPTION 'invalid_argument: rag_source_recheck takes at most 500 ids' USING ERRCODE = '22023';
  END IF;

  IF COALESCE(pg_catalog.cardinality(p_chunk_ids), 0) = 0 THEN
    RETURN;
  END IF;

  v_restrict := p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false);

  RETURN QUERY
  SELECT c.id
    FROM public.document_chunks c
    JOIN public.documents d ON d.id = c.document_id
   WHERE c.id = ANY(p_chunk_ids)
     AND c.tenant_key = p_tenant_key
     AND d.tenant_key = p_tenant_key
     AND c.status IN ('ready', 'variant')
     AND d.status = 'ready'
     AND (
       (c.is_current AND d.is_current)
       OR (v_scope_mode IN ('all', 'range')
           AND NOT c.is_current
           AND NOT d.is_current
           AND NOT c.provisional
           AND public.rag_version_history_ok(c.document_id, p_tenant_key)
           AND (v_scope_mode = 'all' OR public.rag_version_period_ok(c.document_id, p_tenant_key, v_range_from, v_range_to)))
     )
     AND (NOT v_restrict OR (c.access_groups OPERATOR(pg_catalog.&&) p_access_keys AND d.access_groups OPERATOR(pg_catalog.&&) p_access_keys))
   ORDER BY c.id;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_source_recheck(text, uuid[], text[], boolean, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_source_recheck(text, uuid[], text[], boolean, jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
