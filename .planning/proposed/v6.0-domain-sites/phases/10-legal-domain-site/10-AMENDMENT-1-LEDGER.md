# Phase 10 Amendment 1: machine review of golden v1 (2026-12-05)

Branch `plan/10-machine-review`, from `main` at `0e8d768e`. Planning files only. No corpus, question, answer, quote or split file is in any commit.

## Why

Plan 10-06 stopped at task 2, waiting for a lawyer's marked review file (`eval-artifacts/legal-golden/review/returned.csv`). The owner cannot find a lawyer and said on 2026-12-05: replace the human review with a machine review, as fast as possible. The finance phase makes the same change as its Amendment 2 (branch `plan/11-gates-amendment-2`); this is the legal counterpart.

## Pre-registration

- The gate change (`10-GATES.md`, paragraph "Amendment 1" and rules G3-5, G3-6, G3-7) was committed and pushed first (`2c3be383`), before any review result existed: no returned file, no mark, no machine read.
- No threshold of a gate that has run changed: G3-1, G3-2 and G3-4 stand as read on 2026-12-04; the G3-3 floors, the 15% surplus and seed 20261128, the $15.00 cap of OS-06-1, the salt rule and kept-count stop of G3-7, and the per-type 10% of G3-5 (now a reading) are unchanged.
- The reader model, the verdict shape, the drop rule and the recording of the reader prompt's hash before the batch are fixed in the gates before the run.
- Every commit of this branch that touches `10-GATES.md` carries "Amendment 1" in its subject; plan 10-24 lists each one in `GATE_AMENDMENTS`.

## What changed

| File | Change |
|------|--------|
| `10-GATES.md` | Amendment 1 bullet and paragraph; G3-5 restated (machine read of every item, verdict `ok`/`error`/`unread`, drop at freeze, `items approved by a reader: 0`); G3-6 second cap `machine-review` with a pre-send bound; G3-7 marker `m` on every item; the revision-2 and revision-5 paragraphs under G3 annotated |
| `10-06-PLAN.md` | depends on 10-24; task 2 is step OS-06-2 (owner-started, start phrase, Message Batch, key handling, reader prompt hash, usage file `usage-review.jsonl`); task 3 drops `error`/`unread` items, freezes all with `m`, writes the review note and the record line on no human review; threats T-10-30, T-10-30a, T-10-30b |
| `10-24-PLAN.md` (new) | check helper changes, opus executor (list below) |
| `10-07-PLAN.md` | task 4 copies `golden v1 human review: ...` and `G3-5 machine errors: ...` into `baseline-eval.md` and names high-error types to the owner; verify checks both lines |
| `10-PLAN-INDEX.md` | rows 10-06 and 10-24; OS-06-2 in both step tables; section "Amendment 1" with the list of other lawyer roles |
| `10-CONTEXT.md` | D-20 amended |
| `research/legal/OWNER-STEPS.md` | decisions 47 and 48; OS-06-2 in List 2 and its command line |

## Step OS-06-2: cost, bound, cap, start phrase

- Model `claude-fable-5-2` (mirrors Phase 11 Amendment 2, the owner's reader choice there; orchestrator instruction 2026-12-05T22:31Z), effort `medium`, `max_tokens` 800, one technical second pass at 2,000, Message Batches (half price: $4.00 input, $20.00 output per 1 M tokens; list price $8.00 and $40.00), direct API, row E-06.
- Expected: 677 reads x about 5,000 input tokens = 3,385,000 x $0.000004 = $13.54; x about 500 output tokens = 338,500 x $0.00002 = $6.77; **about $20.31**.
- Upper bound, registered rule: before each batch the driver counts the input tokens with the free token-counting endpoint and computes counted input x $0.000004 + requests x `max_tokens` x $0.00002 (`max_tokens` 800 in round 1; 2,000 in round 2, only for requests that did not succeed or were cut at `max_tokens`); it refuses the batch when spend so far plus the bound exceeds the cap. Round 1: **$24.37** at 5,000 input tokens per read, $37.91 at 10,000.
- **Cap recommendation: $35.00** (`machine-review`, decision 47; same as Phase 11), or, when the counted round-1 bound plus $3.00 reserved for round 2 is above $35.00, that sum rounded up to the next $5.00; the 10-06 session states the counted figure before the owner types the phrase.
- **Start phrase** (typed by the owner in the 10-06 session): `start OS-06-2 machine review cap $35`
- Key: `MYRAG_EVAL_ANTHROPIC_KEY` only, resolved by `rag_eval.golden_review.credentials.resolve_anthropic_key`, under `env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`; no part of the key is recorded.

## Helper changes (plan 10-24, opus executor)

1. `GATE_AMENDMENTS` (hash of every Amendment 1 commit of `10-GATES.md` -> `{'OS-06-2'}`) and `gates_commit(step)`, after `phase11_checks.py`.
2. `check_pushed`: plain `--run-head` files read against the last non-amendment gates commit (keeps the OS-06-1 checks of task 1 and `spend` passing); new `--step-head OS-06-2=<file>` reads against the amendment.
3. `preflight_head(dir, step)`: reads against `gates_commit(step)` (OS-06-1's saved preflight keeps passing; OS-06-2's must hold the amendment).
4. `STEP_CAPS['OS-06-2'] = ['47']`.
5. `golden-review --machine-read <file>`: one final verdict per draft key (highest round), none outside the draft, verdict in `ok|error|unread`, model `claude-fable-5-2`, record lines recomputed (`machine-read items`, `machine errors`, `unread items`, `items approved by a reader: 0`, `G3-5 machine errors: ...`).
6. `golden-freeze --machine-read <file>`: every frozen item `ok`, marker `m`, no `native_review`; all hash, half, split, count and provenance checks kept; `--returned` mode unchanged; exactly one of the two modes.
7. Tests in `checks/test_phase10_checks.py` (new), RED before each change.

## Order of work

1. This branch (amendment) is merged onto the branch plan 10-06 resumes on (`exec/10-06`).
2. Plan 10-24 runs there (autonomous, no model call) and lists the Amendment 1 commits as they appear there.
3. Plan 10-06 task 2: prepare, stop, owner's start phrase, preflight, batch, collect, record. Task 3: freeze.

## Downstream plans that assume a lawyer (not changed by this amendment; decision 48)

| Plan | Rule | Assumption | Reading without a reviewer |
|------|------|------------|---------------------------|
| 10-13 | G14-2 to G14-9 | lawyer writes and labels the real set | `G14: not met: no review route` -> `legal scorecard: not built (no real set, G14)`; a machine cannot replace it (`real` counts only a person's items) |
| 10-21, 10-23 | G16 | verdict on the real set | not built without it |
| 10-22, then 10-17 | G6-7, G6-8 | abbreviation table and dictionary samples | `G6-8: not met: no reviewer`; `terminology arms: not run (G6-8 not met)` |
| 10-16 | G13-1 | lawyer reads the prompt and notice | none registered: the plan would wait; needs decision 48 and a further amendment before 10-16 starts |
| later | none | Italian judge calibration | not planned |

Amended for the golden review: 10-06 (tasks 2, 3), 10-07 (task 4), 10-PLAN-INDEX, 10-CONTEXT D-20, OWNER-STEPS. Plans 10-12, 10-14, 10-15, 10-18, 10-19, 10-20 read golden v1 only by its files, counts and hashes (no `h` marker, no reviewer field) and need no change.
