---
phase: 08-environment-topology
plan: 04
id: v6-08-04
subsystem: infra
tags: [go-live, runbook, catalog-checks, pglite, dry-run]
requires:
  - phase: 08-environment-topology
    provides: scripts/ops/env-guard.mjs and the registry (v6-08-03)
provides:
  - .planning/GO-LIVE-RUNBOOK.md (nine steps, Who / Do / Closes when / Record line, record template, rules)
  - scripts/ops/go-live-catalog-checks.json (C-1 to C-7, read-only)
  - tests/rag-db/go-live-clean-build.test.mts (both modes, second apply, negative control)
  - 08-GO-LIVE-DRY-RUN.md (passed)
affects: [v6-08-06, Phase 8.1, Phase 10, Phase 11 go-lives]
actuals:
  tasks: 3
  commits: 5
requirements-completed: [ENV-06]
requirements-partial: [ENV-08 (runbook step 5; audit is v6-08-02)]
completed: 2026-12-16
---

# v6-08-04 Summary

## Commits
- 9cbeedf54 test: failing clean-build dry run (RED: 3 failing on the missing checks file)
- 948d795de feat: catalog checks C-1..C-7 and a negative-control test (GREEN: 4 pass)
- e22a6e9f5 docs: `.planning/GO-LIVE-RUNBOOK.md`
- 8b2f3ca51 docs: `08-GO-LIVE-DRY-RUN.md`, closing line `go-live dry run (steps 1 and 2, catalog): passed 2026-12-16T22:08:07Z`

## Behaviour
- The test builds each mode in PGlite from the setup file plus `bash scripts/setup-database.sh --list-migrations <mode>` (asserted equal to `migrationFiles(mode)`), with hosted function default grants, applies the list twice, then runs every check. It does its own build (not `createEmptyFixtureDatabase`) because that helper inserts a fixture user in multi-tenant mode, which would make C-5 read 1.
- C-3 and C-7 take their lists from `AUTHENTICATED_ALLOW_LIST` in `tests/helpers/security-definer-allow-list.ts` (one definition), normalised in SQL the same way as `normalizeSignature`. C-7 (anon) is an addition beyond the plan's C-1..C-6, since an allow-listed definer with `anon: false` would otherwise pass C-3 while open to anon.
- Negative control: a planted definer, user and table make C-1, C-2, C-3, C-5, C-7 read 1.
- Dry run: 267 files per mode; single-tenant list sha256 `793fc277…2b79`, multi-tenant `65b16d67…df90b`; all checks pass in both modes; 16/16 tests with the two existing catalog suites.

## Deviations / findings for the planner
- **Guard vs. a new production project.** `env-guard` refuses every `production` entry, so the runbook registers the new project as `<domain>-production` with role `pre-launch` for steps 1 to 4 and flips it to `production` at step 5. The v6-08-03 registry test asserts exactly five entries and one production entry; adding a go-live project later will need that test updated in the same pull request (deferred; not changed here).
- Steps 1 to 4 use the Management API with `read_only` dropped only for schema files, under owner approval (supabase-access rule).

## Gates run
- `node --import tsx --test tests/rag-db/go-live-clean-build.test.mts tests/rag-db/definer-search-path-pglite.test.mts tests/rag-db/base-invoker-grants.test.mts`: 16/16
- plan verifies (plain SELECT checks; runbook sections and labels; no parked workflow; dry-run record lines): pass
- `npx tsc --noEmit -p tsconfig.json` (after `next typegen`): 0 errors
- `npx eslint scripts/ops tests/rag-db/go-live-clean-build.test.mts`: clean
- check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-identifier-domain-words, check-migration-numbers: pass
- `scripts/ci/test-shards.mjs` assigns the new file to exactly one of 12 shards; no durations entry needed
- package files unchanged; no migration, setup file or existing test changed

## Operator actions
- None. Plan 08-06 repeats the catalog statements on real staging.
