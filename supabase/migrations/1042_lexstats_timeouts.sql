-- 1042: statement_timeout of 120 s on rag_lexstats_rebuild(text) and rag_lexstats_check(text) (plan 04-53 Task 1).
-- Cause: both functions are one or two large statements over every current chunk of the tenant. On the bench data they need 11.8-13.1 s
-- at 63k chunks and about 119 s at 630k, so the 8 s statement_timeout the service role inherits from authenticator ends them with 57014
-- on the 62,797-chunk legal tenant and `npm run rag:lexstats -- enable` cannot build its BM25 statistics.
-- PostgREST (12.2 and later) hoists a function's statement_timeout into the request transaction; a SET on a nested function does not move
-- a running timer, and no SQL function calls these two (the CLI and the publish hooks call them as RPCs). ALTER FUNCTION changes only
-- proconfig: the bodies stay those of 0905, search_path stays empty, grants are unchanged.
-- Value: 120 s is about 10x the 63k measurement on synthetic chunks heavier than the legal tenant's. It is not higher because an HTTP
-- proxy in front of PostgREST may end a request near 100-120 s and a long admin transaction holds back vacuum's xmin; tenants near 630k
-- chunks sit at the limit and need the paged rebuild, which is not built yet.
-- Recovery: a tenant left at rag_lexical_stats_state 'building' by a failed enable recovers by running
-- `npm run rag:lexstats -- enable --tenant <key>` again (enable rebuilds whenever the state is not ready); no disable first.
-- Both deployment modes (one common file), not folded into the setup files, idempotent. Re-run rule: CREATE OR REPLACE resets a
-- function's SET clauses, so after re-running 0902 or 0905 (or 0901 or 0903, whose rule re-runs 0905), re-run 1042.

BEGIN;

DO $lexstats_timeouts$
DECLARE
  v_signature text;
BEGIN
  FOREACH v_signature IN ARRAY ARRAY['public.rag_lexstats_rebuild(text)', 'public.rag_lexstats_check(text)'] LOOP
    IF pg_catalog.to_regprocedure(v_signature) IS NULL THEN
      RAISE EXCEPTION '1042: % is missing; apply 0905 first', v_signature USING ERRCODE = '55000';
    END IF;
  END LOOP;
END
$lexstats_timeouts$;

ALTER FUNCTION public.rag_lexstats_rebuild(text) SET statement_timeout = '120s';
ALTER FUNCTION public.rag_lexstats_check(text) SET statement_timeout = '120s';

COMMIT;

NOTIFY pgrst, 'reload schema';
