-- 1052 online apply: read-only end-state check, one SELECT (no transaction control, no SET), so the API returns its row. Send it with
-- read_only true, or as postgres inside BEGIN TRANSACTION READ ONLY if the read-only role lacks SELECT on rag_chunk_halfvec.
-- Every column must read true (and ok true) after step 05; the counts are informative. The literals are the 1052 file's own objects:
-- md5 of each function body (prosrc), its security mode, volatility and settings, and the two trigger definitions as pg_get_triggerdef
-- prints them (schema prefixes stripped, so the session search_path does not matter). tests/rag-db/halfvec-profile-scope-online.test.mts proves that a plain 1052 apply reads the same
-- values and that the online steps read them too.

WITH expected (sig, body_md5, secdef, volatility) AS (
  VALUES
    ('public.rag_chunk_halfvec_profile()', 'b115c5c8bfbab600a5de07da1d9d98a4', true, 'v'),
    ('public.rag_chunk_halfvec_profile_follow()', 'f5ff0ee40a66de242148214d3285ed3c', true, 'v'),
    ('public.rag_dense_hits_sql(text,text,text,text,boolean,boolean)', 'fea6ac5545667c7154da65871086d5e9', false, 's'),
    ('public.rag_halfvec_profile_index_name(text)', 'cdbf77d50c80e4a50ed00a768dbc7ba9', false, 'i'),
    ('public.rag_halfvec_profile_indexes()', '94beec479b7c5aff5cffa0ba0dc23f93', false, 's'),
    ('public.rag_halfvec_tenant_index(text)', '1ad9ddca957d4e75316f0393b21e3d3c', false, 's')
), fns AS (
  SELECT e.sig,
    p.oid IS NOT NULL
      AND pg_catalog.md5(p.prosrc) = e.body_md5
      AND p.prosecdef = e.secdef
      AND p.provolatile::text = e.volatility
      AND p.proconfig = ARRAY['search_path=""']
      AND pg_catalog.has_function_privilege('service_role', p.oid, 'EXECUTE')
      AND NOT pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
      AND NOT pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE') AS good
  FROM expected e
  LEFT JOIN pg_catalog.pg_proc p ON p.oid = pg_catalog.to_regprocedure(e.sig)
), hsc AS (
  SELECT
    pg_catalog.count(*) AS overloads,
    pg_catalog.count(*) FILTER (
      WHERE (pg_catalog.length(p.prosrc) - pg_catalog.length(pg_catalog.replace(p.prosrc, 'dense-profile-scope-halfvec', '')))
              / pg_catalog.length('dense-profile-scope-halfvec') = 1
        AND pg_catalog.strpos(p.prosrc, 'v_storage = ''legacy_column'' AND NOT v_halfvec)') = 0
        AND 'statement_timeout=15s' = ANY (p.proconfig)
        AND 'search_path=""' = ANY (p.proconfig)
    ) AS patched
  FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'
), trg AS (
  SELECT
    pg_catalog.bool_or(t.tgname = 'rag_chunk_halfvec_profile' AND t.tgenabled = 'O' AND pg_catalog.replace(pg_catalog.pg_get_triggerdef(t.oid), 'public.', '') =
      'CREATE TRIGGER rag_chunk_halfvec_profile BEFORE INSERT OR UPDATE ON rag_chunk_halfvec FOR EACH ROW EXECUTE FUNCTION rag_chunk_halfvec_profile()')
      AS profile_trigger,
    pg_catalog.bool_or(t.tgname = 'rag_chunk_halfvec_profile_follow' AND t.tgenabled = 'O' AND pg_catalog.replace(pg_catalog.pg_get_triggerdef(t.oid), 'public.', '') =
      'CREATE TRIGGER rag_chunk_halfvec_profile_follow AFTER UPDATE OF chunking_profile_id ON document_chunks FOR EACH ROW WHEN ((old.chunking_profile_id IS DISTINCT FROM new.chunking_profile_id)) EXECUTE FUNCTION rag_chunk_halfvec_profile_follow()')
      AS follow_trigger
  FROM pg_catalog.pg_trigger t
  WHERE NOT t.tgisinternal AND t.tgname IN ('rag_chunk_halfvec_profile', 'rag_chunk_halfvec_profile_follow')
), col AS (
  SELECT
    COALESCE((SELECT a.attnotnull AND a.atttypid = 'pg_catalog.text'::pg_catalog.regtype FROM pg_catalog.pg_attribute a
              WHERE a.attrelid = 'public.rag_chunk_halfvec'::pg_catalog.regclass AND a.attname = 'chunking_profile_id'
                AND NOT a.attisdropped), false) AS column_not_null,
    NOT EXISTS (SELECT 1 FROM pg_catalog.pg_constraint k WHERE k.conrelid = 'public.rag_chunk_halfvec'::pg_catalog.regclass
                AND k.conname = 'rag_chunk_halfvec_profile_nn_online') AS no_helper_constraint
), data AS (
  SELECT
    (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec) AS copy_rows,
    (SELECT pg_catalog.count(*) FROM public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id
      WHERE h.chunking_profile_id IS DISTINCT FROM c.chunking_profile_id) AS mismatched_rows
)
SELECT
  (SELECT pg_catalog.bool_and(f.good) FROM fns f) AS functions_equal_1052,
  (SELECT pg_catalog.string_agg(f.sig, ', ') FROM fns f WHERE NOT f.good) AS functions_differing,
  h.overloads AS hybrid_overloads,
  h.overloads >= 1 AND h.patched = h.overloads AS hybrid_patched,
  COALESCE(t.profile_trigger, false) AS profile_trigger,
  COALESCE(t.follow_trigger, false) AS follow_trigger,
  c.column_not_null,
  c.no_helper_constraint,
  d.copy_rows,
  d.mismatched_rows,
  (SELECT pg_catalog.bool_and(f.good) FROM fns f)
    AND h.overloads >= 1 AND h.patched = h.overloads
    AND COALESCE(t.profile_trigger, false) AND COALESCE(t.follow_trigger, false)
    AND c.column_not_null AND c.no_helper_constraint AND d.mismatched_rows = 0 AS ok
FROM hsc h, trg t, col c, data d;
