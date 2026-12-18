# Debug: "the proxy defeats the admin-route session check" (exec/10-14)

Status: investigated, read-only, no fix applied. Base: main c5f54a3a. Cost $0; no DB, no live site, no deploy.

## Severity

**None** for the application (no authz weakness). One **low** hardening note (admin_session signing key from a placeholder) and one operations note.

## The statement

- `10-14-SUMMARY.md` (exec/10-14), deviations item 1: "the session proxy defeated the admin routes' session check (W-14-1) ... Same SQL writers and pattern checks; no route-level session check." and limits: "The admin routes cannot be used from a cloud session whose proxy rewrites Authorization on the project host."
- `eval/reports/phase-10-live/site-l-index.md:112-114` and `operations-10-14.md` (2026-12-17T18:02-18:03Z): `PUT /api/rag/admin/attribute-schema?organizationId=<L>` answered **401** `invalid_session`; probe `GET /auth/v1/user` with the operator token through the session proxy answered 403 `invalid claim: missing sub claim`: the agent proxy replaces `Authorization` on every request to the legal project host with the project key.

"Defeats" means the check **could not succeed**, not that it was bypassed: the route refused (401) and nothing was written. The writes were then made by calling the service functions directly with the service-role client (route (a), owner's words "Use writer functions").

## 1. Affected routes and check

- Route hit: `src/app/api/rag/admin/attribute-schema/route.ts` (PUT); the same guard serves every tenant rule-data route (`section-rules`, `boilerplate-rules`, `attribute-header`, `identifier-patterns`, reference rules/aliases) via `_tenant-data/lib.ts` `admit()` -> `checkAdminOrOrgAdmin` (`src/lib/admin-route-auth.ts`).
- Check affected: the **Supabase user verification**, Bearer path: `verifyRagUser` (`src/lib/rag/tenant/admin.ts:53`) calls `admin.auth.getUser(<bearer>)`; the outbound call to `<project>.supabase.co/auth/v1/user` leaves the local app process through the agent proxy, which overwrites its `Authorization` with the project key; GoTrue rejects a key without `sub`, `error` is set, the guard returns 401 `invalid_session`. The SSR cookie path (`supabase.auth.getUser()`) and the `admin_session` cookie path (`requireAdminCookie`, which also needs a live session for the same user) fail the same way. The eval secret is not involved: no admin route reads `x-rag-eval-secret`, `apikey`, `x-api-key` or a sidecar secret (grep over `src/app/api/rag/admin`, 116 route files, all guarded by `checkAdmin`/`checkAdminOrOrgAdmin`/`admitSecurityActor`).

## 2. Real weakness or proxy property

Proxy property only; the guard fails closed:

- A Bearer value is only ever passed to `auth.getUser`; it is never decoded as a user id, `Bearer admin` is refused, the user id must be a UUID, `admin_users` (or org owner/admin membership) is looked up on every call.
- A caller who sends the service-role / project key itself as `Authorization: Bearer <key>` gets the same 403 from GoTrue (no `sub`; an `sb_secret_` key is not a JWT) -> 401. There is no service-role fallback when verification fails; every lookup failure returns 401/403/503.
- The proxy only exists inside agent containers. Production (Vercel) calls Supabase directly; the browser-to-app hop never passes the agent proxy for real users.
- The bypass in 10-14 required the **service-role key** (injected by the proxy for the project host) and ran the writer functions in-process: that is database-owner privilege, outside any HTTP route, and it is the documented operator path, not an app flaw. Note: with the service role the caller names the actor (`actorUserId`) itself, so the SQL "actor" check is not an authentication there; this is inherent to holding the service-role key.

## 3. Exposure on production (multi-tenant)

- Unauthenticated internet caller: none; admin routes need a verified Supabase user plus `admin_users` or org owner/admin role for the named organization.
- Holder of the eval secret (any agent session whose proxy injects `x-rag-eval-secret` for `*-eval` hosts): reaches only `/api/internal/rag/run` and `/api/internal/rag/red-team/cases` on eval deployments (404 in production unless the endpoint is enabled; multi-tenant runs restricted to `RAG_EVAL_ALLOWED_SCOPES`). Not an admin route; unchanged by this finding.
- Holder of the service-role key (through the proxy or otherwise): full database by definition, every tenant; no app change mitigates this. Tenant isolation through the app routes is not weakened.

## 4. Hardening proposal (not implemented)

1. Low: `src/lib/admin-session.ts` `signingKey()` derives the `admin_session` HMAC key from `SUPABASE_SERVICE_ROLE_KEY`. Agent runs set that variable to the public placeholder `proxy-injected` (10-12/10-14 arm wrappers), so any local app process started that way signs cookies with a known key. Exploit still needs a live Supabase session of the same admin user (fails closed behind the proxy), and the process is container-local, so risk is low. Fix: refuse to mint/verify when the secret is shorter than 32 characters or equals a known placeholder (`proxy-injected`, `placeholder`, empty); better, a dedicated `ADMIN_SESSION_SECRET` (32+ chars, synced to `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, Config UI) with the service key only as fallback.
   Tests (`tests/rag/admin-session.test.ts`): mint/verify return null with `serviceKey: 'proxy-injected'` and with a 31-char key; a cookie minted with key A does not verify with key B.
2. Regression lock for the fail-closed behaviour seen in 10-14 (`tests/rag/rag-admin-guard.test.ts`): `checkAdminOrOrgAdmin` with `Authorization: Bearer <service-key-shaped value>` and a stub `auth.getUser` returning `{ error }` -> 401 `invalid_session`, no `admin_users` or membership lookup, no writer called; same for a stub whose `getUser` throws -> 503.
3. Operations (no code): an agent session that must use the admin routes needs a proxy that does not overwrite `Authorization` on `<project>/auth/v1/*` (inject `apikey` only), or calls the deployed site from a browser. Writer-function route (a) stays an owner-approved deviation and must keep naming the real operator as actor.
