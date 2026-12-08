-- Merge train 100d: migrations new on main with this train, in apply order, each with a read-only check.
-- Operator action (owner approval per site): apply on each live database after 1037 and 1038, then run the checks.
-- Only one migration is new in this train: 1040 (plan 09-10). 1037, 1038 and 1039 were already on main.
-- Not listed here: supabase/optional/cache-hit-alert.sql (quick 261208-chalrt). It is an optional script the owner applies
-- separately from the owner desk, not a live migration of this train.

-- 1. supabase/migrations/1040_reference_read_functions.sql
--    Needs 1037_reference_tenant_data.sql and 1038_reference_key_store.sql (its precheck stops with 55000 otherwise).
--    Common file (single- and multi-tenant), idempotent, redefines nothing, no re-run rule, not folded.

-- Check 1040 (read only): both functions exist once, SECURITY INVOKER, empty search_path, executable by service_role only.
SELECT p.proname,
       count(*) OVER (PARTITION BY p.proname)                           AS overloads,
       p.prosecdef                                                      AS security_definer,
       p.proconfig                                                      AS config,
       has_function_privilege('service_role', p.oid, 'EXECUTE')         AS service_role_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE')        AS authenticated_exec,
       has_function_privilege('anon', p.oid, 'EXECUTE')                 AS anon_exec,
       pg_get_function_identity_arguments(p.oid)                        AS args
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname = 'public'
WHERE p.proname IN ('rag_reference_lookup', 'rag_reference_cited')
ORDER BY p.proname;
-- Expect two rows, overloads = 1, security_definer = false, config contains search_path="", service_role_exec = true,
-- authenticated_exec = false, anon_exec = false.

-- Check 1040 prerequisites (read only): the 1037/1038 stores are present.
SELECT to_regclass('public.rag_reference_keys')    IS NOT NULL AS has_reference_keys,
       to_regclass('public.rag_reference_aliases') IS NOT NULL AS has_reference_aliases;
