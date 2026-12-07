# Progress: verify finance signed-in (rag-fin.laoxiang.app)

Branch: verify/finance-signed-in (base finance-site-release 90de6d37). Push only this branch.

## Status
- [x] Setup: branch, harness copied from verify/medical-site
- [x] Run 1 (env "myRAG"): BLOCKED, proxy injected the finance Supabase secret key
- [x] Run 2 (env "myRAG site verify"): preflight `supabase-proxy-check.sh muqcvcufvtfwhmrhqdjc` = OK
- [x] Sign-in probe: OK. Site is multi-tenant; account is non-admin, owns 3 team workspaces (2 members each) + personal "Default Workspace" (empty, private). KB = workspace "Eval reference" (211 docs ready). Fresh sign-in lands in "Finance index" (0 docs).
- [x] Harness: scripts/live-signed-in.cjs (new; ledger + state outside repo)
- [ ] Live signed-in suite (desktop, iphone15, pixel7)
- [ ] Cleanup proof
- [ ] VERIFICATION.md + report to orchestrator

## Paid chat questions used: 7 / ~25 (cap 1 USD), all Claude Sonnet 4.5 on desktop

## Desktop KB results
- kb-answer-with-source PASS (first byte 1.8 s, done 9.0 s, figure correct, inline Source line; no source links)
- kb-out-of-scope-refusal PASS (strict refusal, never "temporarily unavailable")
- kb-answer-language-it PASS (Italian answer, figure present); chat title came out French (minor finding)
- kb-followup-uses-history FAIL by configuration: legacy pipeline retrieves on the last message only; follow-up refused (owner item: RAG_PIPELINE=v2 + RAG_QUERY_LAYER condense)
- kb-answer-language-zh FAIL by configuration: localized Chinese refusal; no cross-lingual retrieval in legacy (owner item: query-layer translate)
- Orchestrator 11:50Z: account is admin on finance per owner desk; /api/admin/check said isAdmin:false at 11:2xZ, re-check before admin rows.

## Defects found (fixer agent running in a worktree)
- stop-does-not-abort: Stop never calls AI SDK stop(); real request not aborted, 2,859-char answer rendered after Stop at 1.6 s.
- chat-error-stuck-indicator: /api/chat HTTP 500 -> no error, "Searching the knowledge base..." still shown 25 s later.

## Desktop free checks so far
PASS auth-protected-redirect-signed-out, auth-wrong-password, auth-sign-in, auth-session-persists-reload,
composer-keys-and-paste, model-picker-reaches-request, copy-and-long-answer-render. Harness fixed: workspace switcher, chat-id diff ledger.

## Created objects (to clean up)
Ledger in scratchpad; ids copied here at cleanup. 1 chat (explore) in Eval reference.

## Desktop UI results (after harness fixes)
PASS history (store, reload, reopen, rename, search, delete), share (create, signed-out view, link 404 after chat delete; no revoke control),
folders (create, rename, move in/out, delete), incognito (nothing stored), theme, settings (18 UI languages, es switch + restore, Escape),
pricing view, a11y (Tab reach, focus ring 23/23, Escape). FAIL attachment: process-document 503 cloud_parsing_disabled, silent red chip (defect 3, fixer running).
Admin: /api/admin/check still isAdmin:false; told orchestrator. Document upload check running (paid 8-9).

## Defects (branches)
1. stop-does-not-abort: fix/verify-finance-stop-does-not-abort b72cd85f (RED fa79dc54), gates green, main same. Not browser-verified.
2. chat-error-stuck-indicator: fix/verify-finance-chat-error-stuck-indicator a1c8a893 (RED 6f4ba803), gates green, main same.
3. temp-doc-cloud-disabled: fixer running.
4. workspace-switch-stale-chats: after switch to personal + one send, sidebar lists 10 Eval reference chats (new chat stored correctly). Fixer running.
5. folders-not-workspace-scoped: folders created with organization_id NULL and listed in every workspace. Fixer running.
Documents row: NV for non-admin (dashboard button hidden unless isAdmin or NEXT_PUBLIC_READ_ONLY_DOCUMENTS_ENABLED).

## Pixel 7 batch 1
PASS signed-out redirect, wrong password, sign-in, reload, workspace switcher (fresh session landed in "Eval reference" this time), copy + long answer.
Known/defect repeats: Stop (defect 1), HTTP 500 (defect 2). Touch Enter sends: already fixed on main 9e204b31, not in this release.
Harness: phone model pill shows only in the expanded composer (by design, chat-shell.css) -> chooseModel taps the composer first; batch 2 running.
Admin: orchestrator says use Settings > Admin > "Activate Admin Access" (POST /api/admin/login); check written, runs after Pixel.

## Pixel 7 batch 2/3: PASS model picker, KB answer (GPT-4.1 Mini, 7.3 s), out-of-KB refusal, history (no search control on phone), share, folders, incognito, theme, settings. Attachment = defect 3. Paid 9.
## Admin (desktop): Activate Admin Access -> POST /api/admin/login 200, isAdmin false -> true; dashboard opens (Upload New / Stored Documents), Escape closes; API KB 211 ready. Upload test as admin running (paid -> 11).

## Documents (admin, desktop)
Upload via dashboard landed in personal workspace (KB count unchanged 211). Ingest job stayed "queued" >6 min (never picked up: async queue on, no worker draining) -> owner item; ask/delete-then-no-answer rows NV.
Cleanup done: document 71b7a5fd deleted (DELETE /api/documents 200, personal docs 1->0); its job 9c9a3abb deleted (admin ingest-jobs DELETE 200, jobs 1->0).
## Defects 4, 5 fixed: fix/verify-finance-workspace-switch-stale-chats 49cab4ac (RED e1968f5d); fix/verify-finance-folders-not-workspace-scoped 631b375e (RED c79d37e0). main has both.

## iPhone 15 batch 1 (Chromium + iPhone 15 profile; WebKit not installed)
PASS redirect, wrong password, sign-in, reload, workspace switcher (fresh session landed in "Default Workspace"), model picker, copy/long, KB answer (GPT-4.1 Mini 5.2 s), refusal. Known: touch Enter (fixed on main), Stop (D1), HTTP 500 (D2). Paid 11. Batch 2 running.

## Defect 3 fixed: fix/verify-finance-temp-doc-cloud-disabled 771c39b9 (RED 7ac2eb32): plain-text temp docs read locally; failed chip shows name + reason; main has it.

## PAUSED (orchestrator handover, 2026-12-07): stop, no more paid calls
- Final: 11 paid questions (desktop 7 Sonnet 4.5, phones 4 GPT-4.1 Mini), est. <= 0.35 USD. Cleanup proven: all workspaces 0 chats/0 folders/0 personal docs, KB 211 unchanged, ingest jobs 0, share links 404.
- Report: .planning/verify/finance-signed-in-VERIFICATION.md (matrix, defects, owner items, cleanup).
- Defects (not deployed, browser re-check after deploy outstanding): stop-does-not-abort b72cd85f; chat-error-stuck-indicator a1c8a893; temp-doc-cloud-disabled 771c39b9; workspace-switch-stale-chats 49cab4ac; folders-not-workspace-scoped 631b375e (all fix/verify-finance-*, main has all five).

## Resume note (what is left)
1. After a deploy with the fixes: re-run on 3 devices `stop-generation stop-real-request error-then-retry attachment-temporary-document workspace-switch-refreshes-chats folders-create-rename-move-delete` (live-signed-in.cjs; ledger/state in scratchpad, see features/live-signed-in.md).
2. After owner item 1 (ingest worker or RAG_INGEST_ASYNC=off): run `documents-upload-ask-delete` as admin (Activate Admin Access first via `admin-activate-and-dashboard-readonly`).
3. Not run on phones: language checks (it/zh), follow-up, pricing, a11y (touch), admin; desktop covers them.
4. Harness gotchas learned: phone model pill only in expanded composer; phone toolbar labels Theme/Share/Ghost Mode; signed-out redirect is client-side (wait for composer or #email); Log out is global (other devices' saved states go stale); chat delete needs the confirm modal's Delete; never `git checkout --` the harness with uncommitted edits.
