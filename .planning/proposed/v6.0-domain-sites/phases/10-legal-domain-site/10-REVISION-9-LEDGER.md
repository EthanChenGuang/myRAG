# Phase 10 v2, revision 9: progress ledger

Targeted re-check after revision 8 (`10-PLAN-CHECK-V2-ITER9-ISSUES.md`: 2 blockers, 6 warnings, 1 info item). The scope of this revision was fixed to four issue ids: the blockers E9-1 and F9-1 and the warnings E9-2 and E9-3. Everything else of that list (E9-4, F9-2, F9-3, F9-4, F9-5) is carried (section 6.5). Planning documents only: no product path was edited, no evaluation was run, no network call was made and nothing was committed. `configs/` is untouched (`git diff 495a5a30 -- configs` is empty). No cap, seed, metric, keep-rule threshold or arm file changed, no task was added, no task type changed and no owner decision is new.

Status: the four ids are closed (sections 1 to 4). The sweep of E9-1 found the same defect in one more plan, 10-17, fixed by the same check (section 2). Section 6 is the complete current carry list: the tables 6.1 to 6.4 of the revision-8 ledger as they stand (this revision fixes none of their rows), the five carried items of the re-check, and what revision 9 itself leaves to a run.

Every code claim below was read in the helper before the fix was written; paths are relative to the repository root, `P` stands for `.planning/proposed/v6.0-domain-sites/phases/10-legal-domain-site`.

---

## 1. E9-1: the state that is restored is the state from before the first deploy

The defect. After decision 46 (a) the continuation run "runs the stopped task again from its first step" (rule V-14, revision 7). The first step of task 2 of plan 10-21 recorded the deployment's variables "as the state to restore". After a stop that follows a `deploy`, those are the variables of an arm, so a task run again made the arm's state the baseline; task 3 restored to it and wrote `environment restored: yes`. No verify read where the baseline came from.

The fix.

| Where | What |
|---|---|
| `P/10-21-PLAN.md` line 155 (task 2, first paragraph) | The recording is made once, before the first `deploy` of the plan, as lines of `eval/reports/phase-10-live/scorecard.md`: `state to restore recorded: <UTC time, YYYY-MM-DDTHH:MM>, <n> variables` and one line `state to restore: <NAME> <SHA-256 of its value>` per variable of the production environment, each name once (the word `unreadable` in place of the hash for a value the read call does not return, which is the case of a variable set as Sensitive on Vercel); the record is committed and pushed with them before the first preflight is printed. A task run again keeps these lines whenever a step of an arm may have started (a start line of OS-21-1, OS-21-2 or OS-21-3, or a saved preflight of one of them that ends `ok preflight`), and takes no start line out of the record. Only while no step of an arm may have started may it record anew, replacing the lines |
| line 78 (rule bullet "Going on after a stop") | The one thing that "from its first step" does not make again |
| line 208 (task 3, the `restore` subcommand) | "Recorded at the start of task 2" is the first recording; what the script uses for it, it takes before its first `deploy` and at no later time |
| line 210 (task 3, after the owner's reply) | The session writes what the read calls show after the restore as lines `state after restore: <NAME> <SHA-256 of its value>`; `environment restored: yes` only when both lists hold the same names with the same hashes |
| line 218 (task 3 verify) | `first-state --plan 10-21 --record $R --names 'state to restore' --equals 'state after restore'` on both branches that require the restore: the ended path (after `--closed-label 'environment restored: yes' --closed-label 'eval endpoint disabled: yes'`) and the normal path (after the two greps of the same lines) |
| lines 29, 75, 219, 248, 269 | The truth of rule G16-11, the bullet "Cleanup after the end", `fails_when`, threat T-10-98 and the list of record markers say the same |
| `P/checks/phase10_checks.py` lines 2147 to 2206 (`FIRST_STATE`, `cmd_first_state`), line 3172 (the command) | New command `first-state` |
| `P/10-GATES.md` line 16 (note, point 1), line 106 (V-14), line 330 (G16-11) | The registered sentences |

What `first-state --plan 10-21` fails on: no line or more than one line `state to restore recorded: ...` (a second recording); a recording line without its time; a recording later than the first start line of a step of an arm, read wherever that start line stands in a line, so also behind `earlier attempt (...)`; with `--names`, a variable listed twice or another number of lines than the recording line says; with `--equals`, lines after the restore that do not hold the same names with the same second word, the hash or `unreadable` (the message names the variables, never a hash), or two lists after the restore.

What it cannot read (carried, rows R9-1 and R9-2): the lines are written by the session from read calls, because a saved answer would hold the values; and a recording replaced in place after a preflight of an arm passed, while no start line of that step stands, shows no time to compare with (that needs two rules broken at once: point (0) of task 2, which writes the start line as soon as a `deploy` is reported, and the rule above).

The stop report of task 2 (point (0)) was not changed: the plan does not need a sentence about the baseline there, because the rule is in the first paragraph of the task and in the bullet "Going on after a stop", which the continuation run reads. Its content stays carried as E9-4.

The property, as it now stands: after a stop that follows a deploy and answer (a), a task run again that records the state again fails the task 3 verify on both paths (a second line, or a recording later than the first start line); with the first recording kept, the verify passes only when the lines after the restore equal it.

---

## 2. The before-state sweep (E9-1)

Every recorded "before" state that a later restore, roll-back or cleanup compares against, on the path of decision 46 (a). A task is run again only when that task stopped, so the question for each recording is whether its own task changes the state after the recording.

| Plan | Recorded before-state | Where it is recorded | What compares against it later | Can a task run again from its first step overwrite it after the state changed? | Fix, or safe because |
|---|---|---|---|---|---|
| 10-05 | none for the local stack; for the probe members the log `eval/golden/private/legal/baseline/g2-5-members.log` | task 3, written by `probe_g25.py`, one line per write and per removal | the cleanup `probe_g25.py --remove-only` and the line `probe members left after the end: 0` | no: the script appends to the log and never rewrites it, and `--remove-only` finds the members on the site by their address form, not from a recorded state | safe because no baseline is compared. The count of made against removed lines stays carried (F9-4, R8-1) |
| 10-13 | none for the review station (its cleanup is one closing line per window, counted against the lines `station reopened`) | n/a | n/a | n/a | safe because nothing is recorded before |
| 10-13 | the review items of R before the first batch: `real/check-item.request.json` and `.response.json`, line `route check item key`; the grant read `expert-grant-before.*` | task 1 | a guard, no restore: `real-freeze` in task 3 (the check item was not promoted), `sql-expect --name expert-grant` in task 1. Plan 10-13 removes nothing from R on any path | task 1 is run again only after a stop of task 1; a read saved when more than the check item exists fails `real-freeze` (the answer must hold exactly one row with the recorded key) | safe because no restore reads it and an overwrite is loud, not silent (row R9-6) |
| 10-17 | the terminology layer of L before the first import: the export file, `runs/terms/imports/versions-before.response.json`, line `layer before: version <n>, entries sha256 <hash>` | task 1, just before the report of write run W-17-1 | the final layer `restored` of rule G10-9 (`layer-state --build-label`), the cleanup on the ended path (`layer-state --equals-label 'layer before'`), and the restore itself, which sends the export | **yes**: task 1 holds the first import. After a stop of task 1 that follows it (for example `plan 10-17 stopped: no import wrote an entry`, whose `replace` import may have deleted entries) and answer (a), the task run again exported and recorded the layer as it then was; `layer-state` reads the last line `layer before` and the overwritten answer, and passed | **fixed**, the same defect: the line carries the time of its read (`..., recorded <UTC time>`), the export, the saved answer and the line are made once and kept once a line `owner go W-17-<n>` stands (10-17 lines 84 and 121), and `first-state --plan 10-17` is called in the task 1 verify (line 138) and on the ended path of the task 3 verify (line 217); `fails_when` lines 139 and 218; rule G10-1 (gates line 217) |
| 10-19 | organisation R before the plan: `runs/structure/r-state/before.request.json` and `.response.json`, line `R before: <chunks> chunks, lexical version <v>` | task 1 | a guard, no restore: `index-state` in task 3 (`organisation R unchanged: yes`, rule G8-5) | task 1 is run again only after a stop of task 1. Before that the plan has made at most the three writes of W-19-1 (the profile row, the rule set of L, the header template of L); none rebuilds anything. The rechunk and the relexes are in tasks 2 and 3, which do not record this line | safe because the recording always precedes every rebuild of the plan, and no restore reads it |
| 10-19 | the chunking status before `create`: `runs/structure/status-before.txt` | task 1, for the report of W-19-1 | a guard, no restore: `chunking-status` in the task 1 verify (rule G11-2, T-10-91) | yes, after `create` was run; not silently: a before file that already lists `rules-768` fails `chunking-status` (`profile rules-768 already existed before create`) | not the same defect (loud, and nothing is put back from it); no change. The plan does not say that the first file is kept: row R9-6 |
| 10-19 | none for the relexes of L: the roll-back is a relex with the switch off, its target is fixed by the switches on its command line (`logged`) and by lexical version 2 (`index-state` of L after the roll-back, `sql-expect`) | n/a | n/a | n/a | safe because no recording exists that could be overwritten. Seen beside the sweep: row R9-7 |
| 10-19 | none for the candidate profile `rules-768` and its chunks | n/a | kept on every path, never activated | n/a | safe because nothing is put back |
| 10-21 | the variables of `rag-leg` before the first deploy | task 2, first paragraph | step OS-21-5 and `environment restored: yes` (task 3) | **yes**: E9-1 | **fixed** (section 1) |
| beside the list: 10-12, 10-14 | `R before` (10-12 task 1); `R rows before`, `E rows before` (10-14 task 1) | task 1 of each | guards (`index-state`; the row counts of task 2), no restore | task 1 of each makes no change of an index; the changes of these plans come in later tasks, which do not record these lines | safe, for the reason of the first 10-19 row |

Result: the defect stood in two plans (10-21, 10-17) and is fixed in both by one command. Two recordings are guards whose overwrite is loud (10-13, 10-19; row R9-6). The other rows record nothing that is compared later, or record it before any change the plan makes.

---

## 3. F9-1: the `cleanup` exemption of `owner-go`

The defect. Revision 8 exempted a write run from the `after outcome:` gate when every report line of its id reads `cleanup` directly after the id. Nothing tied the exemption to the plan's own end: a write run of any plan whose report says `cleanup` passed `owner-go` after the outcome line of another plan.

The fix (helper only; `P/checks/phase10_checks.py`): `ended_by_owner` (lines 495 to 504) returns the time of the answer `decision 46 (<plan id>): (b) <UTC time>` from a record that carries, in the same file, the plan's own outcome line `legal scorecard: not built (plan <plan id> stopped: ...; owner decision 46)`; `cmd_owner_go` (lines 479 and 480) grants the exemption only when that time exists for the plan of the write id and the go is at or after it. The records read are the one given with `--record` and every record under `--rec`. A `cleanup` report without this is an ordinary write run: the gate applies. Rule V-15 (gates line 107) and the note (line 16, point 4) register it; the docstring of `cmd_owner_go` says it.

The real path of plan 10-17 still passes: the continuation run writes the three lines of the end into `terminology.md`, the cleanup write run is reported, the owner gives the go after that, and `owner-go --all W-17` reads `terminology.md` both as `--record` and under the default `--rec`. Run as written in the fixture self-test (part 9, the cases of the 10-17 verify with a cleanup write run; part 10, the same verify with the outcome line of another plan beside it, with the go before and after the answer).

One reading to know: a `cleanup` report whose go is earlier than the answer (b) is not exempt, so it fails whenever a phase outcome line holds it (the fixture: another plan's question line stands at the go). When no outcome line stood at the go, it is an ordinary write run made before the outcome and passes, as every write run before an outcome did before revision 8.

---

## 4. E9-2 and E9-3

**E9-2.** `restore: not needed (no deployment was made)` passed beside a passed preflight of an arm when no start line stood: `not_run` and the grep of the verify read only start lines, while `stop-answers --unless-step` read `step_opened`. One definition now (`deploy_owed`, helper lines 393 to 401): a step of an arm may have deployed when `step_opened` holds (its start line, or its saved preflight that ends `ok preflight`), unless it has no start line and the record carries `owner ran no deploy for <step id>: <UTC time, YYYY-MM-DDTHH:MM>`. `not_run` uses it for the reading of step OS-21-5 (line 352), with the preflight directory of the caller (`owner-started`, line 2127) or the default one (`preflight`). `stop-answers --unless-step` is unchanged and rests on the same `step_opened`: beside a passed preflight the leading branch does not pass, with or without the owner's line, so the reading has to be on record.

The grep of the task 3 verify (10-21 line 218, both branches) no longer names the arms: the alternative reads `grep -q '^restore: not needed (no deployment was made)' $R && ! grep -Eq '^([-*] )?`?owner started OS-21-5: ' $R`. Directly before it `owner-started ... OS-21-5` has passed, which it does either with the reading accepted and no start line of step OS-21-5, or with the reading refused and the start line with its passed preflight; so the alternative passes exactly when the helper accepted the reading, and the definition lives in one place. This is the one replacement of characters in a plan file (twice `OS-21-[123]` by `OS-21-5`); with the stricter `not_run` it is stricter, not weaker.

The owner's line is written only from the owner's reply as the orchestrator relays it (10-21 lines 58, 75, 206, 214; `OWNER-STEPS.md` line 358). Beside a start line of the same step it changes nothing. Rule G16-11 (gates line 330; note line 16, point 2).

**E9-3.** `score-arm.sh` runs `restore`, and refuses every other subcommand, under `P10_STEP=OS-21-5`, and runs `restore` under no other step (10-21 line 157; rule G16-11, gates line 330; note point 3). No contained check exists: the script lives in the scratch directory and no saved file shows which subcommand ran under which step. It is stated as a requirement on the script and carried as row R9-4.

---

## 5. Helper changes

55 commands, one new: `first-state` (flags `--plan`, `--record`, `--names`, `--equals`). Changed: `not_run` (optional third argument; the reading of step OS-21-5 by `deploy_owed`), `owner-started` (passes its `--preflight-dir`), `owner-go` (the `cleanup` exemption). New functions: `deploy_owed`, `ended_by_owner`, `cmd_first_state`; new table `FIRST_STATE` (plans 10-17 and 10-21). The helper stays read-only, standard library, no network. On every path not named here its behaviour is unchanged: with the helper change alone and the plans of revision 8, the nine parts of the fixture self-test gave 1,182 of 1,183 results as before; the one that changed is the case `restore: not needed` beside a passed preflight of an arm, which is E9-2.

---

## 6. Carried to execution (the complete current list)

Six groups. 6.1 to 6.4 are the tables of the revision-8 ledger as they stand; this revision fixes none of their rows. 6.5 holds the items of the targeted re-check that were not in scope. 6.6 holds what revision 9 itself leaves to a run.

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

D8-22: fixed in revision 8 (section 5 of `10-REVISION-8-LEDGER.md`), not carried.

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

### 6.5 Items of the targeted re-check that were not in scope (carried as they stand)

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| E9-4 (warning) | The stop report after a deploy says only that the eval endpoint is enabled until the restore; what it has to tell the orchestrator is not specified (the endpoint is enabled on `rag-leg.laoxiang.app`, the scopes are R and L only, the secret is only in the owner's terminal, the restore waits for the answer to decision 46, and both answers lead to the restore) | 10-21 task 2, point (0) | the phase verifier reads the stop report for that sentence (the same state as row R8-3) |
| F9-2 (warning) | In plans 10-17 and 10-14 the local application process is started before the line the leading branch reads (`layer before: ...`, `owner go W-14-<n>`); a stop in between and answer (b) pass with the process possibly running | 10-17 task 3, 10-14 task 3 | `stop-answers --unless-label` on a line written when the process is started; until then rule V-14 (revision 8) tells the session to end a process left running, and the phase verifier lists the processes of the run checkout |
| F9-3 (warning) | On the ended path of plan 10-19 the statistics rebuild that follows a roll-back is not checked (the same as row R8-4) | 10-19 task 3 | `logged` on the two saved statistics outputs when the base scores with BM25; `rag:lexstats -- check` in a BM25 process |
| F9-4 (warning) | `probe members left after the end: 0` is read by `--closed-label` only; the made and removed lines of `g2-5-members.log` are not counted (part of row R8-1) | 10-05 task 3 | the count of made against removed lines in `g2-5-members.log`; the phase verifier counts the `member` rows of R and E |
| F9-5 (info) | For `probe_g25.py --remove-only` the scratch script may be gone in a continuation session; the plan does not say to write it again | 10-05 task 3, the continuation run | `g2-5-members.log` after the mode ran (row R8-5) |

### 6.6 What revision 9 itself leaves to a run

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| R9-1 | The lines `state to restore: ...` and `state after restore: ...` are written by the session from read calls and are not recomputed from a saved answer, because a saved answer would hold the values; `first-state` compares the two lists and their order in time, not the deployment, and a value the read call does not return (`unreadable`, a Sensitive variable) is compared by its name only | 10-21 tasks 2 and 3 | the phase verifier reads the variable names of `rag-leg` (names only) against the lines `state to restore: ...`, which is the check the re-check named for E9-2; `git log -p -- eval/reports/phase-10-live/scorecard.md` shows whether the recording changed after its first commit |
| R9-2 | A recording replaced in place after a preflight of an arm passed, while no start line of that step stands, is not seen by `first-state` (the saved preflight carries no time); it needs two rules broken at once | 10-21 task 2, the continuation run | the history of the record, as in R9-1; `owner-started` in the task 2 verify asks every step that ran for its start line |
| R9-3 | Where `score-arm.sh` keeps the values that its first `deploy` replaces or removes is not specified (the record holds hashes, the script files hold no key value), and it was not specified before this revision either; after a stop that outlasts the owner's terminal, or after the scripts were written again, the script may no longer have them. `deploy` removes every `RAG_*` variable that is no pair of the arm and no constant of rule V-7, and Vercel does not return the value of a Sensitive one (`RAG_SIDECAR_SECRET`, when it is set), so that value cannot come from a read | 10-21 task 2 (when the script is written) and task 3 | loud, not silent: `first-state --equals` fails until the lines after the restore hold the names and hashes of the first recording, so a restore to another state cannot close the plan; a variable can be set back by hand from the site record of plan 10-04 |
| R9-4 (E9-3) | That `score-arm.sh` runs `restore` and nothing else under step OS-21-5, and `restore` under no other step, is a requirement on a scratch script; no saved file shows it | 10-21 task 2 | the phase verifier greps `score-arm.sh` for the binding of subcommand and step; a `deploy` or a read under OS-21-5 would also need an owner command that no session prints |
| R9-5 (E9-2) | `owner ran no deploy for <step id>: <UTC time>` is the owner's statement, written by a session from the relayed reply | 10-21 task 3 | `owner-started` refuses the reading without the line; the phase verifier reads the deployment list of `rag-leg` for a production deployment after the passed preflight |
| R9-6 (sweep) | A before-read that only a guard uses is saved again when its task is run again after the plan changed the state: `status-before.txt` after `create` (10-19), the read of the review items when more than the check item exists (10-13); the guard then fails, and the plan does not say that the first file is kept | 10-19 task 1, 10-13 task 1, the continuation run | loud: `chunking-status` (`profile rules-768 already existed before create`), `real-freeze` (the answer must hold exactly the check item) |
| R9-7 (beside the sweep, not swept) | A cleanup line or a saved roll-back output of an earlier attempt can still stand when a task that is run again creates the state anew and the plan is then ended: read for the stemming relex of plan 10-19 (`stemming rolled back: yes`, `relex-stem-rollback.txt`); not followed through the other plans, not run | 10-19 task 3, and the last task of the plans of the revision-8 sweep, on the path (a) then (b) | the phase verifier compares the file times of a relex output and its roll-back output and reads L by the registered query `index-state` (lexical version 2); a reopened station of plan 10-13 has its own line pair |

---

## 7. Registrations of revision 9, and owner-facing points

Listed in the revision note at the top of `10-GATES.md` (line 16, four points). The diff of the gates file is additions only: one new line (the note) and one sentence appended to each of four rule cells (V-14, V-15, G10-1, G16-11); a script compared every changed line with its earlier text, character by character (0 characters removed).

New record lines: `state to restore recorded: <UTC time, YYYY-MM-DDTHH:MM>, <n> variables`, `state to restore: <NAME> <SHA-256 of its value>`, `state after restore: <NAME> <SHA-256 of its value>` (`unreadable` in place of the hash for a value the read call does not return), `owner ran no deploy for <step id>: <UTC time, YYYY-MM-DDTHH:MM>` (plan 10-21). Changed form: `layer before: version <n>, entries sha256 <hash>, recorded <UTC time, YYYY-MM-DDTHH:MM>` (plan 10-17; the earlier form is its beginning, so `layer-state` and every grep read it as before). No new file is saved.

Stricter, not weaker: `restore: not needed (no deployment was made)` is refused in one more case; the `cleanup` exemption needs the plan's own end; the restore is read against the first recording. Nothing that failed before passes now.

Owner-facing (`OWNER-STEPS.md` line 358, one sentence added; no new decision, no change to `MILESTONE-DELTA.md`): the restore goes back to the state recorded before the first deploy; when the preflight of an arm's step passed and no `deploy` was run for it, the owner says so and the session records the line.

Other documents: `10-PLAN-INDEX.md` (title, the paragraph "Revision 9", the two rows of plans 10-17 and 10-21 in the cleanup table), `10-VALIDATION.md` (section "Revision 9 additions").

---

## 8. Self-check results

| Check | Result |
|---|---|
| `python3 -I <scratchpad>/probe.py` | `ISSUES 0` (23 plans, 10 waves, 55 helper commands defined, none unused) |
| `bash -n` on every `<automated>` block (`rev6/bashn.py`) | 69 blocks, 0 failures |
| Helper calls parsed by the helper's own argparse (`rev5/flagcheck5.py`) | 563 invocations (559 in revision 8; two new in each of plans 10-17 and 10-21), 55 commands used, 0 failures, 4 prose forms skipped (the same four as in revisions 7 and 8) |
| `check.decision-coverage-plan` | 63 of 63 covered |
| `verify.plan-structure`, all 23 plans | valid, 0 errors (2 warnings, as in revisions 5 to 8: 10-02 and 10-18); task counts unchanged |
| `git diff 495a5a30 -- configs` | empty |
| `git status --short` | 7 modified files and this ledger, all under the phase directory or `.planning/research/legal/`; no git write was made |
| Helper fixture self-test (`runall.sh`, ten parts) | 164 + 28 + 71 + 147 + 137 + 90 + 93 + 351 + 103 + 78 = 1,262 cases, 0 unexpected. Part 10 is new (78 cases, below). Parts 1 to 8 are unchanged and pass (1,081 cases). Part 9 has 103 cases: its fixtures of plan 10-21 carry the lines of the state to restore and of the state after the restore, its fixtures of plan 10-17 carry the time in `layer before`, and one case changed its expected result by design (E9-2: `restore: not needed` beside a passed preflight of an arm now fails; the case with the owner's line was added beside it) |
| The helper change alone, on the plans of revision 8 | 1,182 of the 1,183 results of revision 8 as before; the one that differs is that case of E9-2 |
| Gates diff | additions only: 1 new line (the note), 4 rule cells appended to, 0 characters removed |
| Plan files | 10-17: additions only. 10-21: additions, and twice `OS-21-[123]` replaced by `OS-21-5` in the task 3 verify (section 4). The other 21 plan files are byte-identical to revision 8 |

Part 10 of the self-test (`selftest10.py`, 78 cases, 0 unexpected):

| What | Cases | Result |
|---|---|---|
| `first-state --plan 10-21` on records of a stop after a deploy, answer (a) and a task run again | 24 | passes with the first recording kept and the site restored to it; fails on a second recording line, on a recording put in place of the first (later than the first start line, also when that line stands only behind `earlier attempt (...)`), on a variable left with an arm's value, on an eval variable still set, on a missing variable, on a variable listed twice, on a count that differs, on a missing line or time, on two lists after the restore. Passes: a recording in the minute of the first start; a recording made again while no step of an arm had started; `unreadable` in both lists |
| The two `first-state` calls of the task 3 verify of plan 10-21, cut from the plan and run as written | 3 | kept: passes; recorded again (second line, or in place of the first): fails. An assertion checks that each of the two alternatives that read the restore check file ends with the call |
| The task 3 verify of plan 10-21 as written: a stop after a deploy, answer (a), the task run again, a later end by answer (b), the restore on record | 5 | passes with the first recording kept; fails when the task run again recorded the state again (both forms), when the restore went back to the arm's state, and without a recording |
| E9-2, the task 3 verify of plan 10-21 as written | 10 | `restore: not needed` beside a passed preflight of an arm: fails without the owner's line, passes with it; fails when the line names another step, stands beside a start line of the same step or carries no time; with two passed preflights it needs both lines; the owner's line without the reading does not open the leading branch; with the reading refused the verify asks for the restore and passes with it |
| E9-2, the helper | 8 | `owner-started`, `preflight` and `stop-answers --unless-step` on the same records |
| F9-1, `owner-go` | 11 | the cleanup write run of an ended plan 10-17 passes (the outcome line in a record of the phase, or in the record given); a `cleanup` report in a plan not ended by decision 46 (b) fails after another plan's outcome line, also when that plan was itself ended by (b); it passes as an ordinary write run when the owner's line names plan 10-17; a go before the answer (b) fails after another plan's outcome line and passes when no outcome line stood yet; the plan's own outcome line without its timed answer does not exempt |
| `first-state --plan 10-17` | 8 | one line read before the first go passes; a second line, a line recorded after the first go and a line without its time fail |
| The `first-state` call of the task 1 verify of plan 10-17, as written | 3 | as above |
| The task 3 verify of plan 10-17 as written, on the ended path | 6 | the cleanup write run after the end passes; a layer recorded again by a task run again fails (both forms), as does a line without its time; the cleanup write run whose go precedes the answer (b) fails after another plan's outcome line and passes with the go after it |

Not run end to end: the normal branch of the task 3 verify of plan 10-21. Its spend check needs the complete run files of an arm, which no fixture of the self-test builds; the `first-state` call of that branch was run as written (second row), and the rerun cases went through the whole verify on the path that a later answer (b) ended (third row).

Files changed: `10-17-PLAN.md`, `10-21-PLAN.md`, `10-GATES.md`, `10-PLAN-INDEX.md`, `10-VALIDATION.md`, `checks/phase10_checks.py`, `.planning/research/legal/OWNER-STEPS.md`, and this ledger. `git diff --stat`: 7 files, 151 insertions, 34 deletions (every changed line is one long line of prose or of a verify, so a line counts once on each side).
