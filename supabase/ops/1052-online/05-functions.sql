-- 1052 online apply, step 05 of 05: the 1052 functions and the in-place rewrite of hybrid_search_chunks (marker
-- dense-profile-scope-halfvec), text unchanged from supabase/migrations/1052_halfvec_profile_scope.sql. One short transaction.
-- Locks: CREATE OR REPLACE FUNCTION takes no table lock; the hybrid_search_chunks swap is a catalog row update, and calls in flight keep
-- their plan. Inert until the dense_profile_scope row is written and the copy partial indexes are valid (the 1048 text runs otherwise).
-- Idempotent: the rewrite skips a body that already carries the marker.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $online_ready$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid = 'public.rag_chunk_halfvec'::pg_catalog.regclass
                 AND a.attname = 'chunking_profile_id' AND a.attnotnull) THEN
    RAISE EXCEPTION '1052 online: run steps 01 to 04 first' USING ERRCODE = '55000';
  END IF;
END
$online_ready$;

CREATE OR REPLACE FUNCTION public.rag_halfvec_profile_index_name(p_profile_id text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT 'idx_hv_emb_p_'
    || pg_catalog.left(pg_catalog.regexp_replace(pg_catalog.lower(p_profile_id), '[^a-z0-9]+', '_', 'g'), 32)
    || '_' || pg_catalog.left(pg_catalog.md5(p_profile_id), 8);
$$;

CREATE OR REPLACE FUNCTION public.rag_dense_hits_sql(
  p_vec text,
  p_from text,
  p_filter text,
  p_mode text,
  p_scopable boolean,
  p_halfvec boolean
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_profiles text[];
BEGIN
  IF NOT COALESCE(p_halfvec, false) THEN
    RETURN public.rag_dense_hits_sql(p_vec, p_from, p_filter, p_mode, p_scopable);
  END IF;

  IF COALESCE(p_scopable, false) AND p_mode = 'ann' AND public.rag_dense_profile_scope_on()
    AND pg_catalog.to_regclass('pg_temp._hybrid_eff_profile') IS NOT NULL THEN
    EXECUTE
      'SELECT pg_catalog.array_agg(DISTINCT x.p ORDER BY x.p) FROM ('
      || ' SELECT ep.profile_id AS p FROM pg_temp._hybrid_eff_profile ep'
      || ' UNION SELECT ''legacy'' WHERE EXISTS (SELECT 1 FROM pg_temp._hybrid_eff_profile ep WHERE ep.profile_id <> ''legacy'')'
      || ') x WHERE x.p IS NOT NULL'
      INTO v_profiles;
  END IF;

  IF v_profiles IS NOT NULL AND EXISTS (
    SELECT 1 FROM pg_catalog.unnest(v_profiles) AS p(id)
    WHERE NOT COALESCE((
      SELECT i.indisvalid AND i.indisready FROM pg_catalog.pg_index i
      WHERE i.indexrelid = pg_catalog.to_regclass('public.' || pg_catalog.quote_ident(public.rag_halfvec_profile_index_name(p.id)))
        AND i.indrelid = 'public.rag_chunk_halfvec'::pg_catalog.regclass
    ), false)
  ) THEN
    v_profiles := NULL;
  END IF;

  IF v_profiles IS NULL OR pg_catalog.cardinality(v_profiles) = 0 THEN
    RETURN public.rag_dense_hits_sql(p_vec, p_from, p_filter, p_mode, false);
  END IF;

  RETURN 'SELECT u.hid, u.dist FROM ('
    || (
      SELECT pg_catalog.string_agg(
        '(SELECT c.id AS hid, ' || p_vec || ' AS dist FROM ' || p_from || ' WHERE ' || p_filter
          || ' AND h.chunking_profile_id = ' || pg_catalog.quote_literal(p.id)
          || ' AND c.chunking_profile_id = ' || pg_catalog.quote_literal(p.id)
          || ' ORDER BY ' || p_vec || ' LIMIT $13)',
        ' UNION ALL ' ORDER BY p.ord)
      FROM pg_catalog.unnest(v_profiles) WITH ORDINALITY AS p(id, ord)
    )
    || ') u';
END;
$$;

CREATE OR REPLACE FUNCTION public.rag_halfvec_profile_indexes()
RETURNS TABLE (
  profile_id text,
  index_name text,
  index_present boolean,
  index_valid boolean,
  scope_on boolean,
  copy_in_use boolean,
  create_sql text,
  drop_sql text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH profiles AS (
    SELECT cp.id AS pid FROM public.chunking_profiles cp
    UNION
    SELECT 'legacy'
  ), named AS (
    SELECT p.pid, public.rag_halfvec_profile_index_name(p.pid) AS iname FROM profiles p
  )
  SELECT
    n.pid,
    n.iname,
    i.indexrelid IS NOT NULL,
    COALESCE(i.indisvalid AND i.indisready, false),
    public.rag_dense_profile_scope_on(),
    EXISTS (SELECT 1 FROM public.rag_halfvec_state s WHERE s.status IN ('converting', 'ready')),
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS ' || pg_catalog.quote_ident(n.iname)
      || ' ON public.rag_chunk_halfvec USING hnsw (embedding public.halfvec_cosine_ops) WITH (m = 64, ef_construction = 200)'
      || ' WHERE chunking_profile_id = ' || pg_catalog.quote_literal(n.pid) || ';',
    'DROP INDEX CONCURRENTLY IF EXISTS public.' || pg_catalog.quote_ident(n.iname) || ';'
  FROM named n
  LEFT JOIN pg_catalog.pg_index i
    ON i.indexrelid = pg_catalog.to_regclass('public.' || pg_catalog.quote_ident(n.iname))
   AND i.indrelid = 'public.rag_chunk_halfvec'::pg_catalog.regclass
  ORDER BY n.pid;
$$;

-- Per-tenant partial HNSW index of the copy (multi-tenant sites): the 1048 halfvec query joins h.tenant_key = $2, so a partial index
-- WHERE tenant_key = '<key>' is read by the 1048 query text as it is, switch on or off. This function creates nothing.
CREATE OR REPLACE FUNCTION public.rag_halfvec_tenant_index(p_tenant_key text)
RETURNS TABLE (
  tenant_key text,
  index_name text,
  index_present boolean,
  index_valid boolean,
  create_sql text,
  drop_sql text
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_name text;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  v_name := 'idx_hv_emb_t_' || pg_catalog.left(pg_catalog.md5(p_tenant_key), 16);
  RETURN QUERY
  SELECT
    p_tenant_key,
    v_name,
    i.indexrelid IS NOT NULL,
    COALESCE(i.indisvalid AND i.indisready, false),
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS ' || pg_catalog.quote_ident(v_name)
      || ' ON public.rag_chunk_halfvec USING hnsw (embedding public.halfvec_cosine_ops) WITH (m = 64, ef_construction = 200)'
      || ' WHERE tenant_key = ' || pg_catalog.quote_literal(p_tenant_key) || ';',
    'DROP INDEX CONCURRENTLY IF EXISTS public.' || pg_catalog.quote_ident(v_name) || ';'
  FROM (SELECT 1) one
  LEFT JOIN pg_catalog.pg_index i
    ON i.indexrelid = pg_catalog.to_regclass('public.' || pg_catalog.quote_ident(v_name))
   AND i.indrelid = 'public.rag_chunk_halfvec'::pg_catalog.regclass;
END;
$$;

REVOKE ALL ON FUNCTION public.rag_halfvec_profile_index_name(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_dense_hits_sql(text, text, text, text, boolean, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_halfvec_profile_indexes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_halfvec_tenant_index(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_profile_index_name(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_dense_hits_sql(text, text, text, text, boolean, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_profile_indexes() TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_halfvec_tenant_index(text) TO service_role;

DO $halfvec_scope$
DECLARE
  v_fn record;
  v_def text;
  v_count integer;
  c_old text := 'public.rag_dense_hits_sql(v_vec, v_from, v_filter, v_mode, v_storage = ''legacy_column'' AND NOT v_halfvec)';
  c_new text := 'public.rag_dense_hits_sql(v_vec, v_from, v_filter, v_mode, v_storage = ''legacy_column'', v_halfvec /* dense-profile-scope-halfvec */)';
BEGIN
  FOR v_fn IN
    SELECT p.oid, p.prosrc
    FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'
  LOOP
    IF pg_catalog.strpos(v_fn.prosrc, 'dense-profile-scope-halfvec') > 0 THEN
      CONTINUE;
    END IF;
    v_count := (pg_catalog.length(v_fn.prosrc) - pg_catalog.length(pg_catalog.replace(v_fn.prosrc, c_old, ''))) / pg_catalog.length(c_old);
    IF v_count <> 1 THEN
      RAISE EXCEPTION '1052: the 1051 dense hits call of hybrid_search_chunks occurs % times (expected 1); apply 1051 first', v_count
        USING ERRCODE = '55000';
    END IF;
    v_def := pg_catalog.replace(pg_catalog.pg_get_functiondef(v_fn.oid), c_old, c_new);
    EXECUTE v_def;
  END LOOP;
  IF (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks' AND pg_catalog.strpos(p.prosrc, 'dense-profile-scope-halfvec') = 0
  ) > 0 OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'
  ) THEN
    RAISE EXCEPTION '1052: apply 1051 first' USING ERRCODE = '55000';
  END IF;
END
$halfvec_scope$;

NOTIFY pgrst, 'reload schema';

COMMIT;
