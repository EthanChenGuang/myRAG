# Fix round after plan check iteration 6 — common brief (the one allowed revision; lean)

PROPOSED phase 8.1 "Medical site tuning" (milestone v6.0 "Domain sites"), branch plan/v6-domain-tuning, head 2ebdb24, gates commit 1d34c7f6.
PD = .planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/ (repository /agent/repos/myRAG)
Mode: `/gsd-plan-phase 8.1`, revision. Input: PD/plan-tests/findings/check6-findings.md. Slice A has 2 blockers and 3 warnings; slice B passed and is not reopened.

## Limits (every stage)
- Planning documents only: files under `.planning/`. No product code, no file outside `.planning/`.
- No network call except `git push -u origin plan/v6-domain-tuning`. No paid call, eval run, database write, deploy, pull request, merge, force-push, amend.
- No secret, real phone number or customer data in any file. Fabricated labels and numbers only in tests.
- Scratch work outside every git working tree, under `/tmp/fix6-<stage>/`.
- Keep context small: the plan, gates and script files have very long lines; read by `rg -n -o` with context windows or `sed -n '<n>p' | cut -c`, never whole files.
- Commit only the paths of your stage, by name (`git add <paths>`; never `git add -A`). Push after each commit. Another stage may commit other paths at the same time: on an index lock wait and retry; on a rejected push `git pull --rebase origin plan/v6-domain-tuning` and push again.
- Match the documents' style: plain declarative sentences, the terms the documents already use, no new jargon.

## Rules the revision must honour
- PD/plan-tests/findings/check5-brief.md, section "Rules the plans must honour"; check6-brief.md, section "New since iteration 5".
- D-37 pattern (D-23): a revision may add line forms and checks that can only make a record fail that passed before. It changes no gate, cap, threshold, band, metric, seed, population, selection order or meaning. An owner decision is the one exception and is named as such.
- A truthful record, written as the plan text tells the executor, must pass every command of its plan; a false record must fail one.
- The stamp of every annotated command (`[HEAD=absent EXPECT==present @<sha>]`) is the commit that last changed the gates file or `configs/`. So `08.1-GATES.md` and `configs/` change in ONE commit of this round (the gates commit), and nothing changes them after it.

## What binds

### D-39 (owner decision; record it)
Owner, 2026-11-30 about 10:22Z, given in person in the orchestrator session ("确认"), relayed by the orchestrator (ops/orchestrator-briefs, handoff/standing-rules.md, section "Plan 08.1-08 teach-then-run"): plan 08.1-08 (label `MEMORY`, steps 1 to 8, readings H1 to H4) runs teach-then-run like D-38: each step is explained first, the owner starts it, one step at a time, free reads and paid steps under USD 3.00 included. Gates, caps and readings unchanged. It confirms a request the fine-tune tutor session relayed about 09:52Z; the relay alone was no decision.
- Gates: amendment paragraph 18 carries it. The last paragraph of R0-11 ("The fine-tune arm: no automatic step") extends to label `MEMORY`; the line `<LABEL> step <k> owner start: <date>` is registered for `FT-DATA`, `FT-TRAIN` and `MEMORY` and no other label; `step` and `spend` ask of `MEMORY` what they ask of the two fine-tune labels (script: `OWNER_STEP_LABELS`). Every sentence of the gates that says "these two labels" or "plan 08.1-15 only" is brought in line.
- The G08-3 sentence: rule G08-3 says the rental "is one step and always the owner's". Add one sentence to G08-3: under D-39 every step of label `MEMORY`, the rental included, is explained first and started by the owner, each with its own owner start line; routes, lines, thresholds and the cap are unchanged.
- Plan 08.1-08 is revised to it (only what D-39 needs: who starts steps 1 to 8, the step lines, the checkpoints, the `step` classes of its verify commands, the truths and threat rows that name automatic steps). Work on files of the repository or of private directories stays no step (local rerank, counts, bootstraps, the record).
- CONTEXT gets entry D-39 and "How the documents apply D-39 (the planner's reading)", with every reading of the planner named so the owner can correct it; OWNER-STEPS Part 6, PLAN-INDEX and VALIDATION follow.

### A6-1 BLOCKER — the normal form misses forms inside its registered classes
Required property: each registered class of the normal form (`nf` in configs/check_record.sh; GATES section "Record checks") is complete as a class, defined by a Unicode property or block and not by a list of examples, and the gates text states the class so a reader can tell what is inside it.
- Dash separator: any run of one or more dashes (after dash folding: the Unicode dash category, the minus sign, box-drawing lines) between blanks reads as the key separator (`--`, `──`, `——`, `---`).
- Brackets and quotes around a key: every opening/closing pair of the Unicode categories Ps/Pe and Pi/Pf and the plain quotes (`«key»:`, `‹key›:`, `「key」:`, `『key』:`, `【key】:`, `〈key〉:`, `“key”:`).
- Arrows: the Unicode arrow blocks (U+2190–21FF, U+27F0–27FF, U+2900–297F, U+2B00–2BFF, U+1F800–1F8FF), the dingbat arrows (U+2794–27BE, with U+27A1), and plain arrows built from a run of `-` or `=` and `>`.
- Evidence that must fail after the fix: a truthful complete-arm record of plan 15 plus `fine-tune arm -- not run (cap)` (commands 15-1, 15-3); `G04-2: pass` plus `G04-2 -- fail` (`one`); `absent` on a record holding `fine-tune arm -- not run (cap)` counts it present; the same with `──`, `——`, `«G04-2»: fail`, `「G04-2」: fail`, `G04-2 ➡ fail`, `G04-2 ⇨ fail`, `G04-2 ⭢ fail`, `G04-2 ⮕ fail`.
- No truthful record of the twenty plans may start to fail: both drivers and the self-test stay at 0 unexpected results.
- The self-test matrix of paragraph 16 gets the new ways of writing a line (every reading family against each).

### A6-2 BLOCKER — plan 15 task 2: four owner-started commands have no own owner start line
The four commands without a step number (create the training organisation, the ingest dry run, the ingest batch, the consent grant) each need what D-38 asks: one own owner start line per step. Required property: a record in which one of the four ran (its result line stands) and that holds only the label's `FT-DATA owner start:` line fails a command of plan 15 task 2; a truthful record passes. Either number the four as steps of `FT-DATA` or register an own start line for each; choose the route with the least change to registered meaning, register the line form in the gates (paragraph 18), check it in the script, and write it in the plan action, the verify and the fails_when text.

### A6-3 WARNING — plan 15: the label-line check compares counts, not dates
Required property: every date of a step's own owner start line has a label owner start line of that date (as the plan text already tells the executor to write); a record whose own lines carry a date no label line carries fails.

### A6-4 WARNING — `inventory` (plan 02 task 1)
Required properties: (1) `set` / `not set` in any case (`SET`, `Set`) is refused for a name outside the secret class; (2) a name of the secret class is scanned whatever its prefix (`OPENROUTER_API_KEY: sk-…` on any line fails), not only `RAG_` names; (3) a secret-class name written with `-` or blanks for `_` (`RAG-SIDECAR-SECRET`, `RAG SIDECAR SECRET`) is read as that name; (4) the operations log of plan 02 is checked for secret-class names the same way (plan 02 task 1 runs the check on it). The check never prints a line or a value.

### A6-5 WARNING — gates paragraph 16, table row 1
Required properties: `sha256:<64 hex>` is allowed for a non-secret, non-prompt name only where the value cannot stand on the line (it holds a blank or a line break or is longer than 64 characters), so G02-2 ("the values of non-secret switches") is not loosened; a variable that is set to an empty value has its own registered form, distinct from `unset`. The record cannot prove which case holds for a hash; say in the gates what the check can see and what stays with the reader (registered limit).

## Stages
- G (gates): `08.1-GATES.md`, `configs/check_record.sh`, `configs/SHA256SUMS` in ONE commit (the gates commit, amendment paragraph 18). Then, in a second commit: restamp every plan annotation to that commit, `08.1-GUARD-SELFTEST.sh`, `08.1-GUARD-TESTS.md`.
- P15: `08.1-15-PLAN.md`, `08.1-02-PLAN.md`, their driver files (`plan-tests/s5c/sc-15*.sh`, `plan-tests/chk5/sc-15x.sh`, `plan-tests/s5b/t02.py`).
- P08: `08.1-08-PLAN.md`, `plan-tests/s5b/t08.py`.
- S (side documents): `08.1-CONTEXT.md`, `.planning/research/legal/OWNER-STEPS.md` Part 6, `08.1-PLAN-INDEX.md`, `08.1-VALIDATION.md` (rows rebuilt with `plan-tests/gen_validation.py`).
- Then one targeted re-check of what this round changed (plan checker, read-only).

## Not in this round
Slice B findings B6-I1 and B6-I2 (INFO), the registered limits (A6-6) and the accepted carry items (I4-1, A4-4, A4-5, C4-3/C5-3, F9, F10, D5-2, W4-6, C5-4). Plans 01, 03 to 07, 09 to 14, 16 to 20 change only by the stamp.
