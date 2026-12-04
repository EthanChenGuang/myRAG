---
phase: 06-query-layer-llamaindex-langchain
plan: 51
subsystem: testing
tags: [eval-harness, query-layer, latency, timeouts, pre-registration]
gap_closure: true

requires:
  - phase: 06-query-layer-llamaindex-langchain
    provides: "06-48 eval/harness/query-llm-stats.mts (statistics file, percentileNearestRank, parseQueryLlmCalls, QueryLlmStatsSchema)"
provides:
  - "eval/harness/query-timeout-rule.mts: QUERY_TIMEOUT_RULE, proposeQueryTimeouts, decideQueryTimeouts, transformTimeoutMs, completionShare, pairShare, checkBudgetsUnmoved, canonicalJson, LatencyBudgetsFragmentSchema, QueryTimeoutProposalSchema, QueryTimeoutDecisionSchema, runQueryTimeoutRule (subcommands propose, decide)"
  - "Proposal file (tool query-timeout-rule, schema_version 1) and decision file with the fixed apply block read by plans 06-53 and 06-56"
  - "eval/decisions/06-query-timeouts-prereg.md: the registered rule, options, sample plan and tool hashes"
affects: [06-52, 06-53, 06-55, 06-56]

actuals:
  tokens: 16300
  tasks: 2
  commits: 3  # measured before the SUMMARY commit; the SUMMARY commit adds one
plan_head_before: cba03d3fed11840f5f0e273a3667f1c85e5df54e
plan_head_after: 6f6e0e64b1e0029e27caf8bae94140f3096be8d8

tech-stack:
  added: []
  patterns:
    - "A pre-registered decision rule as tested code: frozen parameters, pure propose/decide functions, outputs checked by strict zod/v3 schemas, registration naming the tool's sha256"
    - "decide re-derives every number from the proposal's measured p50/p95 and refuses hand-edited or non-canonical proposals"

key-files:
  created:
    - eval/harness/query-timeout-rule.mts
    - tests/rag/query/query-timeout-rule.test.ts
    - eval/decisions/06-query-timeouts-prereg.md
  modified: []

key-decisions:
  - "propose also reads the per-call record (--calls): R6 shares and the follow-up pair share need individual calls, which the statistics file does not hold. The calls file's sha256 must equal the statistics file's inputs.calls_sha256, and n, ok, p50 and p95 of every transform are recomputed with percentileNearestRank and must match"
  - "proposeQueryTimeouts takes ({ stats, stats_sha256, calls }, model) so the function stays pure and still records the statistics file hash"
  - "The statistics file must be made with --drop-first 3 (the rule's warm-up drop); another value is invalid input (exit 2)"
  - "Effective limit (R6): condense = its timeout; a group transform = min(timeout, group cap, budget - 150), a first-turn question with no condense before the group"
  - "Pair share (R6): both calls ok, condense within its limit, translate within its own timeout and the group cap (the runtime aborts it there), sum within budget - 150; denominator is the cross product of sent calls"
  - "budgets_moved checks the two committed values (2000, 1200) for chat and embed"
  - "Region: a transform whose records (warm-up included) or whose statistics file carry a region other than dub1 is measurement_insufficient with that transform's name; the check runs per transform in the order condense, translate, decompose, expand"
  - "share_within_ceiling is null unless the ceiling binds for that transform"

requirements-completed: [QRY-05]

coverage:
  - id: D1
    description: "R1 to R6 pinned number by number, worked example as one test"
    requirement: QRY-05
    verification:
      - kind: unit
        ref: "tests/rag/query/query-timeout-rule.test.ts#R1 per-transform timeout, R2 R3 worked example, R4 fit, R5, R6"
        status: pass
    human_judgment: false
  - id: D2
    description: "Input requirements (exit 3), budgets_moved (exit 2), decide refusals, fixed-word outputs, no voice key, determinism"
    requirement: QRY-05
    verification:
      - kind: unit
        ref: "tests/rag/query/query-timeout-rule.test.ts#input requirements, budgets_moved, decide, outputs"
        status: pass
    human_judgment: false
  - id: D3
    description: "Registration file with the rule, options, sample plan and both tool hashes"
    requirement: QRY-05
    verification:
      - kind: manual
        ref: "Task 2 verify (grep of option names and sha256 values; no measurement, proposal or decision file); push is the orchestrator's"
        status: pass
    human_judgment: false

duration: 45min
completed: 2026-12-02
status: complete
---

# Phase 06 Plan 51: Query timeout rule, registered before any dub1 number Summary

**`eval/harness/query-timeout-rule.mts` turns a dub1 statistics file plus its call record into a proposal (R1 timeouts `min(2500, max(floor, up50(1.10 * p95)))` in integer arithmetic, R2 group cap, the three options `keep_2000` / `one_step` / `two_step` with latency-budgets numbers and completion shares, `fit` and `selected`), and a proposal plus an option into the decision file plans 06-53 and 06-56 apply. `eval/decisions/06-query-timeouts-prereg.md` registers the rule, the sample plan and both tool hashes.**

## Performance

- **Duration:** about 45 min
- **Tasks:** 2 of 2
- **Files:** 3 created, 0 modified

## Accomplishments

- `QUERY_TIMEOUT_RULE` (frozen, version 1): margin 1.1, rounding 50 ms, ceiling 2500 ms, floors 600/600/800/700 ms, semantic cache 150 ms, allowance 800 ms, today's budget 1200 ms and pre-generation p95 2000 ms, minimum 200 `ok` calls, maximum failed share 0.05, warm-up drop 3, region `dub1`, HyDE 900 ms, language-share read cap 600 ms.
- `proposeQueryTimeouts`: input requirements (exit 3 `measurement_insufficient <transform> <missing|region|too_few_ok|failed_share>`), consistency of statistics and calls, R1 to R6, proposal validated by `QueryTimeoutProposalSchema`.
- `decideQueryTimeouts`: checks the rule parameters, re-derives every number, refuses `--selected-by rule` for an option the proposal did not select (`not_selected_by_rule`), writes `apply` with the fixed keys; `proposal_sha256` is the sha256 of the canonical proposal bytes, and the CLI refuses a proposal file whose bytes are not the tool's canonical output.
- CLI `propose` / `decide`; exit 0 written, 2 invalid input, arguments, `budgets_moved` or a refused decision, 3 `measurement_insufficient`; nothing written unless 0. Console lines carry numbers, option and transform names only.
- Registration with sections 1 to 8 of the plan; the worked example is marked as an illustration on container values.

## Task Commits

1. **Task 1 RED:** `746dd137` test(06-51): failing tests for the query timeout rule (A-12)
2. **Task 1 GREEN:** `825004c4` feat(06-51): query timeout rule as code, propose and decide (A-12)
3. **Task 2:** `6f6e0e64` docs(06-51): pre-register the query timeout and budget rule (A-12) — **registration commit**

Plus the SUMMARY commit (docs).

Registration file hashes (at `6f6e0e64`): `eval/harness/query-timeout-rule.mts` `8d959daa8b3c9b0f2e659626f290f8817861cf73098fe20e0f483085dacc6e3d`; `eval/harness/query-llm-stats.mts` `c5226a0109b81983f2cf9fa1958b487e84d7af25c66fe3514c2c541ab5cc3656`.

## TDD Gate Compliance

- RED `746dd137`: the test file plus a stub module exporting the final signatures with placeholder values; `npx vitest run tests/rag/query/query-timeout-rule.test.ts` gave 26 failed of 26, every one an `AssertionError` (for example `expected { ms: +0, ceiling_bound: false } to deeply equal { ms: 1950, ceiling_bound: false }`, `expected -1 to be 3`); no module-not-found, no TypeError.
- GREEN `825004c4`: 26 passed of 26. No refactor commit.

## Verification (offline, synthetic records only; no network call, no measurement)

| Command | Result |
|---------|--------|
| `npx vitest run tests/rag/query/query-timeout-rule.test.ts tests/rag/query/query-llm-stats.test.ts tests/rag/query/deadline.test.ts` | 3 files, 53 passed, 0 failed |
| `npm run typecheck:new` | no Phase 1 type errors |
| `npx tsc --noEmit -p tsconfig.json` | 0 errors (base 0) |
| `npx eslint eval/harness/query-timeout-rule.mts tests/rag/query/query-timeout-rule.test.ts` | clean |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3029 files, no violations |
| `node scripts/ci/check-zod-isolation.mjs` | exit 0 |
| `node scripts/ci/check-language-literals.mjs` | ok, 1656 files |
| `git diff --stat cba03d3f -- eval/config src/lib rag-sidecar` | empty |
| Task 2 verify (option names, both sha256 values, no measurement / proposal / decision file) | ok |
| CLI smoke under `npx tsx` on 812 synthetic records (stats tool, then propose, decide rule, decide owner) | 0, 0, 2 (`not_selected_by_rule`), 0; worked-example numbers printed |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `propose` needs the call record, not only the statistics file**
- **Found during:** Task 1
- **Issue:** R6 (per-option completion shares at limits only known after R1, and the condense-then-translate cross product) needs individual call durations; the 06-48 statistics file holds only percentiles and `share_within` at limits chosen when it was made.
- **Fix:** `propose` takes `--calls <file>` beside `--stats`; the calls file's sha256 must equal `inputs.calls_sha256` of the statistics file, and `n`, `ok`, p50 and p95 of each transform are recomputed with `percentileNearestRank` and must match (else exit 2). `proposeQueryTimeouts(statistics, model)` keeps two arguments, with `statistics = { stats, stats_sha256, calls }`. The registration names `--calls`.
- **Files modified:** eval/harness/query-timeout-rule.mts, tests/rag/query/query-timeout-rule.test.ts, eval/decisions/06-query-timeouts-prereg.md
- **Commit:** 825004c4, 6f6e0e64

**2. [Rule 2 - Critical] `decide` refuses hand-edited proposals**
- **Found during:** Task 1 (T-06-127)
- **Issue:** a proposal edited by hand after `propose` would flow into the decision file.
- **Fix:** `decide` checks the rule parameters, re-derives every number from the proposal's measured p50 and p95, and the CLI refuses a file whose bytes are not the tool's canonical output (exit 2).
- **Commit:** 825004c4

### Not done here (orchestrator's step)

- **Push of the registration commit:** the plan's Task 2 says "commit and push"; the orchestrator's instructions for this run forbid the executor to push and say the orchestrator pushes the registration commit after merge. The Task 2 verify clause `git log origin/<branch> -- <file>` therefore cannot pass in this worktree yet; every other clause passed.

### Pre-existing state

- The plan's verify clause `git diff --exit-code "$(git merge-base HEAD origin/main)" -- src eval/config rag-sidecar` exits 1 on this branch because of changes made before this plan by 06-47 and 06-49 (`src/lib/rag/query/post-checks.ts`, `src/lib/rag/query/run-layer.ts` and three more files, `git diff --stat d89464e4 cba03d3f -- src eval/config rag-sidecar`: 5 files, 140 insertions, 16 deletions). This plan's own diff on those paths (`git diff --stat cba03d3f -- eval/config src/lib rag-sidecar`) is empty.

## Known Stubs

None.

## Threat Flags

None. The tool reads local files and writes one local file; no endpoint, auth path or schema change. T-06-127 and T-06-128 are mitigated as planned (rule as code with tests, tool hashes in the registration, `decide --selected-by rule` refusal, 2500 ms ceiling, selection only when nothing exceeds 1200 ms, voice outside the rule).

## Self-Check: PASSED

- FOUND: eval/harness/query-timeout-rule.mts
- FOUND: tests/rag/query/query-timeout-rule.test.ts
- FOUND: eval/decisions/06-query-timeouts-prereg.md
- FOUND: 746dd137, 825004c4, 6f6e0e64 (ancestors of HEAD)
