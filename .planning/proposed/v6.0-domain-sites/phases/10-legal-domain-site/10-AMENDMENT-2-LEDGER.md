# Phase 10 Amendment 2: owner decision 48 (b), no reviewer (2026-12-05)

Branch `plan/10-decision-48`, from `plan/10-machine-review` at `0e050bab`. Planning files and one decision line of the README only. No corpus, question, answer, prompt or split file is in any commit. Branch `exec/10-06` (step OS-06-2 running) is not touched.

## Why

Owner decision 48 (asked with Amendment 1, `research/legal/OWNER-STEPS.md` Part 3) named the three roles of the reviewer left without one: the real set of plan 10-13, the abbreviation table and dictionary samples of plan 10-22, and the reading of the legal prompt of plan 10-16. The owner answered (b) on 2026-12-05 at 23:04Z, typed in person in the orchestrator session: 「48 选 b」. That accepts the registered readings for 10-13 and 10-22 and asks the planner to register `prompt arm: not run (no reviewer)` for 10-16 before it starts.

## Pre-registration

- The gate change (`10-GATES.md`: Amendment 2 bullet and paragraph, G13-1 and the paragraph under the G14 table, one sentence each) was committed and pushed first, as `36ecae57`, before any other file of this revision and before any run it governs: no record of plans 10-13, 10-16, 10-17 or 10-22 exists (`eval/reports/phase-10-live/` holds no `real-set.md`, `prompt-arm.md` or `terminology.md`).
- No threshold of a gate that has run changed, and no threshold at all: G1, G2, G3-1 to G3-4 and Amendment 1 stand; the $20.00 of G13-6, the G13-3 subset rule, the G14-4 floors and the G6-8 sample rule are unchanged; `configs/` is untouched.
- Every commit of this branch that touches `10-GATES.md` carries "Amendment 2" in its subject; plan 10-25 lists each one in `GATE_AMENDMENTS`.

## What changed

| File | Change |
|------|--------|
| `10-GATES.md` | Amendment 2 bullet and paragraph; G13-1: the reading `prompt arm: not run (no reviewer)`; paragraph under G14: the no-reviewer reading before the station (`G14: not met: no real set`, `review station: not started`) |
| `10-16-PLAN.md` | depends on 10-25; a truth; precondition; task 1 writes the reading first while decision 48 reads (b); tasks 2 and 3 start nothing with it; each task verify has a branch read beside `decisions 48=b` (gates pushed, OS-16-1 and OS-16-2 not started, no prompt, subset or registration file, nothing private tracked; task 3 also `stop-answers` and the product-path check) |
| `10-13-PLAN.md` | task 1: the decision 48 (b) branch (same lines as the decision 19 (b) branch plus the outcome and `after outcome: asked`); the task 1 verify's clause on `review station: not started` also passes beside `G14: not met: no real set` and `decisions 48=b` |
| `10-25-PLAN.md` (new) | check helper, opus executor (below) |
| `10-PLAN-INDEX.md` | Amendment 1 table rows for 10-13 and 10-16; section "Amendment 2"; waves 2 and 3 list 10-24 and 10-25; rows 10-13, 10-16 and 10-25; file ownership of the helper |
| `10-CONTEXT.md` | D-42 amended |
| `research/legal/OWNER-STEPS.md` | decision 48 decided (b): the paragraph after decision 45's and the table row |
| `eval/reports/phase-10-live/README.md` | `decision 48: (b) [owner 2026-12-05 23:04Z in the orchestrator session, words "48 选 b", relayed by the orchestrator; ...]` |

## Which reading for plan 10-13

The orchestrator's instruction quoted "`G14: not met: no review route` ... `legal scorecard: not built (no real set, G14)`", and the Amendment 1 table said the same. Under G14 as registered, `no review route` is the reading for decision 43 (b), a vendor row that is not allowed, or a failed route check; decision 43 reads (a), and what is missing is the reviewer, for which G14 registers `not met: no real set`. Both lead to the same phase outcome. Amendment 2 names `G14: not met: no real set` with `review station: not started`, the pair the helper already accepts as a not-run reading of OS-13-1 (`NOT_RUN`, second alternative). Without the verify change, task 1 of 10-13 would have failed: its clause refused `review station: not started` while decisions 19 and 43 both read (a).

## Plan 10-16 and decision 25 (prompt)

The README also reads `decision 25 (prompt): not approved` (owner, 2026-11-30). As registered, that cap is read in task 2, after the reviewer's reading in task 1, so without Amendment 2 the plan would have waited in task 1. Amendment 2's reading is written first and alone; `prompt arm: not run (cap not approved)` is not written beside it.

## Downstream check

| Plan or rule | Effect | Action |
|--------------|--------|--------|
| 10-17 (G10-4) | `terminology arms: not run (G6-8 not met)` from 10-22's `G6-8: not met: no reviewer` | none, registered; the helper accepts both lines (`NOT_RUN`, `term-review`) |
| 10-20 (G15-1) | not started: 10-13's outcome line (G16-12). Were it started, its precondition accepts `prompt arm: not run (...)`; the `prompt` candidate line has no reading starting `kept`, so `candidate` selects no prompt and `legal prompt in the candidate: no` | none |
| 10-21 (G16, G16-11) | not started (G16-12); deploys the legal prompt only with `yes` | none |
| 10-23 (G16-2 to G16-10) | not started; no verdict; the phase result is `legal scorecard: not built (no real set, G14)` | none |
| G16-12 | its sentence that the prompt arm may still be run after an outcome no longer applies; 10-15 and 10-18 stay the owner's call (`after outcome: run ...`) | listed in the Amendment 2 paragraph |
| G17 | untouched | none |
| Check helper | Amendment 2 commit would be the newest gates commit for every step, so OS-06-1 and OS-06-2 run heads and preflights would fail; the reading is not in `NOT_RUN`; `owner-started` fails on the missing `prices-10-13.md` in the 10-13 task 2 verify on every not-run branch (plan check B1) | plan 10-25 |
| 10-16 scheduling | the no-reviewer close reads no ladder or golden record, but `depends_on` keeps 10-06 and 10-12 (plan check W1) | stated in the plan and the index; dependencies unchanged |

## Helper changes (plan 10-25, opus executor)

1. `GATE_AMENDMENTS`: every commit carrying Amendment 2 → `frozenset({'OS-13-1', 'OS-16-1', 'OS-16-2'})`; Amendment 1 entries unchanged (`OS-06-2`).
2. `NOT_RUN` for OS-16-1 and OS-16-2 accepts `prompt arm: not run (no reviewer)`; `not_run` counts it only beside the README line `decision 48: (b)` (new `reviewer_declined()`, like `cap_refused`).
3. `owner-started` reads `--prices` and `--usage` only for started steps (plan check B1).
4. Tests that fail on the helper of 10-24, including the per-amendment table test that replaces `test_amendment_names_only_os_06_2`.

## Order of work

1. `36ecae57`: gates Amendment 2, pushed first.
2. This branch: plans, index, OWNER-STEPS, CONTEXT, README line, this ledger; plan check.
3. Plan 10-25 on a branch holding 10-24 and this branch; it must land before this branch is merged into the branch plan 10-06 resumes on, or together with it, else the OS-06-2 checks there read the Amendment 2 commit.
4. Plans 10-13 and 10-16 then close with their readings; 10-22 and 10-17 with theirs.
