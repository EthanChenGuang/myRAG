---
phase: 08-environment-topology
plan: 03
id: v6-08-03
subsystem: infra
tags: [ops, environments, isolation, guard, vitest]
requires: []
provides:
  - scripts/ops/environments.json (registry of five environments; staging ref and domain null until 08-06)
  - scripts/ops/env-guard.mjs (loadRegistry, assertTarget, productionRefs; CLI assert, exits 0 / 3 / 64, one log line per call)
  - scripts/ops/isolation-test.mjs (runIsolationTest; CLI exits 0 pass / 1 fail / 2 inconclusive / 64 usage)
affects: [v6-08-01, v6-08-04, v6-08-06, v6-08-07]
actuals:
  tokens: 7002
  tasks: 3
  commits: 6
tech-stack:
  added: []
  patterns: [registry-first target guard, positive-control isolation test]
key-files:
  created: [scripts/ops/environments.json, scripts/ops/env-guard.mjs, scripts/ops/isolation-test.mjs, tests/scripts/ops-env-guard.test.ts, tests/scripts/ops-isolation-test.test.ts]
  modified: []
requirements-completed: [ENV-01, ENV-04]
requirements-partial: [ENV-03 (code half; live run is 08-06)]
duration: ~30 min
completed: 2026-12-16
---

# v6-08-03 Summary: environment registry, reference guard, isolation test

## Commits
- 7e6eecc62 test: failing guard and registry tests (RED, 14 failing on assertions)
- bf817b733 feat: registry and guard (GREEN, 14 pass)
- a4ec3b18e test: failing isolation tests (RED, 12 failing on assertions)
- 20fc029cc feat: isolation test (GREEN, 26 pass)
- 0f4453721 chore: lint warnings in the two test files

## Behaviour
- `assertTarget` order: production reference (any `production` entry) -> unknown_env -> env role production -> ref_pending -> ref_mismatch.
- Guard log line: `<ISO time> <env> <ref> <op> ok|refused:<reason>`. Values that are not `[a-z0-9_-]{1,40}` are logged as `-`. A usage error (exit 64) logs one `refused:usage` line when `--log` was given; an unreadable registry logs `refused:registry_unreadable` and exits 64.
- Registry format: `{ "environments": [ ... ] }`. Roles: general `production` (org free), staging `staging` (org free), medical/legal/finance `pre-launch` (org pro), all eu-west-1.
- Isolation calls, in order: `control_select_staging`, `project_list`, `select_production`, `rest_production`; placeholder bearer on all, `select 1` read-only on both POSTs, `redirect: manual`, 20 s abort each. Only the project list body is read, for project references; the record keeps a count `other_projects`, never a body.
- Result: control not 2xx -> inconclusive; else a 2xx production call or another project in the list -> fail; else list not 2xx or missing the staging ref -> inconclusive; both production calls 401/403/404/network_error -> pass; any other production status -> inconclusive.

## Deviations
- Added `other_projects` (count) to the `project_list` call entry and a `reason` field (`ref_pending`) when no call is made; both are counts or words, within the plan's "status codes, counts, ids" rule.
- Decision rules for cases the plan did not name (list call failing, production status 400/5xx) resolve to `inconclusive`, never `pass`.

## Gates run
- `npx vitest run tests/scripts/ops-env-guard.test.ts tests/scripts/ops-isolation-test.test.ts`: 26 passed
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npx eslint scripts/ops tests/scripts/ops-*.test.ts`: 0 errors, 0 warnings
- check-rag-boundary, check-config, check-language-literals, check-settings-classification, check-identifier-domain-words: pass
- package.json and package-lock.json unchanged

## Operator actions
- None. The live run (`node scripts/ops/isolation-test.mjs --env staging --out <file>`) is plan 08-06 in the staging-only environment.

## Deferred
- None.
