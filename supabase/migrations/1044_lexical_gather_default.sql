-- 1044: stored defaults for the 1036 first-pass bound and the 1043 gather bound (quick gather-limit-default). On hosted Supabase the
-- postgres role is not a superuser and holds no SET privilege on rag.* parameters, so ALTER ROLE ... SET rag.* and ALTER FUNCTION ...
-- SET both fail with 42501: neither bound had a durable home. This file adds public.rag_runtime_settings (one key/value row per setting;
-- RLS on, no policy, SELECT for service_role only, no privilege for anon or authenticated) and makes the search functions read it:
--   lexical_gather_limit   -> rag.lexical_gather_limit (1043), read by hybrid_search_chunks and rag_bm25_search_chunks;
--   bm25_first_pass_limit  -> rag.bm25_first_pass_limit (1036), read by rag_bm25_search_chunks (the BM25 leg takes the gather bound only
--                             while its first pass is bounded, so both rows are needed there).
-- Order for each: the session or role setting (any non-empty value, '0' included, so SET ... = '0' still switches the bound off for one
-- session) > the table row > no bound. With neither, the variable is NULL where 1036/1043 had NULL or '', and both read it as no bound:
-- the unset paths run unchanged. The rows accept only what the functions take as a bound: lexical_gather_limit a positive integer of at
-- most 7 digits (1043 clamps it to [cap, 1000000]), bm25_first_pass_limit a positive integer of at most 6 digits (1036 clamps it to
-- [candidate cap, 100000]).
-- The bodies are rewritten in place from their current definition (pg_get_functiondef, as in 1012), so the newest body is kept whatever
-- file last defined it; the only edits are the assignments of v_gather_setting (marker rs-fallback:gather) and v_pre_setting (marker
-- rs-fallback:first-pass). Security mode (INVOKER), volatility, the empty search_path and the grants (service_role only) are part of that
-- definition or survive CREATE OR REPLACE. An assignment whose marker is already present is left alone.
-- Precheck (55000): each assignment still to patch occurs exactly once. Operator rules: after re-running 1043 (or a file whose rule
-- re-runs it: 1026, 0932, 0936, 0938, 1035, 1036), re-run this file; a later file that redefines either function keeps both fallback
-- lines. Rollback: DELETE the rows (each bound reverts on its own), or re-run 1043 (the table may stay; unpatched functions never read it).
-- Idempotent; one common file for both deployment modes; not folded into the setup files.

BEGIN;

CREATE TABLE IF NOT EXISTS public.rag_runtime_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE public.rag_runtime_settings DROP CONSTRAINT IF EXISTS rag_runtime_settings_known;
ALTER TABLE public.rag_runtime_settings ADD CONSTRAINT rag_runtime_settings_known CHECK (
  (key = 'lexical_gather_limit' AND value ~ '^[1-9][0-9]{0,6}$')
  OR (key = 'bm25_first_pass_limit' AND value ~ '^[1-9][0-9]{0,5}$')
);

COMMENT ON TABLE public.rag_runtime_settings IS
  'Deployment-wide defaults for rag.* session settings the database role cannot set (1044). Read by the search functions as service_role; written by the owner in SQL.';

ALTER TABLE public.rag_runtime_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.rag_runtime_settings FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.rag_runtime_settings TO service_role;

DO $runtime_defaults$
DECLARE
  v_patch record;
  v_fn record;
  v_def text;
  v_count integer;
  v_changed boolean;
BEGIN
  FOR v_fn IN
    SELECT p.oid, p.proname, p.prosrc
    FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN ('hybrid_search_chunks', 'rag_bm25_search_chunks')
  LOOP
    v_def := pg_catalog.pg_get_functiondef(v_fn.oid);
    v_changed := false;
    FOR v_patch IN
      SELECT x.fn, x.marker, x.setting, x.key, x.var
      FROM (VALUES
        ('*', 'rs-fallback:gather', 'rag.lexical_gather_limit', 'lexical_gather_limit', 'v_gather_setting'),
        ('rag_bm25_search_chunks', 'rs-fallback:first-pass', 'rag.bm25_first_pass_limit', 'bm25_first_pass_limit', 'v_pre_setting')
      ) AS x(fn, marker, setting, key, var)
      WHERE x.fn IN ('*', v_fn.proname)
    LOOP
      IF pg_catalog.strpos(v_fn.prosrc, v_patch.marker) > 0 THEN
        CONTINUE;
      END IF;
      DECLARE
        c_old text := v_patch.var || ' := pg_catalog.current_setting(''' || v_patch.setting || ''', true);';
        c_new text := v_patch.var || ' := COALESCE(NULLIF(pg_catalog.current_setting(''' || v_patch.setting || ''', true), ''''),'
          || ' (SELECT rs_1044.value FROM public.rag_runtime_settings rs_1044 WHERE rs_1044.key = ''' || v_patch.key || '''))'
          || ' /* ' || v_patch.marker || ' */;';
      BEGIN
        v_count := (pg_catalog.length(v_fn.prosrc) - pg_catalog.length(pg_catalog.replace(v_fn.prosrc, c_old, ''))) / pg_catalog.length(c_old);
        IF v_count <> 1 THEN
          RAISE EXCEPTION '1044: % does not read % once (found %); apply 1043 first', v_fn.proname, v_patch.setting, v_count
            USING ERRCODE = '55000';
        END IF;
        v_def := pg_catalog.replace(v_def, c_old, c_new);
        v_changed := true;
      END;
    END LOOP;
    IF v_changed THEN
      EXECUTE v_def;
    END IF;
  END LOOP;
  IF (
    SELECT pg_catalog.count(*)
    FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND ((p.proname = 'hybrid_search_chunks' AND pg_catalog.strpos(p.prosrc, 'rs-fallback:gather') > 0)
        OR (p.proname = 'rag_bm25_search_chunks' AND pg_catalog.strpos(p.prosrc, 'rs-fallback:gather') > 0
          AND pg_catalog.strpos(p.prosrc, 'rs-fallback:first-pass') > 0))
  ) <> 2 THEN
    RAISE EXCEPTION '1044: apply 1043 first' USING ERRCODE = '55000';
  END IF;
END
$runtime_defaults$;

NOTIFY pgrst, 'reload schema';

COMMIT;
