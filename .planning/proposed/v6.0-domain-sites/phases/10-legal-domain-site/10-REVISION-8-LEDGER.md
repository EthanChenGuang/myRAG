# Phase 10 v2, revision 8: progress ledger

Plan check iteration 8 (`10-PLAN-CHECK-V2-ITER8-ISSUES.md`: 1 blocker, 17 warnings, 11 info items). This revision has one subject: the blocker E8-1 and the sweep of its class over all 23 plans. Planning documents only: no product path was edited, no evaluation was run, no network call was made and nothing was committed. `configs/` is untouched (`git diff 495a5a30 -- configs` is empty). No cap, seed, metric, keep-rule threshold or arm file changed, no task was added and no owner decision is new.

Status: E8-1 is closed (section 1). The sweep found the same class in six more plans, all fixed by the same pattern (sections 2 and 3). D8-22 is fixed as a registration (section 5). The other 16 warnings and the 11 info items of iteration 8 are not fixed: they are in the carry table (section 6), which is the complete current list.

Every code claim below was read in the helper or in the product code before the fix was written; paths are relative to the repository root.

---

## 1. E8-1: how it was closed

The defect. Revision 7 put one leading branch at the head of every task verify: `stop-answers --ended <plan id> ... || { <the verify> }`. A plan that the owner ended by decision 46 (b) then passes every remaining verify and "starts nothing". In plan 10-21 a stop of task 2 can come after a deployment (a probe that fails twice; a preflight that prints `FAIL`), and the deployment leaves an arm's variables, `RAG_EVAL_ENDPOINT_ENABLED=true` and `RAG_EVAL_SECRET` on the public address. After answer (b), task 3 passed on the leading branch and nothing asked for the restore.

Two things stood in the way beside the leading branch, and both were found by running the revision-7 helper on a record ended after a deployment (section 8):

1. The preflight of the restore, step OS-21-5, was itself held by the outcome line: `FAIL preflight ... carries a phase outcome line; step OS-21-5 is not started without the owner's line "after outcome: run ..."`. So the restore could not have been started under the rules even by an executor who meant to.
2. The preflight as the plan printed it names `--prior OS-21-1 OS-21-2 OS-21-3 OS-21-4`, and a step that the end cut short, or that was never reached, has neither an `actual` line nor a not-run reading.

The fix.

| Where | What |
|---|---|
| `10-GATES.md`, rules V-14 and G16-12 (revision 8 note, point 1) | The registered sentence: cleanup of a state the plan itself created is never "starting" something. "Start nothing" names the work of the plan; to undo or close what the plan already created is done before the plan ends, needs no line `after outcome: run ...`, and the last task verify asks for it. This resolves G16-12 against G16-11 and weakens nothing |
| `10-GATES.md`, rule G16-11 | The restore is owed on every path on which a step of an arm may have started, also after decision 46 (b). `restore: not needed (no deployment was made)` is a reading only while none of the steps OS-21-1, OS-21-2 and OS-21-3 has a start line |
| 10-21, rule bullets | "Ended by the owner" names the exception; new bullet "Cleanup after the end"; the bullet "Starts after an outcome" says that the cleanup is no start |
| 10-21 task 2 | New point (0): the start line `owner started <step id>: ...` is written as soon as the owner reports the step's first command (`deploy`) or an error after its preflight passed, and never after a stop line or an outcome line. A stop that follows a `deploy` says in its report that the eval endpoint is enabled until the restore |
| 10-21 task 3, action | On the ended path the task does the cleanup and nothing else: it passes at once only when no step of an arm may have started; otherwise the owner runs step OS-21-5 and the session records the restore readings as on the normal path, then commits and pushes the record, the operations file and the ledger |
| 10-21 task 3, instructions | The preflight of step OS-21-5 on the ended path: the same command without `--prior` and `--usage` |
| 10-21 task 3, verify | `stop-answers --ended 10-21 ... --unless-step OS-21-1 --unless-step OS-21-2 --unless-step OS-21-3 2>/dev/null \|\| { stop-answers --ended 10-21 ... 2>/dev/null && owner-started ... OS-21-5 && { { 'restore: not needed' and no start line of an arm; } \|\| { refused status in restore-check.txt && --closed-label 'environment restored: yes' --closed-label 'eval endpoint disabled: yes'; }; } && no off-limits reference && ledger clean and pushed && no private file tracked; } \|\| { <the verify as it was> }` |
| 10-21 task 3, the verify as it was | Its alternative `restore: not needed (no deployment was made)` now also requires that no line `owner started OS-21-[123]: ` stands |
| 10-21 truths, step paragraph OS-21-5, acceptance criteria, threat T-10-98 | Say the same |
| Helper | `stop-answers`: `--unless-step`, `--unless-label`, `--closed-label`, `--preflight-dir`. `preflight`: a cleanup step (`CLEANUP_STEPS`, today OS-21-5) is not held by a phase outcome line; a stop line that still stands holds it as before. `not_run`: the reading of step OS-21-5 is refused beside the start line of an arm's step, so `owner-started` asks for the restore and `preflight` no longer refuses to start it |

What "a step may have started" means (`--unless-step`): the record carries the step's start line (`owner started <step id>: <UTC time>` or `step <step id> started by the session: <UTC time>`), or the step's saved preflight output ends `ok preflight`. The second half does not depend on a line a session wrote: the preflight is the first command of every step and nothing of a step is sent without it. It is deliberately wider than "the step ran"; a preflight that passed without a deployment is closed by the explicit line `restore: not needed (no deployment was made)`, which the helper refuses beside a start line of an arm.

The property of E8-1, as it now stands: if plan 10-21 ends by decision 46 (b) after any deploy was made, the task 3 verify fails until the owner has started the restore after its own preflight, the restore check shows a refused request, and the lines `environment restored: yes` and `eval endpoint disabled: yes` stand. A stop inside task 3 itself (a restore check that shows 200) cannot be closed by answer (b) either: the same branch asks for the readings.

---

## 2. The cleanup sweep, all 23 plans

For every plan: each state a task creates on the site, on a paid resource or on a machine that holds a key of the legal project; where the plan's normal path undoes or closes it; what happened after decision 46 (b) with the state in place before this revision; and the fix. "Kept" means the phase leaves the state in place on every path, so there is nothing to clean up. Local private files are listed where the orchestrator's list or the plan's own text names a deletion.

| Plan | Task | State created | Undone or closed on the normal path | After decision 46 (b) with the state in place, before revision 8 | Fix |
|---|---|---|---|---|---|
| 10-01 | T1 to T3 | none by a session: the owner creates the two projects; the session reads (Management API, Vercel connector) and writes the README and the operations log | kept (the projects are the phase's site) | nothing to clean up | none |
| 10-02 | T1 to T4 | none on a site: public downloads into the private directory, scripts and a manifest pushed to `ops/orchestrator-briefs`; no database, bucket or paid API | kept (the corpus) | nothing to clean up | none |
| 10-03 | T1 to T3 | none on a site: in-memory runs of the session (automatic steps), private result files | kept | nothing to clean up | none |
| 10-04 | T1, T2 | the schema, the buckets, the three organisations of `myrag-legal` | kept (the site) | nothing to clean up | none |
| 10-04 | T3 | the environment variables of `rag-leg`; the owner's first deployment; the owner's account | kept (the site; no eval or prompt variable is set here) | nothing to clean up | none |
| 10-04 | T4 | the operator account and its admin rows (write run W-04-1) | kept; removed by the go-live checklist, outside this phase (T-10-42). An account that shares the owner's mailbox is deleted inside the same wait that finds it; a wait is not answered by decision 46 | nothing to clean up | none |
| 10-05 | T2 (OS-05-1), T3 (OS-05-2) | the local stack (application and sidecar worker, detached, with the keys of the legal project in their processes) | `stack.sh stop`: the last command of each step, and before each named stop of task 2 | **not asked**: after a stop that names no `stack.sh stop` (`product defect`, a failed check) and answer (b), every verify passed with the stack possibly running | **fixed**: task 3 runs `stack.sh stop` and records `local processes after the end: none running`; the verify asks for the line when OS-05-1 or OS-05-2 may have started |
| 10-05 | T3 (OS-05-2) | two throwaway members: two auth users, two `organization_members` rows (R and E) | removed by `probe_g25.py` at the end of its own run | **not asked**: a run that broke between the writes and the removals, then answer (b), left them and every verify passed | **fixed**: `probe_g25.py --remove-only` (new mode) when the members log shows one left; record line `probe members left after the end: 0`; the verify asks for it |
| 10-05 | T1 | `env.sh` and `stack.sh` in the scratch directory | nothing to delete: both hold commands and switch values, never a key value (the keys are read when the file is sourced; task 1 acceptance) | nothing to clean up | none |
| 10-05 | T2 | the corpus ingested into R; the uploads of task 3 | kept (R is the reference index of every later arm) | nothing to clean up | none |
| 10-06 | T1 to T3 | none on a site: the owner-started drafting calls, the review, the frozen set uploaded to the private bucket | kept (golden v1) | nothing to clean up | none |
| 10-07 | T1 to T4 | none on a site: a read-only export, in-memory runs started by the owner, an upload to the private bucket | kept | nothing to clean up | none |
| 10-08 | T1 to T3 | none on a site: registers; identifier lists pushed to `ops/orchestrator-briefs`; benchmark text is streamed and never written | kept | nothing to clean up | none |
| 10-09 | T1, T2 | none on a site: a local build; files stored in the private bucket | kept | nothing to clean up | none |
| 10-10 | T2 | one local application process for the pattern tests (nothing is saved on the site) | "Stop the local process", in the same `auto` task, with no stop for the owner in between | not of the class: no later task closes it; the general sentence of rule V-14 (revision 8) names a local process | none; carried as R8-2 |
| 10-10 | T3 | none: the rule set's dry run writes nothing | n/a | nothing to clean up | none |
| 10-11 | T1 to T3 | none on a site: in-memory public-dev index and runs; an upload to the private bucket | kept (the index is kept for plans 10-18 and 10-21) | nothing to clean up | none |
| 10-12 | T1 to T3 | one local application process per `arm.sh` call | ended by the same call (`arm.sh`, step 7) | not of the class: the command that starts the process ends it, and a stop line is written after the command returned | none; carried as R8-2 |
| 10-12 | T2 | the lexical statistics of R (`rag:lexstats enable`) | kept (what BM25 scoring needs; rule G8-5 reads R before and after) | nothing to clean up | none |
| 10-13 | T1 (OS-13-1), T2, T3 | the review station on the owner's computer: two processes, `.env.local` with the service-role key of `myrag-legal`, an embedding key made for it; for a reopened window the same again | the owner closes it: `station closed: env file removed, station key deleted` (task 2), `station closed again: ...` per reopened window (task 3) | **not asked**: a stop while the station was open (for example `review search spend`), then answer (b): all three verifies passed with the station, the file and the key in place (T-10-110, high) | **fixed**: task 3 asks the owner to close the station and records the line; the verify asks for it, and for one `station closed again` per `station reopened`, when OS-13-1 may have started |
| 10-13 | T1, T2 | one local application process of the session for write run W-13-0 and for the label read | stopped at the end of the same uninterrupted sequence | not of the class | none; R8-2 |
| 10-13 | T1 to T3 | on R: the check item, the reviewer's grant (W-13-0), the imported and the promoted items | kept (no path of the plan removes them) | nothing to clean up | none |
| 10-14 | T2 (OS-14-1) | the local stack of the ingest | `stack.sh stop`: the last command of the step, and before its named stop | **not asked**, as in 10-05 | **fixed**: task 3 runs `stack.sh stop`, ends the process and records `local processes after the end: none running`; the verify asks for it when OS-14-1 may have started or a line `owner go W-14-<n>` stands |
| 10-14 | T3 (W-14-1) | the local application process of the write run, kept in the background for its calls | "Stop the local process" at the end of the write run | **not asked** after a stop inside the write run | **fixed**, same line |
| 10-14 | T1, T3 | `env.sh`, `stack.sh`, `logged.sh` in the scratch directory | nothing to delete: no key value (as plan 10-05 defines them; `logged.sh` writes switches only) | nothing to clean up | none |
| 10-14 | T2, T3 | on L: the ingest, the lexical statistics, the tenant data (W-14-1), the identifier index | kept (L is the candidate's index; a new attempt is a new registration) | nothing to clean up | none |
| 10-15 | T1 (OS-15-1) | the consent grant of the tenant of R | kept: consent is the owner's own act, the plan never revokes it, and a revoke taints every model trained on the tenant | nothing to clean up (the owner can revoke with `ft-consent revoke`) | none |
| 10-15 | T1 | the full export under `finetune/full` (text of every split) | deleted in the same task after the derivation (`A4 full export deleted: yes`) | a local private copy, not on a site or a paid resource; after answer (b) nothing trains on it (plan 10-18 then reads `training: not run (no fine-tune data)`), and it falls under the 30-day `prune` rule | none (out of the class) |
| 10-15 | T2, T3 | bundles and kit in the private directory and bucket | kept until the phase ends, then `prune` (plan 10-18 task 3 records the retention state) | nothing to clean up | none |
| 10-16 | T2, T3 | one local application process per `prompt-arm.sh` call, in the owner's terminal; the prompt only in that process; an upload to the private bucket | ended by the same call | not of the class | none; R8-2 |
| 10-17 | T1 to T3 (W-17-1 on) | the terminology layer `workspace` of L after an import | the final layer of rule G10-9: write run W-17-5, or the restored export when no source is kept; `layer-state --build-label` | **not asked**: after a stop between two imports (for example `G10-6 FAIL`) and answer (b), the layer held whatever was imported last and no line said what (T-10-80, high) | **fixed**: task 3 reads the versions route, puts the layer back to the state of the line `layer before` by a write run reported as `cleanup` (own id, the owner's go), and records `layer after the end: ...`; the verify reads the saved answer against `layer before` and runs `owner-go --all W-17` |
| 10-17 | T1 to T3 | the local application process that serves the admin routes, "kept running in the background" across the stops for the owner's go | no sentence stops it | **not asked** | **fixed**: `local processes after the end: none running`, asked by the same verify |
| 10-17 | T1 to T3 | the `arm.sh` and `cold.sh` processes | ended by the same call | not of the class | none; R8-2 |
| 10-18 | T1 (OS-18-1) | the rented pod and its volume in the owner's host account, with the kit on it | the owner deletes both at the end of the step: `pod and volume deleted: yes` (asked by the task 1 verify on `completed` and `failed`) | **not asked**: an error with the pod in place is a stop of rule V-14 (D8-25), and after answer (b) all three verifies passed with the pod possibly running and billed (T-10-84, T-10-85) | **fixed**: task 3 asks the owner to delete what exists and records `pod and volume deleted: yes`; the verify asks for it when OS-18-1 may have started |
| 10-18 | T3 | a kit copy outside the bundle root | deleted in task 3 (`kit copies outside the bundle root: 0`) | a local private copy of TRAIN text, not on a site or a paid resource | none (out of the class) |
| 10-18 | T1 | model directories and kits in the private bucket | kept under the retention rule | nothing to clean up | none |
| 10-19 | T3 (before OS-19-2) | the lexical text of L rebuilt by the stemming relex or the dictionary relex | rolled back by a relex with the switch off when the arm is not kept (`stemming rolled back: yes`; `logged` on the saved roll-back output); a kept arm stays | **not asked**: a stop between a relex and its reading, then answer (b), left L at a lexical version that no line reads as kept | **fixed**: task 3 runs the roll-back line of each relex whose arm no line reads as kept, rebuilds the statistics, and the verify reads the saved roll-back outputs (`logged`) and the line |
| 10-19 | T1 (W-19-1), T2 | on L: the candidate profile row `rules-768` and its chunks, the rule set, the header template; the identifier re-index | kept on every path, also with `structure: not kept` (the profile is side by side and never activated) | nothing to clean up | none |
| 10-19 | T1 | one local application process for the one header call | stopped in the same sentence | not of the class | none; R8-2 |
| 10-20 | T1 to T3 | none on a site: record files, the candidate file and the registration commit | kept | nothing to clean up | none |
| 10-21 | T2 (OS-21-1 to OS-21-3) | on `rag-leg`, public address: an arm's variables, `RAG_EVAL_ENDPOINT_ENABLED=true`, `RAG_EVAL_SECRET`, the allowed scopes, for the legal arm the prompt | step OS-21-5 in task 3: `environment restored: yes`, `eval endpoint disabled: yes`, a refused request | **not asked: E8-1**. And the restore's own preflight was held by the outcome line | **fixed** (section 1) |
| 10-21 | T2 | ledger lines appended before each read | committed and pushed in task 3 | not asked on the ended path | **fixed**: the ended branch requires the ledger clean and its last commit on the remote branch |
| 10-21 | T2 | reads of the sealed sets that were started | nothing undoes a read (rule G16-8: it is spent) | kept: the ledger line stays | none |
| 10-22 | T1, T2 | none: dry runs, a preview and reads with the operator session; an upload to the private bucket | n/a | nothing to clean up | none |
| 10-23 | T1, T2 | none on a site: local computations on the reports of plan 10-21; an upload to the private bucket | n/a (the restore stayed in plan 10-21) | nothing to clean up | none |

Result: the class stood in seven plans (10-05, 10-13, 10-14, 10-17, 10-18, 10-19, 10-21) and is fixed in each by the same pattern. Sixteen plans create nothing that a later task undoes or closes. Kept states are named so that the next check can dispute a row instead of looking for it.

One judgment that could be made the other way, stated so that the orchestrator can change it: in plan 10-17 the layer is put back also when the final layer (W-17-5) was already written before the stop. An ended plan selects no build (rule G10-9, revision 8), and one rule is simpler than two; the cost is one write run with the owner's go on a rare path.

---

## 3. The one mechanical pattern

Applied by script to the last task verify of the seven plans (`plib.py`, `pp_simple.py`, `pp_rich.py` in the scratchpad; every edit is asserted to match exactly once). The verifies of the tasks before the last one keep the revision-7 leading branch unchanged, because a task verify must pass before the next task starts and the cleanup is the work of the last task.

```
<lead> <what shows a state> 2>/dev/null || { <lead> 2>/dev/null && <the cleanup on record>; } || { <the verify as it was>; }
```

`<lead>` is `python3 -I <helper> stop-answers --ended <plan id> --allow-missing --record <record>`, as in revision 7.

| Plan | `<what shows a state>` | `<the cleanup on record>` |
|---|---|---|
| 10-05 | `--unless-step OS-05-1 --unless-step OS-05-2` | `<lead> --closed-label 'local processes after the end: none running' --closed-label 'probe members left after the end: 0'` |
| 10-13 | `--unless-step OS-13-1` | `<lead> --closed-label 'station closed: env file removed, station key deleted'` and equal counts of `station reopened: ` and `station closed again: ` lines |
| 10-14 | `--unless-step OS-14-1 --unless-label 'owner go W-14-[0-9]+: '` | `<lead> --closed-label 'local processes after the end: none running'` |
| 10-17 | `--unless-label 'layer before: '` | `layer-state --versions .../imports/versions-after-end.response.json --label 'layer after the end' --equals-label 'layer before'`; `owner-go --all W-17` when the record or the operations file names a write id; `<lead> --closed-label 'local processes after the end: none running'` |
| 10-18 | `--unless-step OS-18-1` | `<lead> --closed-label 'pod and volume deleted: yes'` |
| 10-19 | `--unless-step OS-19-1` | for `relex-stem.txt` without `stemming: kept`: `<lead> --closed-label 'stemming rolled back: yes'` and `logged --file relex-stem-rollback.txt` with the header switches and without the stemming switch; for `relex-dictionary.txt` without `lexical dictionary: kept`: `logged --file relex-dictionary-rollback.txt` with the switches of its case (the two cases of the normal path, copied unchanged) |
| 10-21 | `--unless-step OS-21-1 --unless-step OS-21-2 --unless-step OS-21-3` | section 1 |

Each of the seven plans also has: the bullet "Ended by the owner" with the exception named; a new bullet "Cleanup after the end" that says what exists, what the last task does and which lines it writes; one sentence in the bullet "Starts after an outcome"; one sentence at the head of the last task's action; the `fails_when` of the last task; and, where the owner has to act, the resume signal.

Proof, fixture self-test part 9 (`selftest9.py`, 102 cases, 0 unexpected). The last `<automated>` block of each of the seven plans is taken from the plan file and run with `bash -c` in the scratch repository.

| Plan | Ended before the state exists | Ended after, no cleanup | Ended after, cleanup on record | Further cases (each as expected) |
|---|---|---|---|---|
| 10-21 | passes (the hold; a stop before the first preflight of an arm) | **fails** (start line of OS-21-2, no restore reading) | **passes** (start line of OS-21-5, its passed preflight, status 401, both lines, ledger pushed) | fails: status 200; no restore check file; either line missing; no start line or no preflight of the restore; `restore: not needed` beside the arm's start line; an uncommitted ledger line; an off-limits reference; a stop line that still stands. A passed preflight of an arm without a start line: fails bare, passes with `restore: not needed (no deployment was made)`. A preflight that failed is no start |
| 10-13 | passes | fails | passes | fails when the station is known only by its saved preflight; a reopened window fails until `station closed again` stands; the count on the exit `G14: not met`, run as written (3 cases) |
| 10-18 | passes | fails | passes | the same by the saved preflight alone |
| 10-05 | passes | fails | passes | the stack line alone fails; by the saved preflight alone fails |
| 10-14 | passes | fails (by the step; by the go of the write run) | passes | |
| 10-17 | passes | fails | passes (layer equal, no import; put back by a cleanup write run; an empty layer) | fails: the layer still holds an import; the record line differs from the saved answer; no process line; the later write run not reported as `cleanup`; the cleanup run without its go; a reported run left open. Passes: `not made (plan ended)`; a go without a write closed through the next id |
| 10-19 | passes (also after the step with no relex) | fails | passes | fails: the line without the saved output; a roll-back with the stemming switch; exit 1; the dictionary roll-back by the wrong line. Passes: an arm read as kept |

The seven verifies account for 68 of the 102 cases (17, 9, 5, 6, 5, 13 and 13, in the order of the table). The helper changes have the other 34 cases: the three flags of `stop-answers` (a start line of the owner and of the session, a list dash, a step of another plan, a preflight that did not end `ok preflight`, a label inside another line, the flags without `--ended`); the preflight of step OS-21-5 after the outcome line (passes) against the preflight of step OS-21-3 on the same record (fails by the outcome line), and with a stop line still standing (fails); `restore: not needed` beside and without the start line of an arm; a cleanup write run in `owner-go` (the word must stand directly after the id, in every report line of that id; the go and the report order are still required); `layer-state --equals-label`.

Part 8 of revision 7 was run again unchanged: all 69 verify blocks still pass on a record that holds only the three lines of the end, and still fail on its four records that must not pass.

---

## 4. Found in the sweep beside the leading branch

| What | Where | Status |
|---|---|---|
| The restore's preflight was held by the outcome line of the plan it cleans up after, so step OS-21-5 could not start after answer (b) | helper `preflight`; rule G16-12 | fixed: a cleanup step is not held by a phase outcome line (section 1) |
| The restore's preflight named four prior steps, of which an ended plan has reached only some | 10-21 task 3 instructions | fixed: the ended-path form without `--prior` and `--usage` |
| `restore: not needed (no deployment was made)` passed the normal path of task 3 by a plain `grep`, whatever the start lines of the arms said | 10-21 task 3 verify (the part that was there); helper `not_run` | fixed, stricter: the line is no reading beside a start line of OS-21-1, OS-21-2 or OS-21-3 |
| The start line of an arm's step was written only with the reply "OS-21-<n> done", so a stop inside the step could leave a deployment without a record line | 10-21 task 2 | fixed: point (0); the saved preflight is read as well, so the check does not rest on that line alone |
| On its own exit `G14: not met`, task 3 of plan 10-13 did not ask whether a reopened window was closed again (the first window is asked by the task 2 verify) | 10-13 task 3 verify | fixed, one conjunct: equal counts of `station reopened` and `station closed again` lines. This is the plan's own outcome exit, not the leading branch; it is the same state and the same line, so it was closed in the same pass. If the orchestrator reads "touch nothing else" more narrowly, this conjunct and its `fails_when` clause are the one change to take out |
| A write run after the end would have been held by the outcome line (`owner-go`), so the layer of plan 10-17 could not have been put back under rule V-15 | helper `owner-go`; rule V-15 | fixed: a write run whose report line reads `<UTC time> report <write id> cleanup ...` is not held; its report, its go and its write lines are asked as before |

---

## 5. D8-22

`training: not run (owner)` and `scoring: not run (no model)` of plan 10-18 are registered in rule G12-1 (revision 8 sentence of the rule; revision 8 note, point 7). A registration only: both lines were already written by the plan, accepted by its verifies and, for `owner`, by the not-run table of step OS-18-1 in the helper. Status: fixed.

---

## 6. Carried to execution (the complete current list)

Three groups: the 14 rows of revision 7 that still stand, the 16 warnings of iteration 8 that this revision does not fix, and what revision 8 itself leaves to a run. The 11 info items of iteration 8 follow in their own table.

### 6.1 Rows of revisions 5 to 7 that still stand

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| A7-3 (part) | The scripts `env.sh` and `arm.sh` that later plans write for themselves are not grepped for the mode line (A8-25 names the same for the scratch copy of plan 10-05) | 10-12 task 1, 10-14 task 2, 10-17 task 1, 10-19 task 1 | `run` fails a trace whose `effective_config.deployment_mode` is not `multi-tenant`; `logged --need NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant` on every rebuild command |
| F7-1 (part) | That the start check was run before the report of a write run and before the label read of 10-13 task 2 has no saved output (10-10 and 10-22 save theirs) | 10-04, 10-13, 10-14, 10-17, 10-19 at each write run | `owner-go` afterwards: a go at or after an outcome's question line without the owner's line fails; the phase verifier runs `stop-answers --plan <plan id>` |
| A7-5 (info) | The registered query `operator-account` shows the account is separate, not its admin row and its three memberships | 10-04 task 4 | the first admin-route call of write run W-13-0 or W-14-1 answers 401 or 403 without them; the phase verifier reads the two tables |
| C7-22 (info) | The tenant key in `tenant-data-e.request.json` is not compared with organisation E's | 10-14 task 3 | the phase verifier compares the key of the saved request with the hash of E in the site record; a request with L's key cannot return zeros after W-14-1 |
| D7-13 (info) | A source of several files can need a further write run, with its own stop, when a further file's repeated dry run gives other counts | 10-17 tasks 1 and 2 | `owner-go --all W-17` checks every id the plan makes; `term-applies` checks every apply against its dry run |
| C7-11 (part) | That no label changed between the last read and the promotion follows from the closed station, not from a comparison of the two reads | 10-13 task 3 | `real-freeze` reads G14-3 again from the promoted file; a difference ends the plan with `G14: not met: no real set` |
| Beside the issues (revision 7) | That the import route accepts the header-only export of an empty layer as a `replace` and returns the empty hash was read in the code, not run; revision 8 uses the same restore for the cleanup write run | 10-17 task 3, with no kept source or on the ended path | `layer-state --build-label` (`restored`) on the normal path and `layer-state --equals-label 'layer before'` on the ended path fail when the hash after the restore differs from the line `layer before` |
| D6-22 (part) | That `window_end` of the usage line is the end time the owner replied, and that the report was saved after it | 10-15 tasks 2 and 3 | the phase verifier compares `window_end` in `usage-pilot.jsonl` and `usage-stage1.jsonl` with the reply and the save time of the report; `spend` checks hash, key label, order and overlap |
| D6-23 (part) | That the line `GPU billed amount` is the total of the saved statement | 10-18 task 1 | the phase verifier reads the statement under `finetune/provider-usage/` against the line; the verify fails above $25.00 |
| A6-1 (part) | That `exp3.py` as written writes `run-head.txt` before any arm | 10-07 task 2 | the task's verify: `FAIL pushed: ... holds no starting commit` |
| A6-2 (part) | That the probe members resolve to R and E | 10-05 task 3 | `isolation --full R` fails when R's probes return no sources; `g2-5-members.log` names the rows made and removed |
| B6-5 (sweep) | Every CLI of the phase loads `.env.local` when present; only 10-10 task 3 checks its checkout by itself | 10-13 tasks 1 and 2, 10-19 task 1, 10-14 task 3, 10-17 (the local processes) | `preflight` of the plan's steps refuses a checkout with a `.env*` file; for a task without a step, `ls -a` before the first command (rule V-7) |
| D6-17 (sweep) | The backfill lines of 10-05 and 10-14 still pipe through `tee` | 10-05 task 2, 10-14 task 2 | the saved reports' own lines and the ingest checks of G2-3 and G9-2; `${PIPESTATUS[0]}` when the executor writes the line |
| C5-14 (sweep, revision 5) | The ingest checks behind G2-3, G2-4, G2-5 and G9-2 rest on read queries the executing session writes, not on registered queries | 10-05 task 3, 10-14 task 2 | the saved query texts and unedited answers (`baseline/g2-queries/`, `runs/l-index/g9-queries/`), which the verifier runs again |

### 6.2 Warnings of iteration 8 (not fixed in revision 8)

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| A8-11 | The task 3 verify of plan 10-02 passes once the manifest exists and the task 4 verify neither negates the wait line nor compares the tokens, so a corpus above 20 M tokens could close the plan without the owner's reply | 10-02 task 4 | the verifier sums `tokens` in `manifest.csv` and fails above 20 M unless the record carries the owner's relayed reply |
| A8-12 | The task 2 verify of plan 10-01 does not negate `waiting for the owner: project facts`, and an earlier correct line beside a later bad one can pass | 10-01 task 2 | the verifier checks the last `project status`, `region` and `organisation plan` lines and that no wait line remains |
| E8-2 | When an arm's real read is `not run (cap)` mid-run while a candidate exists, the plan does not name the public-kind reading the verifies accept | 10-21 task 2, the executor | the task 2 verify fails loudly in `scorecard-runs` or `public-kind` |
| E8-3 | The non-gating golden v1 TEST table of plan 10-23 has no branch for a golden-test read that was not run or failed | 10-23 task 1, the executor | the phase verifier checks the non-gating table against the lines `read <arm>.golden-test` of plan 10-21 |
| B8-1 | `stop-answers ... \| tee .../dry-runs/start-check.txt` runs before any step creates `dry-runs/`, and no `mkdir -p` precedes it | 10-22 task 2 | the task 2 verify: `grep '^ok stop-answers' dry-runs/start-check.txt` (loud, before any write) |
| C8-11 | On a reopened window the export returns only the later batch, and a batch of no-answer items alone reads `G14-3 before promotion: FAIL (0 of 0 ...)`, so the way back for a no-answer shortfall cannot reach both readings PASS without an answerable question | 10-13 task 3, the executor on a no-answer shortfall | the output of `real-labels --golden` names `0 of 0 answerable` |
| C8-12 | The reviewer's brief says "one category out of three per item", while the label route forces a no-answer category exactly when `answerable` is false | 10-13 task 1, the writing brief | the G14-5 reading of `real-labels` |
| C8-13 | The session names review item ids for relabelling, and the panel shows the id only in DOM attributes | 10-13 task 2, the executor at a `labels before promotion` wait | a second `real-labels` read that still lists the same ids |
| D8-11 | `layer-state --build-label` checks that the named build is kept and matches its last apply, and never reads the `terminology union:` lines | 10-17 task 3 | the phase verifier derives the build of rule G10-9 from the union, dense and kept lines and compares it with `final layer build` |
| D8-12 | `term-applies` cannot tell a first file sent by `merge` (delete 0) from one sent by `replace`; the responses do not record the mode | 10-17 tasks 2 and 3 | the verifier compares the layer's entry count after each build (export or versions read) with that build's line `entries after import` |
| D8-13 | `lexical dictionary: not run (no source kept)` is matched by its own line, without its cause in `terminology.md` | 10-19 task 3 | the verifier cross-reads `terminology.md` for `final layer build: restored` or `terminology arms: not run (` |
| A8-21 | `ranks.jsonl` holds no top-10 chunk ids or versions of arm 0, so `wrong_version_in_top10` cannot be derived from a saved file | 10-07 task 2, when `exp2.py` is written before the stop (it saves the arm-0 top-10 chunk id, lineage and version per item) | the phase verifier recomputes `wrong_version_in_top10` from the saved top-10 file and flags the cause when no such file exists |
| A8-22 | The G3-3 composition reading, the G3-4 per-type error reading and the rejection-rate part of G3-5 are grepped from lines a session wrote | 10-06 task 3 | the phase verifier recomputes G3-3 from `golden-v1.jsonl`, G3-4 from `spotcheck.json` and the G3-5 rejection rates from `review/returned.csv` |
| D8-21 | After decision 46 (a) on `GPU billed amount above the cap`, nothing says that the old line of `usage-gpu.jsonl` is replaced by the line from the corrected statement | 10-18 task 1, the continuation run | `spend --steps OS-18-1` recomputes and fails on a doubled line |
| D8-23 | A non-zero A6, A7-outside or A8-outside count fails the verify without a named stop line in the task | 10-15 task 3 | `stop-answers` in the task 3 verify holds the plan as a wait |
| D8-24 | The consent grant line in `operations-10-15.md` is read by no verify except a negated `grep` that passes on a missing file (T-10-75, high) | 10-15 task 3 | the phase verifier checks the operations file for the grant line whenever `owner started OS-15-1` stands |

D8-22: fixed (section 5), not carried.

### 6.3 What revision 8 itself leaves to a run

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| R8-1 | The cleanup lines `station closed: ...`, `pod and volume deleted: yes`, `local processes after the end: none running` and `probe members left after the end: 0` are written from the owner's reply or after the session's own command and are not recomputed from a file | the last task of 10-05, 10-13, 10-14, 10-17, 10-18 on the ended path | the verify fails without the line; the phase verifier reads `g2-5-members.log` (as many removals as writes) and the output of `stack.sh stop`, and asks the owner for the host account's pod list |
| R8-2 | A wrapper call that dies between starting and stopping its application process (`arm.sh`, `cold.sh`, `prompt-arm.sh`; the one process of 10-10 task 2 and of 10-19 task 1) leaves a local process, on every path, and no line asks for it | 10-10 task 2, 10-12, 10-16, 10-17, 10-19, when the wrapper is written (a shell trap ends the process on every exit) | rule V-14 (revision 8) tells the session to end a process left running; the phase verifier lists the processes of the run checkout |
| R8-3 | Between a stop of 10-21 task 2 that follows a deployment and the owner's answer to decision 46, the eval endpoint stays enabled on the public address (the secret lives only in the owner's terminal); nothing is skipped, the restore waits for the answer | 10-21 task 2 (the stop report says so) and the owner | after the answer: the task 3 verify, on both answers. Before it: none; the restore's preflight fails while the stop line stands |
| R8-4 | The statistics rebuild that follows a roll-back on the ended path of plan 10-19 has no saved output (it has none on the normal path either) | 10-19 task 3 | `rag:lexstats -- check` in a BM25 process, which the verifier can run; the roll-back itself is read by `logged` |
| R8-5 | `probe_g25.py --remove-only` finds the members by the address form the script gives them; that form is fixed when the script is written | 10-05 task 3 | `g2-5-members.log` after the mode ran; the phase verifier counts `member` rows of R and E |

### 6.4 Info items of iteration 8 (carried as they stand)

| Id | What the item says, in one sentence | Plan and task | Check, where one exists |
|---|---|---|---|
| A8-13 | The acceptance line "names the production branch" of 10-01 task 3 is not checked by its verify | 10-01 task 3 | the phase verifier reads the README line of the production branch |
| A8-14 | On the G5-9 repair path a rerun repeats paid step OS-03-1 under the same id and cap, and the plan does not say so | 10-03 task 2, the continuation run | `auto-step` and `spend` over the usage file, which counts both attempts against the cap |
| A8-15 | "At least 30 norm-citing" and "no-answer about TRAIN groups outside the subset" (D-15) are not checked by a verify | 10-03 task 2 | the phase verifier counts both in the private question file |
| B8-2 | The start check through `\| tee` does not stop the shell at call time; only the later verify catches it, and both routes are dry | 10-10 task 2, 10-22 task 2 | the verify greps `ok stop-answers` in the saved file |
| B8-3 | The repair after `plan 10-11 stopped: G7-9 FAIL` (route (a)) is not described; route (b) is executable | 10-11 task 2, the continuation run | the readings of G7-9 in the task 3 verify after the repair |
| C8-14 | The order check of `real-labels` compares line positions, not times | 10-13 task 2 | none needed (harmless) |
| C8-15 | The task 3 verify of plan 10-13 accepts `G14: not met: no real set` with the outcome line on any path | 10-13 task 3 | the outcome line is the end of the phase; since revision 8 the same exit also counts the closing lines of reopened windows |
| A8-23 | In 10-05 task 1, 10-06 task 1 and 10-07 task 1 an early wait comes before the sentence that creates the record | those tasks | loud: the verify fails on the missing record file |
| A8-24 | A replacement operator account after the shared-mailbox wait is not named as a new write run W-04-2 | 10-04 task 4 | `owner-go --all W-04` |
| A8-25 | The verify of 10-05 task 1 checks the saved copy `baseline/env.sh`, not `$S/env.sh` | 10-05 task 1 | already carried as A7-3 (part): `run` reads the deployment mode in the trace |
| D8-25 | An owner error before the pod exists has no named reading and falls to the generic stop of rule V-14 | 10-18 task 1 | `stop-answers`; since revision 8, after such a stop and answer (b), task 3 asks for `pod and volume deleted: yes` |

---

## 7. Registrations of revision 8, and new owner-facing points

Listed in the revision note at the top of `10-GATES.md` (bullet "Revision 8", seven points). The diff of the gates file is additions only: one new line (the note) and one sentence appended to each of six rule cells (V-14, V-15, G10-9, G12-1, G16-11, G16-12); a script compared every removed line with its replacement.

New record lines, written only on the ended path: `local processes after the end: none running`, `probe members left after the end: 0`, `layer after the end: version <n>, entries sha256 <hash>`, `write <write id>: not made (plan ended)`, `write <write id>: not made (plan ended, nothing to restore)`. New report form of a write run: `<UTC time> report <write id> cleanup ...`. New mode of a scratch script: `probe_g25.py --remove-only`. New saved files: `runs/terms/imports/versions-after-end.response.json`, `restore.<file>.dry-run.response.json`, `restore.<file>.apply.response.json`. Registered readings (D8-22): `training: not run (owner)`, `scoring: not run (no model)`.

Helper: 54 commands, none new. Changed: `stop-answers` (flags `--unless-step`, `--unless-label`, `--closed-label`, `--preflight-dir`), `preflight` (a cleanup step is not held by an outcome line), `not_run` and with it `owner-started` and `preflight` (the reading of step OS-21-5), `owner-go` (a write run reported as `cleanup`), `layer-state` (flag `--equals-label`). It stays read-only, standard library, no network.

Owner-facing points (`OWNER-STEPS.md`, two sentences added; no new decision, no change to `MILESTONE-DELTA.md`):

1. After answer (b) to decision 46 a plan starts nothing more, but it still cleans up what it opened, and the session may ask the owner once more: the restore of the site (step OS-21-5, with its preflight) after any arm was deployed; closing the review station and deleting its `.env.local` and its key; deleting the pod and its volume; one go for a write run reported as `cleanup` (plan 10-17); stopping a local stack the owner started (plan 10-05).
2. A stop of plan 10-21 that follows a deployment says in its report that the eval endpoint is enabled until the restore (carry row R8-3).

---

## 8. Self-check results

| Check | Result |
|---|---|
| `python3 -I <scratchpad>/probe.py` | `ISSUES 0` (23 plans, 10 waves, 54 helper commands defined, none unused) |
| `bash -n` on every `<automated>` block (`rev6/bashn.py`) | 69 blocks, 0 failures |
| Helper calls parsed by the helper's own argparse (`rev5/flagcheck5.py`) | 559 invocations, 54 commands used, 0 failures, 4 prose forms skipped (the same four as in revision 7) |
| `check.decision-coverage-plan` | 63 of 63 covered |
| `verify.plan-structure`, all 23 plans | valid, 0 errors (2 warnings, as in revisions 5 to 7: 10-02 and 10-18) |
| `git diff 495a5a30 -- configs` | empty |
| `git status --short` | 12 modified files and this ledger, all under the phase directory or `.planning/research/legal/`; no git write was made |
| Helper fixture self-test (`runall.sh`, nine parts) | 164 + 28 + 71 + 147 + 137 + 90 + 93 + 351 + 102 = 1,183 cases, 0 unexpected. Part 9 is new (102 cases, section 3); parts 1 to 8 are unchanged and pass with the revision-8 helper and plans |
| The revision-7 helper on a record of plan 10-21 ended after a deployment | leading branch of the task 3 verify: `ok stop-answers`, exit 0 (the defect); preflight of step OS-21-5: `... carries a phase outcome line; step OS-21-5 is not started without the owner's line ...` (the restore could not start). The revision-8 helper on the same record: the leading branch fails with `step OS-21-2 of plan 10-21 may have started ...` |
| Gates diff | additions only: 6 rule cells appended to, 1 new line |

Files changed: `10-05-PLAN.md`, `10-13-PLAN.md`, `10-14-PLAN.md`, `10-17-PLAN.md`, `10-18-PLAN.md`, `10-19-PLAN.md`, `10-21-PLAN.md`, `10-GATES.md`, `10-PLAN-INDEX.md`, `10-VALIDATION.md`, `checks/phase10_checks.py`, `.planning/research/legal/OWNER-STEPS.md`, and this ledger. The other sixteen plan files are byte-identical to revision 7.
