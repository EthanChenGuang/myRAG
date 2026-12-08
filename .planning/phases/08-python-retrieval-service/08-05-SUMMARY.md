---
phase: 08-python-retrieval-service
plan: 05
subsystem: eval-comparison
tags: [python, eval, phase-compare, parity, latency, pydantic]

requires:
  - phase: 08
    provides: "08-01 python_runtime trace stage marker and the TS/Python stage-1 hybrid arm"
provides:
  - "check kind equal_retrieval (EqualRetrievalSpec: reference, ignore_stages, require_stages, min_items), equal_retrieval_check, EQUAL_RETRIEVAL_EXCLUDED_FIELDS"
  - "LatencyBudgetSpec.allow_extra_stages and LatencyBudgetSpec.budgets_report_only"
  - "\"--python-retrieval\" in HarnessFlag"
  - "eval/config/phase8-stage1-comparison.json (runs v2-all-off, python-dense)"
affects: [08-06, 08-11, stage-3, stage-4]

actuals:
  tokens: 8828
  tasks: 2
  commits: 2
plan_head_before: 10a813b725de5ed31c0a0c88c2dcd9f29190673f
plan_head_after: ec2c6924

tech-stack:
  added: []
  patterns:
    - "Exact trace equality: model_dump(mode=json) minus one named exclusion map, compared with ==; no tolerance"
    - "Proof of the serving runtime: a required stage must be ok on every arm trace and absent from every reference trace"

key-files:
  created:
    - eval/config/phase8-stage1-comparison.json
  modified:
    - eval/src/rag_eval/phase_compare.py
    - eval/tests/test_phase_compare.py

key-decisions:
  - "EQUAL_RETRIEVAL_EXCLUDED_FIELDS = stage_latency_ms, ttft_ms, pre_generation_ms, speculative (all wall-clock timing). RagTrace has no trace or request id and no timestamp, so nothing else is excluded; config_hash, effective_config and every score field are compared"
  - "EqualRetrievalSpec rejects a require_stages entry that is not also in ignore_stages: the reference never carries the stage, so the equality could otherwise never pass"
  - "equal_retrieval compares the trace only; the scored item results stay with equal_runs, which the stage-1 spec runs next to it"

requirements-completed: [PYR-01]

duration: 40min
completed: 2026-12-02
status: complete
---

# Phase 8 Plan 05: Exact Retrieval Equality Check and Stage-1 Spec Summary

**`rag_eval.phase_compare` gains `equal_retrieval`, an exact item-by-item check on the whole `RagTrace` (scores included, no tolerance). It cannot pass vacuously: a missing trace fails, so does a count below `min_items`, and `require_stages` proves which runtime served each arm. The latency check gains `allow_extra_stages` and `budgets_report_only`, `HarnessFlag` gains `--python-retrieval`, and the committed stage-1 spec selects the Python arm by harness flag only.**

## Performance

- **Duration:** about 40 min (including the 16 min full eval suite)
- **Started:** 2026-12-02T16:58Z
- **Completed:** 2026-12-02T17:38Z
- **Tasks:** 2 of 2
- **Files modified:** 3 (1 created, 2 edited)

## Accomplishments
- `HarnessFlag = Literal["--citations", "--groundedness", "--python-retrieval"]`. The closed literal still rejects any other flag, and `_spawn_harness` appends the flag at the end of the `npx tsx` argv, as before.
- `EqualRetrievalSpec` is registered at the same four points as `EqualRunsSpec`: `ITEM_RUN_SPECS`, `AnyCheckSpec`, the reference rule in `SwitchComparisonSpec._references` (an earlier item run of the same fixture mode) and the dispatch chain in `run_switch_comparison`.
- `equal_retrieval_check` steps:
  1. The `EQUAL_DATA_FIELDS` precheck runs first and returns before any item is compared.
  2. Repeated traces and item-set differences fail.
  3. Per item, it compares `trace.model_dump(mode="json")` with the excluded fields removed and the `ignore_stages` keys dropped from `stage_status` and `stage_counts`, using `==`.
  4. A missing trace on either side, or on both, fails.
  5. Fewer than `min_items` compared items fails.
  6. Every `require_stages` stage must be `ok` on every trace of this run, and no reference trace may carry it in `stage_status`, `stage_counts` or `stage_latency_ms`.
  - Detail text: `first differing item <id>: <top-level fields>`.
  - Measures: `items_compared`, `items_differing`, `items_missing_trace`, `items_without_required_stage`, plus `reference_items_with_required_stage`.
- `latency_budget_check` changes:
  - A stage listed in `allow_extra_stages` is not failed when it is present only in this run. It stays in the measures. A stage present only in the reference still fails.
  - With `budgets_report_only`, absolute-budget overages go to `detail` under the `report only:` prefix and do not fail the check.
  - Still failing in both cases: a missing `retrieval_total`, a missing profile, and the `against` noise-band rule.

## EQUAL_RETRIEVAL_EXCLUDED_FIELDS (chosen after reading every `RagTrace` field)

| Field | Reason |
|-------|--------|
| `stage_latency_ms` | per-stage wall-clock time; reported by `latency_budget`, never equal across runs |
| `ttft_ms` | wall-clock time to the first answer token |
| `pre_generation_ms` | wall-clock time before generation starts |
| `speculative` | speculative retrieval timing block (`started_ms`, `overlap_ms` are wall-clock offsets); absent while the query layer is off |

`RagTrace` has no trace or request identifier and no timestamp, so the map has no other entries. A test asserts the map is a subset of `RagTrace.model_fields` and contains none of the compared retrieval fields.

## Task Commits

1. **Task 1: The flag, the exact retrieval check and the latency options** - `385d16d8` (feat)
2. **Task 2: The stage-1 comparison spec** - `ec2c6924` (feat)

## Verification results (exact counts)

| Command | Result |
|---------|--------|
| `uv run --directory eval pytest -q tests/test_phase_compare.py tests/test_latency_report.py tests/test_report_runner.py` | 202 passed |
| `uv run --directory eval pytest -q` (full eval suite) | 3298 passed, 0 failed, 1 warning (third-party deprecation), 948.75 s |
| `jq -e '.phase == "08" and (.runs \| length) == 2 and .runs[1].harness_flags == ["--python-retrieval"] and (.runs[1] \| has("switches") \| not)' eval/config/phase8-stage1-comparison.json` | `true` |
| `jq -r '.runs[1].checks[].kind' …` | `equal_runs`, `equal_retrieval`, `latency_budget` |

Acceptance greps on `phase_compare.py`: `"--python-retrieval"` 1, `equal_retrieval` 7, `allow_extra_stages` 5, `budgets_report_only` 3. RED was observed before each implementation: an import error for Task 1, and for Task 2 a failing committed-spec test because the file was missing. No pre-existing test or expectation was edited. The only change to existing test lines is the added names in the import block.

The fixture golden set used by the prechunked baseline has 571 items, so the `min_items` floor of 50 sits far below it.

## Files Created/Modified
- `eval/src/rag_eval/phase_compare.py`: the flag, `EqualRetrievalSpec`, `EQUAL_RETRIEVAL_EXCLUDED_FIELDS`, `equal_retrieval_check`, the two latency options and the registration points.
- `eval/tests/test_phase_compare.py`: 17 new test functions. Fifteen cover Task 1's behaviour lines (the reference-rule test is parametrized over 3 cases); the other two are the committed-spec test and an end-to-end dispatch test of the stage-1 spec with fake runners.
- `eval/config/phase8-stage1-comparison.json`: schema 2, phase `08`, baselines copied from `phase6-comparison.json`, and two runs:
  - `v2-all-off`: one `latency_budget` check (`chat`, report-only).
  - `python-dense`: `--python-retrieval` and three checks: `equal_runs`; `equal_retrieval` with `python_runtime` both ignored and required and `min_items` 50; and `latency_budget` against `v2-all-off` with `allow_extra_stages` and report-only budgets.
  - It has no `switches`, `summary`, `verdicts` or `commands` block.

## Decisions Made
- See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Correctness] `require_stages` must be a subset of `ignore_stages`**
- **Found during:** Task 1
- **Issue:** A required stage is absent from every reference trace by definition. If it were not also ignored, the `stage_status` comparison could never pass. A spec mistake would then look like a parity failure.
- **Fix:** `EqualRetrievalSpec` raises a validation error that names the stage. A test covers it, together with a `min_items` of 0 being rejected.
- **Files modified:** `eval/src/rag_eval/phase_compare.py`, `eval/tests/test_phase_compare.py`
- **Commit:** `385d16d8`

**2. [Rule 2 - Test coverage] Dispatch test for the stage-1 spec**
- **Found during:** Task 2
- **Issue:** The per-behaviour tests call `equal_retrieval_check` directly, so nothing covered the dispatch chain registration.
- **Fix:** A test runs the committed spec through `run_switch_comparison` with fake runners (floor lowered to the 8 fake items). It passes with the Python-marked arm and fails when the arm's traces were served by TS. The test also checks the harness flags each run received.
- **Commit:** `ec2c6924`

**3. [Process] Commit count under parallel execution**
- Four executors commit on the same branch, so `git rev-list --count 10a813b7..HEAD` (6 at SUMMARY time) includes other plans' commits. This plan's own commits were measured by path: `git rev-list --count 10a813b7..HEAD -- eval/src/rag_eval/phase_compare.py eval/tests/test_phase_compare.py eval/config/phase8-stage1-comparison.json` = 2. `plan_head_after` is this plan's last task commit.

---

**Total deviations:** 2 auto-fixed (Rule 2), 1 process note.
**Impact on plan:** None on scope; all changes are inside the plan's three files.

## Issues Encountered
None.

## Known Stubs
None.

## Threat Flags
None. T-08-12 is mitigated: the check fails on a missing trace on either side, enforces `min_items`, and proves the serving runtime on both sides. T-08-13 is mitigated: `HarnessFlag` stays a closed literal, and the new spec has no `switches`.

## Open items for later plans
- Plan 08-06 runs the spec for real; that run gives the exact `items_compared` count and the per-stage latency of both arms.
- The ingest pair can be added to the spec later without a tool change.

## Self-Check: PASSED
- `eval/config/phase8-stage1-comparison.json` is present; commits `385d16d8` and `ec2c6924` are ancestors of HEAD.
