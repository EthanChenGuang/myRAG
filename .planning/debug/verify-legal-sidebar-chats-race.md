# Debug: team workspace sidebar says "No chats available" on most fresh loads (verify-legal-sidebar-chats-race)

status: fix committed (branch fix/verify-legal-sidebar-chats-race, not deployed); running-app proof and full gates pending
found by: live signed-in verification of rag-leg (release 1bd26d6c, multi-tenant), desktop

## Symptom
In a team workspace holding 16 of the test account's chats, a fresh page load showed "No chats available" in 4 of 6
loads (6 fresh browser contexts from the same signed-in state); the other loads showed all 16.

## Evidence (request/response order of /api/chats per load, counts only)
Every load sends one team-scoped request and two without `organization_id`. The API reads a missing
`organization_id` as the personal workspace (`organization_id IS NULL`), 0 chats here. When an unscoped answer (0)
lands after the scoped one (16) the store keeps 0: loads 0, 2, 3, 4 ended on `res:none=0`, loads 1 and 5 on
`res:org=16`.

## Root cause
`src/app/page.tsx` calls `fetchChats()` with no workspace on mount; `fetchChats` then omits `organization_id`.
`fetchChats` also applies every answer, so a slower older answer overwrites a newer one. Same on main.

## Fix
`fetchChats()` without an explicit workspace uses the current one in multi-tenant mode (personal mode: `null`, team:
its id), like the sidebar; only the newest `fetchChats` call may write the list.

## Test
RED: `tests/ui/sidebar-chats-scope-race.test.ts` (2 failed: unscoped URL; older empty answer replaced the list);
GREEN 2/2 with `tests/ui/title-settles.test.ts`; `typecheck:new` clean. Pending (session handed over): full `tsc`,
full vitest, CI check scripts, running-app proof (a local multi-tenant build of this branch was built; the probe
that stubs /api/chats per scope was not run).

## Gate run 2026-12-07 (sha 29997923)
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: pass (0 errors)
- `npm run typecheck:new`: pass (0 new errors)
- vitest (sidebar-chats-scope-race, sidebar-reducer, sidebar-stuck-skeleton, chat-row-menu-touch, title-settles, ime-enter, refusal-feedback, chat-utils-tool-parts): 8 files, 56/56 pass
- `check-rag-boundary`: pass (3211 files); `check-zod-isolation`: pass
