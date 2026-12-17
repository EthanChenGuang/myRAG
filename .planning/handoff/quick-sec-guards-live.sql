-- Quick quick-sec-guards owner desk: migrations 1054 and 1055 (common files, both deployment modes), in number order.
-- Run with psql from the repository root:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/1054_connector_secret_column.sql
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/1055_version_label_guard.sql
-- Through the Management API (database/query) or the Supabase MCP: send the precondition query, then each migration file's text
-- unchanged, then the verify queries below. Each file is idempotent, one transaction, with its own 55000 precheck.
--
-- Which databases (same two files on each):
--   production   ppvywaxrycaxrtrrditl  (owner in person)
--   legal        qxtrsysycjypvnamozzt
--   finance      muqcvcufvtfwhmrhqdjc
--   medical      fsgaeysipkukqoocgzbx
--
-- 1054: connector_config.oauth_client_secret becomes service_role only (table SELECT revoked from PUBLIC, anon, authenticated; column
--       SELECT granted back on every other column). Every app reader uses the service-role client, so nothing in the app changes.
--       A client SELECT * on connector_config through PostgREST now answers 42501 (none exists in the app).
-- 1055: trigger rag_guard_version_label on documents (0320 guard function): anon/authenticated updates of version_label get 42501;
--       the setter rag_set_document_version_label (service_role) is unchanged. 1055 needs 0941 applied (else 55000).
-- Rollback 1054: GRANT SELECT ON public.connector_config TO anon, authenticated;
-- Rollback 1055: DROP TRIGGER IF EXISTS rag_guard_version_label ON public.documents;

-- Precondition (read only): expect has_secret_col = true, has_guard_fn = true, has_version_label = true.
SELECT
  EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'public.connector_config'::regclass AND attname = 'oauth_client_secret' AND NOT attisdropped) AS has_secret_col,
  to_regprocedure('public.rag_guard_ingest_state()') IS NOT NULL AS has_guard_fn,
  EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'public.documents'::regclass AND attname = 'version_label' AND NOT attisdropped) AS has_version_label;

\ir ../../supabase/migrations/1054_connector_secret_column.sql
\ir ../../supabase/migrations/1055_version_label_guard.sql

-- Verify (read only). Expect: anon_secret = false, auth_secret = false, anon_provider = true, auth_provider = true, service_secret = true.
SELECT
  has_column_privilege('anon', 'public.connector_config', 'oauth_client_secret', 'SELECT') AS anon_secret,
  has_column_privilege('authenticated', 'public.connector_config', 'oauth_client_secret', 'SELECT') AS auth_secret,
  has_column_privilege('anon', 'public.connector_config', 'provider', 'SELECT') AS anon_provider,
  has_column_privilege('authenticated', 'public.connector_config', 'provider', 'SELECT') AS auth_provider,
  has_column_privilege('service_role', 'public.connector_config', 'oauth_client_secret', 'SELECT') AS service_secret;

-- Expect one row: rag_guard_version_label, enabled 'O'.
SELECT tgname, tgenabled FROM pg_trigger WHERE tgrelid = 'public.documents'::regclass AND tgname = 'rag_guard_version_label';
