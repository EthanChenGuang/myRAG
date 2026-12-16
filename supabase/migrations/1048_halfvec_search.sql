-- 1048: halfvec search (plan 12-04, role M2, marker halfvec-search). hybrid_search_chunks and rag_bm25_search_chunks get one trailing
-- parameter, p_dense_storage text DEFAULT 'float4' (float4 | halfvec), so the v2 dense reads can use the half-precision copy of 1047
-- (public.rag_chunk_halfvec, embedding::halfvec(1536) of every chunk of a tenant whose rag_halfvec_state row is converting or ready).
-- What changes, only under p_dense_storage = 'halfvec' with the legacy-column profile of 1536 dimensions and a query vector:
--   - the dense leg of hybrid_search_chunks scans rag_chunk_halfvec (h.embedding <=> $1::halfvec(1536), in the order of
--     rag_chunk_halfvec_hnsw) joined to document_chunks and documents under every predicate of the float4 branch, plus h.tenant_key = $2
--     in the join, and without c.embedding IS NOT NULL; ef_search, the iterative scan, the exact-scan count and dense_mode (ann | exact)
--     are the float4 statements;
--   - the similarity of a lexical hit (both lexical branches of each function) is computed from the copy (D-14, owner decision Q2-A of
--     12-MEASUREMENT.md): one minus the distance of the chunk's copy row to $15::halfvec(1536);
--   - readiness (D-19): a tenant whose state is not ready, or a copy index that is not valid and ready, is refused with halfvec_not_ready
--     (SQLSTATE 55000) before any row is read; the application retries once without the argument. SQL never serves float4 when asked for
--     the copy. A value other than float4 or halfvec (NULL included) is refused with invalid_dense_storage (22023). halfvec with a
--     non-legacy profile changes nothing (that profile already searches halfvec in chunk_embeddings).
-- What does not change: with the argument absent or float4 both functions run the statements of their newest bodies (1043 with the 1044
-- fallback lines, markers rs-fallback:gather and rs-fallback:first-pass, inlined here); the other parameters, the filter texts (BM25
-- parity), the lexical gather, the BM25 scoring, the 1035/1036/1043 settings blocks, the result columns, SECURITY INVOKER, VOLATILE, the
-- empty search_path and the grants (service_role only). Each definition carries SET statement_timeout = '15s' (1046 set it by ALTER
-- FUNCTION; dropping and recreating the functions would lose it). Every overload of both functions is dropped by catalog lookup first.
-- Precheck (55000): the 1043 bodies with the 1044 fallback lines are in place (or this file's own), and rag_chunk_halfvec,
-- rag_halfvec_state and rag_runtime_settings exist.
-- Operator rules: after re-running 1026 (or a file whose rule re-runs it: 0932, 0936, 0938), re-run 1035, 1036, 1043, 1044 and then this
-- file; after re-running 1035, 1036, 1043 or 1044, re-run this file; after re-running 1046, re-run this file (1046 alters the functions
-- this file defines in place, which is harmless, but this file is the source of their definitions); a later file that redefines either
-- function builds on this body and keeps SET statement_timeout = '15s'. p_dense_storage lies outside the 0938 signature, so 0938 (like 0936)
-- run on top of this file stops with 55000 and changes nothing: start that re-run order from 0932. Rollback: set RAG_DENSE_STORAGE=float4 on every deployment
-- first, then re-run 1043, 1044 and 1046 (1043 drops every overload, so the old signatures return).
-- Idempotent; one common file for both deployment modes; not folded into the setup files.

BEGIN;

DO $halfvec_search_precheck$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'
      AND pg_catalog.strpos(p.prosrc, 'lexical-gather-bounded') > 0
      AND pg_catalog.strpos(p.prosrc, 'rs-fallback:gather') > 0
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'rag_bm25_search_chunks'
      AND pg_catalog.strpos(p.prosrc, 'lexical-gather-bounded') > 0
      AND pg_catalog.strpos(p.prosrc, 'rs-fallback:gather') > 0
      AND pg_catalog.strpos(p.prosrc, 'rs-fallback:first-pass') > 0
  ) THEN
    RAISE EXCEPTION '1048: apply 1043 and 1044 first' USING ERRCODE = '55000';
  END IF;
  IF pg_catalog.to_regclass('public.rag_chunk_halfvec') IS NULL OR pg_catalog.to_regclass('public.rag_halfvec_state') IS NULL
     OR pg_catalog.to_regclass('public.rag_runtime_settings') IS NULL THEN
    RAISE EXCEPTION '1048: apply 1044 and 1047 first' USING ERRCODE = '55000';
  END IF;
END
$halfvec_search_precheck$;

DO $drop_overloads$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::pg_catalog.regprocedure AS signature
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'
  LOOP
    EXECUTE 'DROP FUNCTION ' || r.signature::text;
  END LOOP;
END
$drop_overloads$;

-- hybrid_search_chunks: the 1043 body (with the 1044 fallback line) plus p_dense_storage, the copy branch and the readiness refusal.
CREATE OR REPLACE FUNCTION public.hybrid_search_chunks(
  p_tenant_key text,
  p_profile_id text,
  p_query_embedding public.vector,
  p_lexical_tokens text[],
  p_dense_limit integer,
  p_lexical_limit integer,
  p_date_from date DEFAULT NULL,
  p_date_to date DEFAULT NULL,
  p_sources text[] DEFAULT NULL,
  p_document_ids uuid[] DEFAULT NULL,
  p_doc_types text[] DEFAULT NULL,
  p_languages text[] DEFAULT NULL,
  p_iterative_scan text DEFAULT 'off',
  p_exact_scan_cutoff integer DEFAULT 0,
  p_lexical_languages text[] DEFAULT NULL,
  p_supplier text DEFAULT NULL,
  p_amount_min numeric DEFAULT NULL,
  p_amount_max numeric DEFAULT NULL,
  p_currency text DEFAULT NULL,
  p_chunking_override jsonb DEFAULT NULL,
  p_include_undated boolean DEFAULT false,
  p_scopes text[] DEFAULT NULL,
  p_scopes_include_untagged boolean DEFAULT false,
  p_effective_on date DEFAULT NULL,
  p_version_scope jsonb DEFAULT NULL,
  p_identifiers_norm text[] DEFAULT NULL,
  p_access_keys text[] DEFAULT NULL,
  p_access_all boolean DEFAULT false,
  p_dense_storage text DEFAULT 'float4'
)
RETURNS TABLE (
  leg text,
  rank integer,
  chunk_id uuid,
  document_id uuid,
  content text,
  metadata jsonb,
  chunk_index integer,
  similarity double precision,
  lexical_score real,
  doc_type text,
  language text,
  parent_id uuid,
  section_path text[],
  chunk_kind text,
  document_filename text,
  document_created_at timestamptz,
  document_metadata jsonb,
  document_content_preview text,
  dense_mode text,
  dup_cluster_id uuid,
  is_current boolean,
  document_version integer
)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '15s'
AS $fn$
DECLARE
  v_dims integer;
  v_storage text;
  v_tsq tsquery;
  v_n integer;
  v_mode text := 'ann';
  v_filter text;
  v_date_filter text;
  v_from text;
  v_vec text;
  v_sel text;
  v_pgvector text;
  v_key text;
  v_val text;
  v_tag text;
  v_dim text;
  v_scope_region text[];
  v_scope_legal_entity text[];
  v_scope_department text[];
  v_scope_mode text := 'current';
  v_range_from date;
  v_range_to date;
  v_part text;
  v_has_eff boolean;
  v_start_d text;
  v_start_s text;
  v_lex_filter text;
  v_anchor_keys text[];
  v_live_profiles text[];
  v_lex_cap integer;
  v_lex_cap_setting text;
  v_lex_terms text[];
  v_gather_setting text;
  v_gather_limit integer;
  v_gather_left integer;
  v_gather_pool integer;
  v_gather_sql text;
  v_gather_cand text;
  v_gather_ids uuid[];
  v_gather_n integer;
  v_gather_i integer;
  v_gather_tn integer;
  v_gather_terms text[];
  v_gather_freqs double precision[];
  v_gather_counts integer[];
  v_gather_complete boolean[];
  v_gather_truncated boolean := false;
  v_gather_hit_terms text[] := '{}';
  v_gather_hit_ids uuid[] := '{}';
  v_gather_weights double precision[];
  v_gather_reltuples double precision;
  v_gather_union double precision;
  v_gather_est double precision;
  v_gather_parallel text;
  v_halfvec boolean := false;
  v_halfvec_status text;
  v_doc_types text[] := ARRAY[
    'financial_report', 'contract_legal', 'invoice_receipt',
    'product_technical', 'scanned_image', 'general'
  ];
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);

  -- D-09, D-10: no keys while enforcement is on is refused; an empty key array never means "no filter".
  IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
    RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
  END IF;
  IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
    RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
  END IF;
  -- 04.2-40: the access slot carries the keys only on a restricted call; the 0930 predicate reads it only then, the identifier anchor always.
  v_anchor_keys := CASE WHEN p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false) THEN p_access_keys END;

  IF p_dense_limit NOT BETWEEN 0 AND 200 OR p_lexical_limit NOT BETWEEN 0 AND 200 OR p_exact_scan_cutoff NOT BETWEEN 0 AND 100000 THEN
    RAISE EXCEPTION 'hybrid_search_chunks: limit out of range' USING ERRCODE = '22023';
  END IF;
  IF p_iterative_scan NOT IN ('off', 'relaxed_order', 'strict_order') THEN
    RAISE EXCEPTION 'hybrid_search_chunks: invalid iterative scan mode' USING ERRCODE = '22023';
  END IF;
  -- 1048 (halfvec-search): which stored form the dense reads use. A whitelist before any use; the value never enters the SQL text.
  IF p_dense_storage IS NULL OR p_dense_storage NOT IN ('float4', 'halfvec') THEN
    RAISE EXCEPTION 'invalid_dense_storage: float4 or halfvec' USING ERRCODE = '22023';
  END IF;

  IF p_chunking_override IS NOT NULL AND jsonb_typeof(p_chunking_override) <> 'object' THEN
    RAISE EXCEPTION 'hybrid_search_chunks: invalid chunking override' USING ERRCODE = '22023';
  END IF;
  IF p_chunking_override IS NOT NULL THEN
    FOR v_key, v_val IN SELECT key, value FROM jsonb_each_text(p_chunking_override) LOOP
      IF NOT EXISTS (SELECT 1 FROM public.chunking_profiles cp WHERE cp.doc_type = v_key AND cp.id = v_val) THEN
        RAISE EXCEPTION 'hybrid_search_chunks: unknown chunking profile in override' USING ERRCODE = '22023';
      END IF;
    END LOOP;
  END IF;

  IF p_scopes IS NOT NULL THEN
    FOREACH v_tag IN ARRAY p_scopes LOOP
      v_dim := CASE WHEN v_tag IS NULL OR strpos(v_tag, ':') = 0 THEN NULL ELSE split_part(v_tag, ':', 1) END;
      IF v_dim IS NULL OR length(v_tag) <= length(v_dim) + 1 THEN
        RAISE EXCEPTION 'invalid_scope: a tag is dimension:value' USING ERRCODE = '22023';
      ELSIF v_dim = 'region' THEN
        v_scope_region := array_append(v_scope_region, v_tag);
      ELSIF v_dim = 'legal_entity' THEN
        v_scope_legal_entity := array_append(v_scope_legal_entity, v_tag);
      ELSIF v_dim = 'department' THEN
        v_scope_department := array_append(v_scope_department, v_tag);
      ELSE
        RAISE EXCEPTION 'invalid_scope: unknown dimension' USING ERRCODE = '22023';
      END IF;
    END LOOP;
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
  IF p_identifiers_norm IS NOT NULL AND pg_catalog.cardinality(p_identifiers_norm) > 100 THEN
    RAISE EXCEPTION 'hybrid_search_chunks: at most 100 identifiers' USING ERRCODE = '22023';
  END IF;

  SELECT e.dims, e.storage INTO v_dims, v_storage FROM public.embedding_profiles e WHERE e.id = p_profile_id;
  IF v_dims IS NULL OR v_storage NOT IN ('legacy_column', 'halfvec') THEN
    RAISE EXCEPTION 'embedding_profile_mismatch: unknown profile' USING ERRCODE = '22023';
  END IF;
  IF p_dense_limit > 0 AND (p_query_embedding IS NULL OR public.vector_dims(p_query_embedding) <> v_dims) THEN
    RAISE EXCEPTION 'embedding_profile_mismatch: dims' USING ERRCODE = '22000';
  END IF;

  -- 1048 (halfvec-search, D-19): halfvec reads the half-precision copy (rag_chunk_halfvec, 1047) for the legacy-column profile of 1536
  -- dimensions whenever a query vector is given. A tenant whose copy is not ready, or a copy index that is not valid, is refused with
  -- halfvec_not_ready (55000) and nothing is returned, so the caller retries without the argument; SQL never serves float4 when asked for
  -- the copy. A non-legacy profile already searches halfvec in chunk_embeddings, so halfvec changes nothing for it.
  v_halfvec := p_dense_storage = 'halfvec' AND v_storage = 'legacy_column' AND v_dims = 1536
    AND p_query_embedding IS NOT NULL AND public.vector_dims(p_query_embedding) = 1536;
  IF v_halfvec THEN
    SELECT s.status INTO v_halfvec_status FROM public.rag_halfvec_state s WHERE s.tenant_key = p_tenant_key;
    IF v_halfvec_status IS DISTINCT FROM 'ready' OR NOT COALESCE((
      SELECT i.indisvalid AND i.indisready FROM pg_catalog.pg_index i
      WHERE i.indexrelid = pg_catalog.to_regclass('public.rag_chunk_halfvec_hnsw')
    ), false) THEN
      RAISE EXCEPTION 'halfvec_not_ready' USING ERRCODE = '55000';
    END IF;
  END IF;

  CREATE TEMP TABLE pg_temp._hybrid_eff_profile (doc_type text PRIMARY KEY, profile_id text) ON COMMIT DROP;
  INSERT INTO pg_temp._hybrid_eff_profile (doc_type, profile_id)
  SELECT dt.doc_type,
         COALESCE(
           NULLIF(trim(both FROM p_chunking_override ->> dt.doc_type), ''),
           (SELECT cp.id FROM public.chunking_profiles cp WHERE cp.doc_type = dt.doc_type AND cp.status = 'active' ORDER BY cp.id LIMIT 1),
           'legacy'
         )
  FROM unnest(v_doc_types) AS dt(doc_type);

  IF COALESCE(p_include_undated, false) THEN
    v_date_filter :=
      ' AND ($3::date IS NULL OR c.doc_date >= $3 OR c.doc_date IS NULL)'
      || ' AND ($4::date IS NULL OR c.doc_date <= $4 OR c.doc_date IS NULL)';
  ELSE
    v_date_filter :=
      ' AND ($3::date IS NULL OR c.doc_date >= $3)'
      || ' AND ($4::date IS NULL OR c.doc_date <= $4)';
  END IF;

  v_filter :=
    ' c.tenant_key = $2 AND c.is_current AND c.status IN (''ready'', ''variant'')'
    || ' AND EXISTS (SELECT 1 FROM pg_temp._hybrid_eff_profile ep WHERE ep.doc_type = c.doc_type AND ('
    || '   c.chunking_profile_id = ep.profile_id'
    || '   OR (ep.profile_id <> ''legacy'' AND c.chunking_profile_id = ''legacy'' AND c.chunk_kind IN (''image'', ''invoice_header''))'
    || '   OR (ep.profile_id <> ''legacy'' AND c.chunking_profile_id = ''legacy'''
    || '       AND NOT EXISTS (SELECT 1 FROM public.document_chunks c2 WHERE c2.document_id = c.document_id'
    || '         AND c2.tenant_key = $2 AND c2.is_current AND c2.chunking_profile_id = ep.profile_id))'
    || ' ))'
    || v_date_filter
    || ' AND ($5::text[] IS NULL OR (cardinality($5) > 0 AND c.source = ANY($5)))'
    || ' AND ($6::uuid[] IS NULL OR c.document_id = ANY($6))'
    || ' AND ($7::text[] IS NULL OR c.doc_type = ANY($7))'
    || ' AND ($8::text[] IS NULL OR c.language = ANY($8) OR (c.language = ''und'' AND d.language = ANY($8)))'
    || ' AND ($9::text IS NULL OR strpos(lower(d.supplier_name), lower($9)) > 0 OR d.supplier_tax_id = $9)'
    || ' AND ($10::numeric IS NULL OR d.gross_total >= $10)'
    || ' AND ($11::numeric IS NULL OR d.gross_total <= $11)'
    || ' AND ($12::text IS NULL OR d.currency = $12) ';

  IF v_scope_region IS NOT NULL THEN
    v_filter := v_filter || ' AND (c.scopes && $16::text[] OR ($19::boolean'
      || ' AND NOT EXISTS (SELECT 1 FROM unnest(c.scopes) AS s(tag) WHERE starts_with(s.tag, ''region:'')))) ';
  END IF;
  IF v_scope_legal_entity IS NOT NULL THEN
    v_filter := v_filter || ' AND (c.scopes && $17::text[] OR ($19::boolean'
      || ' AND NOT EXISTS (SELECT 1 FROM unnest(c.scopes) AS s(tag) WHERE starts_with(s.tag, ''legal_entity:'')))) ';
  END IF;
  IF v_scope_department IS NOT NULL THEN
    v_filter := v_filter || ' AND (c.scopes && $18::text[] OR ($19::boolean'
      || ' AND NOT EXISTS (SELECT 1 FROM unnest(c.scopes) AS s(tag) WHERE starts_with(s.tag, ''department:'')))) ';
  END IF;
  IF p_effective_on IS NOT NULL THEN
    v_filter := v_filter || ' AND (c.effective_from IS NULL OR c.effective_from <= $20::date)'
      || ' AND (c.effective_to IS NULL OR c.effective_to >= $20::date) ';
  END IF;

  IF p_identifiers_norm IS NOT NULL THEN
    v_filter := v_filter || ' AND /* identifier-document-filter:begin */ c.document_id IN (SELECT ic.document_id FROM public.document_chunks ic WHERE ic.tenant_key = $2 AND ic.status IN (''ready'', ''variant'') AND ic.identifiers_norm OPERATOR(pg_catalog.&&) $23::text[] AND ($24::text[] IS NULL OR ic.access_groups OPERATOR(pg_catalog.&&) $24::text[])) /* identifier-document-filter:end */ ';
  END IF;

  -- D-11, D-12: the caller's keys overlap the chunk's and its document's labels, before every ORDER BY and LIMIT (probe, dense, lexical).
  -- v_filter is one string for the three queries, so $24 is one fixed slot bound to p_access_keys in all three USING lists. p_access_all
  -- (admin) is decided here and never bound. Without keys (switch off) the text is exactly the 0856 text.
  IF p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false) THEN
    v_filter := v_filter || ' AND c.access_groups && $24::text[]'
      || ' AND d.access_groups && $24::text[] ';
  END IF;

  -- D-12: a range keeps a version whose period overlaps it. Start: effective_from when the column exists and is set, else the creation date
  -- (UTC); end: effective_to, else the successor's start (exclusive), else open. The effective-date columns are probed, so the same body
  -- runs on a database without them.
  IF v_scope_mode = 'range' THEN
    v_has_eff := (
      SELECT pg_catalog.count(*) = 2 FROM pg_catalog.pg_attribute
      WHERE attrelid = 'public.documents'::pg_catalog.regclass AND attname IN ('effective_from', 'effective_to') AND NOT attisdropped
    );
    IF v_has_eff THEN
      v_start_d := 'COALESCE(d.effective_from, (d.created_at AT TIME ZONE ''UTC'')::date)';
      v_start_s := 'COALESCE(s.effective_from, (s.created_at AT TIME ZONE ''UTC'')::date)';
    ELSE
      v_start_d := '(d.created_at AT TIME ZONE ''UTC'')::date';
      v_start_s := '(s.created_at AT TIME ZONE ''UTC'')::date';
    END IF;
    v_filter := v_filter
      || ' AND ($22::date IS NULL OR ' || v_start_d || ' <= $22::date)'
      || ' AND ($21::date IS NULL OR '
      || CASE WHEN v_has_eff THEN '(d.effective_to IS NOT NULL AND d.effective_to >= $21::date) OR (d.effective_to IS NULL AND ' ELSE '(' END
      || 'NOT EXISTS (SELECT 1 FROM public.documents s WHERE s.id = d.superseded_by AND s.tenant_key = $2 AND '
      || v_start_s || ' <= $21::date))) ';
  END IF;

  v_sel :=
    ' c.id, c.document_id, c.content, c.metadata, c.chunk_index, %s, %s, c.doc_type, c.language,'
    || ' c.parent_id, c.section_path, c.chunk_kind,'
    || ' d.filename, d.created_at, d.metadata, left(d.content, 200), %L::text, c.dup_cluster_id, c.is_current, d.version ';

  IF p_dense_limit > 0 THEN
    IF v_halfvec THEN
      -- 1048 (halfvec-search): the copy, scanned in the order of rag_chunk_halfvec_hnsw, under every predicate of v_filter and the copy's
      -- own tenant key; no c.embedding IS NOT NULL (a copy row is the vector). ef_search, the iterative scan and the exact-scan count are
      -- the statements of the float4 branch.
      v_from := ' public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id AND h.tenant_key = $2'
        || ' JOIN public.documents d ON d.id = c.document_id ';
      v_vec := 'h.embedding OPERATOR(public.<=>) $1::public.halfvec(1536)';
    ELSIF v_storage = 'legacy_column' THEN
      v_from := ' public.document_chunks c JOIN public.documents d ON d.id = c.document_id ';
      v_vec := format('c.embedding OPERATOR(public.<=>) $1::public.vector(%s)', v_dims);
      v_filter := v_filter || ' AND c.embedding IS NOT NULL ';
    ELSE
      v_from := format(
        ' public.chunk_embeddings e JOIN public.document_chunks c ON c.id = e.chunk_id AND e.profile_id = %L'
        || ' JOIN public.documents d ON d.id = c.document_id ',
        p_profile_id
      );
      v_vec := format('(e.embedding::public.halfvec(%1$s)) OPERATOR(public.<=>) $1::public.halfvec(%1$s)', v_dims);
    END IF;

    IF p_exact_scan_cutoff > 0 THEN
      EXECUTE 'SELECT count(*)::int FROM (SELECT 1 FROM ' || v_from || ' WHERE ' || v_filter || ' LIMIT $13) s'
        INTO v_n
        USING p_query_embedding, p_tenant_key, p_date_from, p_date_to, p_sources, p_document_ids, p_doc_types, p_languages,
          p_supplier, p_amount_min, p_amount_max, p_currency, p_exact_scan_cutoff + 1, p_lexical_languages, p_query_embedding,
          v_scope_region, v_scope_legal_entity, v_scope_department, COALESCE(p_scopes_include_untagged, false), p_effective_on,
        v_range_from, v_range_to, p_identifiers_norm, v_anchor_keys;
      IF v_n <= p_exact_scan_cutoff THEN v_mode := 'exact'; END IF;
    END IF;

    IF v_mode = 'ann' THEN
      PERFORM set_config('hnsw.ef_search', least(greatest(p_dense_limit * 2, 100), 1000)::text, true);
      IF p_iterative_scan <> 'off' THEN
        SELECT extversion INTO v_pgvector FROM pg_catalog.pg_extension WHERE extname = 'vector';
        IF v_pgvector IS NULL OR (string_to_array(v_pgvector, '.'))[1:2]::int[] < ARRAY[0, 8] THEN
          RAISE EXCEPTION 'iterative_scan_unsupported' USING ERRCODE = '22023';
        END IF;
        PERFORM set_config('hnsw.iterative_scan', p_iterative_scan, true);
      END IF;
    END IF;

    RETURN QUERY EXECUTE
      'WITH hits AS MATERIALIZED (SELECT c.id AS hid, ' || v_vec || ' AS dist FROM ' || v_from || ' WHERE ' || v_filter
      || CASE WHEN v_mode = 'exact' THEN ') ' ELSE ' ORDER BY ' || v_vec || ' LIMIT $13) ' END
      || ', top AS (SELECT hid, dist, (row_number() OVER (ORDER BY dist + 0, hid))::integer AS rnk FROM hits ORDER BY dist + 0, hid LIMIT $13) '
      || 'SELECT ''dense''::text, t.rnk, ' || format(v_sel, '(1 - t.dist)::double precision', 'NULL::real', v_mode)
      || ' FROM top t JOIN public.document_chunks c ON c.id = t.hid JOIN public.documents d ON d.id = c.document_id ORDER BY t.rnk'
      USING p_query_embedding, p_tenant_key, p_date_from, p_date_to, p_sources, p_document_ids, p_doc_types, p_languages,
        p_supplier, p_amount_min, p_amount_max, p_currency, p_dense_limit, p_lexical_languages, p_query_embedding,
        v_scope_region, v_scope_legal_entity, v_scope_department, COALESCE(p_scopes_include_untagged, false), p_effective_on,
        v_range_from, v_range_to, p_identifiers_norm, v_anchor_keys;
  END IF;

  v_tsq := public.rag_lexical_tsquery(p_lexical_tokens);
  IF p_lexical_limit > 0 AND v_tsq IS NOT NULL THEN
    v_lex_filter := replace(v_filter, ' AND c.embedding IS NOT NULL ', '');
    -- 1026: the chunking profiles a row can pass the profile test with (each doc type's effective profile, plus legacy when one is not
    -- legacy), as a plain column test so the planner can start from idx_document_chunks_live_profile instead of every row matching the
    -- tsquery. The EXISTS implies it, so the leg returns the same rows. The dense query text is unchanged.
    SELECT pg_catalog.array_agg(DISTINCT x.profile_id ORDER BY x.profile_id) INTO v_live_profiles
    FROM (
      SELECT ep.profile_id FROM pg_temp._hybrid_eff_profile ep
      UNION
      SELECT 'legacy'::text WHERE EXISTS (SELECT 1 FROM pg_temp._hybrid_eff_profile ep2 WHERE ep2.profile_id <> 'legacy')
    ) AS x;
    v_lex_filter := v_lex_filter || ' AND /* live-profile-filter */ c.chunking_profile_id = ANY ('
      || pg_catalog.quote_literal(v_live_profiles::text) || '::text[]) ';
    -- D-40: superseded chunks have no vectors, so only this leg widens. A superseded row is ready, not provisional, of a ready document
    -- of this tenant that is not current, and its content differs from its successor's (a re-publish of the same text is left out).
    IF v_scope_mode IN ('all', 'range') THEN
      v_lex_filter := replace(
        replace(v_lex_filter, ' c.tenant_key = $2 AND c.is_current AND ',
          ' c.tenant_key = $2 AND (c.is_current OR (NOT c.is_current AND NOT c.provisional AND d.tenant_key = $2 AND NOT d.is_current'
          || ' AND d.status = ''ready'' AND NOT d.provisional AND d.superseded_by IS NOT NULL'
          || ' AND EXISTS (SELECT 1 FROM public.documents sd WHERE sd.id = d.superseded_by AND sd.tenant_key = $2'
          || ' AND sd.content_hash IS DISTINCT FROM d.content_hash))) AND '),
        'c2.is_current AND c2.chunking_profile_id', 'c2.is_current = c.is_current AND c2.chunking_profile_id'
      );
    END IF;
    -- 1035: the candidate cap. Unset: the BM25 first-pass cap of the app (bm25CandidateLimit), min(2000, max(500, 5 x limit)). The session
    -- setting rag.lexical_candidate_limit overrides it: 0 ranks every match (the 1026 behaviour), a positive integer is the cap (at least
    -- the limit, at most 100000); any other value keeps the default.
    v_lex_cap_setting := pg_catalog.current_setting('rag.lexical_candidate_limit', true);
    IF v_lex_cap_setting ~ '^[0-9]{1,6}$' AND v_lex_cap_setting::integer = 0 THEN
      v_lex_cap := NULL;
    ELSIF v_lex_cap_setting ~ '^[0-9]{1,6}$' THEN
      v_lex_cap := LEAST(GREATEST(v_lex_cap_setting::integer, p_lexical_limit), 100000);
    ELSE
      v_lex_cap := LEAST(2000, GREATEST(500, 5 * p_lexical_limit));
    END IF;
    -- The lexemes of the OR tsquery, one per term (rag_lexical_tsquery admits no quote, backslash or space in a token, so its text form
    -- splits on ' | ' and each term is the quoted lexeme).
    SELECT pg_catalog.array_agg(DISTINCT pg_catalog.btrim(x.term, ''''))
    INTO v_lex_terms
    FROM pg_catalog.regexp_split_to_table(v_tsq::text, ' \| ') AS x(term);
    -- 1043 (plan 04-53, lexical-gather-bounded): the session setting rag.lexical_gather_limit (H) bounds the gather of the capped query.
    -- Unset, '0' or any value that is not a positive integer of at most 7 digits (and the uncapped '0' path of rag.lexical_candidate_limit):
    -- the 1035 statement below runs unchanged. A positive H (at least the cap, at most 1000000) gathers the matches term by term, rarest
    -- first, at most H (term, row) hits in total; see the ELSE branch.
    v_gather_setting := COALESCE(NULLIF(pg_catalog.current_setting('rag.lexical_gather_limit', true), ''), (SELECT rs_1044.value FROM public.rag_runtime_settings rs_1044 WHERE rs_1044.key = 'lexical_gather_limit')) /* rs-fallback:gather */;
    IF v_lex_cap IS NOT NULL AND COALESCE(pg_catalog.cardinality(v_lex_terms), 0) > 0
       AND (CASE WHEN v_gather_setting ~ '^[0-9]{1,7}$' THEN v_gather_setting::integer ELSE 0 END) > 0 THEN
      v_gather_limit := LEAST(GREATEST(v_gather_setting::integer, v_lex_cap), 1000000);
      v_gather_pool := LEAST(v_gather_limit, 4 * v_lex_cap);
    END IF;
    IF v_gather_limit IS NULL THEN
    RETURN QUERY EXECUTE
      'WITH hits AS MATERIALIZED (SELECT c.id AS hid, ts_rank_cd(c.lexical_tsv, $1, 1) AS score'
      || CASE WHEN v_lex_cap IS NULL THEN
        ' FROM public.document_chunks c JOIN public.documents d ON d.id = c.document_id WHERE ' || v_lex_filter
        || ' AND ($14::text[] IS NULL OR (cardinality($14) > 0 AND (c.language = ANY($14) OR (c.language = ''und'' AND d.language = ANY($14)))))'
        || ' AND c.lexical_tsv @@ $1'
      ELSE
        -- 1035 (debug lexical-leg-unbounded-rank): the matching rows are found term by term from the GIN index, ids only (a one-lexeme
        -- tsquery needs no recheck, so no lexical_tsv is read), under the same filter text; at most the cap of them, those covering the
        -- rarest terms first (sum of ln(1 + (N - n + 0.5) / (n + 0.5)) over the terms a row matches, N the matching rows, n those of the
        -- term), are read and ranked with ts_rank_cd. With N at most the cap every match is ranked, so the rows, ranks and scores are
        -- the 1026 ones.
        ' FROM (WITH q AS MATERIALIZED (SELECT u.term, pg_catalog.quote_literal(u.term)::pg_catalog.tsquery AS tsq'
        || ' FROM pg_catalog.unnest($25::text[]) AS u(term)), '
        || 'hit AS MATERIALIZED (SELECT q.term, m.mid FROM q CROSS JOIN LATERAL (SELECT c.id AS mid'
        || ' FROM public.document_chunks c JOIN public.documents d ON d.id = c.document_id WHERE ' || v_lex_filter
        || ' AND ($14::text[] IS NULL OR (cardinality($14) > 0 AND (c.language = ANY($14) OR (c.language = ''und'' AND d.language = ANY($14)))))'
        || ' AND c.lexical_tsv @@ q.tsq) AS m), '
        || 'df AS (SELECT hit.term, pg_catalog.count(*)::double precision AS n FROM hit GROUP BY hit.term), '
        || 'tot AS (SELECT pg_catalog.count(DISTINCT hit.mid)::double precision AS n FROM hit) '
        || 'SELECT hit.mid FROM hit JOIN df ON df.term = hit.term CROSS JOIN tot GROUP BY hit.mid'
        || ' ORDER BY pg_catalog.sum(pg_catalog.ln(1 + (tot.n - df.n + 0.5) / (df.n + 0.5))) DESC, hit.mid LIMIT $26) AS cand'
        || ' JOIN public.document_chunks c ON c.id = cand.mid'
      END
      || ' ORDER BY score DESC, c.id LIMIT $13) '
      || 'SELECT ''lexical''::text, (row_number() OVER (ORDER BY t.score DESC, t.hid))::integer, '
      || format(
        v_sel,
        CASE WHEN v_halfvec THEN '(1 - ((SELECT h.embedding FROM public.rag_chunk_halfvec h WHERE h.chunk_id = c.id AND h.tenant_key = $2) OPERATOR(public.<=>) $15::public.halfvec(1536)))::double precision'
          WHEN v_storage = 'legacy_column' AND p_query_embedding IS NOT NULL
          THEN format('(1 - (c.embedding OPERATOR(public.<=>) $15::public.vector(%s)))::double precision', v_dims)
          ELSE 'NULL::double precision' END,
        't.score::real',
        'n/a'
      )
      || ' FROM hits t JOIN public.document_chunks c ON c.id = t.hid JOIN public.documents d ON d.id = c.document_id ORDER BY t.score DESC, t.hid'
      USING v_tsq, p_tenant_key, p_date_from, p_date_to, p_sources, p_document_ids, p_doc_types, p_languages,
        p_supplier, p_amount_min, p_amount_max, p_currency, p_lexical_limit, p_lexical_languages, p_query_embedding,
        v_scope_region, v_scope_legal_entity, v_scope_department, COALESCE(p_scopes_include_untagged, false), p_effective_on,
        v_range_from, v_range_to, p_identifiers_norm, v_anchor_keys, v_lex_terms, v_lex_cap;
    ELSE
      -- Term order: rarest first by the pg_stats element frequency of document_chunks.lexical_tsv (0 for a lexeme it does not list), then
      -- lexeme order; without a readable pg_stats row every frequency is 0 and the order is the lexeme order. Only the caller's own lexemes
      -- are looked up, and nothing from pg_stats is returned.
      SELECT pg_catalog.array_agg(o.term ORDER BY o.freq, o.term COLLATE "C"),
             pg_catalog.array_agg(o.freq ORDER BY o.freq, o.term COLLATE "C")
      INTO v_gather_terms, v_gather_freqs
      FROM (
        SELECT t.term, COALESCE((
          SELECT pg_catalog.max(e.freq)::double precision
          FROM pg_catalog.pg_stats s
          CROSS JOIN LATERAL ROWS FROM (pg_catalog.unnest(s.most_common_elems::text::text[]), pg_catalog.unnest(s.most_common_elem_freqs))
            AS e(elem, freq)
          WHERE s.schemaname = 'public' AND s.tablename = 'document_chunks' AND s.attname = 'lexical_tsv' AND NOT s.inherited
            AND e.elem IS NOT NULL AND e.elem = t.term
        ), 0::double precision) AS freq
        FROM pg_catalog.unnest(v_lex_terms) AS t(term)
      ) AS o;
      v_gather_tn := pg_catalog.cardinality(v_gather_terms);
      v_gather_counts := pg_catalog.array_fill(0, ARRAY[v_gather_tn]);
      v_gather_complete := pg_catalog.array_fill(false, ARRAY[v_gather_tn]);
      -- One term's matches under the full lexical filter (the 1035 hit CTE text), ids only, at most the budget left plus one.
      v_gather_sql := '/* lexical-gather-bounded */ WITH q AS MATERIALIZED (SELECT pg_catalog.quote_literal($27::text)::pg_catalog.tsquery AS tsq)'
        || ' SELECT pg_catalog.array_agg(m.mid) FROM q CROSS JOIN LATERAL (SELECT c.id AS mid'
        || ' FROM public.document_chunks c JOIN public.documents d ON d.id = c.document_id WHERE ' || v_lex_filter
        || ' AND ($14::text[] IS NULL OR (cardinality($14) > 0 AND (c.language = ANY($14) OR (c.language = ''und'' AND d.language = ANY($14)))))'
        || ' AND c.lexical_tsv @@ q.tsq LIMIT $28) AS m';
      -- A parallel bitmap heap scan under LIMIT would keep a non-deterministic subset: no parallel workers for the gather.
      v_gather_parallel := pg_catalog.current_setting('max_parallel_workers_per_gather');
      PERFORM pg_catalog.set_config('max_parallel_workers_per_gather', '0', true);
      v_gather_left := v_gather_limit;
      FOR v_gather_i IN 1 .. v_gather_tn LOOP
        EXECUTE v_gather_sql INTO v_gather_ids
          USING v_tsq, p_tenant_key, p_date_from, p_date_to, p_sources, p_document_ids, p_doc_types, p_languages,
          p_supplier, p_amount_min, p_amount_max, p_currency, p_lexical_limit, p_lexical_languages, p_query_embedding,
          v_scope_region, v_scope_legal_entity, v_scope_department, COALESCE(p_scopes_include_untagged, false), p_effective_on,
          v_range_from, v_range_to, p_identifiers_norm, v_anchor_keys, v_lex_terms, v_lex_cap,
          v_gather_terms[v_gather_i], v_gather_left + 1;
        v_gather_n := COALESCE(pg_catalog.cardinality(v_gather_ids), 0);
        -- Truncated only when a term returns more rows than the budget left (a term read with a budget of 0 and no match is complete), so
        -- a call is truncated exactly when the sum of the per-term matches exceeds H; later terms are never read.
        IF v_gather_n > v_gather_left THEN
          v_gather_ids := v_gather_ids[1:v_gather_left];
          v_gather_n := v_gather_left;
          v_gather_truncated := true;
        ELSE
          v_gather_complete[v_gather_i] := true;
        END IF;
        v_gather_counts[v_gather_i] := v_gather_n;
        IF v_gather_n > 0 THEN
          v_gather_hit_terms := v_gather_hit_terms || pg_catalog.array_fill(v_gather_terms[v_gather_i], ARRAY[v_gather_n]);
          v_gather_hit_ids := v_gather_hit_ids || v_gather_ids;
        END IF;
        v_gather_left := v_gather_left - v_gather_n;
        EXIT WHEN v_gather_truncated;
      END LOOP;
      PERFORM pg_catalog.set_config('max_parallel_workers_per_gather', v_gather_parallel, true);
      IF NOT v_gather_truncated THEN
        -- Every match was gathered: the 1035 selection over the same (term, row) pairs, in the 1035 term order, so df, tot, the candidates
        -- and the ranked rows are the 1035 ones.
        SELECT pg_catalog.array_agg(h.term ORDER BY pg_catalog.array_position(v_lex_terms, h.term), h.ord),
               pg_catalog.array_agg(h.mid ORDER BY pg_catalog.array_position(v_lex_terms, h.term), h.ord)
        INTO v_gather_hit_terms, v_gather_hit_ids
        FROM ROWS FROM (pg_catalog.unnest(v_gather_hit_terms), pg_catalog.unnest(v_gather_hit_ids)) WITH ORDINALITY AS h(term, mid, ord);
        v_gather_cand :=
          ' FROM (WITH hit AS MATERIALIZED (SELECT h.term, h.mid'
          || ' FROM ROWS FROM (pg_catalog.unnest($27::text[]), pg_catalog.unnest($28::uuid[])) AS h(term, mid)), '
          || 'df AS (SELECT hit.term, pg_catalog.count(*)::double precision AS n FROM hit GROUP BY hit.term), '
          || 'tot AS (SELECT pg_catalog.count(DISTINCT hit.mid)::double precision AS n FROM hit) '
          || 'SELECT hit.mid FROM hit JOIN df ON df.term = hit.term CROSS JOIN tot GROUP BY hit.mid'
          || ' ORDER BY pg_catalog.sum(pg_catalog.ln(1 + (tot.n - df.n + 0.5) / (df.n + 0.5))) DESC, hit.mid LIMIT $26) AS cand'
          || ' JOIN public.document_chunks c ON c.id = cand.mid';
      ELSE
        -- A term was cut: weights per term, ln(1 + (N - n + 0.5) / (n + 0.5)), n exact for a complete term, else estimated from the
        -- gathered rows and the pg_stats frequency; the top min(H, 4 x cap) rows by the gathered weights are rescored over every term
        -- (each row's lexical_tsv detoasted once: its lexemes as an array, kept apart by OFFSET 0).
        SELECT GREATEST(COALESCE(pc.reltuples, 0)::double precision, 1) INTO v_gather_reltuples
        FROM pg_catalog.pg_class pc WHERE pc.oid = 'public.document_chunks'::pg_catalog.regclass;
        v_gather_reltuples := COALESCE(v_gather_reltuples, 1);
        v_gather_weights := '{}';
        v_gather_union := 1;
        FOR v_gather_i IN 1 .. v_gather_tn LOOP
          v_gather_est := CASE WHEN v_gather_complete[v_gather_i] THEN v_gather_counts[v_gather_i]::double precision
            ELSE GREATEST(v_gather_counts[v_gather_i] + 1, v_gather_freqs[v_gather_i] * v_gather_reltuples) END;
          v_gather_weights := v_gather_weights || v_gather_est;
          v_gather_union := v_gather_union * (1 - LEAST(v_gather_est / v_gather_reltuples, 0.999));
        END LOOP;
        SELECT GREATEST(pg_catalog.count(DISTINCT x.mid)::double precision, (1 - v_gather_union) * v_gather_reltuples) INTO v_gather_union
        FROM pg_catalog.unnest(v_gather_hit_ids) AS x(mid);
        FOR v_gather_i IN 1 .. v_gather_tn LOOP
          v_gather_est := v_gather_weights[v_gather_i];
          v_gather_weights[v_gather_i] := pg_catalog.ln(1 + GREATEST(v_gather_union - v_gather_est + 0.5, 0) / (v_gather_est + 0.5));
        END LOOP;
        v_gather_cand :=
          ' FROM (WITH q AS MATERIALIZED (SELECT u.term, u.w, pg_catalog.quote_literal(u.term)::pg_catalog.tsquery AS tsq'
          || ' FROM ROWS FROM (pg_catalog.unnest($25::text[]), pg_catalog.unnest($29::double precision[])) AS u(term, w)), '
          || 'hit AS MATERIALIZED (SELECT h.term, h.mid'
          || ' FROM ROWS FROM (pg_catalog.unnest($27::text[]), pg_catalog.unnest($28::uuid[])) AS h(term, mid)), '
          || 'pre AS MATERIALIZED (SELECT hit.mid FROM hit JOIN q ON q.term = hit.term GROUP BY hit.mid'
          || ' ORDER BY pg_catalog.sum(q.w) DESC, hit.mid LIMIT $30) '
          || 'SELECT pre.mid FROM pre JOIN public.document_chunks c0 ON c0.id = pre.mid'
          || ' CROSS JOIN LATERAL (SELECT pg_catalog.tsvector_to_array(c0.lexical_tsv) AS lx OFFSET 0) AS l'
          || ' ORDER BY (SELECT pg_catalog.sum(q.w) FROM q WHERE q.term = ANY (l.lx)) DESC, pre.mid LIMIT $26) AS cand'
          || ' JOIN public.document_chunks c ON c.id = cand.mid';
      END IF;
      RETURN QUERY EXECUTE
        '/* lexical-gather-bounded */ WITH hits AS MATERIALIZED (SELECT c.id AS hid, ts_rank_cd(c.lexical_tsv, $1, 1) AS score'
        || v_gather_cand
      || ' ORDER BY score DESC, c.id LIMIT $13) '
      || 'SELECT ''lexical''::text, (row_number() OVER (ORDER BY t.score DESC, t.hid))::integer, '
      || format(
        v_sel,
        CASE WHEN v_halfvec THEN '(1 - ((SELECT h.embedding FROM public.rag_chunk_halfvec h WHERE h.chunk_id = c.id AND h.tenant_key = $2) OPERATOR(public.<=>) $15::public.halfvec(1536)))::double precision'
          WHEN v_storage = 'legacy_column' AND p_query_embedding IS NOT NULL
          THEN format('(1 - (c.embedding OPERATOR(public.<=>) $15::public.vector(%s)))::double precision', v_dims)
          ELSE 'NULL::double precision' END,
        't.score::real',
        'n/a'
      )
      || ' FROM hits t JOIN public.document_chunks c ON c.id = t.hid JOIN public.documents d ON d.id = c.document_id ORDER BY t.score DESC, t.hid'
        USING v_tsq, p_tenant_key, p_date_from, p_date_to, p_sources, p_document_ids, p_doc_types, p_languages,
          p_supplier, p_amount_min, p_amount_max, p_currency, p_lexical_limit, p_lexical_languages, p_query_embedding,
          v_scope_region, v_scope_legal_entity, v_scope_department, COALESCE(p_scopes_include_untagged, false), p_effective_on,
          v_range_from, v_range_to, p_identifiers_norm, v_anchor_keys, v_gather_terms, v_lex_cap,
          v_gather_hit_terms, v_gather_hit_ids, v_gather_weights, v_gather_pool;
    END IF;
  END IF;
END
$fn$;

REVOKE ALL ON FUNCTION public.hybrid_search_chunks(
  text, text, public.vector, text[], integer, integer, date, date, text[], uuid[], text[], text[], text, integer,
  text[], text, numeric, numeric, text, jsonb, boolean, text[], boolean, date, jsonb, text[], text[], boolean, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.hybrid_search_chunks(
  text, text, public.vector, text[], integer, integer, date, date, text[], uuid[], text[], text[], text, integer,
  text[], text, numeric, numeric, text, jsonb, boolean, text[], boolean, date, jsonb, text[], text[], boolean, text
) TO service_role;

DO $drop_overloads$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::pg_catalog.regprocedure AS signature
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'rag_bm25_search_chunks'
  LOOP
    EXECUTE 'DROP FUNCTION ' || r.signature::text;
  END LOOP;
END
$drop_overloads$;

-- rag_bm25_search_chunks: the 1043 body (with both 1044 fallback lines) plus p_dense_storage and the readiness refusal.
CREATE OR REPLACE FUNCTION public.rag_bm25_search_chunks(
  p_tenant_key text,
  p_profile_id text,
  p_query_embedding public.vector,
  p_lexical_tokens text[],
  p_lexical_limit integer,
  p_date_from date DEFAULT NULL,
  p_date_to date DEFAULT NULL,
  p_sources text[] DEFAULT NULL,
  p_document_ids uuid[] DEFAULT NULL,
  p_doc_types text[] DEFAULT NULL,
  p_languages text[] DEFAULT NULL,
  p_lexical_languages text[] DEFAULT NULL,
  p_supplier text DEFAULT NULL,
  p_amount_min numeric DEFAULT NULL,
  p_amount_max numeric DEFAULT NULL,
  p_currency text DEFAULT NULL,
  p_chunking_override jsonb DEFAULT NULL,
  p_include_undated boolean DEFAULT false,
  p_scopes text[] DEFAULT NULL,
  p_scopes_include_untagged boolean DEFAULT false,
  p_effective_on date DEFAULT NULL,
  p_version_scope jsonb DEFAULT NULL,
  p_identifiers_norm text[] DEFAULT NULL,
  p_k1 double precision DEFAULT 1.2,
  p_b double precision DEFAULT 0.75,
  p_candidate_limit integer DEFAULT 500,
  p_access_keys text[] DEFAULT NULL,
  p_access_all boolean DEFAULT false,
  p_df_mode text DEFAULT 'raw',
  p_dense_storage text DEFAULT 'float4'
)
RETURNS TABLE (
  leg text,
  rank integer,
  chunk_id uuid,
  document_id uuid,
  content text,
  metadata jsonb,
  chunk_index integer,
  similarity double precision,
  lexical_score real,
  doc_type text,
  language text,
  parent_id uuid,
  section_path text[],
  chunk_kind text,
  document_filename text,
  document_created_at timestamptz,
  document_metadata jsonb,
  document_content_preview text,
  dense_mode text,
  dup_cluster_id uuid,
  is_current boolean,
  document_version integer
)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
SET statement_timeout = '15s'
AS $fn$
DECLARE
  v_anchor_keys text[];
  v_live_profiles text[];
  v_dims integer;
  v_storage text;
  v_tsq pg_catalog.tsquery;
  v_tokens text[];
  v_idfs double precision[];
  v_filter text;
  v_date_filter text;
  v_sel text;
  v_key text;
  v_val text;
  v_tag text;
  v_dim text;
  v_scope_region text[];
  v_scope_legal_entity text[];
  v_scope_department text[];
  v_scope_mode text := 'current';
  v_range_from date;
  v_range_to date;
  v_part text;
  v_has_eff boolean;
  v_start_d text;
  v_start_s text;
  v_eff jsonb;
  v_profiles text[];
  v_status text;
  v_cluster_status text;
  v_corpus text;
  v_n double precision;
  v_avgdl double precision;
  v_pre_setting text;
  v_pre_cap integer;
  v_pass1 text;
  v_gather_setting text;
  v_gather_limit integer;
  v_gather_left integer;
  v_gather_pool integer;
  v_gather_sql text;
  v_gather_ids uuid[];
  v_gather_n integer;
  v_gather_i integer;
  v_gather_tn integer;
  v_gather_terms text[];
  v_gather_truncated boolean := false;
  v_gather_hit_terms text[] := '{}';
  v_gather_hit_ids uuid[] := '{}';
  v_gather_parallel text;
  v_halfvec boolean := false;
  v_halfvec_status text;
  v_doc_types text[] := ARRAY[
    'financial_report', 'contract_legal', 'invoice_receipt',
    'product_technical', 'scanned_image', 'general'
  ];
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);

  -- D-09, D-10: no keys while enforcement is on is refused; an empty key array never means "no filter" (as 0930).
  IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
    RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
  END IF;
  IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
    RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
  END IF;
  -- 04.2-40: the access slot carries the keys only on a restricted call; the 0930 predicate reads it only then, the identifier anchor always.
  v_anchor_keys := CASE WHEN p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false) THEN p_access_keys END;

  IF p_lexical_limit IS NULL OR p_lexical_limit NOT BETWEEN 0 AND 200
     OR p_candidate_limit IS NULL OR p_candidate_limit NOT BETWEEN 0 AND 2000 THEN
    RAISE EXCEPTION 'rag_bm25_search_chunks: limit out of range' USING ERRCODE = '22023';
  END IF;
  IF p_k1 IS NULL OR p_k1 = 'NaN'::double precision OR p_k1 < 0.5 OR p_k1 > 3 THEN
    RAISE EXCEPTION 'rag_bm25_search_chunks: k1 out of range' USING ERRCODE = '22023';
  END IF;
  IF p_b IS NULL OR p_b = 'NaN'::double precision OR p_b < 0 OR p_b > 1 THEN
    RAISE EXCEPTION 'rag_bm25_search_chunks: b out of range' USING ERRCODE = '22023';
  END IF;
  -- 04.4-17 (D-49): the statistics corpus. raw reads corpus chunks (the 0936 reads); cluster reads chunks_cluster (0905, D-46).
  IF p_df_mode IS NULL OR p_df_mode NOT IN ('raw', 'cluster') THEN
    RAISE EXCEPTION 'rag_bm25_search_chunks: df mode is raw or cluster' USING ERRCODE = '22023';
  END IF;
  v_corpus := CASE WHEN p_df_mode = 'cluster' THEN 'chunks_cluster' ELSE 'chunks' END;
  -- 1048 (halfvec-search): which stored form the dense reads use. A whitelist before any use; the value never enters the SQL text.
  IF p_dense_storage IS NULL OR p_dense_storage NOT IN ('float4', 'halfvec') THEN
    RAISE EXCEPTION 'invalid_dense_storage: float4 or halfvec' USING ERRCODE = '22023';
  END IF;

  IF p_chunking_override IS NOT NULL AND pg_catalog.jsonb_typeof(p_chunking_override) <> 'object' THEN
    RAISE EXCEPTION 'hybrid_search_chunks: invalid chunking override' USING ERRCODE = '22023';
  END IF;
  IF p_chunking_override IS NOT NULL THEN
    FOR v_key, v_val IN SELECT j.key, j.value FROM pg_catalog.jsonb_each_text(p_chunking_override) AS j(key, value) LOOP
      IF NOT EXISTS (SELECT 1 FROM public.chunking_profiles cp WHERE cp.doc_type = v_key AND cp.id = v_val) THEN
        RAISE EXCEPTION 'hybrid_search_chunks: unknown chunking profile in override' USING ERRCODE = '22023';
      END IF;
    END LOOP;
  END IF;

  IF p_scopes IS NOT NULL THEN
    FOREACH v_tag IN ARRAY p_scopes LOOP
      v_dim := CASE WHEN v_tag IS NULL OR pg_catalog.strpos(v_tag, ':') = 0 THEN NULL ELSE pg_catalog.split_part(v_tag, ':', 1) END;
      IF v_dim IS NULL OR pg_catalog.length(v_tag) <= pg_catalog.length(v_dim) + 1 THEN
        RAISE EXCEPTION 'invalid_scope: a tag is dimension:value' USING ERRCODE = '22023';
      ELSIF v_dim = 'region' THEN
        v_scope_region := pg_catalog.array_append(v_scope_region, v_tag);
      ELSIF v_dim = 'legal_entity' THEN
        v_scope_legal_entity := pg_catalog.array_append(v_scope_legal_entity, v_tag);
      ELSIF v_dim = 'department' THEN
        v_scope_department := pg_catalog.array_append(v_scope_department, v_tag);
      ELSE
        RAISE EXCEPTION 'invalid_scope: unknown dimension' USING ERRCODE = '22023';
      END IF;
    END LOOP;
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
  IF p_identifiers_norm IS NOT NULL AND pg_catalog.cardinality(p_identifiers_norm) > 100 THEN
    RAISE EXCEPTION 'hybrid_search_chunks: at most 100 identifiers' USING ERRCODE = '22023';
  END IF;

  SELECT e.dims, e.storage INTO v_dims, v_storage FROM public.embedding_profiles e WHERE e.id = p_profile_id;
  IF v_dims IS NULL OR v_storage NOT IN ('legacy_column', 'halfvec') THEN
    RAISE EXCEPTION 'embedding_profile_mismatch: unknown profile' USING ERRCODE = '22023';
  END IF;
  IF v_storage = 'legacy_column' AND p_query_embedding IS NOT NULL AND public.vector_dims(p_query_embedding) <> v_dims THEN
    RAISE EXCEPTION 'embedding_profile_mismatch: dims' USING ERRCODE = '22000';
  END IF;

  -- 1048 (halfvec-search, D-19): halfvec reads the half-precision copy (rag_chunk_halfvec, 1047) for the legacy-column profile of 1536
  -- dimensions whenever a query vector is given. A tenant whose copy is not ready, or a copy index that is not valid, is refused with
  -- halfvec_not_ready (55000) and nothing is returned, so the caller retries without the argument; SQL never serves float4 when asked for
  -- the copy. A non-legacy profile already searches halfvec in chunk_embeddings, so halfvec changes nothing for it.
  v_halfvec := p_dense_storage = 'halfvec' AND v_storage = 'legacy_column' AND v_dims = 1536
    AND p_query_embedding IS NOT NULL AND public.vector_dims(p_query_embedding) = 1536;
  IF v_halfvec THEN
    SELECT s.status INTO v_halfvec_status FROM public.rag_halfvec_state s WHERE s.tenant_key = p_tenant_key;
    IF v_halfvec_status IS DISTINCT FROM 'ready' OR NOT COALESCE((
      SELECT i.indisvalid AND i.indisready FROM pg_catalog.pg_index i
      WHERE i.indexrelid = pg_catalog.to_regclass('public.rag_chunk_halfvec_hnsw')
    ), false) THEN
      RAISE EXCEPTION 'halfvec_not_ready' USING ERRCODE = '55000';
    END IF;
  END IF;

  -- The effective chunking profile of each doc type, by the rule of hybrid_search_chunks: the override, else the active profile, else legacy.
  SELECT pg_catalog.jsonb_object_agg(dt.doc_type, COALESCE(
           NULLIF(pg_catalog.btrim(p_chunking_override ->> dt.doc_type), ''),
           (SELECT cp.id FROM public.chunking_profiles cp WHERE cp.doc_type = dt.doc_type AND cp.status = 'active' ORDER BY cp.id LIMIT 1),
           'legacy'
         ))
  INTO v_eff
  FROM pg_catalog.unnest(v_doc_types) AS dt(doc_type);

  SELECT pg_catalog.array_agg(t.tok) INTO v_tokens
  FROM (
    SELECT DISTINCT u.tok
    FROM pg_catalog.unnest(COALESCE(p_lexical_tokens, '{}'::text[])) AS u(tok)
    WHERE u.tok <> '' AND pg_catalog.octet_length(u.tok) <= 255 AND u.tok !~ '[''\\[:space:]]'
    LIMIT 64
  ) AS t;
  v_tsq := public.rag_lexical_tsquery(v_tokens);

  SELECT pg_catalog.array_agg(DISTINCT j.value) INTO v_profiles
  FROM pg_catalog.jsonb_each_text(v_eff) AS j(key, value)
  WHERE p_doc_types IS NULL OR j.key = ANY (p_doc_types);

  IF p_lexical_limit = 0 OR v_tsq IS NULL OR v_profiles IS NULL
     OR (p_lexical_languages IS NOT NULL AND pg_catalog.cardinality(p_lexical_languages) = 0) THEN
    RETURN;
  END IF;

  SELECT s.status, s.cluster_status INTO v_status, v_cluster_status FROM public.rag_lexical_stats_state s WHERE s.tenant_key = p_tenant_key;
  IF v_status IS DISTINCT FROM 'ready' THEN
    RAISE EXCEPTION 'lexical_stats_not_ready: the tenant has no ready lexical statistics' USING ERRCODE = '55000';
  END IF;
  -- D-49: the caller falls back to raw BM25 on this error; it is never a refusal.
  IF p_df_mode = 'cluster' AND v_cluster_status IS DISTINCT FROM 'ready' THEN
    RAISE EXCEPTION 'lexical_cluster_stats_not_ready: the tenant has no ready cluster statistics' USING ERRCODE = '55000';
  END IF;

  SELECT COALESCE(pg_catalog.sum(lc.chunk_count), 0)::double precision,
         pg_catalog.sum(lc.total_len)::double precision / NULLIF(pg_catalog.sum(lc.chunk_count), 0)::double precision
  INTO v_n, v_avgdl
  FROM public.rag_lexical_corpus lc
  WHERE lc.tenant_key = p_tenant_key AND lc.corpus = v_corpus AND lc.chunking_profile_id = ANY (v_profiles)
    AND (p_lexical_languages IS NULL OR lc.language = ANY (p_lexical_languages) OR lc.language = 'und');
  IF v_n IS NULL OR v_n <= 0 OR v_avgdl IS NULL OR v_avgdl <= 0 THEN
    RAISE EXCEPTION 'lexical_stats_not_ready: the request statistics hold no chunk' USING ERRCODE = '55000';
  END IF;

  SELECT pg_catalog.array_agg(t.tok ORDER BY t.tok),
         pg_catalog.array_agg(pg_catalog.ln(1 + (v_n - x.df + 0.5) / (x.df + 0.5)) ORDER BY t.tok)
  INTO v_tokens, v_idfs
  FROM pg_catalog.unnest(v_tokens) AS t(tok)
  CROSS JOIN LATERAL (
    SELECT LEAST(GREATEST(COALESCE(pg_catalog.sum(d.df), 0)::double precision, 1), v_n) AS df
    FROM public.rag_lexical_df d
    WHERE d.tenant_key = p_tenant_key AND d.corpus = v_corpus AND d.lexeme = t.tok AND d.chunking_profile_id = ANY (v_profiles)
      AND (p_lexical_languages IS NULL OR d.language = ANY (p_lexical_languages) OR d.language = 'und')
  ) AS x;

  IF COALESCE(p_include_undated, false) THEN
    v_date_filter :=
      ' AND ($3::date IS NULL OR c.doc_date >= $3 OR c.doc_date IS NULL)'
      || ' AND ($4::date IS NULL OR c.doc_date <= $4 OR c.doc_date IS NULL)';
  ELSE
    v_date_filter :=
      ' AND ($3::date IS NULL OR c.doc_date >= $3)'
      || ' AND ($4::date IS NULL OR c.doc_date <= $4)';
  END IF;

  -- The lexical filter of hybrid_search_chunks (0856) with the effective-profile map bound as $24.
  v_filter :=
    ' c.tenant_key = $2 AND c.is_current AND c.status IN (''ready'', ''variant'')'
    || ' AND EXISTS (SELECT 1 FROM pg_catalog.jsonb_each_text($24::jsonb) AS ep(doc_type, profile_id) WHERE ep.doc_type = c.doc_type AND ('
    || '   c.chunking_profile_id = ep.profile_id'
    || '   OR (ep.profile_id <> ''legacy'' AND c.chunking_profile_id = ''legacy'' AND c.chunk_kind IN (''image'', ''invoice_header''))'
    || '   OR (ep.profile_id <> ''legacy'' AND c.chunking_profile_id = ''legacy'''
    || '       AND NOT EXISTS (SELECT 1 FROM public.document_chunks c2 WHERE c2.document_id = c.document_id'
    || '         AND c2.tenant_key = $2 AND c2.is_current AND c2.chunking_profile_id = ep.profile_id))'
    || ' ))'
    || v_date_filter
    || ' AND ($5::text[] IS NULL OR (pg_catalog.cardinality($5) > 0 AND c.source = ANY($5)))'
    || ' AND ($6::uuid[] IS NULL OR c.document_id = ANY($6))'
    || ' AND ($7::text[] IS NULL OR c.doc_type = ANY($7))'
    || ' AND ($8::text[] IS NULL OR c.language = ANY($8) OR (c.language = ''und'' AND d.language = ANY($8)))'
    || ' AND ($9::text IS NULL OR pg_catalog.strpos(pg_catalog.lower(d.supplier_name), pg_catalog.lower($9)) > 0 OR d.supplier_tax_id = $9)'
    || ' AND ($10::numeric IS NULL OR d.gross_total >= $10)'
    || ' AND ($11::numeric IS NULL OR d.gross_total <= $11)'
    || ' AND ($12::text IS NULL OR d.currency = $12) ';

  -- 1026: the live-profile test of the hybrid_search_chunks lexical leg, from the same effective-profile map (every doc type, not only
  -- p_doc_types). The EXISTS implies it, so the leg returns the same rows.
  SELECT pg_catalog.array_agg(DISTINCT x.profile_id ORDER BY x.profile_id) INTO v_live_profiles
  FROM (
    SELECT j.value AS profile_id FROM pg_catalog.jsonb_each_text(v_eff) AS j(key, value)
    UNION
    SELECT 'legacy'::text WHERE EXISTS (SELECT 1 FROM pg_catalog.jsonb_each_text(v_eff) AS j2(key, value) WHERE j2.value <> 'legacy')
  ) AS x;
  v_filter := v_filter || ' AND /* live-profile-filter */ c.chunking_profile_id = ANY ('
    || pg_catalog.quote_literal(v_live_profiles::text) || '::text[]) ';

  IF v_scope_region IS NOT NULL THEN
    v_filter := v_filter || ' AND (c.scopes && $16::text[] OR ($19::boolean'
      || ' AND NOT EXISTS (SELECT 1 FROM pg_catalog.unnest(c.scopes) AS s(tag) WHERE pg_catalog.starts_with(s.tag, ''region:'')))) ';
  END IF;
  IF v_scope_legal_entity IS NOT NULL THEN
    v_filter := v_filter || ' AND (c.scopes && $17::text[] OR ($19::boolean'
      || ' AND NOT EXISTS (SELECT 1 FROM pg_catalog.unnest(c.scopes) AS s(tag) WHERE pg_catalog.starts_with(s.tag, ''legal_entity:'')))) ';
  END IF;
  IF v_scope_department IS NOT NULL THEN
    v_filter := v_filter || ' AND (c.scopes && $18::text[] OR ($19::boolean'
      || ' AND NOT EXISTS (SELECT 1 FROM pg_catalog.unnest(c.scopes) AS s(tag) WHERE pg_catalog.starts_with(s.tag, ''department:'')))) ';
  END IF;
  IF p_effective_on IS NOT NULL THEN
    v_filter := v_filter || ' AND (c.effective_from IS NULL OR c.effective_from <= $20::date)'
      || ' AND (c.effective_to IS NULL OR c.effective_to >= $20::date) ';
  END IF;

  IF p_identifiers_norm IS NOT NULL THEN
    v_filter := v_filter || ' AND /* identifier-document-filter:begin */ c.document_id IN (SELECT ic.document_id FROM public.document_chunks ic WHERE ic.tenant_key = $2 AND ic.status IN (''ready'', ''variant'') AND ic.identifiers_norm OPERATOR(pg_catalog.&&) $23::text[] AND ($31::text[] IS NULL OR ic.access_groups OPERATOR(pg_catalog.&&) $31::text[])) /* identifier-document-filter:end */ ';
  END IF;

  -- D-11, D-12: the caller's keys overlap the chunk's and its document's labels, before the candidate ORDER BY and LIMIT, as 0930 does.
  -- p_access_all (admin) is decided here and never bound. Without keys (switch off) the text is exactly the 0904 text.
  IF p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false) THEN
    v_filter := v_filter || ' AND c.access_groups && $31::text[]'
      || ' AND d.access_groups && $31::text[] ';
  END IF;

  IF v_scope_mode = 'range' THEN
    v_has_eff := (
      SELECT pg_catalog.count(*) = 2 FROM pg_catalog.pg_attribute
      WHERE attrelid = 'public.documents'::pg_catalog.regclass AND attname IN ('effective_from', 'effective_to') AND NOT attisdropped
    );
    IF v_has_eff THEN
      v_start_d := 'COALESCE(d.effective_from, (d.created_at AT TIME ZONE ''UTC'')::date)';
      v_start_s := 'COALESCE(s.effective_from, (s.created_at AT TIME ZONE ''UTC'')::date)';
    ELSE
      v_start_d := '(d.created_at AT TIME ZONE ''UTC'')::date';
      v_start_s := '(s.created_at AT TIME ZONE ''UTC'')::date';
    END IF;
    v_filter := v_filter
      || ' AND ($22::date IS NULL OR ' || v_start_d || ' <= $22::date)'
      || ' AND ($21::date IS NULL OR '
      || CASE WHEN v_has_eff THEN '(d.effective_to IS NOT NULL AND d.effective_to >= $21::date) OR (d.effective_to IS NULL AND ' ELSE '(' END
      || 'NOT EXISTS (SELECT 1 FROM public.documents s WHERE s.id = d.superseded_by AND s.tenant_key = $2 AND '
      || v_start_s || ' <= $21::date))) ';
  END IF;

  -- The version-scope widening of the 0856 lexical leg.
  IF v_scope_mode IN ('all', 'range') THEN
    v_filter := pg_catalog.replace(
      pg_catalog.replace(v_filter, ' c.tenant_key = $2 AND c.is_current AND ',
        ' c.tenant_key = $2 AND (c.is_current OR (NOT c.is_current AND NOT c.provisional AND d.tenant_key = $2 AND NOT d.is_current'
        || ' AND d.status = ''ready'' AND NOT d.provisional AND d.superseded_by IS NOT NULL'
        || ' AND EXISTS (SELECT 1 FROM public.documents sd WHERE sd.id = d.superseded_by AND sd.tenant_key = $2'
        || ' AND sd.content_hash IS DISTINCT FROM d.content_hash))) AND '),
      'c2.is_current AND c2.chunking_profile_id', 'c2.is_current = c.is_current AND c2.chunking_profile_id'
    );
  END IF;

  v_sel :=
    ' c.id, c.document_id, c.content, c.metadata, c.chunk_index, %s, %s, c.doc_type, c.language,'
    || ' c.parent_id, c.section_path, c.chunk_kind,'
    || ' d.filename, d.created_at, d.metadata, pg_catalog.left(d.content, 200), %L::text, c.dup_cluster_id, c.is_current, d.version ';

  -- 1036 (debug bm25-first-pass-unbounded): the first pass. Unset (or '0', or any value that is not a positive integer) it is the 1026
  -- text: every row matching the OR tsquery is read and scored with sum(idf * ts_rank), then the candidate cap. With the session setting
  -- rag.bm25_first_pass_limit = M (a positive integer) the matches are found term by term from the GIN index, ids only (a one-lexeme
  -- tsquery needs no recheck, so no lexical_tsv is read), under the same filter text; at most max(M, p_candidate_limit) of them (at most
  -- 100000), those whose matched terms have the largest sum of the stored idf first, go through that first pass (skipped when the bound
  -- is not above the candidate cap, since every pre-selected row is then a candidate). The candidates still get exact BM25. With no more
  -- matching rows than the bound the rows, ranks and scores are the 1026 ones.
  v_pre_setting := COALESCE(NULLIF(pg_catalog.current_setting('rag.bm25_first_pass_limit', true), ''), (SELECT rs_1044.value FROM public.rag_runtime_settings rs_1044 WHERE rs_1044.key = 'bm25_first_pass_limit')) /* rs-fallback:first-pass */;
  IF v_pre_setting ~ '^[0-9]{1,6}$' AND v_pre_setting::integer > 0 THEN
    v_pre_cap := LEAST(GREATEST(v_pre_setting::integer, p_candidate_limit), 100000);
  END IF;
  IF v_pre_cap IS NULL THEN
    v_pass1 :=
      'cand AS MATERIALIZED (SELECT c.id AS hid,'
      || ' (SELECT pg_catalog.sum(q.idf * pg_catalog.ts_rank(c.lexical_tsv, q.tsq, 0)) FROM q) AS s1'
      || ' FROM public.document_chunks c JOIN public.documents d ON d.id = c.document_id WHERE ' || v_filter
      || ' AND ($14::text[] IS NULL OR (pg_catalog.cardinality($14) > 0 AND (c.language = ANY($14) OR (c.language = ''und'' AND d.language = ANY($14)))))'
      || ' AND c.lexical_tsv @@ $1 ORDER BY s1 DESC, c.id LIMIT NULLIF($27, 0)), ';
  ELSE
    v_pass1 :=
      '/* bm25-first-pass-bounded */ hit AS MATERIALIZED (SELECT q.tok, q.idf, m.mid FROM q CROSS JOIN LATERAL (SELECT c.id AS mid'
      || ' FROM public.document_chunks c JOIN public.documents d ON d.id = c.document_id WHERE ' || v_filter
      || ' AND ($14::text[] IS NULL OR (pg_catalog.cardinality($14) > 0 AND (c.language = ANY($14) OR (c.language = ''und'' AND d.language = ANY($14)))))'
      || ' AND c.lexical_tsv @@ q.tsq) AS m), '
      || 'pre AS MATERIALIZED (SELECT hit.mid FROM hit GROUP BY hit.mid ORDER BY pg_catalog.sum(hit.idf) DESC, hit.mid LIMIT $32), '
      || CASE WHEN p_candidate_limit > 0 AND v_pre_cap <= p_candidate_limit THEN
        'cand AS MATERIALIZED (SELECT pre.mid AS hid FROM pre), '
      ELSE
        'cand AS MATERIALIZED (SELECT c.id AS hid,'
        || ' (SELECT pg_catalog.sum(q.idf * pg_catalog.ts_rank(c.lexical_tsv, q.tsq, 0)) FROM q) AS s1'
        || ' FROM pre JOIN public.document_chunks c ON c.id = pre.mid ORDER BY s1 DESC, c.id LIMIT NULLIF($27, 0)), '
      END;
  END IF;

  -- 1043 (plan 04-53, lexical-gather-bounded): with the bounded first pass on, the session setting rag.lexical_gather_limit (H) bounds its
  -- gather. Unset, '0' or any value that is not a positive integer of at most 7 digits: the 1036 statement below runs unchanged. A positive
  -- H (at least the bound of the first pass, at most 1000000) gathers the matches token by token, largest stored idf first, at most H
  -- (token, row) hits in total.
  v_gather_setting := COALESCE(NULLIF(pg_catalog.current_setting('rag.lexical_gather_limit', true), ''), (SELECT rs_1044.value FROM public.rag_runtime_settings rs_1044 WHERE rs_1044.key = 'lexical_gather_limit')) /* rs-fallback:gather */;
  IF v_pre_cap IS NOT NULL AND COALESCE(pg_catalog.cardinality(v_tokens), 0) > 0
     AND (CASE WHEN v_gather_setting ~ '^[0-9]{1,7}$' THEN v_gather_setting::integer ELSE 0 END) > 0 THEN
    v_gather_limit := LEAST(GREATEST(v_gather_setting::integer, v_pre_cap), 1000000);
    v_gather_pool := LEAST(v_gather_limit, 4 * v_pre_cap);
  END IF;
  IF v_gather_limit IS NULL THEN
  RETURN QUERY EXECUTE
    'WITH q AS MATERIALIZED (SELECT u.tok, u.idf, pg_catalog.quote_literal(u.tok)::pg_catalog.tsquery AS tsq'
    || ' FROM ROWS FROM (pg_catalog.unnest($28::text[]), pg_catalog.unnest($29::double precision[])) AS u(tok, idf)), '
    || v_pass1
    || 'scored AS (SELECT cand.hid, (SELECT pg_catalog.sum(q.idf * u.tf * ($25 + 1) / (u.tf + $25 * (1 - $26 + $26 * u.dl / $30)))'
    || ' FROM (SELECT x.lexeme, pg_catalog.cardinality(x.positions)::double precision AS tf,'
    || ' (pg_catalog.sum(pg_catalog.cardinality(x.positions)) OVER ())::double precision AS dl'
    || ' FROM pg_catalog.unnest(c.lexical_tsv) AS x(lexeme, positions, weights)) u JOIN q ON q.tok = u.lexeme) AS score'
    || ' FROM cand JOIN public.document_chunks c ON c.id = cand.hid), '
    || 'top AS (SELECT s.hid, s.score, (pg_catalog.row_number() OVER (ORDER BY s.score DESC, s.hid))::integer AS rnk'
    || ' FROM scored s ORDER BY s.score DESC, s.hid LIMIT $13) '
    || 'SELECT ''lexical''::text, t.rnk, '
    || pg_catalog.format(
      v_sel,
      CASE WHEN v_halfvec THEN '(1 - ((SELECT h.embedding FROM public.rag_chunk_halfvec h WHERE h.chunk_id = c.id AND h.tenant_key = $2) OPERATOR(public.<=>) $15::public.halfvec(1536)))::double precision'
        WHEN v_storage = 'legacy_column' AND p_query_embedding IS NOT NULL
        THEN pg_catalog.format('(1 - (c.embedding OPERATOR(public.<=>) $15::public.vector(%s)))::double precision', v_dims)
        ELSE 'NULL::double precision' END,
      't.score::real',
      'n/a'
    )
    || ' FROM top t JOIN public.document_chunks c ON c.id = t.hid JOIN public.documents d ON d.id = c.document_id ORDER BY t.rnk'
    USING v_tsq, p_tenant_key, p_date_from, p_date_to, p_sources, p_document_ids, p_doc_types, p_languages,
      p_supplier, p_amount_min, p_amount_max, p_currency, p_lexical_limit, p_lexical_languages, p_query_embedding,
      v_scope_region, v_scope_legal_entity, v_scope_department, COALESCE(p_scopes_include_untagged, false), p_effective_on,
      v_range_from, v_range_to, p_identifiers_norm, v_eff, p_k1, p_b, p_candidate_limit, v_tokens, v_idfs, v_avgdl, v_anchor_keys, v_pre_cap;
  ELSE
    SELECT pg_catalog.array_agg(u.tok ORDER BY u.idf DESC, u.tok COLLATE "C") INTO v_gather_terms
    FROM ROWS FROM (pg_catalog.unnest(v_tokens), pg_catalog.unnest(v_idfs)) AS u(tok, idf);
    v_gather_tn := pg_catalog.cardinality(v_gather_terms);
    -- One token's matches under the full filter (the 1036 bounded hit CTE text), ids only, at most the budget left plus one.
    v_gather_sql := '/* lexical-gather-bounded */ WITH q AS MATERIALIZED (SELECT pg_catalog.quote_literal($33::text)::pg_catalog.tsquery AS tsq)'
      || ' SELECT pg_catalog.array_agg(m.mid) FROM q CROSS JOIN LATERAL (SELECT c.id AS mid'
      || ' FROM public.document_chunks c JOIN public.documents d ON d.id = c.document_id WHERE ' || v_filter
      || ' AND ($14::text[] IS NULL OR (pg_catalog.cardinality($14) > 0 AND (c.language = ANY($14) OR (c.language = ''und'' AND d.language = ANY($14)))))'
      || ' AND c.lexical_tsv @@ q.tsq LIMIT $34) AS m';
    v_gather_parallel := pg_catalog.current_setting('max_parallel_workers_per_gather');
    PERFORM pg_catalog.set_config('max_parallel_workers_per_gather', '0', true);
    v_gather_left := v_gather_limit;
    FOR v_gather_i IN 1 .. v_gather_tn LOOP
      EXECUTE v_gather_sql INTO v_gather_ids
        USING v_tsq, p_tenant_key, p_date_from, p_date_to, p_sources, p_document_ids, p_doc_types, p_languages,
        p_supplier, p_amount_min, p_amount_max, p_currency, p_lexical_limit, p_lexical_languages, p_query_embedding,
        v_scope_region, v_scope_legal_entity, v_scope_department, COALESCE(p_scopes_include_untagged, false), p_effective_on,
        v_range_from, v_range_to, p_identifiers_norm, v_eff, p_k1, p_b, p_candidate_limit, v_tokens, v_idfs, v_avgdl, v_anchor_keys, v_pre_cap,
        v_gather_terms[v_gather_i], v_gather_left + 1;
      v_gather_n := COALESCE(pg_catalog.cardinality(v_gather_ids), 0);
      IF v_gather_n > v_gather_left THEN
        v_gather_ids := v_gather_ids[1:v_gather_left];
        v_gather_n := v_gather_left;
        v_gather_truncated := true;
      END IF;
      IF v_gather_n > 0 THEN
        v_gather_hit_terms := v_gather_hit_terms || pg_catalog.array_fill(v_gather_terms[v_gather_i], ARRAY[v_gather_n]);
        v_gather_hit_ids := v_gather_hit_ids || v_gather_ids;
      END IF;
      v_gather_left := v_gather_left - v_gather_n;
      EXIT WHEN v_gather_truncated;
    END LOOP;
    PERFORM pg_catalog.set_config('max_parallel_workers_per_gather', v_gather_parallel, true);
    -- The 1036 token order ($28), so each row's idf values are summed in the same order.
    SELECT pg_catalog.array_agg(h.tok ORDER BY pg_catalog.array_position(v_tokens, h.tok), h.ord),
           pg_catalog.array_agg(h.mid ORDER BY pg_catalog.array_position(v_tokens, h.tok), h.ord)
    INTO v_gather_hit_terms, v_gather_hit_ids
    FROM ROWS FROM (pg_catalog.unnest(v_gather_hit_terms), pg_catalog.unnest(v_gather_hit_ids)) WITH ORDINALITY AS h(tok, mid, ord);
    v_pass1 :=
      '/* bm25-first-pass-bounded */ /* lexical-gather-bounded */ hit AS MATERIALIZED (SELECT h.tok,'
      || ' (SELECT q.idf FROM q WHERE q.tok = h.tok) AS idf, h.mid'
      || ' FROM ROWS FROM (pg_catalog.unnest($33::text[]), pg_catalog.unnest($34::uuid[])) AS h(tok, mid)), '
      || CASE WHEN NOT v_gather_truncated THEN
        -- Every match was gathered: the 1036 pre-selection over the same pairs.
        'pre AS MATERIALIZED (SELECT hit.mid FROM hit GROUP BY hit.mid ORDER BY pg_catalog.sum(hit.idf) DESC, hit.mid LIMIT $32), '
      ELSE
        -- A token was cut: the top min(H, 4 x bound) rows by their gathered idf are rescored over every token.
        'pre0 AS MATERIALIZED (SELECT hit.mid FROM hit GROUP BY hit.mid ORDER BY pg_catalog.sum(hit.idf) DESC, hit.mid LIMIT $35), '
        || 'pre AS MATERIALIZED (SELECT pre0.mid FROM pre0 JOIN public.document_chunks c0 ON c0.id = pre0.mid'
        || ' CROSS JOIN LATERAL (SELECT pg_catalog.tsvector_to_array(c0.lexical_tsv) AS lx OFFSET 0) AS l'
        || ' ORDER BY (SELECT pg_catalog.sum(q.idf) FROM q WHERE q.tok = ANY (l.lx)) DESC, pre0.mid LIMIT $32), '
      END
    || CASE WHEN p_candidate_limit > 0 AND v_pre_cap <= p_candidate_limit THEN
      'cand AS MATERIALIZED (SELECT pre.mid AS hid FROM pre), '
    ELSE
      'cand AS MATERIALIZED (SELECT c.id AS hid,'
      || ' (SELECT pg_catalog.sum(q.idf * pg_catalog.ts_rank(c.lexical_tsv, q.tsq, 0)) FROM q) AS s1'
      || ' FROM pre JOIN public.document_chunks c ON c.id = pre.mid ORDER BY s1 DESC, c.id LIMIT NULLIF($27, 0)), '
    END;
    RETURN QUERY EXECUTE
      'WITH q AS MATERIALIZED (SELECT u.tok, u.idf, pg_catalog.quote_literal(u.tok)::pg_catalog.tsquery AS tsq'
      || ' FROM ROWS FROM (pg_catalog.unnest($28::text[]), pg_catalog.unnest($29::double precision[])) AS u(tok, idf)), '
      || v_pass1
      || 'scored AS (SELECT cand.hid, (SELECT pg_catalog.sum(q.idf * u.tf * ($25 + 1) / (u.tf + $25 * (1 - $26 + $26 * u.dl / $30)))'
      || ' FROM (SELECT x.lexeme, pg_catalog.cardinality(x.positions)::double precision AS tf,'
      || ' (pg_catalog.sum(pg_catalog.cardinality(x.positions)) OVER ())::double precision AS dl'
      || ' FROM pg_catalog.unnest(c.lexical_tsv) AS x(lexeme, positions, weights)) u JOIN q ON q.tok = u.lexeme) AS score'
      || ' FROM cand JOIN public.document_chunks c ON c.id = cand.hid), '
      || 'top AS (SELECT s.hid, s.score, (pg_catalog.row_number() OVER (ORDER BY s.score DESC, s.hid))::integer AS rnk'
      || ' FROM scored s ORDER BY s.score DESC, s.hid LIMIT $13) '
      || 'SELECT ''lexical''::text, t.rnk, '
      || pg_catalog.format(
        v_sel,
        CASE WHEN v_halfvec THEN '(1 - ((SELECT h.embedding FROM public.rag_chunk_halfvec h WHERE h.chunk_id = c.id AND h.tenant_key = $2) OPERATOR(public.<=>) $15::public.halfvec(1536)))::double precision'
          WHEN v_storage = 'legacy_column' AND p_query_embedding IS NOT NULL
          THEN pg_catalog.format('(1 - (c.embedding OPERATOR(public.<=>) $15::public.vector(%s)))::double precision', v_dims)
          ELSE 'NULL::double precision' END,
        't.score::real',
        'n/a'
      )
      || ' FROM top t JOIN public.document_chunks c ON c.id = t.hid JOIN public.documents d ON d.id = c.document_id ORDER BY t.rnk'
      USING v_tsq, p_tenant_key, p_date_from, p_date_to, p_sources, p_document_ids, p_doc_types, p_languages,
        p_supplier, p_amount_min, p_amount_max, p_currency, p_lexical_limit, p_lexical_languages, p_query_embedding,
        v_scope_region, v_scope_legal_entity, v_scope_department, COALESCE(p_scopes_include_untagged, false), p_effective_on,
        v_range_from, v_range_to, p_identifiers_norm, v_eff, p_k1, p_b, p_candidate_limit, v_tokens, v_idfs, v_avgdl, v_anchor_keys, v_pre_cap,
        v_gather_hit_terms, v_gather_hit_ids, v_gather_pool;
  END IF;
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_bm25_search_chunks(
  text, text, public.vector, text[], integer, date, date, text[], uuid[], text[], text[], text[], text, numeric, numeric, text, jsonb,
  boolean, text[], boolean, date, jsonb, text[], double precision, double precision, integer, text[], boolean, text, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.rag_bm25_search_chunks(
  text, text, public.vector, text[], integer, date, date, text[], uuid[], text[], text[], text[], text, numeric, numeric, text, jsonb,
  boolean, text[], boolean, date, jsonb, text[], double precision, double precision, integer, text[], boolean, text, text
) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
