# Quick 261219-asc: admin_session signing secret hardening

Source: debug report `.planning/debug/admin-route-proxy-session.md` (branch debug/admin-route-proxy-session @ e265dd7d), LOW finding 4.1 and regression lock 4.2.

## Change
- `src/lib/admin-session.ts`: the signing secret is refused when it is empty, shorter than 32 characters or a known placeholder (`proxy-injected`, `placeholder`, and other placeholder strings used by local wrappers and tests). A refused secret neither mints nor accepts `admin_session`; one `[Admin Session]` warning per source and reason, with the variable name and reason only, never the value. `adminSessionSecretRefusal()` is exported.
- Optional `ADMIN_SESSION_SECRET` (32+ characters): when set it signs instead of the service-role key; when set but refused, admin_session is refused (no fallback). Unset or empty keeps the derivation from `SUPABASE_SERVICE_ROLE_KEY` byte for byte, so production cookies stay valid.
- Config sync: `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js` (three templates and the short-secret warning), `scripts/config-ui/index.html` (short-secret toast; the field renders from the manifest's generated section), `scripts/rag/env-manifest.json` (managed, group security, type secret, empty default). Not a RAG_* variable, so `config/rag/settings-classification.json` does not apply.

## Tests
- New `tests/api/admin-session-secret.test.ts`: placeholder, short and empty keys refused (only reason logged); 32-char key accepted; golden value with the variable unset (verified against the base code); empty variable keeps the derived value; set secret used and the derived cookie refused; placeholder/short variable refuses with no fallback; `checkAdminOrOrgAdmin` with a service-key-shaped Bearer whose getUser errors gives 401 `invalid_session` with no `from`/`rpc` call, and 503 when getUser throws.
- `tests/api/admin-auth.test.ts`, `tests/rag/ingest/write-path-process-document.test.ts`: the "other key" fixtures now use 32+ character keys so they still test a wrong signature rather than a refused key.
