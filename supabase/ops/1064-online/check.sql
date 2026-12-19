-- 1064 online apply: read-only end-state check, one SELECT (no transaction control, no SET), so the API returns its row; send it with
-- read_only true. Every boolean column must read true (and ok true) after step 04; check_validated is informative (false until the
-- optional step 05; a plain 1064 apply leaves it false too). The literals are the 1064 file's own objects: md5 of each function body
-- (prosrc), its security mode, volatility, settings and grants, the column, the CHECK and the trigger as the catalog prints them (schema
-- prefixes stripped). It reads no table rows, so it also runs (ok false) on a partial state. tests/rag-db/identifier-stamp-online.test.mts proves that a plain 1064 apply reads the same values.

WITH expected (sig, body_md5, volatility) AS (
  VALUES
    ('public.rag_stamp_document_identifiers(text,uuid,text)', 'dcda2c996c7b50829d030a0775f3af67', 'v'),
    ('public.rag_identifier_backfill_documents(text,text,uuid,integer)', '8d99422c1a5c18ad293d26ccfd3a2263', 's')
), fns AS (
  SELECT e.sig,
    p.oid IS NOT NULL
      AND pg_catalog.md5(p.prosrc) = e.body_md5
      AND NOT p.prosecdef
      AND p.provolatile::text = e.volatility
      AND p.proconfig = ARRAY['search_path=""']
      AND pg_catalog.has_function_privilege('service_role', p.oid, 'EXECUTE')
      AND NOT pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
      AND NOT pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE') AS good
  FROM expected e
  LEFT JOIN pg_catalog.pg_proc p ON p.oid = pg_catalog.to_regprocedure(e.sig)
), col AS (
  SELECT COALESCE((
    SELECT a.atttypid = 'pg_catalog.text'::pg_catalog.regtype AND NOT a.attnotnull AND NOT a.atthasdef
    FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.documents'::pg_catalog.regclass AND a.attname = 'identifiers_patterns_stamp' AND NOT a.attisdropped
  ), false) AS column_ok
), chk AS (
  SELECT
    COALESCE(pg_catalog.bool_or(pg_catalog.replace(pg_catalog.pg_get_constraintdef(k.oid), ' NOT VALID', '') =
      'CHECK (((identifiers_patterns_stamp IS NULL) OR (identifiers_patterns_stamp ~ ''^v1:[0-9a-f]{64}$''::text)))'), false) AS check_ok,
    COALESCE(pg_catalog.bool_or(k.convalidated), false) AS check_validated
  FROM pg_catalog.pg_constraint k
  WHERE k.conrelid = 'public.documents'::pg_catalog.regclass AND k.conname = 'documents_identifiers_patterns_stamp_check' AND k.contype = 'c'
), trg AS (
  SELECT COALESCE(pg_catalog.bool_or(t.tgenabled = 'O' AND pg_catalog.replace(pg_catalog.pg_get_triggerdef(t.oid), 'public.', '') =
    'CREATE TRIGGER rag_guard_identifier_stamp BEFORE UPDATE ON documents FOR EACH ROW EXECUTE FUNCTION rag_guard_ingest_state(''identifiers_patterns_stamp'')'),
    false) AS guard_trigger
  FROM pg_catalog.pg_trigger t
  WHERE t.tgrelid = 'public.documents'::pg_catalog.regclass AND t.tgname = 'rag_guard_identifier_stamp' AND NOT t.tgisinternal
)
SELECT
  (SELECT pg_catalog.bool_and(f.good) FROM fns f) AS functions_equal_1064,
  (SELECT pg_catalog.string_agg(f.sig, ', ') FROM fns f WHERE NOT f.good) AS functions_differing,
  c.column_ok,
  k.check_ok,
  k.check_validated,
  t.guard_trigger,
  (SELECT pg_catalog.bool_and(f.good) FROM fns f) AND c.column_ok AND k.check_ok AND t.guard_trigger AS ok
FROM col c, chk k, trg t;
