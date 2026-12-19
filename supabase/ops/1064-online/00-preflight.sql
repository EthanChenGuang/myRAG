-- 1064 online apply, step 00: read-only preflight. One SELECT (no transaction control, no SET), so the API returns its row; send it with
-- read_only true. Go on to step 01 only when go = true. Columns:
--   prereq_*            0320 (rag_guard_ingest_state), 0854 (identifiers_norm on documents and document_chunks, rag_identifier_patterns),
--                       0858 (rag_identifier_patterns_list), 0860 (rag_index_backfill_documents), rag_assert_tenant_key.
--   applied_*           which 1064 objects already exist (all false on a site without 1064; a partial set means an earlier online run
--                       stopped: continue from the first missing step, every step is idempotent).
--   documents_*         row estimate (reltuples; NULL before the first ANALYZE) and total size of documents (with indexes and TOAST): what step 05 would scan.
--   long_xacts          other sessions with a transaction open for more than 60 s (each would hold the steps' lock queue up to 5 s).
--   documents_locks     locks other sessions hold or wait for on documents, by mode (granted only: 'mode' or waiting: 'mode (waiting)').
--   blocking_locks      locks on documents held by other sessions in a mode that conflicts with AccessExclusiveLock (every mode does).
--                       A non-zero count is normal under traffic (searches hold AccessShareLock for milliseconds); go is false only
--                       while a transaction on documents is open for more than 60 s or a lock request on documents is already waiting.

WITH rel AS (
  SELECT c.oid, c.reltuples, pg_catalog.pg_total_relation_size(c.oid) AS bytes
  FROM pg_catalog.pg_class c WHERE c.oid = pg_catalog.to_regclass('public.documents')
), pre AS (
  SELECT
    pg_catalog.to_regprocedure('public.rag_guard_ingest_state()') IS NOT NULL AS prereq_0320,
    EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid = pg_catalog.to_regclass('public.documents')
            AND a.attname = 'identifiers_norm' AND NOT a.attisdropped)
      AND EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid = pg_catalog.to_regclass('public.document_chunks')
            AND a.attname = 'identifiers_norm' AND NOT a.attisdropped)
      AND pg_catalog.to_regclass('public.rag_identifier_patterns') IS NOT NULL AS prereq_0854,
    pg_catalog.to_regprocedure('public.rag_identifier_patterns_list(text)') IS NOT NULL AS prereq_0858,
    pg_catalog.to_regprocedure('public.rag_index_backfill_documents(text, text, uuid, integer)') IS NOT NULL AS prereq_0860,
    pg_catalog.to_regprocedure('public.rag_assert_tenant_key(text)') IS NOT NULL AS prereq_tenant_assert
), app AS (
  SELECT
    EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid = pg_catalog.to_regclass('public.documents')
            AND a.attname = 'identifiers_patterns_stamp' AND NOT a.attisdropped) AS applied_column,
    EXISTS (SELECT 1 FROM pg_catalog.pg_constraint k WHERE k.conrelid = pg_catalog.to_regclass('public.documents')
            AND k.conname = 'documents_identifiers_patterns_stamp_check') AS applied_check,
    EXISTS (SELECT 1 FROM pg_catalog.pg_trigger t WHERE t.tgrelid = pg_catalog.to_regclass('public.documents')
            AND t.tgname = 'rag_guard_identifier_stamp' AND NOT t.tgisinternal) AS applied_trigger,
    pg_catalog.to_regprocedure('public.rag_stamp_document_identifiers(text, uuid, text)') IS NOT NULL
      AND pg_catalog.to_regprocedure('public.rag_identifier_backfill_documents(text, text, uuid, integer)') IS NOT NULL AS applied_functions
), lk AS (
  SELECT
    pg_catalog.string_agg(DISTINCT l.mode || CASE WHEN l.granted THEN '' ELSE ' (waiting)' END, ', ') AS documents_locks,
    pg_catalog.count(*) FILTER (WHERE l.granted) AS blocking_locks,
    pg_catalog.count(*) FILTER (WHERE NOT l.granted) AS waiting_locks,
    pg_catalog.count(*) FILTER (WHERE l.granted AND s.xact_start < pg_catalog.now() - interval '60 seconds') AS old_lock_holders
  FROM pg_catalog.pg_locks l
  JOIN rel ON l.relation = rel.oid
  LEFT JOIN pg_catalog.pg_stat_activity s ON s.pid = l.pid
  WHERE l.locktype = 'relation' AND l.pid <> pg_catalog.pg_backend_pid()
), lx AS (
  SELECT pg_catalog.count(*) AS long_xacts,
         pg_catalog.max(pg_catalog.now() - s.xact_start) AS longest_xact
  FROM pg_catalog.pg_stat_activity s
  WHERE s.pid <> pg_catalog.pg_backend_pid() AND s.xact_start < pg_catalog.now() - interval '60 seconds'
    AND s.datname = pg_catalog.current_database()
)
SELECT
  p.prereq_0320, p.prereq_0854, p.prereq_0858, p.prereq_0860, p.prereq_tenant_assert,
  a.applied_column, a.applied_check, a.applied_trigger, a.applied_functions,
  a.applied_column AND a.applied_check AND a.applied_trigger AND a.applied_functions AS already_applied,
  CASE WHEN r.reltuples < 0 THEN NULL ELSE pg_catalog.round(r.reltuples)::bigint END AS documents_rows_estimate,
  pg_catalog.pg_size_pretty(r.bytes) AS documents_total_size,
  x.long_xacts, x.longest_xact,
  COALESCE(k.documents_locks, '') AS documents_locks,
  COALESCE(k.blocking_locks, 0) AS blocking_locks,
  COALESCE(k.waiting_locks, 0) AS waiting_locks,
  COALESCE(k.old_lock_holders, 0) AS old_lock_holders,
  p.prereq_0320 AND p.prereq_0854 AND p.prereq_0858 AND p.prereq_0860 AND p.prereq_tenant_assert
    AND COALESCE(k.waiting_locks, 0) = 0 AND COALESCE(k.old_lock_holders, 0) = 0 AS go
FROM pre p, app a, rel r, lx x
LEFT JOIN lk k ON true;
