---
status: complete
quick_id: 261204-vti
---
# Quick: .vercelignore drops App Router routes named test (exec/quick-vercelignore-test-routes)

Base: origin/main 55691887. Rides merge train 69. No deploy, no PR.

## Bug
`.vercelignore` lines `test/` and `tests/` were unanchored (gitignore semantics: a pattern with no inner slash matches at any depth), so the Vercel upload dropped every directory named `test` or `tests`, including four routes:
`src/app/api/mcp/servers/[id]/test`, `src/app/api/rag/admin/identifier-patterns/test`, `src/app/api/rag/admin/providers/test`, `src/app/api/whatsapp/test`.
In production `POST /api/rag/admin/identifier-patterns/test` fell through to `[id]` and answered 405.

## Fix
- `.vercelignore`: `/test/`, `/tests/` plus the other non-app test dirs the old rule excluded and the build does not need: `/eval/tests/`, `/rag-sidecar/tests/`, `/voice-agent/test/` (`scripts/tests` and `scripts/whatsapp/tests` stay excluded by `scripts/`). The `*.test.*` lines cannot match a route file (`route.ts`, `page.tsx`); src/ has no `*.test.*` files.
- `scripts/ci/check-vercel-ignore-imports.mjs` (already run in pr-smoke, "Vercel ignore import check"): also fails when any file under `src/app` is matched by `.vercelignore` (`ignoredAppFiles`), with an "anchor the pattern" hint. No workflow change needed.
- `.gitignore` / `.eslintignore` untouched (`.gitignore` has no test-dir pattern; `.eslintignore` is `**/*` and not involved in the upload).

## Commits
- d519b1c7 test RED: 3 node tests in `scripts/tests/check-vercel-ignore-imports.node-test.mjs` (fixture with an ignored `src/app/.../test/route.ts`, anchored-pattern semantics, real repo `.vercelignore`). 2 failed on assertions before the fix.
- fix commit: `.vercelignore` + check script.
- Proof: the new check run against the old `.vercelignore` lists exactly the four route files and exits 1.

## Gates run
- `node scripts/ci/check-vercel-ignore-imports.mjs` (ok, 1397 files) and `node --test scripts/tests/check-vercel-ignore-imports.node-test.mjs` (7 pass)
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`
- No vitest file imports the changed script.

## Operator actions
After train 69 deploys: `POST /api/rag/admin/identifier-patterns/test` should answer from its own route (401/403/400, not 405 with `x-matched-path .../[id]`); same for the three other routes.

## Deferred
None.
