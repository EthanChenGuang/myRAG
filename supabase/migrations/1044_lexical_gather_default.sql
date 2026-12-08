-- 1044: a stored default for the 1043 gather bound (quick gather-limit-default). On hosted Supabase the postgres role is not a
-- superuser and holds no SET privilege on rag.* parameters, so ALTER ROLE ... SET rag.lexical_gather_limit and ALTER FUNCTION ... SET
-- both fail with 42501: the bound had no durable home. This file adds public.rag_runtime_settings (one key/value row per setting; RLS on,
-- no policy, SELECT for service_role only, no privilege for anon or authenticated) and makes hybrid_search_chunks and
-- rag_bm25_search_chunks read its lexical_gather_limit row when the session setting is unset or empty.
-- Order: the session or role setting rag.lexical_gather_limit (any non-empty value, '0' included, so SET rag.lexical_gather_limit = '0'
-- still switches the bound off for one session) > the table row > no bound. With neither, the variable is NULL where 1043 had NULL or '',
-- and both read it as 0: the 1043 unset path runs unchanged. The row accepts only a positive integer of at most 7 digits (1043 clamps it
-- to [cap, 1000000]).
-- The two bodies are rewritten in place from their current definition (pg_get_functiondef, as in 1012), so the newest body is kept
-- whatever file last defined it; the only edit is the one assignment of v_gather_setting in each. Security mode (INVOKER), volatility,
-- the empty search_path and the grants (service_role only) are part of that definition or survive CREATE OR REPLACE. A body that already
-- carries the marker runtime-settings-fallback is left alone.
-- Precheck (55000): each function carries the 1043 assignment exactly once, or the marker. Operator rules: after re-running 1043 (or a
-- file whose rule re-runs it: 1026, 0932, 0936, 0938, 1035, 1036), re-run this file; a later file that redefines either function keeps
-- the fallback line. Rollback: re-run 1043 (the table may stay; with the functions unpatched nothing reads it), or DELETE the row.
-- Idempotent; one common file for both deployment modes; not folded into the setup files.

BEGIN;

CREATE TABLE IF NOT EXISTS public.rag_runtime_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT rag_runtime_settings_known CHECK (key = 'lexical_gather_limit' AND value ~ '^[1-9][0-9]{0,6}$')
);

COMMENT ON TABLE public.rag_runtime_settings IS
  'Deployment-wide defaults for rag.* session settings the database role cannot set (1044). Read by the search functions as service_role; written by the owner in SQL.';

ALTER TABLE public.rag_runtime_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.rag_runtime_settings FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.rag_runtime_settings TO service_role;

DO $gather_default$
DECLARE
  c_old CONSTANT text := 'v_gather_setting := pg_catalog.current_setting(''rag.lexical_gather_limit'', true);';
  c_new CONSTANT text := 'v_gather_setting := COALESCE(NULLIF(pg_catalog.current_setting(''rag.lexical_gather_limit'', true), ''''),'
    || ' (SELECT rs_1044.value FROM public.rag_runtime_settings rs_1044 WHERE rs_1044.key = ''lexical_gather_limit''))'
    || ' /* runtime-settings-fallback */;';
  v_fn record;
  v_def text;
  v_count integer;
BEGIN
  FOR v_fn IN
    SELECT p.oid, p.proname, p.prosrc
    FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks')
  LOOP
    IF pg_catalog.strpos(v_fn.prosrc, 'runtime-settings-fallback') > 0 THEN
      CONTINUE;
    END IF;
    v_count := (pg_catalog.length(v_fn.prosrc) - pg_catalog.length(pg_catalog.replace(v_fn.prosrc, c_old, ''))) / pg_catalog.length(c_old);
    IF v_count <> 1 THEN
      RAISE EXCEPTION '1044: % does not carry the 1043 gather setting once (found %); apply 1043 first', v_fn.proname, v_count
        USING ERRCODE = '55000';
    END IF;
    v_def := pg_catalog.pg_get_functiondef(v_fn.oid);
    EXECUTE pg_catalog.replace(v_def, c_old, c_new);
  END LOOP;
  IF (
    SELECT pg_catalog.count(DISTINCT p.proname)
    FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks')
      AND pg_catalog.strpos(p.prosrc, 'runtime-settings-fallback') > 0
  ) <> 2 THEN
    RAISE EXCEPTION '1044: apply 1043 first' USING ERRCODE = '55000';
  END IF;
END
$gather_default$;

NOTIFY pgrst, 'reload schema';

COMMIT;
