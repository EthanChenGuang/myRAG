-- 1054: connector_config.oauth_client_secret is readable by service_role only (security quick quick-sec-guards; CONCERNS.md).
-- The setup files give connector_config the policy connector_config_read FOR SELECT USING (true), and hosted Supabase grants SELECT on every
-- public table to anon and authenticated, so anyone with the anon key could read the OAuth client secret through PostgREST. Every reader in the
-- app (src/lib/config/connectors.ts, src/app/api/config/connectors/route.ts) uses the service-role client, which keeps every column.
-- This file revokes table-level SELECT from PUBLIC, anon and authenticated and grants column-level SELECT back on every other column of the
-- table (read from the catalog, so a column added on a site outside the setup files stays readable). A client SELECT * or whole-row read is
-- then refused (42501); a client that names the public columns still reads them. The policies, the write grants and the service-role access are
-- unchanged. No function, so 0410 is unchanged. Common file, both deployment modes; not folded into the setup files. Idempotent.
-- Re-run rule: re-running a setup file leaves the grants as they are (CREATE TABLE IF NOT EXISTS); a new column added to connector_config later
-- is not readable by the client roles until 1054 is re-run, and if the table is ever recreated or a table-level GRANT SELECT to anon or
-- authenticated is issued again, re-run 1054.

BEGIN;

DO $connector_secret$
DECLARE
  v_columns text;
BEGIN
  IF pg_catalog.to_regclass('public.connector_config') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_attribute a
       WHERE a.attrelid = 'public.connector_config'::regclass AND a.attname = 'oauth_client_secret' AND NOT a.attisdropped
     ) THEN
    RAISE EXCEPTION '1054: connector_config.oauth_client_secret is missing; apply a setup file first' USING ERRCODE = '55000';
  END IF;

  REVOKE SELECT ON TABLE public.connector_config FROM PUBLIC, anon, authenticated;
  REVOKE SELECT (oauth_client_secret) ON TABLE public.connector_config FROM PUBLIC, anon, authenticated;

  SELECT pg_catalog.string_agg(pg_catalog.quote_ident(a.attname), ', ' ORDER BY a.attnum)
  INTO v_columns
  FROM pg_catalog.pg_attribute a
  WHERE a.attrelid = 'public.connector_config'::regclass
    AND a.attnum > 0
    AND NOT a.attisdropped
    AND a.attname <> 'oauth_client_secret';

  EXECUTE pg_catalog.format('GRANT SELECT (%s) ON TABLE public.connector_config TO anon, authenticated', v_columns);
  GRANT SELECT ON TABLE public.connector_config TO service_role;
END
$connector_secret$;

NOTIFY pgrst, 'reload schema';

COMMIT;
