---
status: resolved
trigger: "Multi-tenant medical site: a user added to a team organization in the database does not see that workspace in the switcher after signing in; the same browser earlier had another account signed in."
created: 2026-11-29
updated: 2026-11-29
---

## Symptoms
- expected: after sign-in the switcher lists every organization the user belongs to, including a membership added in the database.
- actual: the new team workspace is missing; the list shown is the one cached in the browser.
- error: none.
- timeline: since the organization store was persisted to localStorage.
- repro: sign in as A (orgs cached), sign out, add B to a team in the DB, sign in as B on the same browser.

## Current Focus
- hypothesis: confirmed (see Resolution).
- next_action: none.

## Evidence
- timestamp: 2026-11-29 — `src/lib/hooks/use-organization.ts:44-48` (base) fetched only when `store.all.length === 0`; a non-empty persisted list was never refreshed.
- timestamp: 2026-11-29 — `src/lib/stores/organization-store.ts:571-580` (base) persisted `allOrganizations`, `teamOrganizations`, `personalOrganizations`, `currentOrganization` under `organization-storage` with no owner user id.
- timestamp: 2026-11-29 — `src/components/providers/auth-provider.tsx` `signOut` and `onAuthStateChange` never touched the organization store; `reset()` had no caller. Account A's workspace names and ids stayed in localStorage and rendered for account B (cross-account display leak, client side only).
- timestamp: 2026-11-29 — server re-checks membership: `src/lib/rag/tenant/resolve-chat.ts:58-70` refuses a body organization without a membership row (403 `not_a_member`); `src/lib/auth/organization-handler.ts:403-411` re-verifies the stored `current_organization_id` with `verifyUserOrganizationAccess`; `/api/chats` uses the user-scoped SSR client (RLS). `PATCH /api/user/preferences` stores the id without a check, but every reader re-verifies it.

- timestamp: 2026-11-29 (round 2, orchestrator) — owner reproduced in a fresh private window (empty localStorage) after Google sign-in; production logs show no `/api/organizations` request while `/api/user/profile` and `/api/folders` were called. Confirmed in code: `src/app/auth/callback/page.tsx` is client-only (`router.push('/')`), so the PKCE code exchange in the browser client is asynchronous. Base `fetchOrganizations` (`organization-store.ts:146-162`) gated on its own `getSession()`; when it ran before the session was restored it set personal mode and returned without calling the API, and nothing retried (no auth-state subscription; base hook fetched once on mount, and only while the switcher was mounted inside the open sidebar).

## Eliminated
- hypothesis: `/api/organizations` omits the new membership — not needed to explain the symptom; the client never called it while the cache was non-empty.

## Resolution
- root_cause: the organization list was cached in localStorage with no owner and refreshed only when empty, so new memberships never appeared and a previous account's list was shown to the next account on the same browser.
- fix: store records `ownerUserId` (persisted) and gains `bindUser(userId)`: a different user resets the state, `null` (sign-out) resets and removes the `organization-storage` key. AuthProvider binds on the initial session check (before children render), on every auth change and on sign-out. `useOrganizations()` refreshes from `/api/organizations` on mount and whenever `ownerUserId` changes; the cached list renders first, then gets replaced. `fetchOrganizations` discards a response that lands after the bound user changed and binds to the session user if they differ. A persisted `currentOrganization` that is not in the fresh list is replaced (existing logic, now reached).
- fix (round 2): `syncOrganizationsWithAuth(userId, { multiTenant })` (`src/lib/organization-auth-sync.ts`) binds and, in multi-tenant mode, fetches; AuthProvider calls it on the initial session check and on every auth change where the user id changes or the event is SIGNED_IN, so a session that arrives after mount loads the list without the switcher being open. A bound user skips the client `getSession()` gate (the API authenticates by cookie). Concurrent fetches for the same user share one request.
- verification: tests/organization-store-user-binding.test.ts 10/10 pass (all fail on base; the getSession-gate and dedupe cases also fail on the round-1 store); 13 related test files, 166 tests pass; tsc clean; typecheck:new clean.
- files_changed: src/lib/stores/organization-store.ts, src/lib/hooks/use-organization.ts, src/lib/organization-auth-sync.ts, src/components/providers/auth-provider.tsx, tests/organization-store-user-binding.test.ts
