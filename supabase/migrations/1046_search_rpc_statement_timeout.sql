-- 1046: statement_timeout of 15 s on every overload of the retrieval search RPCs (quick task search-rpc-timeout).
-- Functions: hybrid_search_chunks, rag_bm25_search_chunks, hybrid_search_translations, match_chunks_by_profile (v2 dense, lexical,
-- translation and profile legs) and match_document_chunks, match_documents_by_workspace (legacy single- and multi-tenant search).
-- Cause: the app ends the search stage at 15 s (src/lib/rag/config.ts, search: 15000 for chat, embed, eval and media; voice 5000) and
-- aborts the fetch, but PostgREST does not cancel the running SQL when the client goes away. On the medical database (service_role
-- statement_timeout 300 s) the search RPC averaged 33.5 s with a 77 s maximum, so abandoned searches kept reading the table and piled up.
-- Mechanism: PostgREST (12.2 and later) hoists a function's statement_timeout into the request transaction after the impersonated role's
-- value, so a search the app has given up on is cancelled with SQLSTATE 57014. The app already reads a failed search RPC as a
-- knowledge-base failure (status error, reason backend_error), so strict mode answers "knowledge base temporarily unavailable" and never
-- "information not available". A SET on a function called from SQL does not move a running statement timer; none of these functions is
-- called from another SQL function.
-- Value: 15 s equals the app's search budget. Every search RPC starts after its stage starts, so the database only ends calls the app has
-- already abandoned; results of calls that finish within 15 s are unchanged. Where the role value is lower (authenticator 8 s, used when
-- service_role has no value of its own), the function value replaces it, so those sites get the same 15 s ceiling as the app.
-- ALTER FUNCTION changes only proconfig: bodies, security mode, search_path and grants stay those of their newest files. All functions are
-- plpgsql, so no SQL-function inlining is lost. Every overload present is altered, so the file serves both deployment modes (one common
-- file); not folded into the setup files; idempotent.
-- Re-run rule: CREATE OR REPLACE resets a function's SET clauses, so after re-running any file that defines one of these functions (0306,
-- 0308, 0407, 0413, 0425, 0602, 0802, 0810, 0856, 0904, 0930, 0932, 0933, 0936, 0938, 1026, 1035, 1036, 1043 or a setup file), re-run 1046.
-- Rollback: ALTER FUNCTION ... RESET statement_timeout on the same overloads (OWNER-APPLY.md of the quick task).

BEGIN;

DO $search_rpc_timeout$
DECLARE
  v_fn record;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'hybrid_search_chunks'
  ) THEN
    RAISE EXCEPTION '1046: public.hybrid_search_chunks is missing; apply the Phase 4 migrations first' USING ERRCODE = '55000';
  END IF;

  FOR v_fn IN
    SELECT p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid) AS args
      FROM pg_catalog.pg_proc p
     WHERE p.pronamespace = 'public'::regnamespace
       AND p.proname IN (
         'hybrid_search_chunks',
         'rag_bm25_search_chunks',
         'hybrid_search_translations',
         'match_chunks_by_profile',
         'match_document_chunks',
         'match_documents_by_workspace'
       )
     ORDER BY p.proname, p.oid
  LOOP
    EXECUTE pg_catalog.format('ALTER FUNCTION public.%I(%s) SET statement_timeout = %L', v_fn.proname, v_fn.args, '15s');
  END LOOP;
END
$search_rpc_timeout$;

COMMIT;

NOTIFY pgrst, 'reload schema';
