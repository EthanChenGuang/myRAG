---
site: https://rag-med.laoxiang.app (medical / Proof Health)
release: 1b1333d8eb515e6f2870cf8b4de9a5ab06773078 (dpl_2FN8EacxSow76MDCcdCLPhE52d6r, then redeployed unchanged as dpl_DTD8XHpbkNDPswY76jRRTivB16t9 at ~12:01Z)
branch: verify/medical-signed-in
status: issues_found (KB blocker resolved by DB upgrade 12:31Z; 2 defects fixed on branches; owner items)
date: 2026-12-07
---

# Medical signed-in verification

## Runs
- Harness: `.claude/skills/verify-myrag` from verify/medical-site (7b8bdf97) + `supabase-proxy-check.sh` (verify/legal-signed-in),
  extended with `live-session.cjs` (signed-in session, question counter) and `live-composer.cjs` (composer suite live, chat stubbed).
- Preflight `supabase-proxy-check.sh fsgaeysipkukqoocgzbx`: OK.
- Devices: desktop Chromium 1280x800, Pixel 7 profile, iPhone 15 profile (Chromium engine; WebKit not installed).
- Account: existed (no creation). Not admin (`/api/admin/check` isAdmin false; no admin message received from the orchestrator).
  Member of team workspace "Medical Team 1" (KB: 1017 PDFs, statuses ready/processing), plus "Default Workspace" and personal project.
- Window: 11:40Z-12:45Z (run 1), paused for the DB IO throttle, resumed 12:31Z after the DB upgrade to Medium (run 2, to 12:40Z).
- Evidence committed: `.planning/verify/medical-signed-in/chat-composer-<device>.json`. Screenshots are not committed (most show
  answer or document text); they stay in `artifacts/verify-myrag/` (untracked).

## Feature x device matrix (P pass, F fail, NV not verified + reason)

| Feature | Desktop | Pixel 7 | iPhone 15 |
|---|---|---|---|
| Sign in | P | P | P |
| Wrong password error ("Invalid login credentials", stays on /auth, 400) | P | NV (same form; one attempt only, lockout caution) | NV (same) |
| Session persists on reload | P | P | P |
| Sign out -> /auth, reload stays out | P | P | P |
| Protected routes redirect signed out (/ -> /auth, /api/chats 401) | P | P | P |
| Composer: send, Enter / Shift+Enter, IME Enter, paste, long paste, whitespace, stop, type while streaming, error recovery, copy, model picker reaches request, long/unbroken answer, scroll (21 checks, /api/chat stubbed) | P 21/21 | P 21/21 | P 21/21 |
| Real streamed answer | P | P (31 s) | P (28 s) |
| Real Stop | P (send restored at 1.7 s) | P (stubbed) | P (stubbed) |
| Retry / regenerate | NV: no retry control offered | NV | NV |
| KB answer with citations (Italian) | P when search completes: 9 citation chips, "Fonte: <file>" | P (Sources 4) | P |
| KB availability | Run 1 **F**: 5 of 7 traces `search_timeout` (15 s). Run 2 (after DB upgrade) P: 7/7 answered; search 14 258 ms (cold instance) then 917, 2 157, 1 516, 72 ms | P (search 3 447 ms) | P (run 1 and 2) |
| Sources panel (file, page, snippet) | P | P (pill) | P (pill) |
| Source links / originals | NV: no links rendered (feature off on this site) | NV | NV |
| source_images | NV: no image source surfaced by the questions asked | NV | NV |
| Strict refusal out of KB (Italian) | P (registry Italian text, no citations) | P | NV (budget) |
| Follow-up uses history | Run 1: short follow-up refused (condense off). Run 2: follow-up without the drug name answered with 3 new citations P | NV | NV |
| Answer in question's language | Italian P; English question: run 1 Italian refusal, run 2 answered with 12 citations but in Italian (owner item) | NV | NV |
| History: new chat in sidebar, reopen, persists after reload/re-login | P | P | P |
| Rename (Esc cancels, Enter commits, persists) | P | P | P |
| Pin / unpin (persists) | P | NV | NV |
| Delete chat (confirm) | P | NV (cleanup via same client path) | NV |
| Search in sidebar | NV: not exercised (button present) | NV | NV |
| Share: create, copy, signed-out view read-only | P | P (toolbar "Share") | P |
| Share revoke | NV: no revoke control; deleting the chat turns the link into the 404 page (HTTP 200) P | - | - |
| Share dialog dismiss | **F**: Escape does nothing, no close button (fixed on branch) | outside tap P | outside tap P |
| Folders: create, rename, move in/out, delete (confirm closes on Esc) | P | NV | NV |
| Documents list | P read-only via API (team 1017, personal 0); no document dashboard for a member | - | - |
| Documents upload / ingest / delete | NV: no KB upload offered to a non-admin; team KB is shared (rule: no upload) | NV | NV |
| Temporary document attach (.txt) | **F**: 503 `cloud_parsing_disabled`, silent failure, turn sent without the file (fixed on branch) | NV | NV |
| Image attachment | NV: offered ("Upload image"); not exercised | NV | NV |
| Language switch (18 UI languages, es switch + persist + revert) | P | NV | NV |
| Theme (toggle, persists, restored) | P | P | P |
| Incognito (ghost flag sent, no chat saved, aria-pressed) | P | NV (menu item present) | NV |
| Account menu, Settings General/Admin/Workspace view | P | P (fits 379 px) | P (fits 362 px) |
| Subscription page view (/pricing) | P (200, no overflow) | NV | NV |
| Workspace switcher (Default / personal / Medical Team 1) | P (switched and restored) | NV | NV |
| Access groups visible to user | NV: no access-group UI for a member | NV | NV |
| Web search toggle | NV: not offered on this site | NV | NV |
| Admin login (Settings > Admin > Activate Admin Access -> POST /api/admin/login 200, /api/admin/check true) | P | P | P |
| Admin document dashboard: Upload New / Stored Documents, 1017 rows, status column all Ready, row actions Add URL / Delete (not clicked), closes on Esc | P (header icon button, no accessible name) | P (toolbar "Documents", fits, no overflow) | P |
| Other admin panels | NV: none in the app UI besides the dashboard; `/config-ui` answers 500 (not rewritten, HTML not deployed) | - | - |
| Keyboard reachability / focus visible | P (main actions reachable; 23/25 stops show focus) | - | - |
| Horizontal overflow | P | P | P |

## Console errors and failed requests
- `401 GET /api/chats`, `/api/folders` right after sign-in (client fires before the session is ready, then recovers); on signed-out
  pages also `/api/mcp/tools` 401.
- `403 GET /api/organizations/<team>/invites` when a member opens Settings > Workspace.
- `404 POST /api/rag/retrieval/<id>/signal` when a citation chip is opened (source-open signal switch off; client still posts).
- Stream error event "knowledge base temporarily unavailable" on every `search_timeout` turn.
- `503 POST /api/process-document` (temporary .txt).
- Harness only: "Cannot create property 'user' on string" after restoring a phone state post sign-out; not seen on a fresh sign-in.

## Defects
1. **Escape cannot close dialogs built on the shared `DialogContent`** (Share chat has no close button, so keyboard users are stuck).
   Root cause: `src/components/ui/dialog.tsx` always calls `preventDefault()` in `onEscapeKeyDown`. Fix:
   `fix/verify-medical-dialog-escape` @ d6c88155 (debug record, RED 4 failed -> GREEN 6/6 vitest, tsc 0, tests/ui 2899 pass,
   scripts/ci checks pass). main has the same defect.
2. **Temporary .txt attachment refused and failure silent.** Temporary uploads always went to LlamaCloud, refused while cloud parsing
   is off (deliberate on medical); the UI only reddened the thumbnail and sent the turn without the file. Fix:
   `fix/verify-medical-temp-txt-attachment` @ 81e810bf (local UTF-8 read for .txt/.md/.csv, toast in 18 languages, failed thumbnail
   removed; RED 14 failed -> GREEN 54/54, 44 related files 723 pass, tsc 0, ci checks pass). main has the same defect.
3. **KB search exceeded its 15 s stage budget (blocker in run 1; resolved by the 12:31Z DB upgrade, cold-start risk remains).** [RAG Trace] for tenant o:83d6f698: dense-only pgvector
   search 10.8 s and 12.7 s when it succeeds, 15.0 s timeout in 5 of 7 traces; embed 0.3-0.5 s, rerank 0.4-0.6 s. Functions run in
   iad1 although `vercel.json` pins dub1 (Supabase eu-west-1). The orchestrator reports the Micro DB had spent its disk-IO burst.
   After the upgrade to Medium: 7/7 answered, but the first question on a fresh instance still took 14 258 ms in search (0.7 s under
   the budget); one rerank timed out at ~0.6 s (answer still given, status degraded).

Not defects (noted): "1 chats" copy; delete-folder confirm lacks role=dialog; focusable sidebar wrapper without focus ring; off-screen
"Share chat" button stays in the a11y tree on phones; a chat titled in French for an Italian question; folders are user-level (a team
folder shows in every workspace); `/shared/<missing>` serves the 404 page with HTTP 200; rename discards on blur.

## Spend
Chat questions: 24 of the 25 budget (run 1: 16, run 2: 8). Full Sonnet 4.5 generations: about 11; the rest ended at the KB-unavailable
notice, the fixed refusal, or a stop. Estimated cost about 0.45 USD (generation ~0.03-0.05 each, rerank up to ~27k tokens per search,
embeddings, titles); under the 1 USD cap. No billing view was available to confirm. The composer suite (63 checks) used stubbed answers.

## Cleanup proof
- Baseline before any write: Default 2 chats, Medical Team 1 4, personal 0, folders 0, documents (default/personal) 0.
- Run 1 created 14 chats (3 shared) and 1 folder; run 2 created 5 chats. Folder deleted via UI; one shared chat deleted via UI
  (its link then shows the 404 page); the other 18 deleted with the app's own client call (user session, RLS): HTTP 200, 1 row each.
- After run 2: Default 2, Medical Team 1 4, personal 0, folders 0; run-created ids left: none; all 6 pre-existing ids present.
- Preferences restored: theme light, language English, workspace Medical Team 1. No documents uploaded, none deleted; no admin setting changed
  (only write as admin: POST /api/admin/login).
- Not deletable by the user: server-side answer records / retrieval logs / traces of these turns (service-role tables). The admin
  session cookie stays valid in this session's browser state only (not committed).

## Owner items (with recommendation)
1. KB search timeouts (blocker for medical). Recommendation: owner desk checks the DB (EXPLAIN ANALYZE of `hybrid_search_chunks` for
   tenant o:83d6f698, HNSW index health, IO credits on the Micro instance); move the function region to dub1 (Vercel project setting;
   Hobby may ignore `vercel.json` regions) or upgrade the DB compute. Re-run the KB rows after.
2. Merge the two fix branches into medical-site-release and main after review; check on the live site per the debug records.
3. Follow-up questions and English questions are refused (no condense / translation). Recommendation: evaluate `RAG_QUERY_LAYER=true`
   with condense (and translate if English users are expected) through the eval gate before enabling.
4. No Italian UI language although the medical KB and answers are Italian. Recommendation: add `it` UI translations.
5. Cold-start search near the budget (14.3 s on a fresh instance after the upgrade). Recommendation: keep the Medium DB, pin the
   functions to dub1, and consider a warm-up or a higher search stage budget; re-time after.
6. English questions are answered in Italian. Recommendation: decide the medical site's supported languages; if English users are
   expected, add `en` to RAG_SUPPORTED_LANGUAGES with the eval baseline, else leave as is.
7. Voice mode is offered but `/api/livekit/token` answers 500 "LiveKit API key or secret is missing on server". Recommendation: hide
   voice on medical (feature toggle) or configure LiveKit.
8. `/config-ui` answers 500 on production. Recommendation: add `/config-ui` to the vercel.json 404 rewrite.
9. Admin header document button has no accessible name (tooltip only). Recommendation: add aria-label (small UI fix).

## Process note
- Run 2, by a script bug (index -1 fell back to the last button), one click hit "Use voice mode" once. No voice session started:
  `/api/livekit/token` answered 500 (keys missing). Guard added (deny-list click helper) for all later admin steps.
Orchestrator messages queued 11:49Z-12:14Z (stop retrying KB questions; admin granted; lexical off redeploy) reached this session only at 12:28Z. Before that, 11 further KB questions were sent (12:12Z-12:45Z) under the 25-question budget; they are in the spend above.
