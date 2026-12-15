-- 08.1-40 candidate A on myrag-medical (fsgaeysipkukqoocgzbx). Run from this folder:
--   psql '<session pooler string>' -X -f apply-bm25lat-A.sql
-- Stops at the first error. The live site serves ts_rank_cd and does not read the row.
\set ON_ERROR_STOP on
\echo '== 1044: create rag_runtime_settings, patch BM25 fallback (no row = no change)'
\ir 1044_lexical_gather_default.sql
\echo '== 1046: 15 s statement_timeout on search RPCs'
\ir 1046_search_rpc_statement_timeout.sql
\echo '== row: bound BM25 first pass at the candidate cap'
INSERT INTO public.rag_runtime_settings (key, value) VALUES ('bm25_first_pass_limit', '1')
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
\echo '== check: expect exactly one row bm25_first_pass_limit | 1'
SELECT key, value FROM public.rag_runtime_settings;
