-- 1063: rescoring match switch for the bounded lexical gather (plan 04-60, decision D-36). When a gather bound H (1043,
-- rag.lexical_gather_limit or the 1044 row) cuts a term, both lexical legs rescore the top min(H, 4 x cap) gathered rows over every query
-- token: per row tsvector_to_array(lexical_tsv), then per token a linear `= ANY` over that array. In the 04-57 profile at H 10000 the
-- first_pass role (which also holds the gathered hit pairs and the pre0 grouping) is up to 41-43% of BM25 p50 and p95, and this rescoring is
-- a share of it. This file adds:
--   - rag_runtime_settings key lexical_rescore_match ('on' | 'off'); order: session setting rag.lexical_rescore_match (any non-empty value)
--     > the row > off; any value other than 'on' reads as off. It is read once per call, after the gather loop, and only when the gather was
--     truncated: a complete gather, an unset bound and the unbounded 1035/1036 statements read nothing new;
--   - rag_bm25_search_chunks (its pre rescoring of pre0) and hybrid_search_chunks (its truncated cand rescoring) rewritten in place from
--     their current definitions (pg_get_functiondef, as 1044, 1051, 1052, 1059; marker lexical-rescore-match). With the switch on, each
--     rescored row is stripped once (pg_catalog.strip in the existing OFFSET 0 lateral, so the value is detoasted once, not per token) and
--     each token probed with `l.sv @@ q.tsq` against the single-lexeme tsquery q already carries; off, the emitted SQL text is the HEAD text
--     byte for byte.
-- Identity: a token can hold no quote, backslash or whitespace, so `tok = ANY (tsvector_to_array(tv))` and `strip(tv) @@ tok::tsquery` admit
-- the same rows (the gather itself selects with `lexical_tsv @@ q.tsq`); the sum still scans the MATERIALIZED q in its stored order with
-- only the predicate changed, so the same addends arrive in the same order, and the tie-break, the pool and the limit are untouched: rows,
-- ranks and scores are the same on and off (tests/rag-db/lexical-rescore-match.test.mts). Default off; the bench verdict is plan 04-62.
-- Security mode (INVOKER), volatility, the empty search_path, the 15 s statement timeout (1046) and the grants survive because the
-- definitions are rewritten, not recreated; no argument is added and the tenant is still asserted in SQL. Precheck (55000): the 1048 BM25
-- body and the 1059 hybrid_search_chunks body are in place and every patched text occurs exactly once.
-- Re-run rules: re-running 1044, 1051, 1052 or 1059 on top of 1063 skips their rewrites (their markers are present), so both bodies and
-- the 1063 patch stay; 1044, 1051 and 1059 rebuild the settings check with their own keys (two, three, four), which drops
-- lexical_rescore_match, and with that row present they stop with 23514 and change nothing (delete the row, re-run, re-run 1063, put the row
-- back). After re-running 1044, 1051 or 1059, re-run 1063 (it skips its rewrite on its marker and restores the five-key check); after
-- re-running 1048, or any file whose rule re-runs it (1026, 0932, 0936, 0938, 1035, 1036, 1043, 1044, 1046), re-run 1051, 1052, 1059 and
-- then 1063. A later redefinition of either function keeps the lexical-rescore-match patch.
-- Rollback: DELETE the lexical_rescore_match row (off at once); to remove the code, re-run 1048, 1051, 1052 and 1059.
-- Idempotent; one common file for both deployment modes; not folded into the setup files; service role only.

BEGIN;

DO $precheck$
BEGIN
  IF pg_catalog.to_regclass('public.rag_runtime_settings') IS NULL THEN
    RAISE EXCEPTION '1063: apply 1044 first' USING ERRCODE = '55000';
  END IF;
END
$precheck$;

ALTER TABLE public.rag_runtime_settings DROP CONSTRAINT IF EXISTS rag_runtime_settings_known;
ALTER TABLE public.rag_runtime_settings ADD CONSTRAINT rag_runtime_settings_known CHECK (
  (key = 'lexical_gather_limit' AND value ~ '^[1-9][0-9]{0,6}$')
  OR (key = 'bm25_first_pass_limit' AND value ~ '^[1-9][0-9]{0,5}$')
  OR (key = 'dense_profile_scope' AND value IN ('on', 'off'))
  OR (key = 'lexical_gather_term_order' AND value IN ('pg_stats', 'tenant_df'))
  OR (key = 'lexical_rescore_match' AND value IN ('on', 'off'))
);

DO $rescore_match$
DECLARE
  v_name text;
  v_fn record;
  v_def text;
  v_part integer;
  v_count integer;
  v_markers text[];
  v_ind text;
  v_rescore_old text;
  v_rescore_new text;
  c_read text := 'v_rescore_match := COALESCE(COALESCE(NULLIF(pg_catalog.current_setting(''rag.lexical_rescore_match'', true), ''''), '
    || '(SELECT rs_1063.value FROM public.rag_runtime_settings rs_1063 WHERE rs_1063.key = ''lexical_rescore_match'')) = ''on'', false);'
    || ' /* lexical-rescore-match */';
  c_old text[];
  c_new text[];
BEGIN
  FOREACH v_name IN ARRAY ARRAY['rag_bm25_search_chunks', 'hybrid_search_chunks'] LOOP
    IF v_name = 'rag_bm25_search_chunks' THEN
      v_markers := ARRAY['lexical-gather-bounded', 'rs-fallback:first-pass', 'halfvec-search'];
      v_ind := '    ';
      v_rescore_old := E'        || '' CROSS JOIN LATERAL (SELECT pg_catalog.tsvector_to_array(c0.lexical_tsv) AS lx OFFSET 0) AS l''\n'
        || E'        || '' ORDER BY (SELECT pg_catalog.sum(q.idf) FROM q WHERE q.tok = ANY (l.lx)) DESC, pre0.mid LIMIT $32), ''';
      v_rescore_new := E'        || CASE WHEN v_rescore_match /* lexical-rescore-match */\n'
        || E'          THEN '' CROSS JOIN LATERAL (SELECT pg_catalog.strip(c0.lexical_tsv) AS sv OFFSET 0) AS l''\n'
        || E'          || '' ORDER BY (SELECT pg_catalog.sum(q.idf) FROM q WHERE l.sv @@ q.tsq) DESC, pre0.mid LIMIT $32), ''\n'
        || E'          ELSE '' CROSS JOIN LATERAL (SELECT pg_catalog.tsvector_to_array(c0.lexical_tsv) AS lx OFFSET 0) AS l''\n'
        || E'          || '' ORDER BY (SELECT pg_catalog.sum(q.idf) FROM q WHERE q.tok = ANY (l.lx)) DESC, pre0.mid LIMIT $32), '' END';
    ELSE
      v_markers := ARRAY['lexical-gather-bounded', 'rs-fallback:gather', 'dense-profile-scope', 'lexical-gather-term-order'];
      v_ind := '      ';
      v_rescore_old := E'          || '' CROSS JOIN LATERAL (SELECT pg_catalog.tsvector_to_array(c0.lexical_tsv) AS lx OFFSET 0) AS l''\n'
        || E'          || '' ORDER BY (SELECT pg_catalog.sum(q.w) FROM q WHERE q.term = ANY (l.lx)) DESC, pre.mid LIMIT $26) AS cand''';
      v_rescore_new := E'          || CASE WHEN v_rescore_match /* lexical-rescore-match */\n'
        || E'            THEN '' CROSS JOIN LATERAL (SELECT pg_catalog.strip(c0.lexical_tsv) AS sv OFFSET 0) AS l''\n'
        || E'            || '' ORDER BY (SELECT pg_catalog.sum(q.w) FROM q WHERE l.sv @@ q.tsq) DESC, pre.mid LIMIT $26) AS cand''\n'
        || E'            ELSE '' CROSS JOIN LATERAL (SELECT pg_catalog.tsvector_to_array(c0.lexical_tsv) AS lx OFFSET 0) AS l''\n'
        || E'            || '' ORDER BY (SELECT pg_catalog.sum(q.w) FROM q WHERE q.term = ANY (l.lx)) DESC, pre.mid LIMIT $26) AS cand'' END';
    END IF;
    c_old := ARRAY[
      E'  v_gather_parallel text;\n',
      v_ind || E'PERFORM pg_catalog.set_config(''max_parallel_workers_per_gather'', v_gather_parallel, true);\n',
      v_rescore_old
    ];
    c_new := ARRAY[
      E'  v_gather_parallel text;\n  v_rescore_match boolean := false;\n',
      v_ind || E'PERFORM pg_catalog.set_config(''max_parallel_workers_per_gather'', v_gather_parallel, true);\n'
        || v_ind || E'IF v_gather_truncated THEN\n'
        || v_ind || '  ' || c_read || E'\n'
        || v_ind || E'END IF;\n',
      v_rescore_new
    ];
    FOR v_fn IN
      SELECT p.oid, p.prosrc
      FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = v_name
    LOOP
      IF pg_catalog.strpos(v_fn.prosrc, 'lexical-rescore-match') > 0 THEN
        CONTINUE;
      END IF;
      FOR v_part IN 1 .. pg_catalog.array_length(v_markers, 1) LOOP
        IF pg_catalog.strpos(v_fn.prosrc, v_markers[v_part]) = 0 THEN
          RAISE EXCEPTION '1063: % lacks marker %; apply 1048, 1051, 1052 and 1059 first', v_name, v_markers[v_part] USING ERRCODE = '55000';
        END IF;
      END LOOP;
      v_def := pg_catalog.pg_get_functiondef(v_fn.oid);
      FOR v_part IN 1 .. pg_catalog.array_length(c_old, 1) LOOP
        v_count := (pg_catalog.length(v_fn.prosrc) - pg_catalog.length(pg_catalog.replace(v_fn.prosrc, c_old[v_part], ''))) / pg_catalog.length(c_old[v_part]);
        IF v_count <> 1 THEN
          RAISE EXCEPTION '1063: patched text % of % occurs % times (expected 1)', v_part, v_name, v_count USING ERRCODE = '55000';
        END IF;
        v_def := pg_catalog.replace(v_def, c_old[v_part], c_new[v_part]);
      END LOOP;
      EXECUTE v_def;
    END LOOP;
    IF (
      SELECT pg_catalog.count(*)
      FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = v_name AND pg_catalog.strpos(p.prosrc, 'lexical-rescore-match') = 0
    ) > 0 OR NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = v_name
    ) THEN
      RAISE EXCEPTION '1063: % is missing or unpatched; apply 1048 first', v_name USING ERRCODE = '55000';
    END IF;
  END LOOP;
END
$rescore_match$;

NOTIFY pgrst, 'reload schema';

COMMIT;
