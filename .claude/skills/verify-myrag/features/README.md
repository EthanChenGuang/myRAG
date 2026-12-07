# myRAG customer-surface verification map

The maintained list of what a customer can meet on the site and how each piece is proven. Read this before driving;
the feature files are the recipes.

## Baseline preconditions

- Launch with `scripts/launch.sh` (stub Supabase on :54399, app on :3100); `scripts/doctor.sh` passes.
- Fresh browser context per check (no saved theme, language or chat), locale en-US, viewport 1280x800 or 390x844.
- `/api/chat` and `/api/embed/chat` are stubbed per check; nothing reaches a model or a database.
- Never drive an instance this run did not start; never point the harness at production data.

## Driving conventions

- Role + accessible name first, then placeholder, then id. The app has almost no `data-testid`.
- One user-visible claim per check; record the request body when the claim is "it sent".
- Prefer the visible element (`:visible`) where layouts keep hidden twins.

## Proof and skip reporting

- Results: `artifacts/verify-myrag/<suite>.json`; failures add `fail-<id>.png`.
- A row that needs real data is "not verified (needs staging)", with the reason; never a weakened pass.

## Matrix

Result columns: **main** = origin/main at 2026-12-06 (build 1), **fixed** = main plus the fix/verify-* branches (local
preview build, never pushed). Harness-only failures that were corrected in the script are not counted as app defects.

| Feature | Check(s) | main | fixed | Defect / branch |
|---|---|---|---|---|
| Composer: Send appears, click send, Enter, Shift+Enter, whitespace | chat-composer: send-button-appears, click-send, enter-sends, shift-enter-newline, whitespace-not-sendable | PASS | PASS | |
| Composer: IME (Chinese) Enter | ime-enter-does-not-send | FAIL | PASS | fix/verify-ime-enter |
| Composer: Chinese text round trip | chinese-text-roundtrip | PASS | PASS | |
| Composer: follow-up right after a fast answer | second-message-after-answer | FAIL (message lost) | PASS | fix/verify-send-debounce-drop |
| Composer: answer with processing/loading/generating | send-after-answer-with-status-words | PASS (stub cannot hold the persisted chat; see Gotchas) | PASS | known: fix/chat-input-send-paste |
| Composer: finished image/video in chat locks Send | code reading (chat-input.tsx hasActiveChatContent) | FAIL (by reading) | not verified | reported to fix/chat-input-send-paste |
| Composer: Stop while streaming, type while streaming | stop-while-streaming, type-while-streaming | PASS | PASS | |
| Composer: paste text, paste 15k characters | paste-text, paste-long-text | PASS / FAIL (box empty) | PASS / PASS | fix/verify-long-input-blank |
| Composer: server error then retry | server-error-recovers | PASS | PASS | |
| Answer: Copy | copy-answer | PASS | PASS | |
| Composer at 390 px: tap Send, no horizontal scroll | mobile-send | PASS | PASS | |
| Model picker changes request model | model-picker | PASS | PASS | a11y nit: list items are buttons inside role=menu |
| Sidebar open/close, New chat | shell: sidebar-open-close, new-chat-resets | PASS | PASS | |
| Theme toggle | theme-toggle | PASS | PASS | owner decision: first visit forced dark, DEFAULT_THEME ignored |
| Incognito | incognito-toggle | PASS | PASS | a11y nit: no pressed state |
| Account menu by keyboard / screen reader | account-menu-keyboard | FAIL | PASS | fix/verify-account-menu-a11y |
| Settings closes with Escape / outside click | settings-open-close, settings-escape-after-select | FAIL | PASS | fix/verify-settings-escape |
| Language switch to Chinese | language-switch-zh | PASS | PASS | |
| Web search toggle reaches the request | web-search-toggle-in-request | PASS | PASS | |
| Upload menu (image, temporary document) | upload-menu | PASS (menu only) | PASS | upload itself: needs staging |
| Image mode toggle | image-mode-toggle | PASS (entry only) | PASS | generation is paid: not run |
| Voice mode entry | voice-entry-no-crash | PASS (token stubbed 503) | PASS | live voice: not run |
| Auth pages load (desktop, 390 px) | pages: auth, signup, verify-email | PASS | PASS | |
| Sign-in rejected shows error | auth-wrong-password-shows-error, auth-empty-submit-blocked | PASS | PASS | magic link: not in the app |
| Signed-out `/` redirects to /auth | prod read-only run (Phase B) | pending | | |
| Pricing pages load | pricing, pricing-stripe | PASS | PASS | checkout: not run (creates sessions) |
| Shared page, unknown id | shared-unknown | PASS | PASS | real share: needs staging |
| Source unavailable, 404 | source-unavailable, not-found | PASS | PASS | |
| Embed window readable (light and dark OS) | embed: window-greeting-contrast@light/dark | FAIL (1.1:1) | PASS | fix/verify-embed-contrast |
| Embed window send, Enter, empty disabled | window-send-and-answer, window-enter-sends, window-send-disabled-empty | PASS (answer unreadable) | PASS | |
| Embed field editable while answering | window-type-while-answering | FAIL (by reading) | PASS | fix/verify-embed-input-lock |
| Embed script injects launcher | widget-script-injects-launcher | not run | PASS | |
| Embed demo page readable | demo-page-contrast | FAIL (1.10:1) | PASS | fix/verify-embed-contrast |
| History persist, rename, delete, share | signed-in-data.md | not verified | | needs staging project + test user |
| Documents upload/list/delete, folders | signed-in-data.md | not verified | | needs staging |
| Sources panel, source_images | signed-in-data.md | not verified | | needs staging + retrieval |
| Regenerate, edit message, strict/balanced/flexible switch | inventory | not present in the UI | | mode is server config |

Last full run on the fixed build: 61 checks, 61 pass (`./run-all.sh`, build f33c4f5a = main + the seven fix/verify-*
branches, 2026-12-06). Evidence: `artifacts/verify-myrag/fixed/` (`matrix.md` is the per-check table).

## Deployed site, signed in (prod-signed-in.cjs, 2026-12-07, myrag.laoxiang.app @ 05ab1f7c)
Matrix and defects: `.planning/verify/prod-signed-in-VERIFICATION.md`. Recipe: `features/prod-signed-in.md`.
Defects found live: Stop on follow-up (fix/verify-prod-stop-followup), temporary attachment 500 (fix/verify-prod-temp-doc-language),
failed send leaves the searching status (fix/verify-prod-send-failure-spinner), `oneMinuteAgo` key (fix/verify-prod-one-minute-ago).
