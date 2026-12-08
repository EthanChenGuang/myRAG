# Train 100f live verification: legal and finance (2026-12-08)

- Code base: main `4b0a88a3` (train 100f). Sites checked: legal `dpl_7iTHcd3UVwDVz4eDk9s1qvywtNcf` (release sha 78c1cda7),
  finance `dpl_2ifkp4pBHFa6AvxfAASQa4GYWeWd` (release sha b97d1060).
- Reached through `rag-leg.laoxiang.app` and `rag-fin.laoxiang.app`: this session's network allows only the custom domains, not `*.vercel.app`.
  The Vercel API (read only) lists each custom domain as an alias of the deployment above.
- Harness: Playwright scripts with the preinstalled Chromium, run from the scratchpad (not committed). Desktop is Chromium 1400x900; phone is the Pixel 7 profile.
  Account: the VERIFY_EMAIL / VERIFY_PASSWORD test account (values never printed). Every command ran with SUPABASE_SERVICE_ROLE_KEY,
  NEXT_PUBLIC_SUPABASE_URL, ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN and FT_ANTHROPIC_API_KEY unset.
- Model: GPT-4.1 Mini, picked in the UI. Real questions: finance 8, legal 6. Cost: not read from billing; estimated under $0.10 per site.
- Writes: only through the app's UI. Chats were created and then deleted through the sidebar: finance 5 chats → 0, legal 4 chats → 0. Before the run every listed chat
  of the account was from this run (list totals equal the run's own ids). Admin access was activated through Settings > Admin
  (`/api/admin/login` 200) so the document dashboard could be read; nothing was uploaded to the knowledge base.
  One temporary attachment (a 1-line placeholder .txt) went to finance's personal workspace and was removed from the composer. No DB access, env change, deploy or code change.
- Evidence: ids, counts, statuses and pass/fail only. P = pass (observed), F = fail (observed), NV = not verified.

## Verdict

**gaps_found.** D1 fails on both sites. /embed/window renders the not-found page, but with HTTP 200 instead of 404. Everything else listed below was observed to pass.

## D1: Stop before the first token, then a follow-up

| Check | Finance | Legal |
|---|---|---|
| Stop clicked before any token (about 2 s after send) leaves an empty stopped answer with "Response stopped." | P | P |
| First turn saved (POST 201 with 2 messages, user+assistant); after reload it shows with the stopped note | P (chat 5067f3f8) | P (chat a0d885ae) |
| Follow-up question shown and saved | **F**: the follow-up user bubble disappears from the screen before reload; the save is PATCH 200 with 3 messages, roles user, assistant, assistant; after reload only the first question shows (the follow-up's answer is kept) | **F**: same (PATCH 200 with 3 messages, roles user, assistant, assistant) |
| Reproduced | 2 of 2 runs (chats 808b3b11, 5067f3f8) | 2 of 2 runs (chats 471ab6e2, a0d885ae) |

Likely place: the follow-up user message is replaced in the client list after a stopped answer (`src/lib/chat/stop-stream.ts`, `src/app/page.tsx`); not investigated further (no code change in this task).

## N1: title stored server-side

| Check | Finance | Legal |
|---|---|---|
| Tab closed right after the answer ended; a fresh page and a second browser context list the real title (not "New Chat") | P (chat 1f62d777, 37 chars) | P (chat f62b475d, 40 chars) |
| Follow-up save does not write "New Chat" over the title (D1 chats) | P | P |
| Short Italian question → Italian title (legal B) | n/a | P (chat 415e1346: Italian markers present, no English markers) |

## Finance quick-batch 4

| Check | Result | Evidence |
|---|---|---|
| Sidebar list per workspace (desktop): Eval reference ↔ personal | P | Eval reference: 4 sidebar rows = 4 API chats; personal: 0 rows = 0 API chats; back on Eval reference: 4 rows; 0 rows from the other workspace |
| Sidebar list per workspace (Pixel 7 drawer, switch and send) | P | personal drawer: 1 row (the new chat), 0 rows from Eval reference (Eval reference had 4) |
| Observation, phone | not reproduced on desktop | The phone chat sent in personal (HTTP 200) was not in any workspace's `/api/chats` list about 10 s later. The same flow on desktop saved it (POST 201, personal scope; listed after reload). On desktop, the sidebar showed the new personal chat only after a reload. |
| Signed-out `/api/mcp/tools` | P | signed-out `/` → `/auth`; the page made 0 requests to `/api/mcp*`, `/api/chats`, `/api/folders`; a direct GET answers 401 |
| Attachment chip shows the file name | P | `/api/process-document` 200; chip text equals the file name (`translate="no"`, `title`); 1 button labelled "Remove attachment: <file>"; removing clears the chip |
| Document row aria-labels | P | 211 rows, 422 row buttons, all 422 labelled with the file name; icons aria-hidden; 4 header cells |
| `/embed/window` → 404 | **F (status)** | the body is Next's not-found page (`NEXT_HTTP_ERROR_FALLBACK;404`, "This page could not be found"), but the HTTP status is 200 (streamed); legal behaves the same |

## Legal quick-batch 4

| Check | Result | Evidence |
|---|---|---|
| Phone-width name column visible | P | Pixel 7 (412 px): 677 rows, name cell 146 px, names wrap whole, status shows only its dot, actions stacked; no horizontal scroll (scrollWidth 412); desktop 149 px |
| Workspace switcher accessible | P | trigger: aria-haspopup=menu, aria-expanded false→true, aria-controls, aria-label; menu: role=menu with aria-label, 4 menuitemradio (1 aria-checked), 4 menuitem; focus moves into the menu on open, arrow keys move focus, Escape returns focus to the trigger (finance shows the same result) |
| Italian title | P | see N1 (chat 415e1346); `<html lang>` = it with an it-IT browser |
| Row aria-labels (also checked) | P | 677 rows, 1354 buttons, all labelled with the file name |

## Basic health

| Check | Finance | Legal |
|---|---|---|
| Sign-in → chat | P | P |
| Grounded answer with sources | P (HTTP 200; "Source:" line naming a KB document; not refused) | P (HTTP 200; "Fonte/Source" line; not refused) |
| Off-corpus question → strict "information not available" (never "temporarily unavailable") | P (registry text, English) | P |
| `/config-ui` | P 404 | P 404 |
| `/api/livekit/status` | P 200 `{"available":false}` | P 200 `{"available":false}` |
| Note | The first grounded question (risk factors) was refused by the similarity floor; a second, an ECB inflation question, was answered from the KB | |

## Totals

| Site | Questions | Cost |
|---|---|---|
| finance | 8 | under $0.10 (estimate) |
| legal | 6 | under $0.10 (estimate) |
