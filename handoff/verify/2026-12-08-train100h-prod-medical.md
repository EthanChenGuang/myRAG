# Train 100h live verification: prod and medical (2026-12-08)

## Prod (myrag.laoxiang.app)

- Deployment: `dpl_tTjVQt6HDR64YbCx1coY9ids7H4j` (main `4f013c94`, train 100h). The Vercel API (read only) lists `myrag.laoxiang.app` as its alias.
- Harness: the same scratchpad Playwright scripts as the legal/finance runs (`2026-12-08-train100h-legal-finance.md`). Desktop is Chromium 1400x900; phone is the Pixel 7 profile.
  Account: the VERIFY_EMAIL / VERIFY_PASSWORD test account (values never printed). Every command ran with SUPABASE_SERVICE_ROLE_KEY,
  NEXT_PUBLIC_SUPABASE_URL, ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN and FT_ANTHROPIC_API_KEY unset.
- Account on prod: only its personal workspace ("Default Workspace"; `/api/organizations`: 0 teams). Before the run it had 0 chats and 0 documents.
- Model: GPT-4.1 Mini, picked in the UI. Real questions: 8. Cost: not read from billing; estimated under $0.10.
- Writes, all through the app's UI:
  - Admin access was activated through Settings > Admin (`/api/admin/login` 200) to reach the document dashboard. The dashboard listed 0 documents before the upload.
  - One private upload: a 2-line invented fact file, to the personal workspace (document 03c68968, `organization_id` null, ready in 10.2 s). It was deleted through the dashboard afterwards: the personal list went 1 → 0, and the document is not listed under any scope.
    The first delete run ended with a click timeout after the delete; the recheck shows it gone.
  - 6 chats created (5 left before cleanup: one N1 chat, three D1 chats, one phone chat). The 2 one-workspace sends continued an existing D1 chat (see 3a). All deleted through the sidebar; 0 left.
  - No DB access, env change, deploy or code change.
- Evidence: ids, counts, statuses and pass/fail only.

### Verdict

**passed** for items 1, 2, 5 and 6. Item 3 passed in its closest one-workspace form (3b). Item 4 is not applicable on prod: the test account has a single workspace.

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | D1: Stop before the first token, then a follow-up. The follow-up bubble stays visible before and after reload; saves are POST 201 user, assistant, then PATCH 200 user, assistant, user, assistant; "Response stopped." kept | P, 3 of 3 runs | roles logged on chats 7320c94b and 39c2bf00; third run 695b6ffe: both questions shown after reload |
| 2 | `/embed/window`, `/shared/<random uuid>`, `/config-ui` → 404 (HTTP status) | P | 404 / 404 / 404 |
| 3a | Pixel 7 and desktop: open the switcher and pick personal, then send | n/a as a switch | Only one workspace exists, and it is already selected. Re-selecting it is not a switch, so the open chat is kept and the send continues it (PATCH 200, 0 new chats). This is the expected behaviour; it does not exercise the workspace-switch fix. |
| 3b | Pixel 7: New chat in the drawer, send, wait for the stream to finish → POST 201 (personal scope), new chat in `/api/chats` within 30 s | P | chat 73764881, listed after 3.3 s |
| 4 | Workspace switch clears the previous list | n/a | single workspace (the menu has 1 menuitemradio) |
| 5 | `/api/livekit/availability` → 404; `/api/livekit/status` → 200 `{"available":false}` | P | |
| 6a | Sign-in → chat; signed-out `/` → `/auth`, no request to `/api/mcp*`, `/api/chats` or `/api/folders`; direct GET `/api/mcp/tools` 401 | P | |
| 6b | Grounded answer with a source line (question about the uploaded fact; HTTP 200, not refused) | P | |
| 6c | Off-corpus question → strict "information not available", never "temporarily unavailable" | P | |
| 6d | N1: tab closed right after the answer; a fresh page and a second context list the real title (not "New Chat"); follow-up saves keep it | P | chat a1cabf03, 52 chars |
| - | Workspace switcher a11y: haspopup/expanded/controls/label, labelled role=menu (1 menuitemradio checked, 1 menuitem), focus in, arrows, Escape returns focus | P | |

| Site | Questions | Cost | Chats created → left | Uploads → left |
|---|---|---|---|---|
| prod | 8 | under $0.10 (estimate) | 5 → 0 | 1 → 0 |

## Medical (rag-med.laoxiang.app)

- Deployment: `dpl_EPHTKogQWbYkjzaBmprrjhbcpAcj` (main `4f013c94`, train 100h), reached through its custom domain `rag-med.laoxiang.app`; the Vercel API (read only) lists it as an alias.
- Same harness, account rules and unset variables as prod. Account on medical: team workspace "Medical Team 1" (knowledge base, 1017 documents) and the personal workspace, plus one more, empty team workspace.
  Before the run the account had 6 chats (4 team, 2 personal) that this run did not create. Their ids were saved first and all 6 are still there afterwards.
- Model: GPT-4.1 Mini, picked in the UI. Real questions: 10. Cost: not read from billing; estimated under $0.10.
- Writes: only through the app's UI. 7 chats created (5 team, 2 personal). All 7 deleted through the sidebar, matched by exact title and only where no older chat shared the title; 0 of this run's chats remain, 6/6 older chats kept.
  No upload (the team knowledge base served the grounded answer), no admin activation, no DB access, env change, deploy or code change.

### Verdict

**passed**: all six items and both medical-only checks.

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | D1: Stop before the first token, then a follow-up. The follow-up bubble stays visible before and after reload; POST 201 user, assistant, then PATCH 200 user, assistant, user, assistant; "Response stopped." kept | P, 3 of 3 runs | roles logged on chats 1034b218 and fb9149b5; third run 6ce6cabe: both questions shown after reload |
| 2 | `/embed/window`, `/shared/<random uuid>`, `/config-ui` → 404 (HTTP status) | P | 404 / 404 / 404 |
| 3 | Pixel 7: switch from the team workspace to personal, send, wait for the stream to finish → POST 201 (personal scope), new chat in `/api/chats` within 30 s, no team chat updated | P | chat 1a2d7631, listed after 3.1 s; team chats 9 → 9, 0 updated (desktop: chat 2c4ff174, 3.3 s) |
| 4 | Workspace switch clears the previous list: 25 samples every 120 ms after the switch show 0 team rows; the session cache holds `personal`; the switch opens a new chat | P (desktop and phone) | team 9 rows → personal 2 rows (desktop) / 3 rows (phone) |
| 5 | `/api/livekit/availability` → 404; `/api/livekit/status` → 200 `{"available":false}` | P | |
| 6a | Sign-in → chat; signed-out `/` → `/auth`, no request to `/api/mcp*`, `/api/chats` or `/api/folders`; direct GET `/api/mcp/tools` 401 | P | |
| 6b | Grounded answer with a source line (HTTP 200, not refused) | P | The first question (an English treatment question) was refused by the knowledge base; an Italian question about a medicine's contraindications was answered with a source line |
| 6c | Off-corpus question → strict "information not available", never "temporarily unavailable" | P | |
| 6d | N1: tab closed right after the answer; a fresh page and a second context list the real title (not "New Chat"); follow-up saves keep it | P | chat f30688c7, 45 chars |
| 7 | No debug badge visible | P | 0 visible debug text matches, no Next.js dev overlay, 0 debug-class elements on `/auth`, `/pricing`, `/source-unavailable` (signed out), home and the Settings dialog, desktop and Pixel 7, before and after chats were opened. The Settings dialog on Pixel 7 was not opened (click timeout), so that one view is not covered |
| 8 | Composer textarea has an accessible name | P | the visible composer textarea has an `aria-label` (desktop and Pixel 7); `getByRole('textbox', { name })` finds it |
| - | Workspace switcher a11y: haspopup/expanded/controls/label, labelled role=menu (3 menuitemradio, 1 checked; 3 menuitem), focus in, arrows, Escape returns focus | P | |

| Site | Questions | Cost | This run's chats created → left | Older chats kept |
|---|---|---|---|---|
| medical | 10 | under $0.10 (estimate) | 7 → 0 | 6/6 |
