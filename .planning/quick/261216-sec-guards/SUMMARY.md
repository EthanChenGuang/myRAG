# Quick quick-sec-guards: version_label client guard, connector OAuth secret column

Base: main 2a31f3ac. Branch: exec/quick-sec-guards.

## What changed
- `supabase/migrations/1054_connector_secret_column.sql`: revokes table SELECT on `connector_config` from PUBLIC, anon and authenticated, and
  grants column SELECT back on every column except `oauth_client_secret` (read from the catalog). service_role keeps every column.
  Readers found: `src/lib/config/connectors.ts` and `src/app/api/config/connectors/route.ts` (both service-role client); nothing in scripts/.
- `supabase/migrations/1055_version_label_guard.sql`: trigger `rag_guard_version_label` on `documents` with the 0320 guard function on
  `version_label` (same pattern as 0937 and 1001). Writers of the label all go through the service-role setter (0941).
- Tests: `tests/rag-db/connector-config-secret.test.mts`, `tests/rag-db/version-label-guard.test.mts` (both modes).
- Owner desk: `.planning/handoff/quick-sec-guards-live.sql` (not applied to any live database).

## Numbers
Highest migration on main and every origin branch was 1053. 1054 and 1055 taken. The grants-only file is 1054 so the last migration
(1055) changes the dumped schema: `schema-equality` "the dump has teeth" drops the last migration and expects a diff, which a
grants-only last file does not give (the dump has no ACLs).

## Tests that failed before the fix
RED commit: anon/authenticated could read `oauth_client_secret` (both modes); authenticated could set and clear `version_label` (both modes).

## Gates
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `node --import tsx --test` on the two new files, `tests/rag-db/*grants*`, `*search-path*`, `schema-equality`, `phase32-column-guard`
  (PGlite, both modes): all pass after the renumber (176/179 before it: the two schema-equality teeth failures, fixed by the renumber).
- check-rag-boundary, check-config, check-language-literals, check-settings-classification: pass.
- No vitest change (no TS code changed). AGENTS.md not changed (the existing guard migrations 0937/1001 are not listed there either).

## Deferred
- `connector_config.config_metadata` stays client-readable; it holds no secret today, but nothing stops one being stored there.
- The `connector_config_admin` / `connector_feature_settings_admin` policies key on `auth.jwt()->>'role' = 'admin'`, a claim Supabase
  does not issue; writes are effectively service-role only. Left as is.
- Client INSERT of a document row can still set `version_label` (0937 also guards UPDATE only; 1005 adds an insert guard for Phase 3.3).
