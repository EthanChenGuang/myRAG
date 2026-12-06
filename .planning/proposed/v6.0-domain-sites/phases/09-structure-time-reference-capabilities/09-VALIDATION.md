---
phase: "9"
slug: "structure-time-reference-capabilities"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-04"
---

# Phase 9 — Validation Strategy

> Two parts. The sections without a suffix cover plan 09-01 (the chunking-profile retire and purge command, Phase 9 request 22; source `09-01-RESEARCH.md`, section "Validation Architecture") and are unchanged. The sections marked "plans 09-02 to 09-33" were added on 2026-12-06 with `09-PLAN-INDEX.md` and `09-GATES.md` (source `09-RESEARCH.md`, section "Validation Architecture"). Their task ids follow the task outline of the index; the per-plan passes keep them or correct them in the same commit as the plan.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` through `tsx` with PGlite for `tests/rag-db/*.test.mts`; vitest for `tests/**/*.test.ts` |
| **Config file** | `vitest.config.ts`; none for `node:test` |
| **Quick run command** | `node --import tsx --test tests/rag-db/chunking-retire.test.mts tests/rag-db/chunking-purge.test.mts tests/rag-db/chunking-stale-purge.test.mts` |
| **Full suite command** | `node --import tsx --test tests/rag-db/*.test.mts` and `npx vitest run` |
| **Estimated runtime** | quick: about 120 seconds; full database tier: CI `pr-smoke`, 12 shards |

### Test Infrastructure, plans 09-02 to 09-33

| Property | Value |
|----------|-------|
| **Frameworks** | `node:test` through `tsx` with PGlite for `tests/rag-db/*.test.mts`, `tests/rag-e2e/*.test.mts` and `tests/*.test.mts`; vitest for `tests/**/*.test.ts`; pytest through `uv` for `eval/tests` and `rag-sidecar/tests`; the eval harness (`npm run test-rag`, `rag_eval.phase_compare`, `rag_eval.phase9_gate`); the self-test of the check helper, `python3 -I .planning/proposed/v6.0-domain-sites/phases/09-structure-time-reference-capabilities/checks/test_phase9_checks.py` |
| **Config file** | `vitest.config.ts`; none for `node:test` |
| **Quick run, SQL plan** | `node --import tsx --test tests/rag-db/<new file> tests/rag-db/search-path-empty.test.mts tests/rag-db/definer-search-path-pglite.test.mts`, plus the `*grants*` files and `schema-equality`, in the foreground, both modes |
| **Quick run, app plan** | `npx vitest run <the test files added or changed and those that import a changed module>` and `npx next typegen && npx tsc --noEmit -p tsconfig.json` |
| **Quick run, switches plan (09-02)** | `node scripts/check-config.mjs && node scripts/ci/check-settings-classification.mjs && npx vitest run tests/ui/config-phase9-switches.test.ts tests/rag/v2/config-hash-phase9.test.ts tests/eval-env-pin.test.ts tests/rag/rag-pipeline-doc.test.ts`, then the full `npx vitest run` because `src/lib/env.ts` changed |
| **Quick run, contracts plan (09-03)** | `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json`, and the sidecar pytest |
| **Quick run, fixture plan** | `npm run test-rag -- --golden eval/fixtures/cap/golden.jsonl --run-config eval/config/runs/<cap run>.json --out eval/out/<plan>` |
| **Quick run, readings plan (09-25)** | the scripts in fake mode, then the commands of `checks/phase9_checks.py` that `09-GATES.md` names for each record line |
| **Full suite** | `npx vitest run`; `node --import tsx --test tests/rag-db/*.test.mts` (CI only, 12 shards); `npm run test-rag -- --out eval/out/<P>` and `npm run test-rag -- --fixture-mode ingest --out eval/out/<P>-ingest`; `uv run --directory eval pytest -q`; CI `pr-smoke` |
| **Static checks, every plan** | `node scripts/check-config.mjs`, `node scripts/ci/check-settings-classification.mjs`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-language-literals.mjs`; CI adds `check-migration-numbers`, `check-identifier-domain-words`, `check-zod-isolation`, `check-release-defaults` |
| **Measured runtimes** | from `scripts/ci/test-durations.json`: `schema-equality` 314 s, `defaults-equal-phase54` 269 s, `v2-two-tenant-matrix` 99 s, `phase33-two-tenant` 81 s, `search-path-empty` 50 s, `phase32-all-off` 47 s; `schema-migrations` 862 s is left to the merge train |

---

## Sampling Rate

- **After every task commit:** the quick run command for the files the task touched, plus `npx vitest run tests/rag/chunking`
- **After every plan wave:** the new test files, `tests/rag-db/chunking-activation.test.mts`, `chunking-cli.test.mts`, `rechunk.test.mts`, `schema-equality.test.mts`, `purge-store-coverage.test.mts`, `lexical-stats-triggers.test.mts`, `vector-sync-triggers.test.mts`, `live-profile-filter.test.mts`; then `node scripts/ci/check-migration-numbers.mjs` and `node scripts/ci/check-rag-boundary.mjs`
- **Before `/gsd-verify-work`:** `pr-smoke` green, `npx next typegen && npx tsc --noEmit -p tsconfig.json` with zero errors
- **Max feedback latency:** 180 seconds

### Sampling Rate, plans 09-02 to 09-33

- **After every task commit:** the quick run of the plan's area (under 180 seconds). `schema-equality` and the defaults-equal tests are per plan, not per commit.
- **After every plan:** the gates of the executor brief for the plan's area; both smoke tiers (`npm run test-rag` in `prechunked` and in `ingest` mode, `paired.all_zero == true`) for any plan that touches retrieval, ingestion or a golden file (rule G9-OFF-1).
- **After every wave merge:** the merge train's `pr-smoke`, which holds the full `tests/rag-db` suite.
- **Phase gate, before `/gsd-verify-work`:** `rag_eval.phase_compare` on `eval/config/phase9-comparison.json`, `rag_eval.phase9_gate evaluate`, `phase9_checks.py proof`, `pr-smoke` green, `npx next typegen && npx tsc --noEmit -p tsconfig.json` with zero errors.
- **Max feedback latency:** 180 seconds

---

## Per-Task Verification Map

The planner fills the Task ID column when plan 09-01 is written; the rows are the behaviours the plan must sample.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 09-01-T1, T2, T3, T5 | 01 | 1 | D-04 | T-09-01, T-09-03, T-09-09 | every new function is invoker, empty search_path, refused to anon and authenticated; a malformed tenant key or a key of the other mode raises 22023 and deletes nothing; the batch function's catalog settings hold `statement_timeout=120s`; the migration applies twice | integration | `node --import tsx --test tests/rag-db/chunking-retire.test.mts tests/rag-db/chunking-purge.test.mts tests/rag-db/schema-equality.test.mts` | ❌ W0 | ⬜ pending |
| 09-01-T1, T3 | 01 | 1 | D-06 | T-09-02, T-09-05 | retire refuses `legacy`, the active profile, a profile of a running rollout, of an open rebuild run, and a held profile, with the hold set and released through `rag_chunking_set_hold` (Task 1); purge refuses a profile that is not retired (Task 3) | integration | `node --import tsx --test tests/rag-db/chunking-retire.test.mts tests/rag-db/chunking-purge.test.mts` | ❌ W0 | ⬜ pending |
| 09-01-T3 | 01 | 1 | D-05 | T-09-01, T-09-02, T-09-04, T-09-08, T-09-12, T-09-14 | after a profile purge no row of the profile remains in any store for the tenant; serving rows, other profiles and other doc types are unchanged, other tenants are unchanged (multi-tenant only), and the ids missing equal the listed in-scope ids (both modes); outbox and lexical statistics are consistent; the dry call returns the tenant's scope centroid count and the apply leaves none; `rag_review_items`, `rag_answer_records` and `rag_injection_verdicts` are unchanged; a search whose chunking override names the purged profile returns legacy rows only | integration | `node --import tsx --test tests/rag-db/chunking-purge.test.mts tests/rag-db/purge-store-coverage.test.mts` | ❌ W0 | ⬜ pending |
| 09-01-T4 | 01 | 1 | D-02 (stale) | T-09-10 | only the default class is deleted; every other class and every current version is untouched; a history search returns the same ids before and after; after a retry of its job a purged failed version is still failed, cannot be published or written, and the queued context refuses it with `document_not_processing` | integration | `node --import tsx --test tests/rag-db/chunking-stale-purge.test.mts tests/rag-db/chunking-retire-cli.test.mts` | ❌ W0 | ⬜ pending |
| 09-01-T1, T2, T3, T4 | 01 | 1 | D-02, D-03 | T-09-06, T-09-07, T-09-09, T-09-14 | report first; without `--apply` exit 2 and no row changes; counts before and after; the effect lines on serving are printed in the report-only run and before the first batch, each only with a count above zero; a batch that timed out (57014) is reported and exits 1; refusal exit 3; no tenant key or text in output | integration + unit | `node --import tsx --test tests/rag-db/chunking-retire-cli.test.mts` and `npx vitest run tests/rag/chunking/cli-args.test.ts` | ❌ W0 | ⬜ pending |
| 09-01-T1, T2, T3, T4 | 01 | 1 | D-07 | T-09-01, T-09-03 | every SQL test file runs its whole body in both tenancy modes; an assertion about a second tenant runs in multi-tenant mode only (the fixture has no second tenant in single-tenant mode), is marked so in the plan, has a single-tenant counterpart, and cannot skip in multi-tenant mode | integration | the three new SQL test files | ❌ W0 | ⬜ pending |
| 09-01-T5 | 01 | 1 | D-08 | T-09-09 | the guide names the REINDEX and VACUUM steps, their order and their locks | doc test | `npx vitest run tests/rag/rag-pipeline-doc.test.ts` | ✅ (add a fragment) | ⬜ pending |
| 09-01-T5 | 01 | 1 | D-01 | T-09-06 | no deployment id, tenant key or domain term in new files | static | `node scripts/ci/check-language-literals.mjs` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `npm ci --ignore-scripts` (a fresh checkout has no `node_modules`)
- [ ] `tests/rag-db/chunking-retire.test.mts` — D-04, D-06
- [ ] `tests/rag-db/chunking-purge.test.mts` — D-03, D-04, D-05, resumability, retrieval unchanged, the scope centroid count, the three stores that keep ids, the override fallback to legacy rows
- [ ] `tests/rag-db/chunking-stale-purge.test.mts` — the class rules, the job retry of a purged failed version
- [ ] `tests/rag-db/chunking-retire-cli.test.mts` — D-03 on the CLI, exit codes, output hygiene
- [ ] `tests/rag/chunking/cli-args.test.ts` — D-02
- [ ] seed helpers in `tests/helpers/chunking-profile-fixture.mts`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Migration 1027 applied to a live database; `--apply` run on a live database; REINDEX and VACUUM | D-08, D-09 | irreversible and on a live system: the owner's steps behind the plan's checkpoint, with a backup note first | the plan's owner checkpoint |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 180s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
