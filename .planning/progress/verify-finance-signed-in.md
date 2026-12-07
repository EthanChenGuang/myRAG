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

## Paid chat questions used: 2 / ~25 (cap 1 USD) (explore AAPL FY2015 correct; stop-real-request). KB batch of 5 running.

## Defects found (fixer agent running in a worktree)
- stop-does-not-abort: Stop never calls AI SDK stop(); real request not aborted, 2,859-char answer rendered after Stop at 1.6 s.
- chat-error-stuck-indicator: /api/chat HTTP 500 -> no error, "Searching the knowledge base..." still shown 25 s later.

## Desktop free checks so far
PASS auth-protected-redirect-signed-out, auth-wrong-password, auth-sign-in, auth-session-persists-reload,
composer-keys-and-paste, model-picker-reaches-request, copy-and-long-answer-render. Harness fixed: workspace switcher, chat-id diff ledger.

## Created objects (to clean up)
Ledger in scratchpad; ids copied here at cleanup. 1 chat (explore) in Eval reference.
