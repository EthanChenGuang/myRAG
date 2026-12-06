---
phase: 10-legal-domain-site
plan: 25
subsystem: phase-10 check helper
tags: [gates, amendment-2, owner-decision-48, check-helper]
requires: [10-24]
provides: [Amendment 2 in GATE_AMENDMENTS, reading "prompt arm: not run (no reviewer)", owner-started without price file for not-run steps]
affects: [10-13, 10-16]
key-files:
  modified:
    - .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/phase10_checks.py
    - .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/test_phase10_checks.py
requirements: [SITE-16, DOM-12]
completed: 2026-12-05
---

# Phase 10 Plan 25: check helper for gates Amendment 2 (owner decision 48 (b)) Summary

The helper now reads Amendment 2 only for OS-13-1, OS-16-1 and OS-16-2. It accepts `prompt arm: not run (no reviewer)` only beside README `decision 48: (b)`. `owner-started` reads `--prices`/`--usage` only for steps it finds started.

## Base

- `exec/10-06` at `c5aa33f4` (holds exec/10-24 and fix/10-24-type-tag) → branch `exec/10-25`.
- `plan/10-decision-48` at `32a30c55` (Amendment 2 gates commit `36ecae57`), merged with `--no-ff`: merge commit `2dd1041eee6dd16e0c83bb0c34b4f0244e982ab0`. The merge had no conflicts. Against its first parent, its 10-GATES.md diff carries Amendment 2 text only (the Amendment 2 bullet and paragraph, the G13-1 row and the paragraph under the G14 table).

## Hashes added to GATE_AMENDMENTS

| Commit | Steps |
|--------|-------|
| `36ecae57e7cd68e589f5098f9bd9f8708268134c` (gates Amendment 2) | OS-13-1, OS-16-1, OS-16-2 |
| `2dd1041eee6dd16e0c83bb0c34b4f0244e982ab0` (merge of plan/10-decision-48 into exec/10-25) | OS-13-1, OS-16-1, OS-16-2 |

The Amendment 1 entries are unchanged and still map to `OS-06-2`: 2c3be383, 0a7a03b3, 50966838, d0485a33 and 8e9ac856. `git log --full-history` of 10-GATES.md since 2c3be383 lists no other commit. The one other merge in that output, 4e8414d0, is not a descendant of 2c3be383, so it is outside the amendment range.

On the real history, `gates_commit('OS-06-2')` returns `d0485a33…`, and `gates_commit()` and `gates_commit('OS-06-1')` return `b4d3d73c…`. Test `ShippedGates` proves this. It also shows that synthetic preflights still pass for OS-06-1 (head `e2ca4dd3`, from golden.md) and for OS-06-2 (heads `325906e5` and `2ee12b15` on exec/10-06, which have Amendment 1 but not Amendment 2). An OS-16-1 preflight at a head without Amendment 2 fails.

## Commits

| Task | Commit | Kind |
|------|--------|------|
| 1 | `6057a927` | test (RED): per-amendment fixture (C0/C1/C2), shipped-table test replacing `test_amendment_names_only_os_06_2`, real-history `ShippedGates` |
| 1 | `207ffa41` | feat: Amendment 2 entries + one comment sentence |
| 2 | `6d5d7829` | test (RED): `NoReviewer` (decision 48 (b)/(a)/open/missing, start-line contradiction, B1 price file, decision 32 and cap regressions) |
| 2 | `5b669676` | test: fixture fix. `main()` chdirs to the top of `HERE`, so the CLI tests now run in a temporary git repository with `HERE` patched |
| 2 | `7654c03d` | feat: `no reviewer` added to NOT_RUN for OS-16-1/2; `reviewer_declined()`; lazy price/usage read in `cmd_owner_started` |

## Tests that failed before each change

- Run against the helper of plan 10-24 (`c5aa33f4`), these 6 failed on assertions: `ShippedGates.test_gates_commit_per_step`, `ShippedGates.test_os_06_preflights_still_pass`, `StepCaps.test_amendments_name_their_steps`, `NoReviewer.test_reading_counts_beside_decision_48_b`, `NoReviewer.test_reading_with_start_line_fails` and `NoReviewer.test_not_run_step_needs_no_price_file` (`missing file: …prices`).
- Run against the helper after task 1 (`207ffa41`), the 3 `NoReviewer` tests above failed on assertions.
- After both changes: 66 tests, OK (`python3 -I checks/test_phase10_checks.py -v`).

## Gates run

- `python3 -I .planning/.../checks/test_phase10_checks.py -v`: RED first (3 failures for task 1, then 3 for task 2), then green with 66 tests OK.
- I ran the verify lines of 10-13 and 10-16 on their decision-48 branches, using untracked synthetic records in `eval/reports/phase-10-live/` that I deleted afterwards. 10-13: `real-set.md` with `registered before run`, `G14: not met: no real set`, `review station: not started`, `legal scorecard: not built (no real set, G14)` and `after outcome: asked …`. 10-16: `prompt-arm.md` with `prompt arm: not run (no reviewer)`. Both ran against the real README (`decision 48: (b)`), after the branch was pushed.
  - 10-13 task 1 (line 127): ok. Task 2 (line 156, plan check B1, no `prices-10-13.md`): ok. On the 10-24 helper the same line failed with `missing file: …prices-10-13.md`. Task 3 (line 182): ok.
  - 10-16 tasks 1, 2 and 3 (lines 112, 146 and 181): ok (`decisions 48=b`, `pushed`, `owner-started OS-16-1 OS-16-2`, `stop-answers`).
- `phase10_checks.py --help` lists the commands.
- I did not run the TypeScript, vitest, rag-boundary or config gates. Nothing under `src/`, `scripts/`, `eval/`, `tests/` or `supabase/` changed, so none of them apply.

## Deviations

- The plan's verify form `python3 -I -m unittest test_phase10_checks` cannot import the test module, because `-I` drops the current directory from `sys.path`. That is true on the 10-24 helper as well. I used the script form the orchestrator named, `python3 -I checks/test_phase10_checks.py -v`, which runs the same tests.
- The first RED fixture for task 2 (`6d5d7829`) chdir'd to a temporary directory. The helper's `main()` changes back to the repository top, so the CLI calls in that fixture read the real README. I fixed it in `5b669676` before the feature commit and re-proved RED against both earlier helpers.

## Untouched

10-GATES.md, `configs/`, every plan and every record are unchanged; no file outside `checks/` changed apart from this SUMMARY. No model call, network call, database query or package was used, and no private file was read or written.

## Deferred

None.
