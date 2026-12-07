# verify: signed-out pages fetch chats and folders

- Found by: verify-myrag live suite on https://myrag.laoxiang.app (read-only, signed out): `/auth`, `/pricing`, `/source-unavailable` each log `401 /api/chats` and `401 /api/folders` in the console.
- Cause: `client-layout.tsx` mounts `SidebarWrapper` on every page; the sidebar loads the account's chats and folders on open even when nobody is signed in.
- Fix: `sidebarHasAccount({ authEnabled, signedIn })` in `sidebar-load-plan.ts`; the wrapper renders nothing while auth is on and no user is signed in. AuthProvider renders children only after the session check, so a signed-in user still gets the sidebar.
- Test: `tests/ui/sidebar-signed-out.test.ts` (RED commit first).
