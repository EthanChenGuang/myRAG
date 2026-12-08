-- Train 98 owner desk: migration 1043 (plan 04-53, bounded lexical gather).
-- Run once per database with psql from the repository root, in this order:
--   1. legal      qxtrsysycjypvnamozzt
--   2. finance    muqcvcufvtfwhmrhqdjc
--   3. medical    fsgaeysipkukqoocgzbx
--   4. production ppvywaxrycaxrtrrditl (owner in person)
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f .planning/handoff/train98-live.sql
-- Through the Management API (database/query) or the Supabase MCP: send the read-only precheck first, then the text of
-- supabase/migrations/1043_lexical_gather_bounded.sql unchanged (one transaction, idempotent, its own 55000 precheck:
-- 1035 and 1036 must be in place), then the post-check. Stop at the first database whose precheck is not all true.
--
-- 1043 redefines hybrid_search_chunks (on the 1035 body) and rag_bm25_search_chunks (on the 1036 body) with a gather bound
-- behind the session setting rag.lexical_gather_limit. Nothing changes behaviour while the setting is unset: the 1035 and 1036
-- query text runs unchanged. This train does NOT set it; turning it on (ALTER ROLE authenticator SET rag.lexical_gather_limit)
-- is an owner decision after an eval gate on the real population.
-- Re-run rule: after re-running 1026 (or 0932, 0936, 0938), re-run 1035, 1036 and then 1043; after re-running 1035 or 1036,
-- re-run 1043. Rollback: re-run 1035 and then 1036.

\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------------------------------------------
-- Precheck (read only). Expect every column true.
SELECT
  EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks'
      AND pg_catalog.strpos(p.prosrc, 'rag.lexical_candidate_limit') > 0
      AND pg_catalog.strpos(p.prosrc, 'identifier-document-filter:begin') > 0
      AND pg_catalog.strpos(p.prosrc, 'live-profile-filter') > 0
  ) AS pre_1035_body_ok,
  EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'rag_bm25_search_chunks'
      AND p.proargnames @> ARRAY['p_identifiers_norm', 'p_access_keys', 'p_access_all', 'p_df_mode']::text[]
      AND pg_catalog.strpos(p.prosrc, 'bm25-first-pass-bounded') > 0
      AND pg_catalog.strpos(p.prosrc, 'rag.bm25_first_pass_limit') > 0
  ) AS pre_1036_body_ok,
  NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_db_role_setting s, pg_catalog.unnest(s.setconfig) AS c(setting)
    WHERE c.setting LIKE 'rag.lexical_gather_limit=%'
  ) AS pre_gather_limit_unset;
-- Informational: which body is live before the apply (true means 1043 was already applied; re-applying is safe).
SELECT p.proname, pg_catalog.strpos(p.prosrc, 'rag.lexical_gather_limit') > 0 AS has_1043
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks')
ORDER BY 1;

-- ---------------------------------------------------------------------------------------------------------------
-- Apply 1043 (file text unchanged).
\ir ../../supabase/migrations/1043_lexical_gather_bounded.sql

-- ---------------------------------------------------------------------------------------------------------------
-- Post-check (read only).
-- Expect two rows: one overload each, has_1043 true, search_path empty, no anon/authenticated/PUBLIC execute, service_role execute.
SELECT p.oid::pg_catalog.regprocedure AS fn,
       pg_catalog.strpos(p.prosrc, 'rag.lexical_gather_limit') > 0 AS has_1043,
       pg_catalog.strpos(p.prosrc, 'rag.lexical_candidate_limit') > 0
         OR pg_catalog.strpos(p.prosrc, 'rag.bm25_first_pass_limit') > 0 AS keeps_1035_1036_setting,
       p.proconfig,
       pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_exec,
       pg_catalog.has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role_exec
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks')
ORDER BY 1;
-- Expect true: the setting stays unset for every role and database, so behaviour equals the 1035/1036 bodies.
SELECT NOT EXISTS (
  SELECT 1 FROM pg_catalog.pg_db_role_setting s, pg_catalog.unnest(s.setconfig) AS c(setting)
  WHERE c.setting LIKE 'rag.lexical_gather_limit=%'
) AS post_gather_limit_unset,
pg_catalog.current_setting('rag.lexical_gather_limit', true) IS NULL
  OR pg_catalog.current_setting('rag.lexical_gather_limit', true) = '' AS post_session_unset;
