# stale-org-list — SUMMARY

**Root cause.** `useOrganizations()` (`src/lib/hooks/use-organization.ts:44`, base) fetched `/api/organizations` only when the persisted list was empty, and the store (`src/lib/stores/organization-store.ts:571`, base) persisted the lists and `currentOrganization` to `organization-storage` with no owner. Sign-out never cleared it. So a new membership never appeared, and account A's workspace names and ids were shown to account B on the same browser.

**Fix.**
- Persisted `ownerUserId` plus `bindUser(userId)`: a different user resets the state, and sign-out (`null`) resets it and removes the storage key.
- AuthProvider binds on the initial session check, before children render, on auth changes and on sign-out.
- The hook refreshes on mount and whenever the user changes. The cached list renders first, then the fresh one replaces it.
- A late response for the previous user is discarded.
- A stale `currentOrganization` is replaced by one from the fresh list.

**Second cause (fresh window, round 2).** `fetchOrganizations` gated on its own `getSession()`. The OAuth callback page is client-side, so the session could still be missing when the fetch ran. It then set personal mode and returned without calling `/api/organizations`, and nothing retried. The fetch also only ran while the switcher was mounted. Fix: `src/lib/organization-auth-sync.ts`, called by AuthProvider on the initial session check and on every auth change (a user-id change or SIGNED_IN), binds the user and fetches in multi-tenant mode. A bound user skips the client `getSession()` gate. Concurrent fetches for the same user share one request.

**Server.** It re-checks membership: `resolve-chat.ts:58-70` returns 403 `not_a_member`, `organization-handler.ts:408` calls `verifyUserOrganizationAccess`, and the chats route is covered by RLS. The leak was limited to what the client displayed.

**Tests.** `tests/organization-store-user-binding.test.ts` has 10 tests, including the null-session-at-mount then SIGNED_IN race. All 10 fail on the base and pass with the fix. The 13 related files (166 tests) pass. `tsc` and `typecheck:new` are clean.

## Design skills
- web-design-guidelines on `src/components/providers/auth-provider.tsx`, the only touched UI file: the loading spinner got `role="status"`, `aria-label` and `motion-reduce:animate-none`. No other markup was touched.
