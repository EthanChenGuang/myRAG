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

## Medical (rag-med)

Pending: waiting for the dispatcher's READY message.
