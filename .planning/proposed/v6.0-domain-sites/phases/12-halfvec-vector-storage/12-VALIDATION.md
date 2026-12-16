---
phase: "12"
slug: "halfvec-vector-storage"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-08"
---

# Phase 12 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Filled by the planning run from 12-RESEARCH.md "Validation Architecture"; the rules it samples are registered in `12-GATES.md`.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` through `node --import tsx --test` for `tests/rag-db/*.test.mts` and `tests/rag-e2e/*.test.mts` (PGlite 0.5.17 with `@electric-sql/pglite-pgvector` 0.0.18, both deployment modes through `MODES` of `tests/helpers/purge-fixture.mts`); vitest (`npm test`, `npx vitest run <file>`) for unit tests; pytest through `uv run --directory eval` and `uv run --directory rag-sidecar` |
| **Config file** | none for node:test; CI shards in `.github/workflows/pr-smoke.yml` |
| **Quick run command** | `node --import tsx --test tests/rag-db/<touched file>.test.mts` (or `npx vitest run <touched file>`) |
| **Full suite command** | `node --import tsx --test --test-timeout=1800000 tests/rag-db/*.test.mts && npm test && npx next typegen && npx tsc --noEmit -p tsconfig.json && node scripts/check-config.mjs && node scripts/ci/check-settings-classification.mjs && node scripts/ci/check-migration-numbers.mjs && node scripts/ci/check-rag-boundary.mjs && uv run --directory rag-sidecar pytest -q tests/test_retrieval_args.py tests/test_retrieval_wire.py tests/test_retrieval_bm25.py && uv run --directory eval pytest -q tests/test_dense_compare.py` |
| **Estimated runtime** | quick: about 10 to 60 seconds per PGlite file (two modes); full: tens of minutes |

---

## Sampling Rate

- **After every task commit:** the quick command of the files the task touched (each task's `<verify>`).
- **After every plan wave:** every `tests/rag-db/halfvec-*.test.mts` that exists, plus `bm25-filter-parity`, `publish-hot-flip`, `purge-store-coverage`, `access-catalog-sentinel`, `access-canary-matrix`, `vector-sync-triggers`, `profile-rpc-two-tenant`; `npx tsc --noEmit`; both smoke tiers (`npm run test-rag -- --fixture-mode prechunked`, `-- --fixture-mode ingest`) paired-all-zero.
- **Before `/gsd-verify-work`:** the full suite green; plan 12-11's proof record reads `fixture: wiring proven`.
- **Max feedback latency:** one PGlite file run (about 60 seconds) per task commit.

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 12-01-01 | 01 | 1 | VEC-01 | T-12-01, T-12-02 | read-only statements on the named project only | record check | grep of the run sheet (M-1 to M-8, `read_only`) and of the medical lines | ❌ (written by the task) | ⬜ pending |
| 12-01-02 | 01 | 1 | VEC-01 | T-12-03 | numbers only in the record | record check | grep of the options table and `derived` marks | ❌ | ⬜ pending |
| 12-01-03 | 01 | 1 | VEC-01 | T-12-04 | owner decision recorded | record check | grep of `owner decision Q1|Q2|Q3:` | ❌ | ⬜ pending |
| 12-02-01 | 02 | 2 | VEC-02, VEC-03, VEC-04 | T-12-05 | copy under the chunk's tenant only | integration (PGlite) | `node --import tsx --test tests/rag-db/halfvec-store.test.mts` | ❌ W0 | ⬜ pending |
| 12-02-02 | 02 | 2 | VEC-03 | T-12-08 | every writer mirrored; HOT flip kept | integration | `node --import tsx --test tests/rag-db/halfvec-store.test.mts tests/rag-db/publish-hot-flip.test.mts` | ❌ W0 / ✅ | ⬜ pending |
| 12-02-03 | 02 | 2 | VEC-08 | T-12-06, T-12-07, T-12-09, T-12-11 | service role only; purge cascades | integration | `node --import tsx --test tests/rag-db/halfvec-store.test.mts tests/rag-db/purge-store-coverage.test.mts tests/rag-db/schema-equality.test.mts` | ❌ W0 / ✅ | ⬜ pending |
| 12-03-01 | 03 | 2 | VEC-02 | T-12-15 | switch under the config gate | static + unit | `node scripts/check-config.mjs && node scripts/ci/check-settings-classification.mjs && npx vitest run tests/ui/config-phase12-switches.test.ts` | ❌ W0 | ⬜ pending |
| 12-03-02 | 03 | 2 | VEC-02 | T-12-13, T-12-16 | bad values read float4; hash moves only at halfvec | unit | `npx vitest run tests/rag/config.test.ts tests/rag/v2/config-hash-phase12.test.ts` | ✅ / ❌ W0 | ⬜ pending |
| 12-03-03 | 03 | 2 | VEC-02 | T-12-14 | off equals today at entry points | e2e | `node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts tests/rag-e2e/defaults-equal-phase54.test.mts tests/rag-e2e/defaults-equal-phase53.test.mts` | ✅ | ⬜ pending |
| 12-04-01 | 04 | 3 | VEC-05 | T-12-17 | copy branch keeps every predicate | integration | `node --import tsx --test tests/rag-db/halfvec-search.test.mts` | ❌ W0 | ⬜ pending |
| 12-04-02 | 04 | 3 | VEC-05 | T-12-18, T-12-19, T-12-20, T-12-21 | refusals; access unchanged; no injection; 15 s timeout of 1046 kept (`proconfig`) | integration | `node --import tsx --test tests/rag-db/halfvec-search.test.mts tests/rag-db/bm25-filter-parity.test.mts` | ❌ W0 / ✅ | ⬜ pending |
| 12-04-03 | 04 | 3 | VEC-02 | T-12-22 | off equals the base bodies; one overload | integration | `node --import tsx --test tests/rag-db/halfvec-off-equals-today.test.mts tests/rag-db/access-catalog-sentinel.test.mts` | ❌ W0 / ✅ | ⬜ pending |
| 12-05-01 | 05 | 3 | VEC-05 | T-12-28 | whitelist before use | integration | `node --import tsx --test tests/rag-db/halfvec-legacy-rpcs.test.mts` | ❌ W0 | ⬜ pending |
| 12-05-02 | 05 | 3 | VEC-05 | T-12-24, T-12-25 | workspace and access predicates kept (definer) | integration | `node --import tsx --test tests/rag-db/halfvec-legacy-rpcs.test.mts tests/rag-db/access-retrieval-functions.test.mts` | ❌ W0 / ✅ | ⬜ pending |
| 12-05-03 | 05 | 3 | VEC-05 | T-12-26, T-12-27 | grants; one overload after re-runs; 15 s timeout of 1046 kept (`proconfig`) | integration | `node --import tsx --test tests/rag-db/halfvec-legacy-rpcs.test.mts tests/rag-db/search-rpc-grants-pglite.test.mts` | ❌ W0 / ✅ | ⬜ pending |
| 12-06-01 | 06 | 3 | VEC-03 | T-12-29, T-12-32 | report first; host check; hashed output | integration | `node --import tsx --test tests/rag-db/halfvec-convert.test.mts tests/rag-db/halfvec-convert-cli.test.mts` | ❌ W0 | ⬜ pending |
| 12-06-02 | 06 | 3 | VEC-03, VEC-04 | T-12-30, T-12-31, T-12-34, T-12-36 | ready only with a verified copy; bounded batches | integration | same as 12-06-01 | ❌ W0 | ⬜ pending |
| 12-06-03 | 06 | 3 | VEC-07 | T-12-33, T-12-35 | removal report refuses with blockers | integration | `node --import tsx --test tests/rag-db/halfvec-convert-cli.test.mts tests/rag-db/access-catalog-sentinel.test.mts` | ❌ W0 / ✅ | ⬜ pending |
| 12-07-01 | 07 | 4 | VEC-05 | T-12-37 | storage from server config only | unit + e2e | `npx vitest run tests/rag/halfvec/readiness.test.ts && node --import tsx --test tests/rag-e2e/halfvec-v2-retrieval.test.mts` | ❌ W0 | ⬜ pending |
| 12-07-02 | 07 | 4 | VEC-05, VEC-02 | T-12-38, T-12-39, T-12-40, T-12-43 | one retry; fallback traced; refusal decision kept | unit + e2e | `npx vitest run tests/rag/backend/dense-storage.test.ts && node --import tsx --test tests/rag-e2e/halfvec-v2-retrieval.test.mts` | ❌ W0 | ⬜ pending |
| 12-07-03 | 07 | 4 | VEC-05 | T-12-41 | TS and Python send equal arguments | unit (both languages) | `npx vitest run tests/rag/v2/python-parity-args.test.ts && uv run --directory rag-sidecar pytest -q tests/test_retrieval_args.py` | ✅ (extend) | ⬜ pending |
| 12-08-01 | 08 | 5 | VEC-05 | T-12-44 | legacy storage from server config only | e2e | `node --import tsx --test tests/rag-e2e/halfvec-legacy-retrieval.test.mts` | ❌ W0 | ⬜ pending |
| 12-08-02 | 08 | 5 | VEC-05, VEC-02 | T-12-45, T-12-46 | legacy fallback traced; off byte-identical | unit + e2e | `npx vitest run tests/rag/backend/legacy-dense-storage.test.ts && npm run test-rag -- --fixture-mode prechunked` | ❌ W0 / ✅ | ⬜ pending |
| 12-09-01 | 09 | 6 | VEC-06 | T-12-47, T-12-50 | outputs only in ignored directories | integration | `node --import tsx --test tests/rag-db/dense-leg-run.test.mts` | ❌ W0 | ⬜ pending |
| 12-09-02 | 09 | 6 | VEC-06 | T-12-48 | registered numbers and verdict words | unit (Python) | `uv run --directory eval pytest -q tests/test_dense_compare.py` | ❌ W0 | ⬜ pending |
| 12-09-03 | 09 | 6 | VEC-06 | T-12-49 | run configurations refuse bad values | unit | `npx vitest run tests/eval-phase12-run-configs.test.ts` | ❌ W0 | ⬜ pending |
| 12-10-01 | 10 | 6 | VEC-08 | T-12-51 | no cross-tenant read on any arm | integration | `node --import tsx --test tests/rag-db/halfvec-two-tenant.test.mts` | ❌ W0 | ⬜ pending |
| 12-10-02 | 10 | 6 | VEC-08 | T-12-52 | no cross-group read; every copy reader classified | integration | `node --import tsx --test tests/rag-db/access-canary-matrix.test.mts tests/rag-db/access-catalog-sentinel.test.mts` | ✅ (extend) | ⬜ pending |
| 12-10-03 | 10 | 6 | VEC-08, VEC-07 | T-12-53, T-12-54, T-12-55 | reach of every reader; rollback levers | integration | `node --import tsx --test tests/rag-db/halfvec-reach.test.mts tests/rag-db/halfvec-rollback.test.mts tests/rag-db/vector-sync-triggers.test.mts` | ❌ W0 / ✅ | ⬜ pending |
| 12-11-01 | 11 | 7 | VEC-02 | T-12-56 | off identity recorded per rule | eval + record | smoke tiers, defaults-equal and off-equality tests; grep of the G12-OFF lines | ✅ | ⬜ pending |
| 12-11-02 | 11 | 7 | VEC-06 | T-12-57, T-12-58 | wiring proof from committed reports; no text | eval | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase12-comparison.json --out eval/reports/phase-12`; dense-leg fixture reading | ❌ (spec from 12-09) | ⬜ pending |
| 12-11-03 | 11 | 7 | VEC-08 | T-12-56 | verdict only with every gating rule PASS | record check | grep of the G12-X lines, the verdict and the shipped-default line | ❌ | ⬜ pending |
| 12-12-01 | 12 | 7 | VEC-02 to VEC-07 | T-12-60 | no site value in public docs | unit | `npx vitest run tests/rag/agents-guide.test.ts` | ✅ (extend) | ⬜ pending |
| 12-12-02 | 12 | 7 | VEC-07 | T-12-59 | documented order goes through the removal report | static | `node scripts/rag/gen-pipeline-doc.mjs --check && npx vitest run tests/rag/rag-pipeline-doc.test.ts` | ✅ | ⬜ pending |
| 12-13-01 | 13 | 8 | VEC-01 | T-12-61 | target check before every step | record check | grep of the run-sheet sections and the site's S12-0 line | ❌ | ⬜ pending |
| 12-13-02 | 13 | 8 | VEC-03, VEC-04, VEC-06 | T-12-62, T-12-63, T-12-65 | owner-started writes; CONCURRENTLY only from psql | record check (owner steps) | grep of the owner, write-run and verdict lines | ❌ | ⬜ pending |
| 12-13-03 | 13 | 8 | VEC-07 | T-12-64, T-12-66, T-12-67 | switch and drop only on the site's verdict; step 2 deferred | record check (owner decision) | grep of the decision and deferred lines | ❌ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Each test file below is created red by the first task of its plan (the RED commit fails on an assertion, not an import error); no separate Wave 0 plan is needed because every plan's tracer task writes its own scaffold.

- [ ] `tests/rag-db/halfvec-store.test.mts` (12-02 task 1). Its first assertion is the harness check: `SELECT extversion FROM pg_extension WHERE extname = 'vector'` at least 0.7.0 (halfvec), recorded whether at least 0.8.0 (iterative scans), and whether the HNSW `halfvec_cosine_ops` index is used; if not, `12-GATES.md` "known in advance (3)" applies.
- [ ] `tests/rag-db/halfvec-search.test.mts`, `tests/rag-db/halfvec-off-equals-today.test.mts` (12-04)
- [ ] `tests/rag-db/halfvec-legacy-rpcs.test.mts` (12-05)
- [ ] `tests/rag-db/halfvec-convert.test.mts`, `tests/rag-db/halfvec-convert-cli.test.mts` (12-06)
- [ ] `tests/ui/config-phase12-switches.test.ts`, `tests/rag/v2/config-hash-phase12.test.ts` (12-03)
- [ ] `tests/rag/halfvec/readiness.test.ts`, `tests/rag/backend/dense-storage.test.ts`, `tests/rag-e2e/halfvec-v2-retrieval.test.mts` (12-07)
- [ ] `tests/rag/backend/legacy-dense-storage.test.ts`, `tests/rag-e2e/halfvec-legacy-retrieval.test.mts` (12-08)
- [ ] `tests/rag-db/dense-leg-run.test.mts`, `eval/tests/test_dense_compare.py`, `tests/eval-phase12-run-configs.test.ts` (12-09)
- [ ] `tests/rag-db/halfvec-two-tenant.test.mts`, `tests/rag-db/halfvec-reach.test.mts`, `tests/rag-db/halfvec-rollback.test.mts` (12-10)
- [x] `12-GATES.md` registered before any run (this planning run)

No framework install: the PGlite harness, vitest and the uv projects already exist.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Per-site free read | VEC-01 | needs Management API access to a hosted project | `12-RUNSHEET-MEASURE.md`, read-only; recorded in `12-MEASUREMENT.md` (12-01, 12-13 task 1) |
| Migration apply, conversion, index rebuild on a site | VEC-03, VEC-04 | writes to a hosted database need the owner (`.claude/rules/supabase-access.md`); CONCURRENTLY needs psql | `12-RUNSHEET-LIVE.md` S12-1, W12-1, S12-2 (12-13 task 2) |
| Site golden-set reading | VEC-06 | the service-role key and the private golden set stay on the owner's machine; the eval-route arm needs a deployment value | `12-RUNSHEET-LIVE.md` S12-3; verdict by `rag_eval.dense_compare` (12-13 task 2) |
| Site switch and float4 index drop | VEC-07 | deployment value and DDL on a live site are owner decisions | `12-RUNSHEET-LIVE.md` S12-4, S12-5 (12-13 task 3) |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [ ] Feedback latency within one PGlite file run per task (to be confirmed at execution)
- [ ] `nyquist_compliant: true` set in frontmatter (set by validate-phase after execution)

**Approval:** pending
