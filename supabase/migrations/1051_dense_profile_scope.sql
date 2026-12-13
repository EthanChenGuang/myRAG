-- 1051: profile-scoped dense search (quick hnsw-profile-isolation). One HNSW index on document_chunks.embedding covers every chunking
-- profile, and the dense leg of hybrid_search_chunks applies the profile, tenant and is_current tests after the HNSW candidate list: a
-- second profile in the table makes the serving profile's search slower and shorter (fewer rows than the limit). This file lets the dense
-- leg read one partial HNSW index per chunking profile:
--   - rag_runtime_settings key dense_profile_scope ('on' | 'off'); order: session setting rag.dense_profile_scope > the row > off. Off (no
--     row) runs the 1048 dense query text unchanged;
--   - rag_dense_hits_sql builds the dense candidate query. With the switch on, in ANN mode, on the legacy-column storage (not the halfvec
--     copy, which has no profile column, and not chunk_embeddings, which has its own per-profile indexes from 0308), it is one ORDER BY ...
--     LIMIT branch per chunking profile the request can serve (each doc type's effective profile, plus legacy when one is not legacy: the
--     same set the 1048 profile test admits), each with the literal c.chunking_profile_id = '<id>', joined by UNION ALL. Same filter as
--     1048 (the branches partition the rows it admits); ANN recall changes, since each branch walks its own profile's partial index instead
--     of the shared one, so the returned rows can differ from the 1048 query where the shared index came back short;
--   - rag_dense_tenant_index(tenant): the per-tenant partial HNSW index (multi-tenant sites) the 1048 query reads with no code change,
--     its state and its CONCURRENTLY statements;
--   - rag_dense_profile_index_name, rag_dense_profile_indexes: the index name of a profile and, for every registered profile and legacy,
--     whether its partial index is present and valid, with the CREATE INDEX CONCURRENTLY and DROP INDEX CONCURRENTLY statements the owner
--     runs from psql (never inside a transaction, so never from a migration or an RPC). The index predicate names chunking_profile_id and
--     embedding only: no index on document_chunks may name is_current or status (1033).
-- hybrid_search_chunks is rewritten in place from its current definition (pg_get_functiondef, as in 1044): the only edit is the hits
-- expression of the dense query (marker dense-profile-scope). Security mode, volatility, the empty search_path, the 15 s statement
-- timeout and the grants survive. Precheck (55000): the expression occurs exactly once and the 1048 body (v_halfvec) is in place.
-- Operator rules: after re-running 1048 (or a file whose rule re-runs it), re-run this file; after re-running 1044, re-run this file (1044
-- re-adds the settings check without this key). A later redefinition of hybrid_search_chunks keeps the rag_dense_hits_sql call.
-- Rollback: DELETE the dense_profile_scope row (the 1048 query text returns at once), then drop the partial indexes from psql.
-- Idempotent; one common file for both deployment modes; not folded into the setup files; service role only.

BEGIN;

DO $precheck$
BEGIN
  IF pg_catalog.to_regclass('public.rag_runtime_settings') IS NULL THEN
    RAISE EXCEPTION '1051: apply 1044 first' USING ERRCODE = '55000';
  END IF;
END
$precheck$;

ALTER TABLE public.rag_runtime_settings DROP CONSTRAINT IF EXISTS rag_runtime_settings_known;
ALTER TABLE public.rag_runtime_settings ADD CONSTRAINT rag_runtime_settings_known CHECK (
  (key = 'lexical_gather_limit' AND value ~ '^[1-9][0-9]{0,6}$')
  OR (key = 'bm25_first_pass_limit' AND value ~ '^[1-9][0-9]{0,5}$')
  OR (key = 'dense_profile_scope' AND value IN ('on', 'off'))
);

CREATE OR REPLACE FUNCTION public.rag_dense_profile_index_name(p_profile_id text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT 'idx_dc_emb_p_'
    || pg_catalog.left(pg_catalog.regexp_replace(pg_catalog.lower(p_profile_id), '[^a-z0-9]+', '_', 'g'), 32)
    || '_' || pg_catalog.left(pg_catalog.md5(p_profile_id), 8);
$$;

CREATE OR REPLACE FUNCTION public.rag_dense_profile_scope_on()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT COALESCE(
    NULLIF(pg_catalog.current_setting('rag.dense_profile_scope', true), ''),
    (SELECT rs.value FROM public.rag_runtime_settings rs WHERE rs.key = 'dense_profile_scope'),
    'off'
  ) = 'on';
$$;

CREATE OR REPLACE FUNCTION public.rag_dense_hits_sql(
  p_vec text,
  p_from text,
  p_filter text,
  p_mode text,
  p_scopable boolean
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
  IF COALESCE(p_scopable, false) AND p_mode = 'ann' AND public.rag_dense_profile_scope_on()
    AND pg_catalog.to_regclass('pg_temp._hybrid_eff_profile') IS NOT NULL THEN
    EXECUTE
      'SELECT pg_catalog.array_agg(DISTINCT x.p ORDER BY x.p) FROM ('
      || ' SELECT ep.profile_id AS p FROM pg_temp._hybrid_eff_profile ep'
      || ' UNION SELECT ''legacy'' WHERE EXISTS (SELECT 1 FROM pg_temp._hybrid_eff_profile ep WHERE ep.profile_id <> ''legacy'')'
      || ') x WHERE x.p IS NOT NULL'
      INTO v_profiles;
  END IF;

  IF v_profiles IS NULL OR pg_catalog.cardinality(v_profiles) = 0 THEN
    RETURN 'SELECT c.id AS hid, ' || p_vec || ' AS dist FROM ' || p_from || ' WHERE ' || p_filter
      || CASE WHEN p_mode = 'exact' THEN '' ELSE ' ORDER BY ' || p_vec || ' LIMIT $13' END;
  END IF;

  RETURN 'SELECT u.hid, u.dist FROM ('
    || (
      SELECT pg_catalog.string_agg(
        '(SELECT c.id AS hid, ' || p_vec || ' AS dist FROM ' || p_from || ' WHERE ' || p_filter
          || ' AND c.chunking_profile_id = ' || pg_catalog.quote_literal(p.id)
          || ' ORDER BY ' || p_vec || ' LIMIT $13)',
        ' UNION ALL ' ORDER BY p.ord)
      FROM pg_catalog.unnest(v_profiles) WITH ORDINALITY AS p(id, ord)
    )
    || ') u';
END;
$$;

CREATE OR REPLACE FUNCTION public.rag_dense_profile_indexes()
RETURNS TABLE (
  profile_id text,
  index_name text,
  index_present boolean,
  index_valid boolean,
  scope_on boolean,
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
    SELECT p.pid, public.rag_dense_profile_index_name(p.pid) AS iname FROM profiles p
  )
  SELECT
    n.pid,
    n.iname,
    i.indexrelid IS NOT NULL,
    COALESCE(i.indisvalid AND i.indisready, false),
    public.rag_dense_profile_scope_on(),
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS ' || pg_catalog.quote_ident(n.iname)
      || ' ON public.document_chunks USING hnsw (embedding public.vector_cosine_ops) WITH (m = 64, ef_construction = 200)'
      || ' WHERE chunking_profile_id = ' || pg_catalog.quote_literal(n.pid) || ' AND embedding IS NOT NULL;',
    'DROP INDEX CONCURRENTLY IF EXISTS public.' || pg_catalog.quote_ident(n.iname) || ';'
  FROM named n
  LEFT JOIN pg_catalog.pg_index i
    ON i.indexrelid = pg_catalog.to_regclass('public.' || pg_catalog.quote_ident(n.iname))
   AND i.indrelid = 'public.document_chunks'::pg_catalog.regclass
  ORDER BY n.pid;
$$;

-- Per-tenant partial HNSW index (multi-tenant sites): the dense query already compares c.tenant_key with a constant in its one-shot plan,
-- so a partial index WHERE tenant_key = '<key>' AND embedding IS NOT NULL is read by the 1048 query text as it is, switch on or off. This
-- function only names the index and returns its state and the statements the owner runs from psql; it creates nothing.
CREATE OR REPLACE FUNCTION public.rag_dense_tenant_index(p_tenant_key text)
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
  v_name := 'idx_dc_emb_t_' || pg_catalog.left(pg_catalog.md5(p_tenant_key), 16);
  RETURN QUERY
  SELECT
    p_tenant_key,
    v_name,
    i.indexrelid IS NOT NULL,
    COALESCE(i.indisvalid AND i.indisready, false),
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS ' || pg_catalog.quote_ident(v_name)
      || ' ON public.document_chunks USING hnsw (embedding public.vector_cosine_ops) WITH (m = 64, ef_construction = 200)'
      || ' WHERE tenant_key = ' || pg_catalog.quote_literal(p_tenant_key) || ' AND embedding IS NOT NULL;',
    'DROP INDEX CONCURRENTLY IF EXISTS public.' || pg_catalog.quote_ident(v_name) || ';'
  FROM (SELECT 1) one
  LEFT JOIN pg_catalog.pg_index i
    ON i.indexrelid = pg_catalog.to_regclass('public.' || pg_catalog.quote_ident(v_name))
   AND i.indrelid = 'public.document_chunks'::pg_catalog.regclass;
END;
$$;

REVOKE ALL ON FUNCTION public.rag_dense_profile_index_name(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_dense_tenant_index(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_dense_tenant_index(text) TO service_role;
REVOKE ALL ON FUNCTION public.rag_dense_profile_scope_on() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_dense_hits_sql(text, text, text, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rag_dense_profile_indexes() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_dense_profile_index_name(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_dense_profile_scope_on() TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_dense_hits_sql(text, text, text, text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.rag_dense_profile_indexes() TO service_role;

DO $dense_scope$
DECLARE
  v_fn record;
  v_def text;
  v_count integer;
  c_old text := '''WITH hits AS MATERIALIZED (SELECT c.id AS hid, '' || v_vec || '' AS dist FROM '' || v_from || '' WHERE '' || v_filter'
    || E'\n      || CASE WHEN v_mode = ''exact'' THEN '') '' ELSE '' ORDER BY '' || v_vec || '' LIMIT $13) '' END';
  c_new text := '''WITH hits AS MATERIALIZED ('' || public.rag_dense_hits_sql(v_vec, v_from, v_filter, v_mode,'
    || ' v_storage = ''legacy_column'' AND NOT v_halfvec) || '') '' /* dense-profile-scope */';
BEGIN
  FOR v_fn IN
    SELECT p.oid, p.prosrc
    FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'
  LOOP
    IF pg_catalog.strpos(v_fn.prosrc, 'dense-profile-scope') > 0 THEN
      CONTINUE;
    END IF;
    IF pg_catalog.strpos(v_fn.prosrc, 'v_halfvec') = 0 THEN
      RAISE EXCEPTION '1051: hybrid_search_chunks is not the 1048 body; apply 1048 first' USING ERRCODE = '55000';
    END IF;
    v_count := (pg_catalog.length(v_fn.prosrc) - pg_catalog.length(pg_catalog.replace(v_fn.prosrc, c_old, ''))) / pg_catalog.length(c_old);
    IF v_count <> 1 THEN
      RAISE EXCEPTION '1051: the dense hits expression of hybrid_search_chunks occurs % times (expected 1)', v_count USING ERRCODE = '55000';
    END IF;
    v_def := pg_catalog.replace(pg_catalog.pg_get_functiondef(v_fn.oid), c_old, c_new);
    EXECUTE v_def;
  END LOOP;
  IF (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks' AND pg_catalog.strpos(p.prosrc, 'dense-profile-scope') = 0
  ) > 0 OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'
  ) THEN
    RAISE EXCEPTION '1051: apply 1048 first' USING ERRCODE = '55000';
  END IF;
END
$dense_scope$;

NOTIFY pgrst, 'reload schema';

COMMIT;
