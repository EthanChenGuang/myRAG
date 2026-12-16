---
phase: 12-halfvec-vector-storage
plan: 11
subsystem: rag-eval
status: complete
branch: exec/12-08
base: b377281a904c633371b8918de34a548b96e82691 (exec/12-08 tip after plan 12-10)
requirements: [VEC-02, VEC-06]
tags: [halfvec, eval, proof-record, fixture, gates]
requires: ["12-09 (dense-leg tool, dense_compare, run configs, comparison spec)", "12-10 (G12-X tests)"]
provides:
  - "eval/reports/phase-12/proof.md: one line per rule of G12-OFF, G12-FIX, G12-X; R12-LAT fixture; verdict; shipped default"
  - "eval/reports/phase-12/comparison.json (+ .md): phase_compare report of eval/config/phase12-comparison.json, both fixture modes"
  - "eval/reports/phase-12/dense-leg-fixture.json (+ .md): dense_compare report of the fixture dense-leg reading"
  - "12-GATES.md dated amendment of N12-10 (2026-12-12): exact-arm cutoff 100,000"
affects: ["12-12 (docs may cite the proof record)", "12-13 (owner site readings S12-x)"]
tech-stack:
  added: []
  patterns: ["proof record lines '<rule id>: PASS (<evidence>)' read from committed reports and named tests"]
key-files:
  created:
    - eval/reports/phase-12/proof.md
    - eval/reports/phase-12/comparison.json
    - eval/reports/phase-12/comparison.md
    - eval/reports/phase-12/dense-leg-fixture.json
    - eval/reports/phase-12/dense-leg-fixture.md
  modified:
    - .planning/proposed/v6.0-domain-sites/phases/12-halfvec-vector-storage/12-GATES.md
decisions:
  - "N12-10 amended before any reading: p_exact_scan_cutoff 100,000 (the SQL bound of hybrid_search_chunks, 1048 and 1043), not 1,000,000; nothing else moved and the exact path stays asserted by the tool (exact_not_taken)."
  - "G12-FIX-5 is read from tests/rag-db/halfvec-search.test.mts: the spec's v2-halfvec-on runs have RAG_LEXICAL_SEARCH=false (v2-all-off base), so their traces carry no lexical candidate."
  - "The verdict is fixture: wiring proven: every gating line reads PASS; G12-FIX-6 reads reported."
metrics:
  duration: ~65 min
  completed: 2026-12-12
  tasks: 3
  files: 6
actuals:
  tokens: 29800
  tasks: 3
  commits: 4
plan_head_before: b377281a904c633371b8918de34a548b96e82691
plan_head_after: 217b72be1ef38806496dbfba888f26c0b80ebd8c
---

# Phase 12 Plan 11: fixture proof record Summary

Every fixture-readable rule of `12-GATES.md` passed on the complete tree (plans 12-02 to 12-10), and nothing was tuned. The registered numbers were checked against committed reports: max abs(Δcos) is 0.000130 against a bound of 0.002; no gated slice moved beyond the noise band in either fixture mode; no refusal decision changed.

**Verdict line:** `fixture: wiring proven`
**Shipped default:** `shipped default: float4 (unchanged)`

No line reads FAIL. Cost: $0. Nothing reached a hosted project, no paid call was made, nothing was deployed and no migration was applied anywhere.

## First step: amendment of 12-GATES.md (commit 7674d4ec, before any run)

**The claim, checked:**
- `supabase/migrations/1048_halfvec_search.sql` line 205 refuses `p_exact_scan_cutoff NOT BETWEEN 0 AND 100000` with `hybrid_search_chunks: limit out of range`, SQLSTATE 22023. 1043 line 195 has the same bound.
- `eval/harness/dense-leg-run.mts` sends `EXACT_SCAN_CUTOFF = 100000` (line 34).
- The tool throws `exact_not_taken` when an exact arm reports a mode other than `exact` (line 235).

**What changed:**
- The N12-10 row and the `F-EXACT` definition now read 100,000. The N12-10 row also names the `exact_not_taken` stop.
- A dated entry (2026-12-12) was added under "What was registered when". It records:
  - **State:** no phase-12 result existed. There was nothing under `eval/reports/phase-12/`, no proof record, no live record, and no rule had been read. The only earlier runs were plan 12-09's development runs of its own tool, in git-ignored directories and not read by any rule.
  - **Reason:** the SQL bound.
  - **What moved:** the cutoff value only.
  - **What did not move:** every rule, threshold, number, arm, metric, seed, run configuration and verdict word. The exact path is still asserted on every item.

## Per-rule statuses (eval/reports/phase-12/proof.md)

| Rule | Status | Rests on |
| --- | --- | --- |
| G12-OFF-1 | PASS | both smoke tiers `paired.all_zero: true`; `comparison.json` `off1` (v2-halfvec-default = v2-halfvec-off in both modes) |
| G12-OFF-2 | PASS | defaults-equal phase9/54/53: 47/47 |
| G12-OFF-3 | PASS | halfvec-off-equals-today + halfvec-legacy-rpcs: 33/33, both modes |
| G12-OFF-4 | PASS | halfvec-store "off equals today"; phase32-all-off 14/14 |
| G12-OFF-5 | PASS | check-config (312), check-settings-classification (260), vitest phase-12 hash/parity-args/UI 42/42; no phase-12 commit touches `scripts/config-ui/` |
| G12-OFF-6 | PASS | publish-hot-flip, bm25-filter-parity; `statement_timeout=15s` proconfig (halfvec-search, halfvec-legacy-rpcs) |
| G12-FIX-1 | PASS | halfvec-store cast identity; halfvec-convert check; tool copy check 683/683, 0 missing, 0 orphans, 0 mismatches, index valid |
| G12-FIX-2 | PASS | `dense-leg-fixture.json`: max abs Δcos 0.000130 over 28,476 pairs (p50 0.000006, p99 0.000043) |
| G12-FIX-3 | PASS | traces: halfvec-on and v2-halfvec-on 571/571 and 719/719 `dense_storage_halfvec`, 0 unavailable; not-ready 571/571 and 719/719 `dense_storage_unavailable`; `comparison.json` `fix3` (equal_runs, 0 items differ) |
| G12-FIX-4 | PASS | `comparison.json` `fix4`: four gate checks, 0 noise-band violations |
| G12-FIX-5 | PASS | `tests/rag-db/halfvec-search.test.mts`, lexical similarity from the copy within 0.002, both modes (run traces have no lexical leg) |
| G12-FIX-6 | reported | overlap@10/@50 vs F-EXACT: F-ANN 0.9982/0.9845, H-ANN 0.9904/0.9829, H-EXACT 0.9921/0.9974 |
| G12-X-1 | PASS | halfvec-two-tenant, both modes |
| G12-X-2 | PASS | access-canary-matrix 190/190 (Phase 12 block both modes); access-catalog-sentinel |
| G12-X-3 | PASS | purge-store-coverage; halfvec-store inventory and lineage-purge tests |
| G12-X-4 | PASS | halfvec-reach (lists, single-tenant, multi-tenant) |
| G12-X-5 | PASS | halfvec-rollback (disable lever, both pipelines; removal-report refusals in both modes) |

**R12-LAT fixture: reported.**
- Dense-leg call time, p50/p95 in ms:
  - F-ANN 11.737/18.225
  - H-ANN 16.859/24.584
  - F-EXACT 14.310/21.617
  - H-EXACT 20.903/29.724
- Eval-route `search` stage, p50/p95 in ms, against a chat budget of 400 ms:
  - prechunked: halfvec-off 9/11, halfvec-on 17/21, v2-halfvec-off 15/21, v2-halfvec-on 20/24
  - ingest: halfvec-off-ingest 12/17, halfvec-on-ingest 24/28, v2-halfvec-off-ingest 22/31, v2-halfvec-on-ingest 30/36

These are PGlite numbers and say nothing about a site.

**G12-FIX-4 changed items (report only).** No pair changed a refusal decision.

| Pair | Candidates changed | Candidate set changed | Order only |
| --- | --- | --- | --- |
| legacy, prechunked | 20 of 571 | 9 | 11 |
| legacy, ingest | 45 of 719 | 11 | 34 |
| v2, prechunked | 75 of 571 | 19 | 56 |
| v2, ingest | 98 of 719 | 46 | 52 |

The ids are listed in the proof record.

## Commands run (foreground; the comparison spec in the background, waited on)

1. `npm run test-rag -- --fixture-mode prechunked`, then `--fixture-mode ingest`, with `RAG_DENSE_STORAGE` unset.
2. `node --import tsx --test`, in shards:
   - the three defaults-equal tests;
   - halfvec-off-equals-today, halfvec-legacy-rpcs;
   - halfvec-store, publish-hot-flip, bm25-filter-parity, phase32-all-off;
   - halfvec-search, halfvec-convert.
3. `node scripts/check-config.mjs`; `node scripts/ci/check-settings-classification.mjs`; `npx vitest run tests/rag/v2/config-hash-phase12.test.ts tests/rag/v2/python-parity-args.test.ts tests/ui/config-phase12-switches.test.ts`.
4. `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase12-comparison.json --out eval/reports/phase-12`: exit 0, PASS, 12 runs, about 41 min.
5. `RAG_DENSE_STORAGE=halfvec node --import tsx eval/harness/dense-leg-run.mts --fixture --golden eval/fixtures/golden.jsonl --tenant s:default --out eval/out/phase-12-dense-leg`: exit 0, 571 items, 232 s.
6. `uv run --directory eval python -m rag_eval.dense_compare --dense-leg-dir eval/out/phase-12-dense-leg --golden eval/fixtures/golden.jsonl --fixture --rule-results <scratch JSON: the 15 statuses read elsewhere, all PASS> --out eval/reports/phase-12 --allow-committed-out`: exit 0, `G12-FIX-2: PASS`, `G12-FIX-6: REPORT`, `fixture: wiring proven`.
7. `node --import tsx --test tests/rag-db/halfvec-two-tenant.test.mts tests/rag-db/access-canary-matrix.test.mts tests/rag-db/access-catalog-sentinel.test.mts tests/rag-db/purge-store-coverage.test.mts tests/rag-db/halfvec-reach.test.mts tests/rag-db/halfvec-rollback.test.mts`, in three shards.

## Gates

| Gate | Result |
| --- | --- |
| Smoke prechunked | exit 0, absolute gate PASS, gate PASS (9 skipped), `paired.all_zero: true` |
| Smoke ingest | exit 0, absolute gate PASS, gate PASS (10 skipped), `paired.all_zero: true` |
| defaults-equal phase9/54/53 | 47/47 |
| halfvec-off-equals-today + halfvec-legacy-rpcs | 33/33 |
| halfvec-store + publish-hot-flip + bm25-filter-parity | 70 tests, 69 pass, 1 skip (the single-tenant counterpart of a key move) |
| phase32-all-off | first attempt: 14 cancelled in the `before` hook (tiktoken cache missing, see Deviations); after the cache fill: 14/14 |
| halfvec-search + halfvec-convert | 57 tests, 56 pass, 1 skip (single-tenant has one tenant) |
| check-config / check-settings-classification | ok (312) / ok (260) |
| vitest config-hash-phase12, python-parity-args, config-phase12-switches | 42/42 |
| phase_compare phase12 spec | exit 0, PASS |
| dense-leg-run --fixture / dense_compare --fixture | exit 0 / exit 0 |
| G12-X tests | 42/42, 190/190, 28/28 |
| `uv run --directory eval pytest -q tests/test_dense_compare.py tests/test_phase_compare.py` | 196 passed |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npx tsc -p tsconfig.typecheck-new.json --noEmit` | 1 error: the known `tests/rag-e2e/halfvec-legacy-retrieval.test.mts(156,64)` (deferred-items.md; not touched) |
| Task verifies 1, 2, 3 | all exit 0; `grep -ciE "question\|chunk_text\|content\""` on `dense-leg-fixture.json` = 0; `grep -c ': FAIL ('` on proof.md = 0 |
| Report scan | comparison.json/.md and dense-leg-fixture.json/.md: 0 text hits, 0 tenant keys (tenant only as hash) |

## Deviations from Plan

1. **[Orchestrator instruction; amendment rule of 12-GATES.md line 8] 12-GATES.md was edited.**
   - The plan prohibits editing it. The orchestrator required the dated N12-10 amendment before any reading, under the file's own rule.
   - It was made as a separate commit (7674d4ec) before the first run of this plan. It moves the cutoff value only.
2. **[Rule 3 - Blocking, environment] tiktoken cache.**
   - `tests/rag-e2e/phase32-all-off.test.mts` stopped in its `before` hook: `cl100k_base` was not in the git-ignored `TIKTOKEN_CACHE_DIR`, and the harness never downloads it.
   - I ran the repo's own `python3 scripts/ci/fill-tiktoken-cache.py`. It makes one free download, checks the sha256 and writes into `.cache/tiktoken`, which is git-ignored. It installs no package and makes no paid call.
   - The test then passed 14/14 unchanged.
3. **[Rule 3] CLI paths.** As 12-09 found, `rag_eval` CLI paths resolve against the repository root. I used `eval/out/...` and `eval/reports/...`, not the plan's `../eval/...`.
4. **Report names and extra files.**
   - `dense_compare` writes `dense-compare.json`/`.md`. These were renamed to `dense-leg-fixture.json`/`.md`, the plan's name.
   - The markdown companions `comparison.md` and `dense-leg-fixture.md` are committed beside the JSON, following the phase 5.4 precedent.
   - The per-run `harness/` directories stay git-ignored (`eval/reports/**/harness/`).
5. **G12-FIX-5 source.** It is read from `tests/rag-db/halfvec-search.test.mts`, the plan's stated alternative. The spec's v2 runs have lexical search off, so their traces carry no lexical candidate. The proof line says which source it used.
6. **`--rule-results` input.**
   - It was a scratch JSON file outside the repository, holding the 15 statuses written in the proof record. The JSON report records only the rules that `dense_compare` computed and the verdict, not the supplied statuses; the proof record lists them.
   - `dense_compare` computes G12-FIX-2 itself, and a computed status overrides a supplied one.
7. **Precondition wording.** "Merged to `main`": plans 12-02 to 12-10 are on the integration branch `exec/12-08`, which the orchestrator named as the base. Same reading as 12-10's deviation 1.

## Left for 12-12 and the owner (12-13)

- **12-12 (docs):** the proof record is `eval/reports/phase-12/proof.md`, with verdict `fixture: wiring proven`. N12-10 now reads 100,000.
- **Owner, plan 12-13, per site. Not run here, by the $0 rule:**

  | Step | What it covers |
  | --- | --- |
  | S12-0 | read-only measurement |
  | S12-1 | migrations 1047 to 1050 and any trunk migration the site lacks |
  | W12-1 | enable, convert, check, ready |
  | S12-2 | copy index validity |
  | S12-3 | dense-leg reading with `--iterative-scan <site value>` and `--access-admin-all` where access groups are enforced, then two eval-route runs (float4, halfvec) and `dense_compare --site` |
  | S12-4 | the switch, after `site <slug>: halfvec equivalent` |
  | S12-5 | the float4 HNSW drop |

  The readings G12-SITE-0 to G12-SITE-5, R12-STORE, R12-CONV, R12-MEM and the site R12-LAT lines are all owner steps.
- **Note for site readings:** with the amended N12-10, a tenant above 100,000 vectors cannot be read by the exact arms. The tool refuses it with `exact_not_taken`, and it is never read as ANN.
- **Still open, unchanged:** the `typecheck:new` diagnostic in `tests/rag-e2e/halfvec-legacy-retrieval.test.mts(156,64)` (deferred-items.md).

## Known Stubs

None.

## Threat Flags

None. The plan added reports and a docs amendment only: no endpoint, grant or schema change. The committed reports hold metrics, counts, fixture item ids and hashes only (T-12-58).

## Self-Check: PASSED

- FOUND: eval/reports/phase-12/proof.md, comparison.json, comparison.md, dense-leg-fixture.json, dense-leg-fixture.md
- FOUND commits: 7674d4ec, b8b35e52, 7bafd507, 217b72be
