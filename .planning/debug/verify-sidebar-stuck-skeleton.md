# Debug: sidebar chat list stuck on skeleton rows after the first message (verify-sidebar-stuck-skeleton)

status: resolved
found by: signed-in verification on a local Supabase stack (`signed-in.cjs rename-chat-persists`, `delete-chat-persists`)

## Symptom
Signed in, send a message, then open the sidebar: Recent Chats shows five grey skeleton rows indefinitely (observed
21 s and more; it clears only if the sidebar is reopened 30 s after the last fetch). The chats cannot be opened,
renamed or deleted from the sidebar in that time. /api/chats answered 200 with the list.

## Root cause
`src/components/ui/sidebar.tsx`: `isInitialLoad` starts true and is cleared only by the open effect's own fetch. After
the first message, the chat-created event's `debouncedFetch` loads the list and sets `lastFetchTimeRef`; when the
sidebar opens within 30 s the open effect takes the "skip, fetched recently" branch, which did not clear
`isInitialLoad`. Evidence (dev build, instrumented): `load effect {timeSinceLastFetch: 2066, chats: 1}` with no
`finally`, skeletons=5 eight seconds later.

## Fix
`src/components/ui/sidebar-load-plan.ts` `sidebarLoadPlan`; the skip branch now ends the initial load
(`SET_INITIAL_LOAD false`, `SET_HAS_FETCHED true`).

## Test
`tests/ui/sidebar-stuck-skeleton.test.ts` (RED commit 3aa307da: 2 failed). Running app: see verify-myrag signed-in run.
