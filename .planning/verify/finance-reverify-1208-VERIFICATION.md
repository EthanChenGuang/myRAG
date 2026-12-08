# Finance re-verification after deploy F (rag-fin.laoxiang.app), 2026-12-08

- Deployed build checked: Vercel `dpl_73Da5jP9B7C4eraojvcsnKkc8eua`, READY, production, commit `0012447078f0c68b1f94a4bcf67fe3db97e4bd34` (`finance-site-release`, merge of main b99a2755). Confirmed with the Vercel API (read-only).
- Branch: `verify/finance-reverify-1208` off main b99a2755. Report only; no code change.
- Harness: `verify-myrag` from `verify/finance-signed-in@449ab16f` (`live.cjs`, `live-signed-in.cjs`), run from the scratchpad. Four checks were added there for this run: `phone-docs-refresh-names-checkbox`, `documents-delete-then-ask`, `folders-workspace-scoped`, `ui-language-it-zh`. Two harness bugs were fixed there too: the upload check left its stub route on the page, so its "paid" asks never reached the server; and the 500-error check looked for the toast only after 25 s.
- Preflight: `supabase-proxy-check.sh muqcvcufvtfwhmrhqdjc` printed OK. Every command ran with `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` and `FT_ANTHROPIC_API_KEY` unset.
- Account: the VERIFY_* test account. It owns three team workspaces plus the personal "Default Workspace"; the knowledge base is "Eval reference" (211 ready documents). "Activate Admin Access" still works for this account (`/api/admin/login` 200).
- Devices: desktop (Chromium 1280x800), Pixel 7 profile, iPhone 15 profile (Chromium with the iPhone viewport, UA and touch; WebKit is not installed here).
- Server-side evidence comes from Vercel runtime logs (read-only): `[RAG Trace]` and `[Ingest Trace]` stage status, reason and counts only.
- Evidence rule: ids, statuses, counts and timings only. No answer text, document text or screenshots are committed.

## Verdict

**gaps_found.** Almost every earlier defect is fixed on the deployed build:
- Stop now aborts.
- The error after a failed send now shows.
- Temporary text attachments work.
- Ingest is now synchronous: upload → answer → delete → refusal works end to end.
- Folders are scoped to their workspace.
- Signed-out pages no longer call `/api/chats` or `/api/folders`.
- The phone document list refreshes, shows full names, and checkboxes are 16 px.
- The Italian UI is live and Italian chat titles are Italian.

Three things are still broken:
- **N1:** follow-up questions are refused. The v2 query layer is on, but its condense step times out at 600 ms.
- **N2:** Chinese questions get the correct Chinese refusal but do not retrieve, because translate is disabled.
- **Old defect 4, phones only:** after switching workspace and sending, the phone sidebar still lists 1–3 chats of the other workspace.

## Rows

P = pass, F = fail, NV = not verified (reason).

### Signed out (`live.cjs`, 18 checks per device)

| Row | Desktop | Pixel 7 | iPhone 15 |
|---|---|---|---|
| `/` redirects to `/auth`; auth, signup, verify-email, pricing, pricing-stripe, source-unavailable, shared-unknown, 404, theme, embed pages (18 checks) | P 18/18 | P 18/18 | P 18/18 |
| No debug text ("NotificationSound", "Debug Info") | P | P | P |
| Signed-out page makes no signed-in API calls | P for `/api/chats` and `/api/folders` (fixed); `GET /api/mcp/tools` still 401 (N3) | same | same |
| "Remember me" checkbox size on /auth | P 16x16 | P 16x16 | P 16x16 |
| /auth follows the browser language (it-IT, zh-CN) | F: English, `html lang=en` (still open) | n/a | n/a |
| Embed | P not applicable: `/embed/chat.js` 403 (embed off); `/embed/window` still renders (still open) | same | same |

### Signed in (`live-signed-in.cjs`)

| Row | Desktop | Pixel 7 | iPhone 15 |
|---|---|---|---|
| Protected route signed out (`/` → `/auth`, `/api/chats` 401) | P | P | P |
| Wrong password: error, stays on /auth, masked | P | P | P |
| Sign in lands on chat | P 8.6 s (was 2.4–2.7 s) | P 8.1 s | P 8.1 s |
| Session persists on reload | P | P | P |
| Log out → /auth, `/api/chats` 401, re-login keeps history | P | NV (desktop only) | NV (desktop only) |
| Workspace switcher: personal + 3 workspaces + create; fresh session lands in "Eval reference" | P | P | P |
| Sidebar after workspace switch + new message | P | **F** (1, then 3 KB chats listed; reproduced) | **F** (2, then 3; reproduced) |
| Composer: Shift+Enter, IME Enter held, multi-line paste; send | P (Enter sends) | P (touch Enter does not send; Send tap sends 1 request) | P (same) |
| Model picker reaches the request (`openai/gpt-4.1-mini`) | P | P | P |
| Stop (stubbed slow stream) | P | P | P |
| Stop on a real request | P (aborted at 1.7 s; nothing rendered) | P (1.6 s) | P (1.6 s) |
| Failed answer (HTTP 500): indicator cleared, error shown, resend works | P (toast at 3 s; no Retry button, resent from composer) | P | P |
| Copy; long answer (table, code, 40 items) without page scroll | P | P | P |
| KB answer with figure and "Source:" line (strict mode) | P (first byte 2.2 s, done 9.5 s) | P (GPT-4.1 Mini, 5.8 s) | P (GPT-4.1 Mini, 6.0 s) |
| Source links / sources panel | NV: 0 source links (source links off on this site; the panel is for web/tool sources) | NV | NV |
| source_images | NV: the KB (SEC/ESEF text filings) has no image chunks | NV | NV |
| Strict out-of-KB refusal in the site language (en); never "temporarily unavailable" | P | P | P |
| Follow-up uses history (v2 + query layer) | **F N1**: refused; trace `condense` skipped: timeout at 601 ms | NV (desktop proves it) | NV |
| Italian question → Italian answer, Italian chat title | P (title OK: old owner item 5 fixed) | NV | NV |
| Chinese question → Chinese answer | **F N2**: localized Chinese refusal (strict refusal language P); trace `translate` disabled, `below_similarity_floor` | NV | NV |
| History: store, reload, reopen, rename, delete | P | P | P |
| History search | P (3 hits) | NV: no search control in the phone drawer | NV (same) |
| Share link opens signed out; chat delete → link 404 | P | P | P |
| Folders: create, rename, move in and out, delete | P | P | P |
| Folders scoped to workspace (personal folder absent from KB API and sidebar) | P (old defect 5 fixed) | NV (same data path) | NV |
| Incognito stores nothing | P | P | P |
| Theme toggle and restore | P | P | P |
| Settings: tabs General/Admin/Workspace, 19 UI languages, Escape closes | P | P | P |
| UI language it: "Impostazioni", composer "Chieda qualsiasi cosa"; zh: "设置", "询问任何问题"; back to en | P | NV | NV |
| Pricing (`/pricing` 200) | P | NV | NV |
| Temporary document (.txt) attached | P (`/api/process-document` 200; chip shown). Nit N4: chip shows no file name | P (same) | P (same) |
| Web search toggle | NV: not offered on this site | NV | NV |
| Admin: activate, dashboard (Upload New / Stored Documents), KB 211 ready, Escape closes | P | P | P |
| Documents: upload to the PRIVATE personal workspace → ready (synchronous) | P (ingest `ready`, 1 chunk, tenant `u:`; KB count unchanged 211) | P (ready in 7.5 s) | P (ready in 3.9 s) |
| Documents: answer from the upload | P (trace `ok`, 1 dense candidate, answered) | NV (desktop proves it) | NV |
| Documents: delete, then no longer answers | P (deleted via the row button; trace `empty`/`no_candidates`) | P (delete) | P (delete) |
| Phone: list refreshes on reopen after an upload from another tab (no reload) | n/a | P | P |
| Phone: document names in full, not clipped | n/a | P (`white-space: normal`, full name) | P |
| Phone: checkbox size | n/a | P (auth 16x16; the dashboard has no checkboxes) | P |
| A11y: Tab reaches main controls, focus ring 23/23, menus close on Escape | P | NV (touch) | NV (touch) |
| Access groups | NV: `RAG_DOC_ACCESS_GROUPS` off (`/api/rag/access-groups/mine` enabled false) | NV | NV |

Totals:
- Signed out: 54/54 harness checks pass.
- Signed in, desktop: 30 rows pass, 2 fail (N1, N2).
- Signed in, each phone: 1 row fails (old defect 4).

## Re-check of earlier defects

### finance signed-in (`verify/finance-signed-in@449ab16f`)

| # | Defect | Now |
|---|---|---|
| 1 | Stop does not abort | **fixed** (3 devices, real request) |
| 2 | Failed answer leaves the indicator, no error | **fixed** (indicator cleared, toast shown). There is still no Retry button: the user resends from the composer. |
| 3 | Temporary .txt refused (`cloud_parsing_disabled`) | **fixed** (200, attached). Nit N4. |
| 4 | Sidebar lists the other workspace's chats after switch + send | **fixed on desktop; still broken on phones** (1–3 chats, reproduced twice per phone; was 10–16) |
| 5 | Folders not scoped to workspace | **fixed** |
| owner 1 | Uploads never finish (queued) | **fixed**: `RAG_INGEST_ASYNC=off`, ingest is inline, ready in 3.9–7.5 s |
| owner 2 | Follow-ups and zh do not retrieve | **still broken**, with a new cause on v2. Follow-up: N1. zh: N2. |
| owner 3 | Starting workspace is not the KB | **not reproduced**: fresh sessions on all three devices landed in "Eval reference" |
| owner 4 | Temporary upload offered while cloud parsing is off | **text fixed**; PDF/DOCX not checked (not checkable without a paid parse; the label is unchanged) |
| owner 5 | Italian question → French title; global logout | **title fixed**. Global logout not checked (design question). |
| residual | "New chat" / 90 s timeout reset streaming without aborting | not checkable in the browser (no observable failure) |

### finance signed-out (`verify/finance-site@d6e1bc66`)

| # | Defect | Now |
|---|---|---|
| 1 | Public pages call `/api/chats` and `/api/folders` (401) | **fixed**. `/api/mcp/tools` 401 remains (N3). |
| owner 1 | No Italian UI | **fixed**: Italiano is listed and works |

### Cross-site items from `handoff/VERIFY-STATUS-2026-12-08.md`, checked on finance

| Item | Now |
|---|---|
| Debug badge (NotificationSound / Debug Info) | fixed |
| Checkbox enlarged to 44x44 on phones | fixed (16x16) |
| Document list stale until reload (phones) | fixed |
| Document names cut to ~8 characters (phones) | fixed |
| Touch-keyboard Enter sends | fixed (Enter on a touch keyboard does not send) |
| Dashboard trigger accessible name | fixed ("Upload document" reachable by Tab) |
| /auth ignores the browser language | still open |
| `/embed/window` renders while the embed is off | still open (page renders; `/embed/chat.js` 403) |
| Revoke the test account's admin after verification | still open: the account still activates admin (owner decision; this run activated it in its own sessions only) |

## New defects

**N1. Follow-up questions are refused on v2. The condense step times out (600 ms) and the bare follow-up is searched.**
- Repro:
  1. Sign in, workspace "Eval reference".
  2. Ask "What were Apple's total net sales in fiscal year 2015?" (answered).
  3. In the same chat, ask "And what were they in the previous fiscal year?"
- Result: "Information Not Available".
- Trace d31fd7394c48497ab7f956c2160e7b26:
  - `query_gate` rules `R1_PRONOUN`;
  - `condense` status `skipped`, reason `timeout`, 601 ms;
  - search 150 dense;
  - refusal `below_similarity_floor`.
- `[Query Layer] Previous turn metadata` was present and valid.
- Suspected:
  - the chat-profile condense budget `condense: 600` in `src/lib/rag/config.ts:125`, too short for the query model round trip from iad1;
  - or the query-LLM latency itself (`src/lib/rag/query/llm`).
- Fix: raise the chat condense timeout (`RAG_STAGE_TIMEOUTS`, or the code default after an eval), or warm the query model. Re-run `kb-followup-uses-history`.

**N2. Chinese questions over the English corpus are not translated: `translate` is disabled on every chat trace.**
- Repro: ask "苹果公司2015财年的净销售总额是多少？" in "Eval reference".
- Result: the localized Chinese refusal.
- Trace 7a62b68063bc47aa99d23c9867ce9b94: `translate` disabled, search 75 dense, refusal `below_similarity_floor`.
- The Chinese refusal itself is correct, so the strict-refusal language row passes.
- Gate: `src/lib/rag/query/run-layer.ts:361` (`!layer.transforms.translate || config.monolingual`).
- Likely configuration: a single supported language (monolingual), or `RAG_QUERY_TRANSLATE` off. I did not read env values.
- Owner decision: add zh to `RAG_SUPPORTED_LANGUAGES` (with its baseline) and keep translate on.

**N3. Signed-out pages still call `GET /api/mcp/tools` (401 and a console error on every public page, 3 devices).**
- Repro: open `/` signed out and watch the network.
- Suspected: an unconditional fetch in `src/components/ui/mcp-tools-button.tsx:104` or `src/components/ui/mcp-provider-selector.tsx:73`, which should wait for a user, as the train 99 fix does for chats and folders.

**N4 (nit). The temporary-document chip shows only an icon.** The file name is not in visible text, `title` or `aria-label`, so a user cannot tell which file is attached.
- Repro: + → Upload temporary document → pick a .txt.
- Suspected: the attachment preview in the composer (`src/components/ui/` chat input attachment chip).

**N5 (nit). Document row actions have no accessible names.** The globe and trash buttons on a Stored Documents row are icon-only (`lucide-globe`, `lucide-trash2`, no `aria-label`).
- File: `src/components/ui/document-dashboard.tsx`.

**Old defect 4, phone remainder.**
- Repro on the Pixel 7 or iPhone 15 profile:
  1. Switch to Default Workspace.
  2. Send a message.
  3. Open the drawer: 1–3 chats of "Eval reference" are listed.
- The new chat itself is stored in personal, and desktop passes.
- Suspected: the explicit `fetchChats(orgId)` callers in `src/components/ui/sidebar.tsx` (around lines 1199 and 1871), or `getListWorkspace()` in `src/lib/chat-store.ts` not being updated on the phone drawer path.

Observations (not defects):
- Sign-in now takes about 8 s on all devices, against 2.4–2.7 s on 12-07.
- Stop aborts the client, but the server finishes the generation (the trace completed after the abort), so Stop saves no model cost.

## Questions used and spend

The budget was 25 questions and $1. 14 real model questions were used:

| Device | Questions |
|---|---|
| Desktop, Claude Sonnet 4.5 | 8: Stop on a real request, KB answer, follow-up, out-of-KB refusal, Italian, Chinese, upload ask, after-delete ask |
| Pixel 7 | 3: Stop (Sonnet), KB answer (GPT-4.1 Mini), refusal (GPT-4.1 Mini) |
| iPhone 15 | 3: Stop (Sonnet), KB answer (GPT-4.1 Mini), refusal (GPT-4.1 Mini) |

- Two more ledger entries reached only the in-browser stub (the harness bug), so they cost nothing.
- Each real question also made its title call and query-layer calls.
- Estimated upper bound: about $0.65. This is not metered: the stream reports no usage. The estimate assumes about 7k input and up to 1k output tokens per Sonnet call, and counts every call at the Sonnet price.
- All other checks fulfilled `/api/chat` and `/api/title` in the browser.

## Cleanup

Created by the run:
- 47 chats, 4 folders and 3 share links;
- 4 test documents, all in the PRIVATE personal workspace: 939a702e, 4c969e72 and one per phone.

End state, read through the app's own routes after the last delete:
- 0 chats in every scope;
- 0 folders;
- 0 personal documents;
- KB "Eval reference" at 211 ready documents (unchanged).

How each object was removed:
- Shared chats were deleted, and `/api/chats/<shareId>` answers 404.
- Documents were deleted through the dashboard row button and are gone from `/api/documents`.

Not changed: no DB write outside the app's own user routes, no deploy, no env, no setting, model, prompt, user or group. Storage state (cookies, including admin_session) and the ledger stay in the scratchpad only and are not committed.
