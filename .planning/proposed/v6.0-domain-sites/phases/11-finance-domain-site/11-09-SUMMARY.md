---
phase: 11-finance-domain-site
plan: 09
subsystem: phase 11 check helper
tags: [gates, helper, golden-v1, amendment-2]
requires: []
provides: [helper reads gate amendment 2, step OS-06-2 registration, machine-read golden-review and golden-freeze, review-note]
affects: [11-06 tasks 2 and 3, 11-07]
key-files:
  modified:
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/phase11_checks.py
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/test_phase11_checks.py
    - .planning/proposed/v6.0-domain-sites/phases/11-finance-domain-site/checks/README.md
requirements: [SITE-08]
completed: 2026-12-05
---

# Plan 11-09 summary: the helper reads gate amendment 2

The check helper now supports gate amendment 2 of `11-GATES.md` (commit `50ec1f8d379bac35d0dfe555b791bb75ba9e5b49`). Saved preflights of closed steps still pass. Step OS-06-2 is registered. `golden-review` and `golden-freeze` read the machine-read file. The new command `review-note` checks for the fixed line under every table. Plan 11-06 can merge `exec/11-09` before its task 2.

Branch `exec/11-09`, started from `origin/plan/11-gates-amendment-2` at `64a159fadc2fe9a660840d7a230ef7cacedb6976`. `git log -1 -- 11-GATES.md` prints `50ec1f8d379bac35d0dfe555b791bb75ba9e5b49`.

Commits (TDD, RED then GREEN per task):

| Task | RED | GREEN |
|------|-----|-------|
| 1: the amendments entry and step OS-06-2 | `6bef2fe4` | `57e9db16` |
| 2: machine-read review and freeze, `review-note` | `8a838c51` | `eac8380e` |

The plan asks for "the two commit hashes", one per task. These are the GREEN commits `57e9db16` and `eac8380e`.

## Tests

`python3 -I checks/test_phase11_checks.py` runs 53 tests, all OK:

| Class | Tests | Origin |
|-------|-------|--------|
| `RegisteredNoneForm` | 3 | earlier, unchanged |
| `PlaceholdersStillUnanswered` | 5 | earlier, unchanged |
| `AllowOpenUnchanged` | 3 | earlier, unchanged |
| `OtherBehaviourUnchanged` | 2 | earlier, unchanged |
| `GateAmendmentTwo` | 5 | task 1 |
| `StepOs062Registration` | 8 | task 1 |
| `MachineReadReview` | 12 | task 2 |
| `MachineReadFreeze` | 8 | task 2 |
| `ReviewNote` | 5 | task 2 |
| `VerifyLinesParse` | 2 | task 2 |

Several tests use subtests:
- `test_closed_steps_read_the_gates_before_both_amendments` has 3.
- `test_earlier_registrations_and_thresholds_unchanged` has 9 floors.
- `test_bad_verdict_or_basis_fails` has 4 bad cases and 7 bases.
- `test_record_lines_must_follow_the_file` has 4.
- `test_id_and_half_rules_still_hold` has 5 cases plus the half-file case.
- `test_note_text_must_be_the_registered_one` has 2.
- `test_automated_lines_pass_bash_n` has 7.

**`VerifyLinesParse`:** it parsed 164 helper calls from the 7 automated verify lines of plans 11-06 (3 lines) and 11-07 (4 lines). `build_parser()` refused none, and all 7 lines pass `bash -n`.

**RED evidence:**
- Task 1: 13 failures, all on assertions. Before the fix, the cap `golden-machine-review` was unknown, OS-06-2 had no word, cap or model, and the amendments entry was missing.
- Task 2: 47 failures and subtest failures, all on assertions. The old parser exited 2 on `--machine-read` and on `review-note`.
- `test_saved_preflights_in_a_repository_with_the_amendment` passed already on the old helper. Its fixture helper copy rewrites `GATE_AMENDMENTS` to the fixture's own hash, so it tests the mechanism that `gates_commit` already had. The in-process `GateAmendmentTwo` tests check the real hash and failed RED.

**Gates run (foreground):**
- The helper's own suite: the full file, the task-1 class list and the task-2 class list.
- `python3 -m py_compile` on the helper.
- The full `<automated>` verify lines of plan 11-09 task 1 and task 2. Both printed OK, run before the SUMMARY commit.
- Every `<automated>` line of plans 11-06 (3) and 11-07 (4), run from the repository root. Each exits 1 with no traceback and no argument error. They need the private run files and records of a live run, which this session does not have and must not create.

The TypeScript, vitest, RAG-boundary and config gates of the executor brief were not run. No product, TypeScript, SQL or config file changed. The orchestrator's message set the gates for this plan.

## What changed in the helper

Task 1 (gate amendment 2 entry and step OS-06-2):
- **Amendments entry.** `GATE_AMENDMENTS` names `50ec1f8d379bac35d0dfe555b791bb75ba9e5b49` with `frozenset({'OS-06-2', 'OS-07-1'})`. The entry of amendment 1 (`f005cc91…`, OS-04-2) is unchanged. The comment above it gives each amendment's authority. The entry stays on one line because the self-test rewrites that line in its fixture repository. `gates_commit`, `check_pushed` and `preflight_said` did not change.
- **Step OS-06-2.** `CAP_USD['golden-machine-review'] = 35.00` and `STEP_CAPS['OS-06-2'] = ['4/golden-machine-review']`. `STEP_WORDS['OS-06-2']` is `start golden machine review` and `ANTHROPIC_MODELS['OS-06-2']` is `('claude-fable-5-2',)`.
- **Not-run reading of OS-06-2.** `NOT_RUN['OS-06-2']` accepts the phase outcome of either cap of plan 11-06.
- **Cap line from the record (rule V-12).** New helper `cap_answer(readme, record, number, part)`. `cmd_preflight` and `cap_refused` (through `not_run`, which now passes its record body) read a decision-4 cap line from the README first. Only when the README has no line for that cap do they read the step's record. A README line always wins.
- **Docstring.** The module docstring names plan 11-09.

Task 2 (rules G3-5, G3-7 and the G4 preamble):
- **Constants.** `REVIEW_LABEL = 'golden v1 review'` and `REVIEW_NOTE = 'machine read by claude-fable-5-2, no human review (Amendment 2)'`. Also `VERDICTS` and `NONE_BASES`.
- **`machine_read(args)`.** One reader for both commands. It checks:
  - one line per draft item;
  - no key twice and no key outside the draft;
  - each line's `type` equals the `item_kind` of its item;
  - a valid verdict and basis pair;
  - with `--draft-sha-record`, the recorded draft file.

  A failing line is named by its line number and key, never by item text.
- **`golden-review`.**
  - **Options:** `--machine-read` is required. `--returned`, `--min` and `--decision-file` are removed.
  - **Prints:** the verdicts per type, the four totals, the file hash, the `none` count per basis and `G3-5 rejection`.
  - **With `--record`:** it checks the four count lines, `machine-read file sha256`, the fixed line, and `G3-5 rejection`. The rejection line is recomputed over `ok` and `error` with `REJECT_MIN` and `REJECT_SHARE`.
- **`golden-freeze`.**
  - **Options:** `--machine-read` is required. `--returned`, `--min` and `--decision-file` are removed.
  - **Machine-read file:** its hash must equal the recorded hash.
  - **Frozen items:** each must have the verdict `ok`. A failure names which case holds (no item of the checked draft, judged `error`, or without a verdict) and rule G3-5.
  - **Marker:** must be `m`. Marker `h` fails, naming G3-7 and gate amendment 2.
  - **Approvals:** `items approved by a reader` must read 0. The check "no item carries a reader's approval" is removed.
  - **Unchanged:** halves, the id rule, the hash split, `native_review`, provenance and `review_status`, the three hashes and the two counts.
- **`review-note` (new).** The golden record must carry the fixed line. A table is a run of lines that start with `|`, and the first non-empty line after each table must be the fixed line. A record with no table fails. It prints `tables with the review note: <n> of <n>`.
- **Removed.** `review_rule`, `review_marks`, `checked_marks`, `reviewer_named`, `sample_size`, `REVIEWER_LANGS` and `item_langs`. Only the human review used them. `question_key`, `item_kind`, `id_parts` and `split_of` stay.
- **Command count.** The helper now has 52 commands.

README: the command-table rows for `preflight`, `owner-started`, `spend`, `anthropic-route`, `golden-review` and `golden-freeze` are updated. There is a new row for `review-note`, and the constants line includes the sixth cap. The new paragraph "Amendment 3" has two parts, one per task. It also explains that the README numbers its own changes independently of the gate amendments.

## What did not change

- **Thresholds.** `REJECT_MIN` (10), `REJECT_SHARE` (0.10), `SPOT_MIN`, `SPOT_PER_TYPE`, `SPOT_ERROR`, `HALF_FLOORS`, `TOTAL_RANGE`, `NO_ANSWER_SHARE`, `MIN_CELL`, `MIN_REFUSAL`, `AUTO_LIMIT` and the five earlier `CAP_USD` values are unchanged. `test_earlier_registrations_and_thresholds_unchanged` asserts each of them.
- **Other files.** `11-GATES.md`, `11-OWNER-STEPS.md` and `configs/` are untouched. Before this SUMMARY, only the three files under `checks/` changed. No product path, package file or private file changed.
- **Unchanged functions.** `check_decisions`, `decisions --later`, `gates_commit`, `check_pushed` and `preflight_said`.
- **Earlier test classes.** The four test classes already in the file are unchanged and pass.
- **Helper properties.** The helper still uses the standard library only, is read-only, and opens no network connection. The tests use temporary directories and temporary git repositories with invented items, and they commit no fixture file.

## Deviations

1. **Four commits instead of two.** The plan asks for one commit per task. The orchestrator asked for RED then GREEN commits per task, so each task has a RED and a GREEN commit. Both GREEN messages name `gate amendment 2` and the amendment hash, and so does the first RED commit.
2. **Plan 11-09 verify line fails after the SUMMARY commit.** The clause `test -z "$(git diff --name-only origin/plan/11-gates-amendment-2...HEAD -- . ':(exclude)'$P/checks)"` reads this SUMMARY as a path outside `checks/`. The GSD output rule requires the SUMMARY. Both task verify lines were run and printed OK before this file was committed.
3. **`test_saved_preflights_in_a_repository_with_the_amendment` was already green before the fix.** Its fixture copy names the fixture's own amendment commit, as the plan specifies. The real-hash behaviour is covered by the in-process `GateAmendmentTwo` tests, which were RED.
4. **`--draft-sha-record` on `golden-freeze`.** Plan 11-06 passes it, so it is in the shared `draft` option tuple (both commands), as the plan's behaviour text for the freeze allows.

## Open items

- Plan 11-06 merges `exec/11-09` before its task 2, as the plan states.
- The automated verify lines of plans 11-06 and 11-07 can pass only on a live run with the private files. Here they exit 1 cleanly, with no traceback and no argument error.

## Deferred

- The README paragraph "Self-test" still gives the 2026-12-04 numbers ("50 of the 51 commands", 503 helper calls in plans 11-01 to 11-08). They are historical. "Amendment 3" gives the current 52 commands and the 164 calls in plans 11-06 and 11-07. Plans 11-01 to 11-05 and 11-08 were not re-parsed.
