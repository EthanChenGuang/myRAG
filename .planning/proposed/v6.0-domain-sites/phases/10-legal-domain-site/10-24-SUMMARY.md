---
phase: 10-legal-domain-site
plan: 24
subsystem: phase-10 check helper
tags: [gates, amendment, golden-v1, machine-review]
requires: [Amendment 1 of 10-GATES.md (plan/10-machine-review 0e050bab)]
provides: [GATE_AMENDMENTS, gates_commit, pushed --step-head, golden-review/golden-freeze --machine-read, STEP_CAPS OS-06-2]
affects: [10-06 task 2 (step OS-06-2) and task 3 (freeze)]
key-files:
  modified:
    - .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/phase10_checks.py
  created:
    - .planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site/checks/test_phase10_checks.py
requirements: [SITE-08]
---

# Plan 10-24 summary: check helper for Amendment 1 (machine review of golden v1)

The Phase 10 check helper now reads Amendment 1 of `10-GATES.md`: step OS-06-2 must start from a checkout that holds it, every step that closed before it (OS-06-1, its run-head files and its saved preflight) is read against the gates as registered then (`b4d3d73c`), and `golden-review` / `golden-freeze` check the machine reader's file instead of `returned.csv`. `10-GATES.md`, `configs/` and every other file are untouched.

## Base

- `exec/10-24` created from `origin/exec/10-06` at `a6682860611ffab54951e98d11f22fdf0ff1f59b`.
- Merged `plan/10-machine-review` (FETCH_HEAD `0e050bab943595464f0691276b62a8a44a4a9377`, as required) with `--no-ff`: merge commit `8e9ac85633498bf858ee52c98936eaef5cbea644`, no conflict. The merge changes `10-GATES.md` against its first parent (13 lines, the Amendment 1 text) and equals its second parent there; its subject carries "Amendment 1". It is the only merge; no rebase, no force-push.

## GATE_AMENDMENTS

Every commit of `10-GATES.md` from the first "Amendment 1" commit to the newest (all subjects carry "Amendment 1"; no other commit of the file after the first), each mapped to `frozenset({'OS-06-2'})`:

| Commit | Subject |
|---|---|
| `2c3be383a5fe3c3cbf6003d78c9695257c305b70` | Amendment 1 to 10-GATES (first; rule V-12, owner decision 47) |
| `0a7a03b3f9abf372e139f2244c4393de80bb0c84` | Amendment 1, reader request / `--machine-read` name |
| `50966838a01a2fe5d089a68f28d0a7bbc9c53b09` | Amendment 1, plan check fixes |
| `d0485a331d4d04a9dcf2210be5fd6f2a33db8390` | Amendment 1, reader `claude-fable-5-2` |
| `8e9ac85633498bf858ee52c98936eaef5cbea644` | merge of `plan/10-machine-review` (Amendment 1) into `exec/10-24` |

On this branch: `gates_commit()` and `gates_commit('OS-06-1')` = `b4d3d73c4554a94526d927aaa7a81cadc18c604b` (the pre-amendment gates); `gates_commit('OS-06-2')` = `d0485a33…` (git's simplified history passes over the merge, which is TREESAME to it; listing the merge also covers `--full-history` readers).

## Commits

| Task | Commit | Kind |
|---|---|---|
| 1 | `ea761c8e` | RED: tests of gate amendments, `--step-head`, preflight, `STEP_CAPS` |
| 1 | `41dcb164` | GREEN: `GATE_AMENDMENTS`, `gates_commit`, `pushed --step-head`, `preflight_head` per step, `'OS-06-2': ['47']` |
| 2 | `da5a48f2` | RED: tests of `--machine-read` in `golden-review` and `golden-freeze`, reviewer-mode regression |
| 2 | `4b5cd640` | GREEN: `machine_reads`, `check_machine_review`, `one_mode`, machine branch of the freeze, `--record` on `golden-review` |

## Behaviour

- `pushed --run-head <file>`: read against `gates_commit()` (last non-amendment commit). New repeatable `pushed --step-head <step>=<file>`: read against `gates_commit(step)`; a malformed pair fails. The check that the registration commit is on the remote branch is unchanged.
- `preflight_head(dir, step)`: read against `gates_commit(step)`.
- `golden-review --machine-read <file> --record <record>`: fails on a round other than 1 or 2, two lines of one key in one round, a round-2 line over a round-1 verdict other than `unread` (also with no round-1 line), a draft key with no final verdict, a key outside the draft, a final verdict other than `ok`/`error`/`unread`, a model other than `claude-fable-5-2`, a record line (`machine-read items`, `machine errors`, `unread items`, `items approved by a reader: 0`, `G3-5 machine errors`) that differs from the recomputed value, or a draft that is not the recorded `draft file sha256`. Per-type rate: reads = final verdicts of the type (all three words, as `machine-read items` counts them), a type is named in `high (...)` (draft order) only with at least 10 reads and an `error` share above 0.10.
- `golden-freeze --machine-read`: runs the machine `golden-review` checks, then each frozen item needs final verdict `ok`, marker `m` and no `native_review` key; provenance, `review_status`, halves, hash split, the three hashes and `dev items` / `test items` are checked as before; "no item carries the reviewer's approval" and the `pt`/`n2`/`n3` reviewer rule apply to the reviewer mode only.
- Exactly one of `--returned` and `--machine-read` (both commands); `--returned` mode is unchanged (regression tests on a fixture).

## Tests that failed before each change

- Task 1 RED (`ea761c8e`): 9 of 12 failed on assertions (run head before amendment, step-head with/without amendment, step-head of OS-06-1, preflight of closed step, `gates_commit`, no-amendment equality, `STEP_CAPS`, `GATE_AMENDMENTS`); 3 passed on the old helper by coincidence of the fixture (amended preflight, run head after amendment, malformed step-head failing through argparse).
- Task 2 RED (`da5a48f2`): 26 of 35 new tests failed on assertions (every machine-read pass/fail case); the reviewer-mode regression and the "exactly one mode" tests passed on the old helper, as intended.
- After GREEN: 47 tests, `OK`.

## Gates run (foreground)

- `python3 -I test_phase10_checks.py -v` → `Ran 47 tests … OK`; `python3 -m unittest test_phase10_checks` (from `checks/`) → OK.
- 10-24 verify lines (with the deviation below): pass; `git status --porcelain -- 10-GATES.md configs eval src scripts tests` empty.
- `python3 -I phase10_checks.py golden-review --help`, `golden-freeze --help`, `pushed --help` list the new options.
- OS-06-1 against the pre-amendment gates (`b4d3d73c`), with run-head files rebuilt from the recorded head `e2ca4dd37dde149291293b9857f11564fbf9de29` (golden.md) in the scratchpad: `pushed --registered eval/reports/phase-10-live/prices-10-06.md --run-head run-head.txt --run-head run-head-spotcheck.txt` → `ok pushed`; a saved preflight `preflight OS-06-1 head=e2ca4dd3…` → `preflight_head` returns the head, no failure. The helper before this plan fails the same run-head (`started from a checkout without the registered gates`), which is the break this plan fixes. `--step-head OS-06-2=<e2ca4dd3>` → `FAIL pushed` (as required); `--step-head OS-06-2=<HEAD>` → `ok pushed`.
- 10-06 verify parts that need no private file: `decisions 7=a 12=approved` ok; `egress --record golden.md E-01 E-06` ok; `stop-answers --record golden.md` ok; `stop-answers --ended 10-06` fails (plan not ended, so the `||` branch is what runs). Not runnable here: every check reading `eval/golden/private/…` (draft, usage, spot check, machine-read file, frozen files) and `decisions 47=approved` (no line yet: it is the owner's start phrase of OS-06-2), and `spend` (private usage files).
- `node scripts/ci/check-rag-boundary.mjs`, `scripts/check-config.mjs`, `scripts/ci/check-language-literals.mjs`, `scripts/ci/check-settings-classification.mjs` → exit 0.
- Not run: `tsc`, `vitest`, rag-db, test-rag (no TypeScript, SQL, retrieval or product file changed; the orchestrator scoped the gates to the helper).

## Deviations

1. The plan's verify form `python3 -I -m unittest test_phase10_checks -v` cannot import the test module on Python 3.13: `-I` keeps the current directory off `sys.path` (the Phase 11 test file has the same limit). The test file loads the helper by absolute path and runs as `python3 -I test_phase10_checks.py -v` (isolated) or `python3 -m unittest test_phase10_checks -v`; both pass. The automated verify was run in the first form with the rest of the line unchanged.
2. The merge `8e9ac856` is listed in `GATE_AMENDMENTS` beside the four amendment commits, as the orchestrator and the plan's merge rule require.

## Deferred

- The 10-06 task 1 and task 3 verify lines and `spend` still read private files only an operator session holds; they were checked here only through rebuilt run-head and preflight files.
- `machine_reads` accepts a JSON `round` of `1.0`/`2.0` as 1/2 (Python equality); harmless, noted only.
- `10-06-PLAN.md` task 3 `fails_when` still lists the reviewer-mode wording ("an item carries the marker h or an approved native_review without the reviewer's approval") next to the machine-mode wording; the helper covers both. Plan text not edited (out of scope).

## Decisions for STATE

- Amendment 1 is read by the helper through `GATE_AMENDMENTS` (5 hashes above, step OS-06-2 only); OS-06-1 stays on `b4d3d73c`.
- Step OS-06-2 requires owner decision 47 `approved` (`STEP_CAPS`).

## Operator actions

- None for this plan. Plan 10-06 resumes at task 2 (OS-06-2) on a branch that contains `exec/10-24`; the owner's start phrase records decision 47 and the cap `machine-review`.
