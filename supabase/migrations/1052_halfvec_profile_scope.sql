-- 1052: profile-scoped dense search on the half-precision copy (quick halfvec-isolation; follow-up A of 1051). 1051 gives the float4
-- dense leg one partial HNSW index per chunking profile behind rag_runtime_settings key dense_profile_scope, but the halfvec copy of 1047
-- (rag_chunk_halfvec, read under RAG_DENSE_STORAGE=halfvec) keeps one HNSW index over every profile and tenant, so a site that flips to
-- halfvec loses that isolation. This file gives the copy the same isolation under the same switch:
--   - rag_chunk_halfvec.chunking_profile_id (NOT NULL): the chunk's profile, filled from document_chunks by the BEFORE trigger
--     rag_chunk_halfvec_profile (its own trigger, so re-running 1047, which recreates rag_chunk_halfvec_guard, leaves it in place) and
--     kept equal by rag_chunk_halfvec_profile_follow (AFTER UPDATE OF chunking_profile_id ON document_chunks; no writer changes a chunk's
--     profile today, so it does not fire). Backfilled here; the copy is empty on a site that has not enabled halfvec. No index is added to
--     document_chunks and neither trigger names is_current or status (1033);
--   - rag_dense_hits_sql(..., p_halfvec boolean): a six-argument overload. Float4 (p_halfvec false) returns the 1051 five-argument text
--     unchanged. Halfvec with the switch on, in ANN mode, splits the dense query into one ORDER BY ... LIMIT branch per chunking profile the
--     request can serve (the 1051 set), each with the literals h.chunking_profile_id = '<id>' AND c.chunking_profile_id = '<id>', so the
--     planner reads that profile's partial HNSW index on the copy; only while every one of those partial indexes is valid, else the 1048
--     text (a missing copy index never turns the switch into a shorter list on the shared index). Same filter as 1048; ANN recall changes
--     as in 1051;
--   - rag_halfvec_profile_index_name, rag_halfvec_profile_indexes: the copy index of a profile and, for every registered profile and
--     legacy, whether it is present and valid, whether the switch is on, whether any tenant writes the copy (copy_in_use: a converting or
--     ready rag_halfvec_state row), with the CREATE/DROP INDEX CONCURRENTLY statements the owner runs from psql (never in a migration or an
--     RPC). The index predicate names chunking_profile_id only (a copy row always holds a vector);
--   - rag_halfvec_tenant_index(tenant): the per-tenant partial HNSW index of the copy (multi-tenant sites). The 1048 halfvec query joins
--     h.tenant_key = $2, so it reads that index with no switch, as rag_dense_tenant_index does for float4.
-- hybrid_search_chunks is rewritten in place from its current definition (pg_get_functiondef, as in 1044 and 1051): the only edit is the
-- 1051 rag_dense_hits_sql call (marker dense-profile-scope-halfvec). Security mode, volatility, the empty search_path, the 15 s statement
-- timeout and the grants survive. Precheck (55000): the 1051 call occurs exactly once.
-- Write cost: each valid copy partial index adds one HNSW insert to every copy write of its profile (and the tenant index one for its
-- tenant), beside the insert into rag_chunk_halfvec_hnsw; partial indexes of other profiles only test their predicate.
-- Operator rules: after re-running 1051, or a file whose rule re-runs it (1044, 1048), re-run this file. Re-running 1047 keeps the column
-- and both triggers of this file. Rollback: DELETE the dense_profile_scope row (the float4 and halfvec dense legs return to the 1048 text at
-- once), drop the copy partial indexes from psql; the column and triggers can stay (re-running 1051 alone does not remove the patch: re-run
-- 1048 and then 1051 to get the 1051 body back).
-- The two trigger functions are SECURITY DEFINER, revoked here and again in 0409 (the 1047 pattern).
-- Idempotent; one common file for both deployment modes; not folded into the setup files; service role only.

BEGIN;

DO $precheck$
BEGIN
  IF pg_catalog.to_regclass('public.rag_chunk_halfvec') IS NULL OR pg_catalog.to_regclass('public.rag_halfvec_state') IS NULL THEN
    RAISE EXCEPTION '1052: apply 1047 first' USING ERRCODE = '55000';
  END IF;
  IF pg_catalog.to_regprocedure('public.rag_dense_hits_sql(text, text, text, text, boolean)') IS NULL
     OR pg_catalog.to_regprocedure('public.rag_dense_profile_scope_on()') IS NULL THEN
    RAISE EXCEPTION '1052: apply 1051 first' USING ERRCODE = '55000';
  END IF;
END
$precheck$;

ALTER TABLE public.rag_chunk_halfvec ADD COLUMN IF NOT EXISTS chunking_profile_id text;

CREATE OR REPLACE FUNCTION public.rag_chunk_halfvec_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_profile text;
BEGIN
  SELECT c.chunking_profile_id INTO v_profile FROM public.document_chunks c WHERE c.id = NEW.chunk_id;
  IF v_profile IS NULL THEN
    RAISE EXCEPTION 'rag_chunk_halfvec: chunk has no chunking_profile_id' USING ERRCODE = '23502';
  END IF;
  NEW.chunking_profile_id := v_profile;
  RETURN NEW;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_chunk_halfvec_profile() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunk_halfvec_profile() TO service_role;

DROP TRIGGER IF EXISTS rag_chunk_halfvec_profile ON public.rag_chunk_halfvec;
CREATE TRIGGER rag_chunk_halfvec_profile
  BEFORE INSERT OR UPDATE ON public.rag_chunk_halfvec
  FOR EACH ROW EXECUTE FUNCTION public.rag_chunk_halfvec_profile();

CREATE OR REPLACE FUNCTION public.rag_chunk_halfvec_profile_follow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  UPDATE public.rag_chunk_halfvec h SET chunking_profile_id = NEW.chunking_profile_id
  WHERE h.chunk_id = NEW.id AND h.chunking_profile_id IS DISTINCT FROM NEW.chunking_profile_id;
  RETURN NULL;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_chunk_halfvec_profile_follow() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_chunk_halfvec_profile_follow() TO service_role;

DROP TRIGGER IF EXISTS rag_chunk_halfvec_profile_follow ON public.document_chunks;
CREATE TRIGGER rag_chunk_halfvec_profile_follow
  AFTER UPDATE OF chunking_profile_id ON public.document_chunks
  FOR EACH ROW WHEN (OLD.chunking_profile_id IS DISTINCT FROM NEW.chunking_profile_id)
  EXECUTE FUNCTION public.rag_chunk_halfvec_profile_follow();

UPDATE public.rag_chunk_halfvec h SET chunking_profile_id = c.chunking_profile_id
FROM public.document_chunks c
WHERE c.id = h.chunk_id AND h.chunking_profile_id IS DISTINCT FROM c.chunking_profile_id;

ALTER TABLE public.rag_chunk_halfvec ALTER COLUMN chunking_profile_id SET NOT NULL;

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
