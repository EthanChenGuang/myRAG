-- One transaction, ended by ROLLBACK. Not BEGIN READ ONLY: hybrid_search_chunks (the ts_rank_cd leg, S2 only) creates the
-- temporary table pg_temp._hybrid_eff_profile (ON COMMIT DROP) on every call, which PostgreSQL refuses in a read-only transaction.
-- That temporary table is the only thing written; no persistent table, setting or role is changed, and ROLLBACK removes it.
-- The transaction is switched to READ ONLY right after S2 (SET TRANSACTION READ ONLY), so S3 to S5 cannot write.
BEGIN ISOLATION LEVEL READ COMMITTED;
SET LOCAL statement_timeout = '600s';
SET LOCAL client_min_messages = 'warning';

-- S1: state (which bodies and settings the database carries).
SELECT
  (SELECT string_agg(m, ',' ORDER BY m) FROM unnest(ARRAY['live-profile-filter','bm25-first-pass-bounded','lexical-gather-bounded','rs-fallback:first-pass','rs-fallback:gather']) AS m
    WHERE EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                  WHERE n.nspname = 'public' AND p.proname = 'rag_bm25_search_chunks' AND strpos(p.prosrc, m) > 0)) AS bm25_markers,
  (SELECT string_agg(m, ',' ORDER BY m) FROM unnest(ARRAY['live-profile-filter','lexical-gather-bounded','rs-fallback:gather','dense-profile-scope']) AS m
    WHERE EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                  WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks' AND strpos(p.prosrc, m) > 0)) AS hybrid_markers,
  (SELECT p.proconfig::text FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'rag_bm25_search_chunks' LIMIT 1) AS bm25_proconfig,
  to_regclass('public.rag_runtime_settings') IS NOT NULL AS runtime_settings_table,
  (SELECT count(*) FROM pg_db_role_setting s WHERE EXISTS (SELECT 1 FROM unnest(s.setconfig) c WHERE c LIKE 'rag.%')) AS role_settings_rag,
  (SELECT string_agg(i.indexrelid::regclass::text || CASE WHEN i.indisvalid THEN '' ELSE ' (invalid)' END, ', ')
     FROM pg_index i WHERE i.indrelid = 'public.document_chunks'::regclass
      AND pg_get_indexdef(i.indexrelid) LIKE '%lexical_tsv%') AS lexical_indexes,
  pg_size_pretty(pg_relation_size('public.document_chunks')) AS chunks_heap,
  pg_size_pretty(pg_relation_size((SELECT reltoastrelid FROM pg_class WHERE oid = 'public.document_chunks'::regclass))) AS chunks_toast,
  current_setting('shared_buffers') AS shared_buffers, current_setting('work_mem') AS work_mem,
  current_setting('effective_cache_size') AS effective_cache_size, current_setting('jit') AS jit,
  current_setting('max_parallel_workers_per_gather') AS parallel_per_gather, current_setting('server_version') AS pg;

-- S2: the cells. Results go to a transaction-local setting, read by S3.
DO $bm25lat$
DECLARE
  v_tenant text; v_n numeric; v_enf boolean; v_vec public.vector;
  v_profile text := 'openai-3-small-1536';
  v_targets jsonb := '{"W":[0.30,0.20,0.10,0.05,0.01,0.001],"M":[0.05,0.03,0.02,0.01,0.005,0.001],"R":[0.002,0.001,0.0005,0.0003,0.0002,0.0001]}';
  v_vars jsonb := '[
    {"v":"1_ts_rank_cd","fn":"ts","fp":"0","cand":500,"cut":false},
    {"v":"2_bm25_unset","fn":"bm25","fp":"0","cand":500,"cut":false},
    {"v":"3_bm25_fp_cap","fn":"bm25","fp":"1","cand":500,"cut":false},
    {"v":"4_bm25_fp_2000","fn":"bm25","fp":"2000","cand":500,"cut":false},
    {"v":"5_bm25_fp_cap_cand100","fn":"bm25","fp":"1","cand":100,"cut":false},
    {"v":"6_bm25_unset_cut020","fn":"bm25","fp":"0","cand":500,"cut":true},
    {"v":"7_bm25_fp_cap_cut020","fn":"bm25","fp":"1","cand":500,"cut":true},
    {"v":"8_ts_rank_cd_cut020","fn":"ts","fp":"0","cand":500,"cut":true}]';
  v_sets jsonb := '{}'; v_out jsonb := '[]';
  v_set text; v_var jsonb; v_tokens text[]; v_cut text[]; v_use text[];
  v_ids uuid[]; v_ref_bm25 uuid[]; v_ref_ts uuid[]; v_ms double precision[];
  v_t0 timestamptz; v_sql text; v_matches bigint; i integer;
BEGIN
  SELECT s.tenant_key INTO v_tenant FROM public.rag_lexical_stats_state s WHERE s.status = 'ready'
  ORDER BY (SELECT COALESCE(sum(lc.chunk_count), 0) FROM public.rag_lexical_corpus lc
            WHERE lc.tenant_key = s.tenant_key AND lc.corpus = 'chunks') DESC LIMIT 1;
  IF v_tenant IS NULL THEN RAISE EXCEPTION 'bm25lat: no tenant with ready lexical statistics'; END IF;
  SELECT sum(lc.chunk_count) INTO v_n FROM public.rag_lexical_corpus lc WHERE lc.tenant_key = v_tenant AND lc.corpus = 'chunks';
  v_enf := public.rag_access_enforced();
  SELECT c.embedding INTO v_vec FROM public.document_chunks c
  WHERE c.tenant_key = v_tenant AND c.is_current AND c.status = 'ready' AND c.embedding IS NOT NULL LIMIT 1;

  FOR v_set IN SELECT jsonb_object_keys(v_targets) ORDER BY 1 LOOP
    SELECT array_agg(DISTINCT p.lexeme), array_agg(DISTINCT p.lexeme) FILTER (WHERE p.df / v_n <= 0.20)
    INTO v_tokens, v_cut
    FROM jsonb_array_elements_text(v_targets -> v_set) AS tg(share)
    CROSS JOIN LATERAL (
      SELECT x.lexeme, x.df FROM (
        SELECT d.lexeme, sum(d.df)::numeric AS df FROM public.rag_lexical_df d
        WHERE d.tenant_key = v_tenant AND d.corpus = 'chunks' GROUP BY d.lexeme) x
      WHERE x.lexeme ~ '^[[:alpha:]]+$'
      ORDER BY abs(x.df / v_n - tg.share::numeric), x.lexeme LIMIT 1) p;
    v_sets := v_sets || jsonb_build_object(v_set, to_jsonb(v_tokens));
    SELECT count(*) INTO v_matches FROM public.document_chunks c
    WHERE c.tenant_key = v_tenant AND c.is_current AND c.status IN ('ready', 'variant')
      AND c.lexical_tsv @@ public.rag_lexical_tsquery(v_tokens);
    v_ref_bm25 := NULL; v_ref_ts := NULL;

    FOR v_var IN SELECT e FROM jsonb_array_elements(v_vars) AS e ORDER BY e ->> 'v' LOOP
      v_use := CASE WHEN (v_var ->> 'cut')::boolean THEN v_cut ELSE v_tokens END;
      PERFORM set_config('rag.bm25_first_pass_limit', v_var ->> 'fp', true);
      PERFORM set_config('rag.lexical_gather_limit', '0', true);
      IF v_var ->> 'fn' = 'ts' THEN
        v_sql := 'SELECT array_agg(h.chunk_id ORDER BY h.rank) FROM public.hybrid_search_chunks(p_tenant_key := $1, p_profile_id := $2,'
          || ' p_query_embedding := $3, p_lexical_tokens := $4, p_dense_limit := 0, p_lexical_limit := 75,'
          || ' p_access_keys := $5, p_access_all := $6) AS h WHERE h.leg = ''lexical'' AND $7 IS NOT NULL';
      ELSE
        v_sql := 'SELECT array_agg(h.chunk_id ORDER BY h.rank) FROM public.rag_bm25_search_chunks(p_tenant_key := $1, p_profile_id := $2,'
          || ' p_query_embedding := $3, p_lexical_tokens := $4, p_lexical_limit := 75, p_k1 := 1.2, p_b := 0.75,'
          || ' p_candidate_limit := $7, p_access_keys := $5, p_access_all := $6) AS h';
      END IF;
      v_ms := '{}';
      FOR i IN 0 .. 5 LOOP
        DROP TABLE IF EXISTS pg_temp._hybrid_eff_profile;
        v_t0 := clock_timestamp();
        EXECUTE v_sql INTO v_ids USING v_tenant, v_profile, v_vec, v_use,
          CASE WHEN v_enf THEN ARRAY['all']::text[] END, v_enf, (v_var ->> 'cand')::integer;
        IF i > 0 THEN v_ms := v_ms || (extract(epoch FROM clock_timestamp() - v_t0) * 1000)::double precision; END IF;
      END LOOP;
      IF v_var ->> 'v' = '1_ts_rank_cd' THEN v_ref_ts := v_ids; END IF;
      IF v_var ->> 'v' = '2_bm25_unset' THEN v_ref_bm25 := v_ids; END IF;
      v_out := v_out || jsonb_build_object(
        'set_name', v_set, 'variant', v_var ->> 'v', 'tokens', COALESCE(cardinality(v_use), 0), 'matches', v_matches,
        'median_ms', round((SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY m) FROM unnest(v_ms) AS m)::numeric, 1),
        'min_ms', round((SELECT min(m) FROM unnest(v_ms) AS m)::numeric, 1),
        'max_ms', round((SELECT max(m) FROM unnest(v_ms) AS m)::numeric, 1),
        'rows', COALESCE(cardinality(v_ids), 0),
        'same_as_bm25_unset', (SELECT count(*) FROM unnest(v_ids) AS a WHERE a = ANY (v_ref_bm25)),
        'same_as_ts', (SELECT count(*) FROM unnest(v_ids) AS a WHERE a = ANY (v_ref_ts)));
    END LOOP;
  END LOOP;
  PERFORM set_config('bm25lat.out', v_out::text, true);
  PERFORM set_config('bm25lat.sets', v_sets::text, true);
  PERFORM set_config('bm25lat.tenant', v_tenant, true);
  PERFORM set_config('bm25lat.chunks', v_n::text, true);
END
$bm25lat$;
SET TRANSACTION READ ONLY;

-- S3: the cell table (counts and milliseconds only).
SELECT current_setting('bm25lat.chunks') AS tenant_chunks, r.*
FROM jsonb_to_recordset(current_setting('bm25lat.out')::jsonb)
  AS r(set_name text, variant text, tokens integer, matches bigint, median_ms numeric, min_ms numeric, max_ms numeric,
       "rows" integer, same_as_bm25_unset integer, same_as_ts integer)
ORDER BY r.set_name, r.variant;

-- S4, S5: buffers of the W set, first pass unbounded then bounded (no query vector: the lexical work only).
SET LOCAL rag.lexical_gather_limit = '0';
SET LOCAL rag.bm25_first_pass_limit = '0';
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT count(*) FROM public.rag_bm25_search_chunks(
  p_tenant_key := current_setting('bm25lat.tenant'), p_profile_id := 'openai-3-small-1536', p_query_embedding := NULL,
  p_lexical_tokens := ARRAY(SELECT jsonb_array_elements_text(current_setting('bm25lat.sets')::jsonb -> 'W')),
  p_lexical_limit := 75, p_candidate_limit := 500,
  p_access_keys := CASE WHEN public.rag_access_enforced() THEN ARRAY['all']::text[] END, p_access_all := public.rag_access_enforced());
SET LOCAL rag.bm25_first_pass_limit = '1';
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT count(*) FROM public.rag_bm25_search_chunks(
  p_tenant_key := current_setting('bm25lat.tenant'), p_profile_id := 'openai-3-small-1536', p_query_embedding := NULL,
  p_lexical_tokens := ARRAY(SELECT jsonb_array_elements_text(current_setting('bm25lat.sets')::jsonb -> 'W')),
  p_lexical_limit := 75, p_candidate_limit := 500,
  p_access_keys := CASE WHEN public.rag_access_enforced() THEN ARRAY['all']::text[] END, p_access_all := public.rag_access_enforced());

ROLLBACK;
