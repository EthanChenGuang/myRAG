-- Train 99 owner desk: migrations 1037, 1038 and 1039 (Phase 9: plans 09-06, 09-07, 09-17), in number order.
-- Run with psql from the repository root:  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f .planning/handoff/train99-live.sql
-- Through the Management API (database/query) or the Supabase MCP, send each precondition query first, then the migration
-- file's text unchanged, then the verify queries. Each file is idempotent, one transaction, with its own 55000 precheck.
--
-- Which databases (the same three files on each, in this order: 1037, 1038, 1039):
--   production   ppvywaxrycaxrtrrditl  (owner in person)
--   legal        qxtrsysycjypvnamozzt
--   finance      muqcvcufvtfwhmrhqdjc
--   medical      fsgaeysipkukqoocgzbx
--
-- Nothing changes behaviour by default: no Phase 9 switch is on; nothing writes reference keys, reference rules or origin
-- import until the Phase 9 switches and plan 09-18's writer (behind RAG_IMPORT_VALIDITY) are turned on.
--
-- Objects added or redefined (every function, exact signature; all service_role only, revoked from PUBLIC, anon, authenticated):
--   1037 (new, redefines nothing, no re-run rule):
--     tables  rag_reference_rule_sets, rag_reference_aliases (RLS on, no policy; tenant key guard triggers)
--     rag_reference_rule_sets_list(uuid, text)
--     rag_reference_rule_set_upsert(uuid, text, jsonb)
--     rag_reference_rule_set_delete(uuid, text)
--     rag_reference_aliases_list(uuid, text, text, text, integer)
--     rag_reference_alias_upsert(uuid, text, jsonb, boolean)
--     rag_reference_alias_delete(uuid, text, text, text)
--     rag_reference_rules_for(text, boolean)
--     rag_reference_tenant_data_delete(text)
--   1038:
--     tables  rag_reference_keys, rag_reference_key_state (RLS on, no policy; cascade from documents / document_chunks)
--     rag_write_reference_keys(text, uuid, text, jsonb, boolean, boolean, integer)   (new)
--     rag_reference_key_state_for(text, uuid, integer)                              (new)
--     rag_purge_store_inventory()   REDEFINED from its 1021 body (four rows added)
--     rag_access_readiness()        REDEFINED from its 0986 body (three optional functions added)
--   1039:
--     check documents_effective_dates_origin_values widened to ('extracted', 'admin', 'import') (only on first apply)
--     rag_set_document_effective_dates(uuid, text, date, date, text, real, uuid)      REDEFINED from 0807 (SECURITY DEFINER,
--                                                                                     carries SET statement_timeout = '60s' itself)
--     rag_propose_document_effective_dates(uuid, text, date, date, real, text, text)  REDEFINED from 0807 (SECURITY INVOKER)
--
-- Re-run rules (AGENTS.md and the file headers):
--   * 1037: none (redefines nothing). Needs 1001, 1002, 1003 applied first.
--   * 1038: after re-running 0728, 0747 or 1021 (rag_purge_store_inventory), or 0933, 0981 or 0986 (rag_access_readiness),
--     re-run 1038. Needs 0860, 0986 and 1021 applied first.
--   * 1039: after re-running 0807, re-run 1039. 1039 is now also one of the files that define a 1031 large-version writer
--     (rag_set_document_effective_dates): it carries the 60s SET itself, so it needs no 1031 re-run after it, and re-running
--     1031 after it is harmless (ALTER FUNCTION, same value). Re-running 0801 keeps the widened check. Needs 0801 and 0807.
--   * 0410: no re-run needed (1039 keeps the signatures 0410 names; 1037/1038 functions carry their own grants).

\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------------------------------------------
-- 1. 1037 reference tenant data
-- Precondition. Expect: true.
SELECT pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_upload_approval_keys(uuid)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_row_tenant_key_guard()') IS NOT NULL
   AND pg_catalog.to_regclass('public.rag_attribute_definitions') IS NOT NULL AS pre_1037_ok;
\ir ../../supabase/migrations/1037_reference_tenant_data.sql
-- Verify: tables exist with RLS on and no policy. Expect two rows, rls true, policies 0.
SELECT c.relname, c.relrowsecurity AS rls,
       (SELECT count(*) FROM pg_catalog.pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS policies
FROM pg_catalog.pg_class c
WHERE c.oid IN ('public.rag_reference_rule_sets'::regclass, 'public.rag_reference_aliases'::regclass);
-- Verify: eight functions, service_role true, anon and authenticated false.
SELECT f::regprocedure AS fn,
       has_function_privilege('service_role', f, 'EXECUTE') AS service_role,
       has_function_privilege('anon', f, 'EXECUTE') AS anon,
       has_function_privilege('authenticated', f, 'EXECUTE') AS authenticated
FROM unnest(ARRAY[
  'public.rag_reference_rule_sets_list(uuid, text)'::regprocedure,
  'public.rag_reference_rule_set_upsert(uuid, text, jsonb)'::regprocedure,
  'public.rag_reference_rule_set_delete(uuid, text)'::regprocedure,
  'public.rag_reference_aliases_list(uuid, text, text, text, integer)'::regprocedure,
  'public.rag_reference_alias_upsert(uuid, text, jsonb, boolean)'::regprocedure,
  'public.rag_reference_alias_delete(uuid, text, text, text)'::regprocedure,
  'public.rag_reference_rules_for(text, boolean)'::regprocedure,
  'public.rag_reference_tenant_data_delete(text)'::regprocedure
]::oid[]) AS f;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. 1038 reference key store
-- Precondition. Expect: true.
SELECT pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_row_tenant_key_guard()') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_purge_store_inventory()') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_access_readiness()') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_access_enforced()') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_index_backfill_documents(text, text, uuid, integer)') IS NOT NULL AS pre_1038_ok;
\ir ../../supabase/migrations/1038_reference_key_store.sql
-- Verify: tables with RLS on and no policy. Expect two rows, rls true, policies 0.
SELECT c.relname, c.relrowsecurity AS rls,
       (SELECT count(*) FROM pg_catalog.pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS policies
FROM pg_catalog.pg_class c
WHERE c.oid IN ('public.rag_reference_keys'::regclass, 'public.rag_reference_key_state'::regclass);
-- Verify: four functions, service_role true, anon and authenticated false.
SELECT f::regprocedure AS fn,
       has_function_privilege('service_role', f, 'EXECUTE') AS service_role,
       has_function_privilege('anon', f, 'EXECUTE') AS anon,
       has_function_privilege('authenticated', f, 'EXECUTE') AS authenticated
FROM unnest(ARRAY[
  'public.rag_write_reference_keys(text, uuid, text, jsonb, boolean, boolean, integer)'::regprocedure,
  'public.rag_reference_key_state_for(text, uuid, integer)'::regprocedure,
  'public.rag_purge_store_inventory()'::regprocedure,
  'public.rag_access_readiness()'::regprocedure
]::oid[]) AS f;
-- Verify: the purge inventory lists the four Phase 9 stores. Expect four rows.
SELECT * FROM public.rag_purge_store_inventory() AS i
WHERE i::text ~ 'rag_reference_(rule_sets|aliases|keys|key_state)';
-- Verify: access readiness still answers (same shape as before 1038; compare with the pre-apply result if taken).
SELECT * FROM public.rag_access_readiness();

-- ---------------------------------------------------------------------------------------------------------------
-- 3. 1039 effective dates import origin
-- Precondition. Expect: true.
SELECT pg_catalog.to_regclass('public.documents') IS NOT NULL
   AND EXISTS (SELECT 1 FROM pg_catalog.pg_constraint
               WHERE conrelid = 'public.documents'::regclass AND conname = 'documents_effective_dates_origin_values')
   AND pg_catalog.to_regprocedure('public.rag_set_document_effective_dates(uuid,text,date,date,text,real,uuid)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_propose_document_effective_dates(uuid,text,date,date,real,text,text)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_upload_approval_keys(uuid)') IS NOT NULL
   AND pg_catalog.to_regprocedure('public.rag_cache_invalidate(text,uuid[])') IS NOT NULL AS pre_1039_ok;
\ir ../../supabase/migrations/1039_effective_dates_import_origin.sql
-- Verify: the check names import. Expect one row, names_import true.
SELECT conname, pg_catalog.pg_get_constraintdef(oid) LIKE '%''import''%' AS names_import
FROM pg_catalog.pg_constraint
WHERE conrelid = 'public.documents'::regclass AND conname = 'documents_effective_dates_origin_values';
-- Verify: setter SECURITY DEFINER with statement_timeout=60s and search_path=""; proposer SECURITY INVOKER; grants service_role only.
SELECT p.oid::regprocedure AS fn, p.prosecdef AS security_definer, p.proconfig,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated
FROM pg_catalog.pg_proc p
WHERE p.oid IN ('public.rag_set_document_effective_dates(uuid,text,date,date,text,real,uuid)'::regprocedure,
                'public.rag_propose_document_effective_dates(uuid,text,date,date,real,text,text)'::regprocedure);
-- Verify: no stored origin outside the three values. Expect 0.
SELECT count(*) AS bad_origin FROM public.documents
WHERE effective_dates_origin IS NOT NULL AND effective_dates_origin NOT IN ('extracted', 'admin', 'import');

NOTIFY pgrst, 'reload schema';

-- Rollback notes (only if needed):
--   1037/1038: the new tables and functions are unused while the Phase 9 switches are off; leave them. To undo 1038's two
--   redefinitions, re-run 1021 (rag_purge_store_inventory) and 0986 (rag_access_readiness).
--   1039: re-run 0807 then 1031 (two-origin bodies with the 60s timeout); the widened check may stay (no row holds import).
