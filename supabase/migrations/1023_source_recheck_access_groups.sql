-- 1023: rag_source_recheck under document access groups (Phase 6.3 D-06.3-07/27 hardening, the 0930/0931 pattern).
-- The 0723 body gains p_access_keys text[] and p_access_all boolean, appended with defaults NULL and false. With no keys it returns what
-- 0723 returned, unless public.rag_access_enforced() (0922) is true: then it raises access_scope_required (42501). An empty key array (or
-- one holding NULL) raises access_keys_empty (22023). With keys, an id is returned only when its chunk's and its document's access_groups
-- both overlap the keys; p_access_all (an admin of the tenant) skips that check. Every rag_source_recheck overload is dropped by catalog
-- lookup first, so exactly one exists. SECURITY DEFINER (as in 0723), empty search_path, executable by service_role only.
-- Re-run notes: re-running 0723 (or a setup file that defines rag_source_recheck) puts back the unfiltered two-argument body; re-run this
-- file after it, then 0410. Needs 0920-0922 (access_groups columns, rag_access_enforced). Idempotent; not folded into the setup files.

BEGIN;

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
  p_access_all boolean DEFAULT false
)
RETURNS TABLE (chunk_id uuid)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_restrict boolean;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);

  IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
    RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
  END IF;
  IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
    RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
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
     AND c.is_current
     AND c.status IN ('ready', 'variant')
     AND d.is_current
     AND d.status = 'ready'
     AND (NOT v_restrict OR (c.access_groups OPERATOR(pg_catalog.&&) p_access_keys AND d.access_groups OPERATOR(pg_catalog.&&) p_access_keys))
   ORDER BY c.id;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_source_recheck(text, uuid[], text[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_source_recheck(text, uuid[], text[], boolean) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
