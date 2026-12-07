---
status: resolved
trigger: finance site verification 2026-12-07 (live read-only run, rag-fin.laoxiang.app @ 022b1a6f)
slug: verify-finance-signed-out-api
branch: fix/verify-finance-signed-out-api (off finance-site-release 022b1a6f)
---

# Signed-out pages call /api/chats and /api/folders (401 on every public page)

## Symptom
Every public page of the finance site (`/auth`, `/pricing`, `/auth/signup`, `/shared/<id>`, ...) logs two console
errors for a signed-out visitor: `401 /api/chats` and `401 /api/folders`. Seen on desktop, Pixel 7 and iPhone 15.

## Evidence
- `signed-out-requests.cjs` against the live site: FAIL on `/auth` and `/pricing` (both call `/api/chats`, `/api/folders`).
- Same check on a local build of finance-site-release (stub Supabase): FAIL.

## Root cause
`SidebarWrapper` mounts `Sidebar` on every route, signed in or not. In multi-tenant mode the `orgId` effect fetches
chats and folders on mount, and the open effect fetches when the drawer is open; neither checks for a user. With
`NEXT_PUBLIC_AUTH_ENABLED=true` a signed-out visitor has no chats, so both calls answer 401.

## Fix
`sidebarDataEnabled({ signedIn, authEnabled })` in `src/components/ui/sidebar-load-plan.ts`; the wrapper passes it as
`dataEnabled`; both load effects skip while it is false and re-run when it turns true (it is in their deps), so the
list loads right after sign-in. Auth-disabled deployments are unchanged.

## Tests
- `tests/ui/sidebar-signed-out-no-fetch.test.ts` (failed before, passes after).
- `signed-out-requests.cjs` on a local auth-enabled multi-tenant build of the fix: PASS (desktop, iPhone 15).
- `tsc --noEmit` clean. Signed-in reload of the list after sign-in: not driven (no local Supabase stack this run).

## main
Same defect: `sidebar.tsx`, `sidebar-wrapper.tsx`, `sidebar-load-plan.ts` are identical on origin/main; the branch
applies to main unchanged.
