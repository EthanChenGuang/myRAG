-- 1062 (plan 04-59, lexical scale gate finding 3): rag_lexical_index_advice(), a read-only report that tells the owner per site whether to
-- build 1045 (idx_document_chunks_lexical_tenant_profile). Cause: the scale gate's LS-2 and LS-8 cells. With a second tenant, or nine
-- tenants and a second chunking profile, the planner reads 1045 in every lexical plan and the leg without it is 1.1 to 3.2 times slower
-- (the C5 shape 5 to 14 times at p50); with one tenant and one profile it keeps 0401 (idx_document_chunks_lexical_tsv), which is correct.
-- So 1045 is advised where more than one tenant or more than one chunking profile holds rows with lexical text, and 0401 stays everywhere.
--
-- The function returns one row: how many tenants and chunking profiles hold lexical text, in the form 0, 1 or 2+ (never a tenant key, a
-- profile id or a per-tenant number), where the counts came from, whether btree_gin is installed, the state, size and idx_scan of 1045,
-- the idx_scan of 0401, the advice code and the CREATE INDEX CONCURRENTLY and DROP INDEX CONCURRENTLY statements of 1045. No function runs
-- either statement: building or dropping the index is an owner step from psql (quick 261208-lpgin OWNER-APPLY.md).
--
-- Counts (counts_source):
--   live_profile_index: idx_document_chunks_live_profile (tenant_key, chunking_profile_id) WHERE lexical_tsv IS NOT NULL (1026, redefined by
--     1033) is present, valid and has that definition. A loose index scan reads a few index pages: the first (tenant, profile) pair in index
--     order, the last profile of that tenant and the first pair after it (the next tenant), each an ORDER BY ... LIMIT 1 probe that only
--     this btree serves without a sort or a heap read. tenants is then exact
--     in the 0 / 1 / 2+ form. profiles is exact when the first tenant has two profiles (2+) or is the only tenant (1); when there are 2+
--     tenants and the first one has a single profile, the other tenants' profiles are not walked (that could read one probe per tenant)
--     and profiles reads 1+ (a lower bound, counts_complete false). The advice does not depend on it: 2+ tenants is build_1045 already.
--   heap_scan: that btree is absent, invalid or defined otherwise (1026 not applied). The plain count(DISTINCT) over the rows with lexical
--     text reads the heap under the 60 s statement timeout; the counts are reported in the same 0 / 1 / 2+ form (never exact numbers) and
--     are complete.
--   A database without lexical text returns 0 and 0 and the advice not_needed (unless an index of the 1045 name exists).
--
-- Advice: invalid_rebuild when an index of the 1045 name exists but is not valid or not ready (a failed concurrent build: drop it and
-- build it again); present when it is valid; else build_1045 when tenants or profiles read 2+, else not_needed.
--
-- Read-only: catalog reads, statistics reads and the bounded probe above; STABLE, SECURITY INVOKER, empty search_path,
-- statement_timeout 60s, service role only. Common file (both deployment modes); idempotent; not folded into the setup files; redefines
-- nothing, so no re-run rule.

BEGIN;

DO $lexical_index_advice_precheck$
BEGIN
  IF pg_catalog.to_regclass('public.document_chunks') IS NULL THEN
    RAISE EXCEPTION '1062: apply the setup file first' USING ERRCODE = '55000';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a
                 WHERE a.attrelid = 'public.document_chunks'::regclass AND a.attname = 'lexical_tsv' AND NOT a.attisdropped)
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a
                    WHERE a.attrelid = 'public.document_chunks'::regclass AND a.attname = 'chunking_profile_id' AND NOT a.attisdropped) THEN
    RAISE EXCEPTION '1062: apply the lexical (0401) and chunking profile migrations first' USING ERRCODE = '55000';
  END IF;
END
$lexical_index_advice_precheck$;

CREATE OR REPLACE FUNCTION public.rag_lexical_index_advice()
RETURNS TABLE (
  tenants text,
  profiles text,
  counts_source text,
  counts_complete boolean,
  btree_gin_installed boolean,
  index_name text,
  index_present boolean,
  index_valid boolean,
  index_bytes bigint,
  index_idx_scan bigint,
  base_index_idx_scan bigint,
  advice text,
  create_sql text,
  drop_sql text
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '60s'
AS $$
DECLARE
  v_name constant text := 'idx_document_chunks_lexical_tenant_profile';
  v_base constant text := 'idx_document_chunks_lexical_tsv';
  v_probe_ok boolean;
  v_first_tenant text;
  v_first_profile text;
  v_next_tenant text;
  v_last_profile text;
  v_more_tenants boolean;
  v_more_profiles boolean;
  v_tenant_count bigint;
  v_profile_count bigint;
  v_idx oid;
  v_base_idx oid;
  v_valid boolean;
BEGIN
  v_probe_ok := EXISTS (
    SELECT 1 FROM pg_catalog.pg_index i
    WHERE i.indexrelid = pg_catalog.to_regclass('public.idx_document_chunks_live_profile')
      AND i.indrelid = 'public.document_chunks'::pg_catalog.regclass
      AND i.indisvalid AND i.indisready
      AND pg_catalog.pg_get_indexdef(i.indexrelid)
        ~ 'USING btree \(tenant_key, chunking_profile_id\) WHERE \(lexical_tsv IS NOT NULL\)$'
  );

  IF v_probe_ok THEN
    counts_source := 'live_profile_index';
    -- Loose index scan: three ORDER BY ... LIMIT 1 probes in the order of the (tenant_key, chunking_profile_id) btree, so that index (whose
    -- predicate the WHERE implies) is the one path without a sort or a heap read for lexical_tsv: the first pair, the last profile of the
    -- first tenant (backward), and the first pair after those two by row comparison (the next tenant). An EXISTS form is not used: with no
    -- row to find (one tenant) the planner may take a sequential scan and read the whole heap for it.
    SELECT c.tenant_key, c.chunking_profile_id INTO v_first_tenant, v_first_profile
    FROM public.document_chunks c
    WHERE c.lexical_tsv IS NOT NULL AND c.tenant_key IS NOT NULL
    ORDER BY c.tenant_key, c.chunking_profile_id
    LIMIT 1;
    IF v_first_tenant IS NULL THEN
      tenants := '0';
      profiles := '0';
      counts_complete := true;
    ELSE
      SELECT c.chunking_profile_id INTO v_last_profile
      FROM public.document_chunks c
      WHERE c.lexical_tsv IS NOT NULL AND c.tenant_key = v_first_tenant
      ORDER BY c.tenant_key DESC, c.chunking_profile_id DESC
      LIMIT 1;
      SELECT c.tenant_key INTO v_next_tenant
      FROM public.document_chunks c
      WHERE c.lexical_tsv IS NOT NULL AND (c.tenant_key, c.chunking_profile_id) > (v_first_tenant, v_last_profile)
      ORDER BY c.tenant_key, c.chunking_profile_id
      LIMIT 1;
      v_more_tenants := v_next_tenant IS NOT NULL;
      v_more_profiles := v_last_profile IS DISTINCT FROM v_first_profile;
      tenants := CASE WHEN v_more_tenants THEN '2+' ELSE '1' END;
      IF v_more_profiles THEN
        profiles := '2+';
        counts_complete := true;
      ELSIF NOT v_more_tenants THEN
        profiles := '1';
        counts_complete := true;
      ELSE
        profiles := '1+';
        counts_complete := false;
      END IF;
    END IF;
  ELSE
    counts_source := 'heap_scan';
    SELECT pg_catalog.count(DISTINCT c.tenant_key), pg_catalog.count(DISTINCT c.chunking_profile_id)
      INTO v_tenant_count, v_profile_count
    FROM public.document_chunks c
    WHERE c.lexical_tsv IS NOT NULL AND c.tenant_key IS NOT NULL;
    tenants := CASE WHEN v_tenant_count = 0 THEN '0' WHEN v_tenant_count = 1 THEN '1' ELSE '2+' END;
    profiles := CASE WHEN v_profile_count = 0 THEN '0' WHEN v_profile_count = 1 THEN '1' ELSE '2+' END;
    counts_complete := true;
  END IF;

  btree_gin_installed := EXISTS (SELECT 1 FROM pg_catalog.pg_extension e WHERE e.extname = 'btree_gin');

  SELECT i.indexrelid, i.indisvalid AND i.indisready INTO v_idx, v_valid
  FROM pg_catalog.pg_index i
  WHERE i.indexrelid = pg_catalog.to_regclass('public.' || v_name)
    AND i.indrelid = 'public.document_chunks'::pg_catalog.regclass;
  v_base_idx := pg_catalog.to_regclass('public.' || v_base);

  index_name := v_name;
  index_present := v_idx IS NOT NULL;
  index_valid := COALESCE(v_valid, false);
  index_bytes := CASE WHEN v_idx IS NULL THEN NULL ELSE pg_catalog.pg_relation_size(v_idx) END;
  index_idx_scan := CASE WHEN v_idx IS NULL THEN NULL ELSE pg_catalog.pg_stat_get_numscans(v_idx) END;
  base_index_idx_scan := CASE WHEN v_base_idx IS NULL THEN NULL ELSE pg_catalog.pg_stat_get_numscans(v_base_idx) END;

  advice := CASE
    WHEN v_idx IS NOT NULL AND NOT index_valid THEN 'invalid_rebuild'
    WHEN v_idx IS NOT NULL THEN 'present'
    WHEN tenants = '2+' OR profiles = '2+' THEN 'build_1045'
    ELSE 'not_needed'
  END;
  create_sql := 'CREATE INDEX CONCURRENTLY IF NOT EXISTS ' || v_name
    || ' ON public.document_chunks USING gin (tenant_key, chunking_profile_id, lexical_tsv) WHERE lexical_tsv IS NOT NULL;';
  drop_sql := 'DROP INDEX CONCURRENTLY IF EXISTS public.' || v_name || ';';
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.rag_lexical_index_advice() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_lexical_index_advice() TO service_role;

COMMIT;
