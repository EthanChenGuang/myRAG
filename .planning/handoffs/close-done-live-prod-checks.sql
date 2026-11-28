-- Read-only PROD checks for closing 04.3-53, 05.2-39 and 06.2-19 (written 2026-11-28 on exec/close-done-live).
-- Owner desk only. Project ppvywaxrycaxrtrrditl. Every statement is a SELECT, and the session is set read-only first.
-- Paste each block's output into the plan named in its header. Record counts and names only.
-- The same queries already ran on EVAL (fsgaeysipkukqoocgzbx), and every expected value matched there.

SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY;

-- ===================================================================================================
-- P0. Which train records exist (fills the gap: the ops log starts at train 36, so trains 29-35 have no PROD entry)
SELECT name, version FROM supabase_migrations.schema_migrations
WHERE name ~ '^train(29|31|33|34|35)_' ORDER BY version;
-- expected: train29 0940-0943; train31 0944; train33 0945; train34 0920 (+ mode file); train35 0921, 0922, 0930, 0932, and their 0410 deltas

-- ===================================================================================================
-- 04.3-53 Task 2: the plan's verification queries
SELECT to_regclass('public.rag_access_groups'), to_regclass('public.rag_access_audit'), to_regclass('public.rag_security_events');
-- expected: three non-null values
SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'hybrid_search_chunks';
-- expected: 1
SELECT data_type, is_nullable, column_default FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'document_chunks' AND column_name = 'access_groups';
-- expected: ARRAY | NO | '{all}'::text[]
SELECT public.rag_access_enforced();
-- expected: false
SELECT * FROM public.rag_access_readiness();
-- expected: ready true, no reasons

-- ===================================================================================================
-- 05.2-39 Task 2: 05.2-LIVE.md sections A and C (C1-C5), unchanged except C3's grant query, which uses
-- has_table_privilege so that it does not depend on who owns the grant

-- A. preconditions
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'documents' AND column_name IN ('approved_by', 'approved_at', 'ingest_fingerprint');
-- expected: 3 rows
SELECT to_regclass('public.rag_retrieval_log'), to_regclass('public.rag_review_items'),
       to_regclass('public.rag_domain_experts'), to_regclass('public.rag_answer_records');
-- expected: no null

-- C1. columns
SELECT table_name, column_name, data_type, column_default FROM information_schema.columns
WHERE table_schema = 'public'
  AND ((table_name = 'rag_answer_records' AND column_name IN ('checks', 'texts_source'))
    OR (table_name = 'documents' AND column_name = 'version_label')
    OR (table_name = 'rag_review_items' AND column_name = 'snapshot'))
ORDER BY 1, 2;
-- expected: 4 rows; checks is jsonb with default '{}'::jsonb

-- C2. check constraints
SELECT conrelid::regclass AS table_name, conname FROM pg_constraint
WHERE conname IN ('rag_answer_records_checks_object', 'rag_answer_records_texts_source_check', 'documents_version_label_check',
                  'rag_answer_records_review_reasons_check', 'rag_review_items_reasons_check', 'rag_review_items_snapshot_check')
ORDER BY 2;
-- expected: 6 rows
SELECT pg_get_constraintdef(oid) LIKE '%claim_unsupported%' AS has_claim_unsupported,
       pg_get_constraintdef(oid) LIKE '%calc_mismatch%' AS has_calc_mismatch
FROM pg_constraint WHERE conname = 'rag_answer_records_review_reasons_check';
-- expected: true, true (0950 is live since train 36)

-- C3. RLS and client table access
SELECT c.relname, c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname IN ('rag_security_events', 'rag_security_alerts', 'rag_uploader_holds');
-- expected: 3 rows, all true
SELECT t, r, p FROM unnest(array['rag_security_events', 'rag_security_alerts', 'rag_uploader_holds']) t,
       unnest(array['anon', 'authenticated']) r, unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) p
WHERE has_table_privilege(r, 'public.' || t, p);
-- expected: 0 rows

-- C4. functions
SELECT p.proname, p.proconfig,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_exec,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN (
  'rag_set_document_version_label', 'rag_record_security_events', 'rag_hold_uploader', 'rag_release_uploader_hold',
  'rag_acknowledge_security_alert', 'rag_uploader_hold_active', 'rag_active_uploader_holds', 'rag_list_security_events',
  'rag_list_security_alerts', 'rag_list_security_uploaders', 'rag_mine_failed_queries', 'rag_enqueue_review_item',
  'rag_security_admin_keys', 'rag_security_uploader_in_tenant')
ORDER BY 1;
-- expected: 14 rows; proconfig {search_path=""}; anon_exec false, authenticated_exec false, service_role_exec true

-- C5. indexes
SELECT indexname FROM pg_indexes
WHERE schemaname = 'public' AND indexname IN ('rag_security_events_tenant_created_idx', 'rag_security_events_tenant_uploader_created_idx',
  'rag_security_alerts_window_key', 'rag_security_alerts_tenant_created_idx', 'rag_uploader_holds_active_key')
ORDER BY 1;
-- expected: 5 rows

-- ===================================================================================================
-- 06.2-19 Task 2: the plan's two privilege queries
SELECT has_function_privilege('anon', p.oid, 'EXECUTE'), has_function_privilege('authenticated', p.oid, 'EXECUTE'), p.proname
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND (p.proname LIKE 'rag_scope_%' OR p.proname LIKE 'rag_term_%' OR p.proname = 'rag_tenant_doc_types');
-- expected: every privilege false (EVAL: 50 rows, all false)
SELECT has_table_privilege('anon', 'public.rag_scope_centroids', 'SELECT'),
       has_table_privilege('authenticated', 'public.rag_scope_negative_examples', 'SELECT');
-- expected: false, false
