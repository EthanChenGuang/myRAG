# Train 100h live verification: legal and finance (2026-12-08)

- Code base: main `4f013c94` (train 100h). Sites checked: legal `dpl_m3uu4jCnut6TeTkdoKVT5m2THjZT` (release a613f911),
  finance `dpl_8okbwyJLD3Y3xux22XBhp3aU4odo` (release c6ca5041). Reached through `rag-leg.laoxiang.app` and `rag-fin.laoxiang.app`
  (this session's network allows only the custom domains).
- Harness: the same scratchpad Playwright scripts as the 100f run (`2026-12-08-train100f-legal-finance.md`). Desktop is Chromium 1400x900; phone is the Pixel 7 profile.
  Account: the VERIFY_EMAIL / VERIFY_PASSWORD test account (values never printed). Every command ran with SUPABASE_SERVICE_ROLE_KEY,
  NEXT_PUBLIC_SUPABASE_URL, ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN and FT_ANTHROPIC_API_KEY unset.
- Model: GPT-4.1 Mini, picked in the UI. Real questions: finance 9, legal 9. Cost: not read from billing; estimated under $0.10 per site.
- Writes: only through the app's UI. Each site: 6 chats created (4 Eval-reference workspace, 2 personal), all deleted through the sidebar; list totals afterwards
  are 0 in every workspace on both sites. Before deleting, every listed chat of the account was from this run. No upload, DB access, env change, deploy or code change.
- Evidence: ids, counts, statuses and pass/fail only. P = pass (observed).

## Verdict

**passed** on both sites for all six items below.

| # | Item | Finance | Legal |
|---|---|---|---|
| 1 | D1: Stop before the first token, then a follow-up. The follow-up bubble stays visible before and after reload; the first save is POST 201 with 2 messages (user, assistant); the follow-up save is PATCH 200 with 4 messages, roles user, assistant, user, assistant; "Response stopped." kept | P, 3 of 3 runs (roles logged on 2: chats d7faa245, 0b38b889; third run 95012d1c: both questions shown after reload) | P, 3 of 3 runs (roles logged on 2: chats f0708584, 240c13cc; third run ce82a44f: both questions shown after reload) |
| 2 | `/embed/window` → 404, `/shared/<random uuid>` → 404, `/config-ui` → 404 (HTTP status) | P 404 / 404 / 404 | P 404 / 404 / 404 |
| 3 | Pixel 7: switch to personal, send, wait for the stream to finish. POST 201 (personal scope), new chat in `/api/chats` within 30 s, no Eval-reference chat updated | P (chat 739bf7ba, listed after 3.0 s; KB count 4 → 4, 0 updated) | P (chat c1482cce, listed after 3.1 s; KB 4 → 4, 0 updated) |
| 3b | The same flow on desktop | P (chat 78ae1805, 3.2 s) | P (chat ae0dd06e, 3.3 s) |
| 4 | Workspace switch clears the previous list (quick-batch 6): 25 samples every 120 ms after the switch show 0 rows of the previous workspace; the sidebar session cache never holds the previous workspace (desktop: empty, the personal list is empty; phone: `personal`); the switch opens a new chat | P (desktop and phone; KB 4 rows → personal 0 rows / 1 row) | P (same) |
| 5 | `/api/livekit/availability` → 404; `/api/livekit/status` → 200 `{"available":false}` | P | P |
| 6a | Sign-in → chat; signed-out `/` → `/auth`, no request to `/api/mcp*`, `/api/chats` or `/api/folders`; direct GET `/api/mcp/tools` 401 | P | P |
| 6b | Grounded answer with a source line (HTTP 200, not refused) | P (ECB question) | P (GDPR question) |
| 6c | Off-corpus question → strict "information not available", never "temporarily unavailable" | P | P |
| 6d | N1: tab closed right after the answer; a fresh page and a second context list the real title (not "New Chat"); follow-up saves keep it | P (chat 99ba49e1, 40 chars) | P (chat ec4db9c0, 40 chars) |
| - | Workspace switcher a11y (re-checked): haspopup/expanded/controls/label, labelled role=menu, 4 menuitemradio (1 checked), 4 menuitem, focus in, arrows, Escape returns focus | P | P |

## Totals

| Site | Questions | Cost | Chats created → left |
|---|---|---|---|
| finance | 9 | under $0.10 (estimate) | 6 → 0 |
| legal | 9 | under $0.10 (estimate) | 6 → 0 |
