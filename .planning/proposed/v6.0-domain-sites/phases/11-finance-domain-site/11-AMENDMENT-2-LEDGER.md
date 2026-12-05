# Phase 11 Amendment 2 Ledger: a machine read replaces the human review of golden v1

Source: two decisions the owner typed in the session of plan 11-06 (`session_01Jf64a1JyUo44U6vcak2m4N`) on 2026-12-05, at 21:43Z and 21:46Z, relayed by the orchestrator; the owner's words are in `11-CONTEXT.md`, adjustment A-20. Planning only: the planner edited this directory, wrote no helper code, ran no step, made no call to a vendor or to a project, and spent nothing.

This is the second amendment of `11-GATES.md`. It is not a revision before any run: plan 11-06 had run its task 1. It was decided before any review result existed.

## Hashes

| What | Value |
|---|---|
| The gates before the amendment | `f005cc91748c9b3ca95f677a4a33713d2c31265d` (Amendment 1); the last commit that is no amendment is `9875ce98ade4873d4c52ad7c9efd26c190d1f65b` (Revision 2) |
| The gates with Amendment 2 | `50ec1f8d379bac35d0dfe555b791bb75ba9e5b49` on `plan/11-gates-amendment-2` (the commit that changes `11-GATES.md` and `11-OWNER-STEPS.md`); the helper of plan 11-09 names it |
| Base of the planning branch | `origin/main` at `496b390e0de7fbee0ee8c96591c726417c78a79d` |
| Record of plan 11-06 with the first decision (21:43Z) | `b2c76846b65c492b7910c994e5919343a1ff425f` on `exec/11-06` |
| Record of plan 11-06 with the second decision (21:46Z) | `48b7be63fcb548b23f771dfa26fdaef45c1e91c4` on `exec/11-06` |
| Checked draft of golden v1 | 897 items, sha256 `cabf1b30d3680f5c67c2f5cf59eab6447ef646dda43eae81cf389aabe0bcc405` (record line `draft file sha256`) |
| Saved preflight of step OS-06-1 | head `1b04417893d5bd63374c99f5d39a48d827ac4ae9`, 2026-12-05T12:13 |

## What was known and what was not, when the owner decided

Known: the checked draft of 897 items; `G3-1`, `G3-2`, `G3-8` PASS; `G3-3 draft: FAIL` for the three cells with Chinese evidence; `G3-4: FAIL (tv, xt)` (2 of 10 `tv` and 6 of 10 `xt` reads in error in the last spot-check round); $4.50 spent; the review pack built; the owner recorded as the reviewer.

Not known: any review mark (no file had come back); any verdict of `claude-fable-5-2`; the frozen set, its ids and its halves; any retrieval or evaluation result on a golden item (plan 11-07 had not started).

## What the owner decided, what the orchestrator's brief fixed, what the planner settled

| Id | Who | What |
|---|---|---|
| A2-01 | owner, 21:43Z | A machine read of every item of the checked draft replaces the human review (option 1 of three; the others were to wait for a reviewer, or to end with `finance scorecard: not built`) |
| A2-02 | owner, 21:46Z | The reader is `claude-fable-5-2`, not `claude-opus-5-5`; the step has a cap of $35.00 (option A of three) |
| A2-03 | owner, 21:45Z and 21:48Z | Every Claude call is paid from the owner's own API credit; the key is the one in `MYRAG_EVAL_ANTHROPIC_KEY` |
| A2-04 | brief | The verdict shape of the spot check (`ok` or `error`); one Message Batch on the direct API (rule V-16, row E-06); `max_tokens` 800; the commands under `env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY` |
| A2-05 | brief | An item judged `error` is dropped at the freeze; a `cv`, `n2` or `n3` item needs `ok`; every frozen item carries `m`; `items approved by a reader: 0` is allowed; the record says that v1 has no human review, and plan 11-07 repeats it beside every table |
| A2-06 | brief | The new owner-started step OS-06-2, word `start golden machine review`; the helper change as a plan task with named tests; nothing else of group G3 moves |
| A2-07 | planner | Effort level `medium` for the read: the level the spot check ran at; at the default `high` of `claude-fable-5-2`, with thinking always on and counted toward 800 tokens, many replies could be cut before the verdict |
| A2-08 | planner | A second pass, once, with `max_tokens` 2,000, only for requests that gave no verdict for a technical reason (a reply cut at the bound, a result that did not succeed). An item with a verdict is never read again |
| A2-09 | planner | Only an item with the verdict `ok` is frozen. An item without a verdict is dropped as well: it was not read, and the read is all the review v1 gets. This holds A2-05 and adds the case the brief left open |
| A2-10 | planner | The cap is a sixth cap id, `golden-machine-review`, with its own usage file; its line of decision 4 stands in `golden.md`, because the README is not written after plan 11-01 |
| A2-11 | planner | The fixed line `golden v1 review: machine read by claude-fable-5-2, no human review (Amendment 2)` and the helper command `review-note`, which requires it under every table of plan 11-07's record |
| A2-12 | planner | The helper change is plan 11-09, not "11-06b": the planning tools read a plan file only by a two-digit number |
| A2-14 | planner | The amendments entry names OS-06-2 and OS-07-1: plan 11-07 reads the set frozen under the amendment and calls `review-note`, so its paid step also starts from a checkout that holds the amendment. Both steps had not started |
| A2-13 | planner | The `G3-5 rejection` reading is kept with its two constants; it now reads the machine verdicts (`error` in place of `reject`) and its meaning is restated: no item is frozen unread, so it no longer estimates the errors of unread items |

Items A2-07 to A2-13 are open to the owner's and the orchestrator's objection before the word `start golden machine review` is typed. A change to one of them is a new commit of the gates and of the helper's amendments table.

## What changed, file by file

| Id | What changed | Files |
|---|---|---|
| A2-20 | Header paragraph "Amendment 2": what was known, what was not, the decisions, the evidence rule, what moved, what did not, the three points the file had to settle, the helper, the cost | `11-GATES.md` |
| A2-21 | Rule V-5: the sixth cap `golden-machine-review` $35.00; $81.00 in all; `golden-draft` unchanged | `11-GATES.md`; `11-OWNER-STEPS.md` Parts 2 and 6 |
| A2-22 | Rules V-6, V-7, V-12: the preflight of OS-06-2 with the guard and the form under `env -u`; the word; the cap line in the plan's record, read by `decisions --later`, by the preflight and by the not-run reading | `11-GATES.md` |
| A2-23 | Rule V-16: step OS-06-2 on `claude-fable-5-2`, effort `medium`; its batch line; no plain-request route; the wait above $35.00; the planning price ($8 and $40 per million, a batch half of it, read on the pricing page on 2026-12-05); the commands under `env -u`; the owner's credit | `11-GATES.md`; `11-OWNER-STEPS.md` Parts 3, 4 and 6 |
| A2-24 | The step table: row OS-06-2 (the first batch about $31 as an upper bound at the request sizes of the draft, expected about $12; $40.19 at the registered cut of a request, so the session's own estimate counts; the second pass bounded by the cap) | `11-GATES.md`; `11-OWNER-STEPS.md` List 2; `11-PLAN-INDEX.md` |
| A2-25 | Owner decisions: decision 4 with the sixth cap line and its branch; decisions 6, 7 and 8 not read for golden v1 | `11-GATES.md`; `11-OWNER-STEPS.md` Part 2; `11-PLAN-INDEX.md` |
| A2-26 | Registered exits of plan 11-06: the waits of OS-06-2, the batch line, the stops `spend above the cap golden-machine-review` and `golden-review`, the phase outcome of the new cap; `reviewer name` and `review marks` marked as waits of the rule before the amendment | `11-GATES.md` |
| A2-27 | Group G3: the preamble (no human review, no independent check; what the unchanged rows still say about a reader); rule G3-5 rewritten as the machine review; in rule G3-7 the argument `--machine-read` of its reading and the value `items approved by a reader: 0`. Rules G3-1 to G3-4, G3-6 and G3-8 are byte for byte what they were | `11-GATES.md` |
| A2-28 | Group G4: one sentence of the preamble, the fixed line under every table and the reading `review-note`. No rule of the group changed | `11-GATES.md` |
| A2-29 | Owner steps: the status line; step O-14 is the word for OS-06-2 with three things to know first; the waits; the key row; the cap row and the totals | `11-OWNER-STEPS.md` |
| A2-30 | Adjustment A-20 with the owner's words; D-36 corrected in place for golden v1 | `11-CONTEXT.md` |
| A2-31 | Plan 11-06: dependency on 11-09; must-haves; the paid step OS-06-2; the decision table (the cap row; rows 6, 7, 8 not read); exits; task 2 rewritten as the machine review; task 3 freezes from the machine-read file with marker `m` on every item; threats T-11-52 rewritten, T-11-83 and T-11-84 new. Task 1, which had run, is left as written | `11-06-PLAN.md` |
| A2-32 | Plan 11-07: reads the fixed line before its first arm; writes it under every table and opens the owner's summary with it; no group of reader-approved items; `review-note` in the verifies of tasks 2, 3 and 4; threat T-11-90 | `11-07-PLAN.md` |
| A2-33 | New plan 11-09: the amendments entry, the registration of step OS-06-2, the cap line read from the record, `golden-review` and `golden-freeze` on the machine-read file, `review-note`, six named test classes; threats T-11-85 to T-11-89 | `11-09-PLAN.md` |
| A2-34 | Index and validation map brought in line: waves, plan table, contracts of 11-06, 11-07 and 11-09, steps, decisions, file ownership (plan 11-09 is the one plan that edits `checks/`), the per-task rows | `11-PLAN-INDEX.md`; `11-VALIDATION.md` |

## What did not change

No threshold, floor, seed, metric or count. The floors of rule G3-3, the 20% surplus, the trim and its seed 42, the id rule, the salts, the hashes, the rule that nothing is padded. The constants of the spot check and of the rejection reading. The cap `golden-draft` ($30.00, $4.50 spent, nothing more spent under it) and the four other caps. Every rule of groups G1, G2, G4, G5 and GS. `configs/`. The helper and its README: they change in plan 11-09, not here.

## Checked by the planner

- Every helper call in the `<automated>` lines of plans 11-06 and 11-07 was parsed against the helper as it stands, and every line passes `bash -n`. The only calls the helper refuses are the ones that use what plan 11-09 adds: `golden-review --machine-read`, `golden-freeze --machine-read` and the command `review-note`.
- The helper's own reader of `11-OWNER-STEPS.md` finds step OS-06-2 in List 2.
- Rules G3-1 to G3-4, G3-6, G3-8 and every rule row of groups G1, G2, G4, G5 and GS are identical to the commit before.
- The prices of `claude-fable-5-2` were read on Anthropic's pricing page on 2026-12-05: $8 and $40 per million tokens listed, $4 and $20 in a batch.

## Not covered

Nothing was run. The size of the requests is private to the session of plan 11-06: the figures "about $31" and "about $12" are that session's, and the session recomputes the bound from the request file before the owner's word. How many replies of `claude-fable-5-2` are cut at 800 tokens at effort `medium` is not known before the read; the second pass and the count of items without a verdict in the record are the answer to that.
