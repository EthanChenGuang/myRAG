# Finance signed-in verification (rag-fin.laoxiang.app)

- Release under test: `finance-site-release` 90de6d376ef93b1206ee33a0bb9e8361e0b3c10d (deployed). Date: 2026-12-07.
- Verifier branch: `verify/finance-signed-in`. Harness: `.claude/skills/verify-myrag/scripts/live-signed-in.cjs` (new) with
  `features/live-signed-in.md`; preflight `scripts/supabase-proxy-check.sh muqcvcufvtfwhmrhqdjc` = OK (environment "myRAG site verify").
- Devices: desktop (Chromium 1280x800), Pixel 7 profile, iPhone 15 profile (Chromium with the iPhone 15 viewport, UA, touch;
  WebKit is not installed in this container).
- Site facts: multi-tenant; the test account owns three team workspaces (Finance index, Isolation check, Eval reference; 2
  members each) plus the private personal "Default Workspace". The knowledge base is "Eval reference" (211 documents, all
  ready). The account is a normal user until Settings > Admin > "Activate Admin Access" (POST /api/admin/login 200, then
  /api/admin/check isAdmin true).
- Evidence rule: ids, statuses, counts and timings only; no answer or document text, no screenshot with answer content committed.

## Verdict

**gaps_found.** Core signed-in flows work on all three devices (sign-in/out, history, share, folders, settings, theme,
incognito, KB answers with source, strict out-of-KB refusal). Five code defects were found and fixed on their own branches
(not deployed); five owner items need configuration decisions.

## Feature x device matrix

P = pass, F = fail (reason), NV = not verified (reason). KB answers on desktop used Claude Sonnet 4.5; phones used GPT-4.1 Mini.

| Feature | Desktop | Pixel 7 | iPhone 15 |
|---|---|---|---|
| Protected route redirects when signed out (`/` -> `/auth`, `/api/chats` 401) | P | P | P |
| Wrong password: error, stays on /auth, password masked | P | P | P |
| Sign in lands on chat (2.4-2.7 s) | P | P | P |
| Session persists on reload | P | P | P |
| Sign out -> /auth, /api/chats 401; re-login keeps history (36 chats) | P | P | P |
| Composer: Shift+Enter newline, IME Enter held, multi-line paste | P | P | P |
| Composer: Enter on a touch keyboard | n/a (desktop Enter sends: P) | F known: Enter sends; fixed on main 9e204b31, not in this release | F known (same) |
| Model picker choice reaches the request (`openai/gpt-4.1-mini`) | P | P (pill shows in the expanded composer) | P |
| Stop generation | F defect 1 (real request: not aborted, 2,859-char answer rendered after Stop at 1.6 s) | F defect 1 | F defect 1 |
| Failed answer (HTTP 500) shows an error / retry | F defect 2 (indicator stuck, no error after 25 s) | F defect 2 | F defect 2 |
| Copy answer, long answer (table, code, 40 items) renders without page scroll | P | P | P (clipboard read on Chromium) |
| KB answer with source (AAPL FY2015 net sales; inline "Source:" line) | P (first byte 1.8 s, done 9.0 s) | P (7.3 s) | P (5.2 s) |
| Sources panel button | NV: by design shown only for web/tool sources; KB answers cite inline | NV (same) | NV (same) |
| Source links / originals | NV: no links rendered (source links off on this site) | NV | NV |
| source_images | NV: the KB (SEC/ESEF text filings) returned no images | NV | NV |
| Strict out-of-KB refusal; never "temporarily unavailable" | P | P | P |
| Follow-up uses history | F config (owner item 2): legacy pipeline retrieves on the last message only; follow-up refused | NV (desktop proves it) | NV |
| Answer language: Italian | P (title came out French: owner item 5) | NV | NV |
| Answer language: Chinese | F config (owner item 2): correct Chinese refusal; no cross-lingual retrieval in legacy | NV | NV |
| History: stored, reload, reopen, rename, delete | P | P | P |
| History search | P (5 hits) | NV: no search control in the drawer view | NV (same) |
| Share: create link, opens signed out read-only; chat delete -> link 404 | P (no revoke control besides deleting the chat) | P | P |
| Folders: create, rename, move chat in and out, delete | P | P | P |
| Workspace switcher lists personal + 3 workspaces + create | P | P | P |
| Sidebar after workspace switch + new message | F defect 4 (10 chats of the other workspace listed) | NV | F defect 4 (16 listed) |
| Folders scoped to workspace | F defect 5 (folders shown in every workspace) | F (same data) | F (same data) |
| Incognito: nothing stored | P | P | P |
| Theme toggle and restore | P | P | P |
| Settings: account menu, tabs, 18 UI languages, switch to es and back, Escape closes | P | P | P |
| Pricing page view (/pricing 200; /subscription, /account, /profile 404: no such routes) | P | NV (desktop only) | NV |
| Temporary document attachment (.txt) | F defect 3 (503 `cloud_parsing_disabled`, silent red chip) | F defect 3 | F defect 3 |
| Web search toggle | NV: not offered on this site (+ menu has image and temporary document only) | NV | NV |
| Admin: activate admin, document dashboard opens (Upload New / Stored Documents), Escape closes | P | NV (desktop only) | NV |
| Documents: upload lands in the private personal workspace; KB count unchanged (211) | P | NV | NV |
| Documents: ingest reaches ready | F config (owner item 1): job stayed `queued` > 6 min, no worker | NV | NV |
| Documents: answer from upload, delete, no longer answers | NV: blocked by ingest | NV | NV |
| Access groups visible to user | NV: `RAG_DOC_ACCESS_GROUPS` off (`/api/rag/access-groups/mine` enabled false) | NV | NV |
| A11y: Tab reaches main controls, focus ring on 23/23 stops, menus close on Escape | P | NV (touch) | NV (touch) |

Console and failed requests (every page): signed-out `GET /api/mcp/tools` 401 and the known `/api/chats`, `/api/folders` 401
(fix/verify-finance-signed-out-api 10a2e463, not deployed); `POST /api/process-document` 503 (defect 3); `GET /api/livekit/token`
500 once on iPhone during the folder check (a stray tap reached the voice button; no voice session started); otherwise none.

## Defects (fixed on branches off finance-site-release 90de6d37; not deployed; each has RED then GREEN, tsc 0 errors, typecheck:new, boundary checks)

| # | Slug | Branch, head (RED) | Root cause | main |
|---|---|---|---|---|
| 1 | stop-does-not-abort | `fix/verify-finance-stop-does-not-abort` b72cd85f (fa79dc54) | `handleStop` nulls the AbortController without aborting the page's own `fetch('/api/chat')`; the read loop then appends the full answer | same defect |
| 2 | chat-error-stuck-indicator | `fix/verify-finance-chat-error-stuck-indicator` a1c8a893 (6f4ba803) | `handleSubmit` catch removes the "thinking" placeholder only on abort; HTTP/network errors leave "Searching the knowledge base..." forever | same defect |
| 3 | temp-doc-cloud-disabled | `fix/verify-finance-temp-doc-cloud-disabled` 771c39b9 (7ac2eb32) | process-document refuses every temp attachment at the cloud switch; client hides the server reason | same defect |
| 4 | workspace-switch-stale-chats | `fix/verify-finance-workspace-switch-stale-chats` 49cab4ac (e1968f5d) | sidebar `debouncedFetch` captured a stale `orgId` (React Compiler skips Sidebar); `fetchChats()` without argument loaded personal | same defect |
| 5 | folders-not-workspace-scoped | `fix/verify-finance-folders-not-workspace-scoped` 631b375e (c79d37e0) | folders created without `organization_id`, listed by user only; moves not checked across workspaces | same defect |

Debug records are on each branch under `.planning/debug/verify-finance-<slug>.md`. None was exercised in a browser against a
deployed build; the browser re-check after deploy is the remaining step for each. Residual risks noted by the fixers: new chat
and the 90 s safety timeout also reset streaming without aborting (record of #1); deleting a personal folder "with chats" can
delete team chats filed there before #5 (record of #5).

## Owner items (each with a recommendation)

1. **Uploads never finish**: the knowledge-base upload creates an ingest job that stays `queued`; no ingest worker drains it.
   Recommendation: either run the sidecar ingest worker for finance (`RAG_INGEST_WORKER=on` with its four variables) or set
   `RAG_INGEST_ASYNC=off` so uploads ingest inline; then re-run `documents-upload-ask-delete`.
2. **Follow-ups and non-English questions do not retrieve**: the site serves the legacy pipeline, which retrieves on the last
   message only and does not translate. Recommendation: decide on `RAG_PIPELINE=v2` + `RAG_QUERY_LAYER=true` (condense,
   translate) through the release regression; until then expect refusals on follow-ups and on zh questions over the en corpus.
3. **Starting workspace is not the knowledge base**: fresh sessions landed in "Finance index" (0 documents), "Eval reference" or
   "Default Workspace" depending on the device. A user in the wrong workspace gets refusals. Recommendation: make "Eval reference"
   (or a renamed customer KB workspace) the only workspace for customer accounts, or default new sessions to the KB workspace.
4. **Temporary documents with cloud parsing off**: defect 3 fixes plain text; PDF/DOCX temp attachments stay refused by design.
   Recommendation: hide or relabel "Upload temporary document" for non-text files while `RAG_PARSER_ALLOW_CLOUD=false`.
5. **Minor**: an Italian question produced a French chat title; Log out signs out every device of the account (global sign-out).
   Recommendation: pass the answer language to `/api/title`; keep global sign-out unless "this device only" is wanted.

## Spend

11 paid chat questions (desktop 7 on Claude Sonnet 4.5; Pixel 7 2 and iPhone 15 2 on GPT-4.1 Mini) plus their title calls.
Estimated upper bound about 0.35 USD (not metered: the stream reports no usage); cap 1 USD respected. All other checks fulfilled
`/api/chat` and `/api/title` in the browser.

## Cleanup

Start state (11:2xZ, read through the app's own routes): 0 chats and 0 folders in every workspace, 0 personal documents,
KB workspace 211 documents. Created by the run (ledger, ids outside the repo): 38 chats, 4 folders, 1 personal test
document (71b7a5fd) with its ingest job (9c9a3abb), 8 share links.

End state (proven after the last delete, same routes): personal 0/0/0, Finance index 0/0/0, Isolation check 0/0/0, Eval
reference 0 chats, 0 folders, 211 documents (unchanged); admin ingest jobs 0. Share links: each shared chat was deleted and
its `/api/chats/<shareId>` answered 404. Chats and folders were deleted through the UI menu; the document through
`DELETE /api/documents/:id` (200) and its unpublished job through the admin ingest-jobs DELETE (200). Nothing left to delete.
Not changed: no setting, prompt, model, user, group or billing. The admin_session cookie and storage state live only in the
verifier's scratchpad (not committed).
