---
quick_id: 261208-vfx
slug: verify-fixes-to-main
date: 2026-12-08
status: complete
branch: exec/quick-batch-verify-fixes
base: d3c920bb (origin/main)
key-files:
  modified:
    - src/components/ui/notification-sound.tsx
    - src/components/ui/mcp-tool-box.tsx
    - src/components/ui/sources-sidebar.tsx
    - src/app/globals.css
    - src/components/ui/document-dashboard.tsx
    - src/lib/utils/sanitize-title.ts
  created:
    - tests/ui/notification-sound-no-debug.test.ts
    - tests/ui/no-debug-info-blocks.test.ts
    - tests/ui/touch-target-checkbox.test.ts
    - tests/ui/document-list-refresh.test.ts
    - tests/ui/document-dashboard-phone.test.ts
    - tests/ui/sidebar-title-ellipsis.test.ts
    - tests/supabase-policy-targets.test.ts
---

# Quick batch 261208-vfx: site verification fixes onto main

Reference branch shas checked before use (all matched the brief): fix/verify-legal-notification-debug df258d6b,
fix/verify-medical-debug-badge 1d0a0a04, fix/verify-legal-checkbox-size 380395e5, fix/verify-legal-docs-refresh d9cadf86,
fix/verify-doc-list-refresh b8366a90, fix/verify-doc-dashboard-phone aeafb478, fix/verify-setup-storage-policies 08ae523a,
fix/verify-sidebar-title-case 03ff65e0. No branch was merged; only each branch's own commits were cherry-picked or redone.

| # | Item | RED commit | Fix commit | Source |
|---|------|-----------|------------|--------|
| 1a | Notification sound listener: no "NotificationSound: Ready" badge, no "Debug Info" disclosure | 1c66009d | 4e4c50bd | cherry-pick of fix/verify-medical-debug-badge 88bd07f8 + 1b6881d8 (legal df258d6b is the duplicate, not taken) |
| 1b | Dev-only "Debug Info" blocks in mcp-tool-box and sources-sidebar (plus the unused `testToggle`) | 2d11d021 | 856ed356 | new on main |
| 2 | Coarse-pointer 44 px rule no longer sizes checkboxes/radios | 842ada31 | a4aae65a | redone from 380395e5 (split into RED + fix) |
| 3 | Document list re-fetched each time the dashboard opens | 0fc4f430 | 0fd947b1 | cherry-pick of fix/verify-doc-list-refresh 8e8cbf7f + b8366a90 (legal d9cadf86 is the duplicate, not taken) |
| 4 | Full stored document name on phones, wrapped in the column width, `title` attribute | 11484980 | 066214f2 | redone from aeafb478 (name part only; trigger aria-label already on main) |
| 5 | Regression test tests/supabase-policy-targets.test.ts | — | cc829d9c | cherry-pick of bc9e0e77 (fix itself on main as 1c0024a4c); passes |
| 6 | Long sidebar titles end with "…" instead of "..." | 5e00471c | 35c93760 | redone from 03ff65e0 (own test file; the title-case test file is not on main) |

Every RED commit was checked out and its test run: each fails on assertions (2, 2, 1, 1, 1, 1 failing tests); all pass at HEAD.

Behaviour changes: no invisible debug box bottom-right on every page; no debug disclosures in development builds;
checkboxes and radios keep their own size on touch screens; the document dashboard lists current documents when opened;
stored names are shown in full (wrapping) instead of cut to ~8 characters with a hover-only tooltip; title ellipsis character.
chat-shell.css, chat-input.tsx, chat-message.tsx, header.tsx and thinking-indicator.tsx are untouched.

## Gates run

- `npm ci --ignore-scripts --onnxruntime-node-install-cuda=skip`: ok
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: ok
- `npx vitest run` on the 7 new test files plus every test importing a changed module (18 files, 152 tests): pass
- `node scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-settings-classification.mjs`: ok
- `node scripts/ci/check-frontend-design-summary.mjs .planning/quick/261208-vfx-verify-fixes-to-main`: pass
- Not run (not touched): SQL/rag-db tests, Python, test-rag, schemas.

## Design skills

| Skill | Outcome |
|-------|---------|
| frontend-design | n/a: removals and small fixes to existing surfaces, no new interface |
| Impeccable | n/a: no new visual direction; layout of the chat UI files unchanged |
| web-design-guidelines | pass: self-review of the six changed UI files; debug markup removed, checkbox tap target is its label (`htmlFor`), full name visible without hover with `title` kept, typographic ellipsis used. Findings left: none. |

## Deviations

- Item 1 extended to the dev-only Debug Info blocks in mcp-tool-box.tsx and sources-sidebar.tsx (named in the brief).
- The reference branches' `.planning/debug/*.md` records for items 2, 3 and 4 were carried over; item 4's record notes the aria-label was already on main.
