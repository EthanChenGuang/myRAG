---
quick_id: 261208-vb2
slug: four-site-verify-batch-2
date: 2026-12-08
status: done
branch: exec/quick-batch-verify-2
key-files:
  modified:
    - src/components/providers/auth-provider.tsx
    - vercel.json
    - src/app/api/config/embed/live/route.ts
    - src/app/embed/window/page.tsx
    - src/app/api/livekit/availability/route.ts
    - src/lib/hooks/use-voice-available.ts
    - src/components/ui/chat-input.tsx
    - src/components/organization-switcher.tsx
    - src/components/ui/sidebar.tsx
    - src/translations/*.ts
    - src/app/shared/[shareId]/loading.tsx (deleted)
    - src/lib/stores/organization-store.ts
---

# Quick 261208-vb2: four-site verification, batch 2 (medium and low findings)

Base: d3c920bb (main). Tests first (RED 92e7b8ba), then one fix commit per item.

## Commits
- 92e7b8ba RED: `tests/ui/verify-batch-2.test.ts`, `tests/api/embed-live-disabled.test.ts`,
  `tests/api/voice-availability.test.ts`, `tests/organization-store-remembered-workspace.test.ts` (all failed on
  assertions; the voice route got a stub so its test fails on assertions, not module-not-found).
- ad1f3fd3 item 1: sign-out is `supabase.auth.signOut({ scope: 'local' })`; it was the only `auth.signOut` call
  site (sidebar, header and page pass the provider's `signOut` through).
- a966f775 item 2: `vercel.json` rewrites `/config-ui` to `/404` (only `/config-ui/(.*)` was covered).
- 0d2bd033 item 3: `/api/config/embed/live` forced `embedEnabled = true` for every caller; it is now forced only for a
  verified admin preview, so visitors of a disabled embed get the existing localized unavailable screen
  (`EMBED_UNAVAILABLE_STRINGS`, en/zh/it) and no chat. The retry button is hidden when the cause is
  `embed_disabled`.
- 965a9f7e item 4: new `GET /api/livekit/availability` answers `{ available }` (URL, key and secret all set; no
  setting names or values, `no-store`). `useVoiceAvailable()` reads it once per page load; chat input renders the
  voice button and overlay only when `NEXT_PUBLIC_VOICE_MODE_ENABLED` allows it and the server reports available.
  Initial state and any failed check keep today's behaviour, so a configured site is unchanged.
- 9e124d7c item 5: workspace switcher trigger has `type="button"`, `aria-haspopup="menu"`, `aria-expanded` and an
  accessible name ("Select workspace: <current>"). Delete-folder confirmation (a custom motion modal, not the shared
  Dialog) has `role="dialog"`, `aria-modal="true"`, `aria-labelledby` on its title. The documents dashboard trigger
  (medical admin button) already had `aria-label` in both variants since 261207-cui; the batch test locks it.
- af7af5bf item 6a: `chatSingular` key in all 18 languages; folder rows read "1 chat".
- 883a171e item 6b: removed `src/app/shared/[shareId]/loading.tsx`. Its Suspense boundary made Next send a 200 shell
  before the page's `notFound()`; without it the unknown share id answers 404. Lookup and access checks unchanged.
- 1e51d541 item 7: the switcher stores the last choice per user in localStorage
  (`myrag:last-workspace:<userId>`, kept across sign-out, try/catch on read and write). An unpicked session restores
  it when the workspace still exists; otherwise the existing default runs (server preference, then documents rule).
  Another user on the same browser does not inherit it.

Not touched: model routing, retrieval, migrations, default switches. chat-input layout, send-button touch handlers,
thinking indicator, chat-shell.css, chat-message.tsx, header.tsx unchanged (chat-input: import, two derived
constants and two condition names only).

## Gates
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- `npm run typecheck:new`: clean.
- vitest: the 4 new files plus every test file referencing a changed module (92 files): 90 passed; 1483 tests
  passed, 15 skipped. One failure, `tests/rag/v2/python-core-seam.test.ts`: the Python worker could not download
  `fastapi`/`pydantic-core` (no rag-sidecar venv in this session); environmental, unrelated to these changes.
- check-rag-boundary, check-config, check-language-literals, check-settings-classification: pass.
- check-frontend-design-summary on this directory: see final report.
- Not run: browser run on the four sites, `npm run test-rag` (no retrieval change).

## Operator notes
- After deploy: `/config-ui` and `/shared/<unknown>` should answer 404; with `NEXT_PUBLIC_EMBED_ENABLED` not
  `true`, `/embed/window` shows "Chat Unavailable"; on a site without LiveKit settings the voice button is absent.

## Design skills
| Skill | Outcome |
| --- | --- |
| frontend-design | n/a (no new interface; existing screens only) |
| Impeccable | n/a (attribute and copy changes, no visual change) |
| web-design-guidelines | pass: touched files reviewed; icon-free trigger has an accessible name and popup state, modal has dialog semantics and a labelled title, the embed unavailable screen keeps `role="alert"` and drops a retry control that cannot help, count copy is grammatical. All findings resolved. |
