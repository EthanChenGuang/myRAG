---
site: https://rag-leg.laoxiang.app (legal / Proof Law, multi-tenant)
release: 1bd26d6cb3e9d2d60161067958f7cd0827a65c75
status: partial (handed over by the orchestrator before admin rows and remaining fix gates)
date: 2026-12-07
---

# Legal signed-in verification (run 2)

Run 1 was blocked by the session proxy (history kept in git). Run 2 ran in environment "myRAG site verify":
`supabase-proxy-check.sh qxtrsysycjypvnamozzt` printed OK.

## Runs
- Harness: `.claude/skills/verify-myrag` (from verify/medical-site 7b8bdf97) plus `scripts/live-signed-in.cjs` (new) and
  signed-in storage-state reuse in `lib.cjs` (`VERIFY_STATE_DIR`, outside the repo). UI-behaviour checks stub
  `/api/chat` and titles in the browser (no model cost); own rows are counted through the app's GET routes.
- Suites per device: `live-signed-in.cjs` (15 checks), `shell.cjs` (17), `chat-composer.cjs` (21), plus scratch probes
  for real answers (answers never committed). Devices: desktop 1280x800, Pixel 7, iPhone 15 profile (Chromium).
- Tenant facts (counts only): no personal workspace; the test account owns 3 teams, each with 2 members; team
  c9c1d6fe holds the corpus (677 docs), the other two hold 0. No space private to the test account, so no upload (rule).

## Matrix (P pass, F fail, NV not verified, NA not offered)
| Feature | Desktop | Pixel 7 | iPhone 15 |
|---|---|---|---|
| Sign in (3.5-11 s to /) | P | P | P |
| Wrong password error, stays on /auth | P | P | P |
| Session persists on reload | P | P | P |
| Sign out + protected routes redirect | NV (not run: handover) | NV | NV |
| Send / Enter / Shift+Enter / IME / paste / long paste (stub) | P | P except Enter (1) | NV (run stopped, see harness note) |
| Stop while streaming (stub) / real Stop (idle in 0.35 s) | P / P | P / - | NV / - |
| Server error recovers, copy answer, model picker reaches request | P | P | NV |
| Long answer rendering, no horizontal overflow | P | P (real answer overflow 0 px) | P (real answer overflow 0 px) |
| KB answer streamed with `ragTraceId` + `documentSources` (it) | P | P | P |
| Answer language: it -> it, en -> en | P | P (it) | P (it) |
| Answer language: zh question | F-finding (refused, refusal in Italian) | - | - |
| Strict refusal for out-of-KB question | P (q4, q6, q7) | - | - |
| "KB temporarily unavailable" never on healthy KB | F once (q3, 11:47:19Z), not reproduced in 2 retries | - | - |
| Follow-up uses history (3-5 messages sent) | P | P (stub) | - |
| Tenant isolation: corpus question in empty team refused | P | - | - |
| Sources panel | NA (by design only web/tool sources) | NA | NA |
| Source links / originals | NA (`/api/documents/source-links` 404: switch off) | NA | NA |
| source_images | NV (no image answer seen) | NV | NV |
| History: new chat in sidebar after reload, reopen + send | P | P | F (defect F via harness path) |
| Rename (Enter), rename Escape cancels, delete | P | P | P (with defect F side effect) |
| Search chats | P | P | P |
| Share link, opens read-only signed out | P (no revoke control) | P | P |
| Folders: create, move in/out, rename, delete | P | P | P |
| Incognito: no chat saved | P | P | P |
| Settings: 18 UI languages, tabs, Escape closes, theme, language zh | P | P | P |
| Workspace switcher: view, switch | P (no popup semantics) | P | P |
| Web search toggle / image generation | NA (not offered) | NA | NA |
| Chat attachment (temporary .txt) | F-finding (503 cloud_parsing_disabled, no message) | - | - |
| Documents: list (read-only count), upload/ingest/delete | list P; upload NV (rule) | - | - |
| Admin UI (read-only) | NV: "Activate Admin Access" click refused by this session's permission classifier | - | - |
| Keyboard reachability / focus visible | P (11 stops, all visible) | 2 without ring | 2 without ring |
| Console errors / failed requests | 2x 401 at sign-in (C) | same | same + voice token 500 (F) |
(1) Enter sends on a touch keyboard: fixed on main 9e204b31, not in this release.

## Defects (all: not deployed; main has the same defect unless noted)
| Id | Defect | Branch | Sha | Evidence |
|---|---|---|---|---|
| F | Phone drawer: tapping a chat row's "More options" over the composer opens the menu and the synthesized click lands on "Use voice mode" (voice token request) | fix/verify-legal-row-menu-tap-through | 7087dd78 | RED->GREEN unit; local build: iPhone 15 / Pixel 7 menu opens, 0 token requests; desktop mouse+keyboard open; full tsc 0; full vitest not finished |
| G | Team workspace sidebar shows "No chats available" on 4/6 fresh loads (unscoped `/api/chats` answer lands last) | fix/verify-legal-sidebar-chats-race | 29997923 | RED->GREEN unit, typecheck:new clean; running-app proof, full tsc/vitest pending |
| D | Sidebar shows raw key `oneMinuteAgo` | fix/verify-legal-one-minute-ago | e39c92f1 | RED 18 -> GREEN 18; full tsc 0; checks exit 0 |
| B | Italian chats get Lithuanian/French/Spanish titles (detector has no Italian) | fix/verify-legal-title-language | 33d9a165 | RED 3 -> GREEN 4; full tsc 0; checks exit 0 |
| C | Two 401s (`/api/chats`, `/api/folders`) at every sign-in | none | - | fixed on main (sidebar `canLoadChats`), not deployed |
| touch Enter | Enter sends on touch keyboards | none | - | fixed on main 9e204b31, not deployed |

## Spend
Real chat questions: 15 of 25 (desktop 13 incl. one lost to a harness slip, Pixel 7 1, iPhone 15 1); all other
chat traffic stubbed. Estimate under 0.50 USD (Claude Sonnet 4.5 RAG turns plus title calls; actual bill not visible
here). Cap 1 USD respected.

## Cleanup proof
Own chats per workspace before -> after: c9c1d6fe 18 -> 0, fbde5603 21 -> 0, c637d20e 24 -> 0, personal 0 -> 0;
folders 3 -> 0. Share links lived on deleted chat rows. Documents: none created (temporary upload refused 503;
own documents 0 before and after; corpus count 677 unchanged). The workspace selection of the test account changed
(app preference via `PATCH /api/user/preferences`) and is left on c637d20e.

## Owner items (recommendation each)
1. Deploy main + the four fix branches to legal (touch Enter, sign-in 401s, F, G, D, B). Recommendation: merge the
   four branches in one train after their pending gates (G running-app proof, full vitest on F and G).
2. Admin rows not verified: this session's permission classifier refused clicking "Activate Admin Access".
   Recommendation: approve that action for the next verify session (or run the admin rows from the owner desk).
3. Workspace after sign-in looks random (seen c637d20e, fbde5603, c9c1d6fe); two of three are empty, so a user lands
   on "information not available". Recommendation: default to the last chosen workspace from user preferences and,
   failing that, the team with documents.
4. Temporary document attachment always fails on this site (`RAG_PARSER_ALLOW_CLOUD=false`) and shows only a red
   chip. Recommendation: hide "Upload temporary document" when cloud parsing is off, or parse .txt/.md locally.
5. Chinese question refused with an Italian refusal. Recommendation: if Chinese users are expected, add zh to the
   supported languages with query translation; otherwise none.
6. No Italian UI translation (18 UI languages) on an Italian legal site. Recommendation: add an `it` UI locale.
7. One "knowledge base temporarily unavailable" on a follow-up at 2026-12-07T11:47:19Z (ttfb 9.7 s), not reproduced.
   Recommendation: check the retrieval trace/logs for that minute.
8. Workspace switcher button has no accessible popup semantics (no aria-haspopup / name). Recommendation: small a11y fix.
