-- 1059: tenant-aware term order for the bounded lexical gather (plan 04-56, LS-7 of the lexical scale gate). Under the gather bound H
-- (1043, rag.lexical_gather_limit or the 1044 row) the ts_rank_cd leg of hybrid_search_chunks reads its terms rarest first by the
-- whole-table pg_stats element frequency of document_chunks.lexical_tsv and estimates a cut term from that frequency x reltuples. On a
-- table that also holds other tenants or a second chunking profile those numbers are not the caller's: above H the scale gate measured
-- overlap@75 against the solo reference as low as 0.000 (24 of 88 queries below 0.90 in cells B3, C3, C5). This file adds:
--   - rag_runtime_settings key lexical_gather_term_order ('pg_stats' | 'tenant_df'); order: session setting rag.lexical_gather_term_order
--     (any non-empty value) > the row > pg_stats; any other value reads as pg_stats. It is read only inside the gathered branch (H set)
--     and only under the version scope 'current' (a scope of all or range widens the gather to superseded rows, which the tenant
--     statistics do not count), so with H unset nothing new is read or run;
--   - rag_lexical_gather_term_order(tenant, terms, profiles, languages): per distinct term the tenant's stored document frequency
--     (rag_lexical_df, corpus chunks, summed over the profiles and the languages, NULL languages = every language, else the listed ones
--     plus und, as 0904) and the chunk count N of the same population (rag_lexical_corpus). Stored statistics only (no pending deltas),
--     as 0904. No row unless the tenant's statistics are ready and N > 0; any error inside yields no row. Reads only the given tenant;
--     SECURITY INVOKER, empty search_path, service role only;
--   - hybrid_search_chunks rewritten in place from its current definition (pg_get_functiondef, as 1044, 1051, 1052; marker
--     lexical-gather-term-order). With the setting 'tenant_df' and a helper row for every term, the gather terms are reordered by the
--     tenant df, then lexeme (C collation), with their pg_stats frequencies and tenant df in the same statement, so index i of the three
--     arrays names one term; a cut term is estimated as GREATEST(count + 1, tenant df) over the population GREATEST(tenant N, 1) instead
--     of frequency x reltuples and reltuples. Otherwise (setting unset or pg_stats, a non-current version scope, no helper row) the 1043
--     order and estimate run unchanged. The pg_stats order block, the gather SQL, the complete-gather branch (1035 selection), the
--     rescoring query, the ranking and the projection are unchanged; rag_bm25_search_chunks is not touched (its gather orders by the
--     stored idf already). Identity: whenever the sum over the query's lexemes of the filtered matches is at most H, no term is cut and the
--     result equals the bound unset, whatever the order. Security mode, volatility, the empty search_path, the 15 s statement timeout
--     (1046) and the grants survive. Precheck (55000): the 1043/1044/1051 body is in place and every patched text occurs exactly once.
-- Re-run rules: after re-running 1044 or 1051 (each re-adds the settings check without this key; with the lexical_gather_term_order row
-- present they stop with 23514: delete the row, re-run, re-run 1059, put the row back), re-run 1059; after re-running 1048, or any file
-- whose rule re-runs it (1026, 0932, 0936, 0938, 1035, 1036, 1043, 1044, 1046), re-run 1051, 1052 and then 1059. A later redefinition of
-- hybrid_search_chunks keeps the helper call.
-- Rollback: DELETE the lexical_gather_term_order row (the 1043 order returns at once); to remove the code, re-run 1048, 1051 and 1052.
-- Idempotent; one common file for both deployment modes; not folded into the setup files; service role only.

BEGIN;

DO $precheck$
BEGIN
  IF pg_catalog.to_regclass('public.rag_runtime_settings') IS NULL THEN
    RAISE EXCEPTION '1059: apply 1044 first' USING ERRCODE = '55000';
  END IF;
  IF pg_catalog.to_regclass('public.rag_lexical_df') IS NULL OR pg_catalog.to_regclass('public.rag_lexical_corpus') IS NULL THEN
    RAISE EXCEPTION '1059: apply 0900 first' USING ERRCODE = '55000';
  END IF;
END
$precheck$;

ALTER TABLE public.rag_runtime_settings DROP CONSTRAINT IF EXISTS rag_runtime_settings_known;
ALTER TABLE public.rag_runtime_settings ADD CONSTRAINT rag_runtime_settings_known CHECK (
  (key = 'lexical_gather_limit' AND value ~ '^[1-9][0-9]{0,6}$')
  OR (key = 'bm25_first_pass_limit' AND value ~ '^[1-9][0-9]{0,5}$')
  OR (key = 'dense_profile_scope' AND value IN ('on', 'off'))
  OR (key = 'lexical_gather_term_order' AND value IN ('pg_stats', 'tenant_df'))
);

CREATE OR REPLACE FUNCTION public.rag_lexical_gather_term_order(
  p_tenant_key text,
  p_terms text[],
  p_profiles text[],
  p_languages text[]
)
RETURNS TABLE (term text, df double precision, n double precision)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
DECLARE
  v_n double precision;
  v_terms text[];
  v_dfs double precision[];
BEGIN
  IF p_tenant_key IS NULL OR COALESCE(pg_catalog.cardinality(p_terms), 0) = 0 OR COALESCE(pg_catalog.cardinality(p_profiles), 0) = 0 THEN
    RETURN;
  END IF;
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM public.rag_lexical_stats_state s WHERE s.tenant_key = p_tenant_key AND s.status = 'ready'
    ) THEN
      RETURN;
    END IF;
    SELECT COALESCE(pg_catalog.sum(lc.chunk_count), 0)::double precision INTO v_n
    FROM public.rag_lexical_corpus lc
    WHERE lc.tenant_key = p_tenant_key AND lc.corpus = 'chunks' AND lc.chunking_profile_id = ANY (p_profiles)
      AND (p_languages IS NULL OR lc.language = ANY (p_languages) OR lc.language = 'und');
    IF v_n IS NULL OR v_n <= 0 THEN
      RETURN;
    END IF;
    SELECT pg_catalog.array_agg(t.tok ORDER BY t.tok), pg_catalog.array_agg(x.df ORDER BY t.tok)
    INTO v_terms, v_dfs
    FROM (SELECT DISTINCT u.tok FROM pg_catalog.unnest(p_terms) AS u(tok) WHERE u.tok IS NOT NULL) AS t
    CROSS JOIN LATERAL (
      SELECT COALESCE(pg_catalog.sum(d.df), 0)::double precision AS df
      FROM public.rag_lexical_df d
      WHERE d.tenant_key = p_tenant_key AND d.corpus = 'chunks' AND d.lexeme = t.tok AND d.chunking_profile_id = ANY (p_profiles)
        AND (p_languages IS NULL OR d.language = ANY (p_languages) OR d.language = 'und')
    ) AS x;
  EXCEPTION WHEN OTHERS THEN
    RETURN;
  END;
  RETURN QUERY SELECT r.tok, r.f, v_n FROM ROWS FROM (pg_catalog.unnest(v_terms), pg_catalog.unnest(v_dfs)) AS r(tok, f);
END
$fn$;

REVOKE ALL ON FUNCTION public.rag_lexical_gather_term_order(text, text[], text[], text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_lexical_gather_term_order(text, text[], text[], text[]) TO service_role;

DO $term_order$
DECLARE
  v_fn record;
  v_def text;
  v_part integer;
  v_count integer;
  c_old text[] := ARRAY[
    E'  v_gather_parallel text;\n',
    E'      v_gather_tn := pg_catalog.cardinality(v_gather_terms);\n      v_gather_counts := pg_catalog.array_fill(0, ARRAY[v_gather_tn]);\n',
    E'        v_gather_reltuples := COALESCE(v_gather_reltuples, 1);\n',
    'ELSE GREATEST(v_gather_counts[v_gather_i] + 1, v_gather_freqs[v_gather_i] * v_gather_reltuples) END;'
  ];
  c_new text[] := ARRAY[
    E'  v_gather_parallel text;\n  v_gather_tdf double precision[];\n  v_gather_tn_n double precision;\n',
    E'      /* lexical-gather-term-order */ IF v_scope_mode = ''current'' AND COALESCE(NULLIF(pg_catalog.current_setting(''rag.lexical_gather_term_order'', true), ''''), (SELECT rs_1059.value FROM public.rag_runtime_settings rs_1059 WHERE rs_1059.key = ''lexical_gather_term_order'')) = ''tenant_df'' THEN\n'
    || E'        -- The tenant''s own order (rag_lexical_gather_term_order): rarest first by its stored df, then lexeme; the three arrays are\n'
    || E'        -- reordered in one statement, and only when the helper answered for every term (else the pg_stats order above stays).\n'
    || E'        SELECT CASE WHEN pg_catalog.count(h.term) = pg_catalog.count(*) THEN pg_catalog.array_agg(g.term ORDER BY h.df, g.term COLLATE "C") ELSE v_gather_terms END,\n'
    || E'               CASE WHEN pg_catalog.count(h.term) = pg_catalog.count(*) THEN pg_catalog.array_agg(g.freq ORDER BY h.df, g.term COLLATE "C") ELSE v_gather_freqs END,\n'
    || E'               CASE WHEN pg_catalog.count(h.term) = pg_catalog.count(*) THEN pg_catalog.array_agg(h.df ORDER BY h.df, g.term COLLATE "C") END,\n'
    || E'               CASE WHEN pg_catalog.count(h.term) = pg_catalog.count(*) THEN pg_catalog.max(h.n) END\n'
    || E'        INTO v_gather_terms, v_gather_freqs, v_gather_tdf, v_gather_tn_n\n'
    || E'        FROM ROWS FROM (pg_catalog.unnest(v_gather_terms), pg_catalog.unnest(v_gather_freqs)) AS g(term, freq)\n'
    || E'        LEFT JOIN public.rag_lexical_gather_term_order(p_tenant_key, v_gather_terms, v_live_profiles, p_lexical_languages) AS h\n'
    || E'          ON h.term = g.term;\n'
    || E'      END IF;\n'
    || E'      v_gather_tn := pg_catalog.cardinality(v_gather_terms);\n      v_gather_counts := pg_catalog.array_fill(0, ARRAY[v_gather_tn]);\n',
    E'        v_gather_reltuples := COALESCE(v_gather_reltuples, 1);\n'
    || E'        /* lexical-gather-term-order */ IF v_gather_tdf IS NOT NULL THEN v_gather_reltuples := GREATEST(COALESCE(v_gather_tn_n, 0), 1); END IF;\n',
    'ELSE GREATEST(v_gather_counts[v_gather_i] + 1, CASE WHEN v_gather_tdf IS NOT NULL /* lexical-gather-term-order */'
    || ' THEN v_gather_tdf[v_gather_i] ELSE v_gather_freqs[v_gather_i] * v_gather_reltuples END) END;'
  ];
BEGIN
  FOR v_fn IN
    SELECT p.oid, p.prosrc
    FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'
  LOOP
    IF pg_catalog.strpos(v_fn.prosrc, 'lexical-gather-term-order') > 0 THEN
      CONTINUE;
    END IF;
    IF pg_catalog.strpos(v_fn.prosrc, 'lexical-gather-bounded') = 0 OR pg_catalog.strpos(v_fn.prosrc, 'rs-fallback:gather') = 0
       OR pg_catalog.strpos(v_fn.prosrc, 'dense-profile-scope') = 0 THEN
      RAISE EXCEPTION '1059: hybrid_search_chunks is not the 1043/1044/1051 body; apply 1048, 1051 and 1052 first' USING ERRCODE = '55000';
    END IF;
    v_def := pg_catalog.pg_get_functiondef(v_fn.oid);
    FOR v_part IN 1 .. pg_catalog.array_length(c_old, 1) LOOP
      v_count := (pg_catalog.length(v_fn.prosrc) - pg_catalog.length(pg_catalog.replace(v_fn.prosrc, c_old[v_part], ''))) / pg_catalog.length(c_old[v_part]);
      IF v_count <> 1 THEN
        RAISE EXCEPTION '1059: patched text % of hybrid_search_chunks occurs % times (expected 1)', v_part, v_count USING ERRCODE = '55000';
      END IF;
      v_def := pg_catalog.replace(v_def, c_old[v_part], c_new[v_part]);
    END LOOP;
    EXECUTE v_def;
  END LOOP;
  IF (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks' AND pg_catalog.strpos(p.prosrc, 'lexical-gather-term-order') = 0
  ) > 0 OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'
  ) THEN
    RAISE EXCEPTION '1059: apply 1048 first' USING ERRCODE = '55000';
  END IF;
END
$term_order$;

NOTIFY pgrst, 'reload schema';

COMMIT;
