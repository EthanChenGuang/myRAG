# Phase 10 v2, revision 7: progress ledger

Plan check iteration 7 (`10-PLAN-CHECK-V2-ITER7-ISSUES.md`: 4 blockers, 21 warning ids, 12 info items; see section 9 on the count). Planning documents only: no product path was edited, no evaluation was run, no network call was made and nothing was committed. `configs/` is untouched (`git diff 495a5a30 -- configs` is empty). No cap, seed, metric, keep-rule threshold or arm file changed.

Stop rule (orchestrator ruling): the plan set passes at zero blockers. Revision 6 is otherwise accepted, so only what an issue names was changed, plus what its sweep found.

Status: all 4 blockers closed, each with its sweep over all 23 plans (sections 2 to 5). All 21 warnings are fixed by a text or helper change; two of them leave a part that only execution can show (section 8). Of the 12 info items 8 are fixed, 3 are carried and 1 is left as it stands with its reason. Three defects were found beside the issues and fixed (section 7).

Every code claim below was read in the product code before the fix was written; paths are relative to the repository root.

---

## 1. Issues, one row each

| Id | Sev. | Status | What was done, and where |
|----|------|--------|--------------------------|
| E7-1 | B | closed | New registered reading `public kind runs: not run (no candidate)` (rules G16-7, G15-9, G16-8, revision 7). Helper: the not-run table of step OS-21-4 accepts it beside `legal candidate: none`; `scorecard-runs` reads no `.probe-s` ledger line with it, fails on `scored` or `not run (failed)` without a candidate and on the reading beside a candidate file; `verdict` carries the state; a usage file that does not exist holds no line (`preflight`, `owner-started`, `auto-step`). 10-21 task 2: the probe is skipped without a candidate, the skip lines go into `scorecard.md`, the stacks and `.probe-s` lines are those of the arms of the scorecard; task 3 wording. 10-23 task 1: what is written without a candidate; task 2 creates its operations file on every path. Walk: section 4 |
| E7-2 | W | fixed | One mechanical pattern in all 23 plans: every task verify starts with `stop-answers --ended <plan id> --allow-missing --record <record> 2>/dev/null \|\| { ... }`; every `fails_when` says so; a rule bullet says what the continuation run writes and that no task starts anything after it. New helper flag `--ended`. Proven by the fixture self-test on all 69 verify blocks as written (section 6). The revision-6 carry row "46 (b) branches" is closed by this |
| E7-3 | info | fixed | 10-21 task 2: both skip lines are written into `scorecard.md`, where the helper reads them |
| C7-11 | B | closed | Code read first (section 5). 10-13 task 2: after 'labelling complete' and while the station is open, the session saves the answer of the export route and the new helper command `real-labels` reads rule G14-3 and the category count of G14-5 from it; a FAIL is relabelled at the open station; the station is closed only with both PASS. Task 3: after the promotion `G14-3: FAIL` and `G14-5: FAIL (more than three categories)` are final (`G14: not met: no real set`, the outcome line, no reopened station); the reopened station stays for G14-4, `G14-5: FAIL (a category under 30)` and G14-6. Rules G14-2, G14-3, G14-5, G14-6, G14-8 restated |
| C7-12 | W | fixed | 10-13 task 3: each further window has its own preflight, run by the owner in a checkout of the commit the session names and saved as `preflight/window-<n>/preflight-OS-13-1.txt`; the verify of task 3 runs `owner-started --preflight-dir .../window-<n>` once per line `station reopened: ...`, requires as many `station closed again` lines, and runs the spend check of task 2 again over the whole usage file; `owner-go --all W-13` covers every later go |
| C7-13 | W | fixed | 10-13 tasks 2 and 3: `owner-started --usage eval/golden/private/legal/real/usage.jsonl --prices eval/reports/phase-10-live/prices-10-13.md` recomputes the line `actual OS-13-1` |
| C7-14 | W | fixed | 10-13 task 3 is `checkpoint:human-verify` with its own first stop: the report and the go of write run W-13-1 moved from task 2 to task 3 (what-built, how-to-verify, resume-signal added). Index: the write-run note names W-13-0 and the task of each write run; the write-run table row of W-13-1 |
| C7-15 | info | fixed | 10-13 task 1 verify: `sql-expect --name expert-grant` on the saved read before the grant (helper: `--expect` is optional; without it the check is the registered query and one row) |
| C7-21 | W | fixed | 10-14 task 3: `owner-go --all W-14 W-14-1` (helper flag `--all`) |
| C7-22 | info | carried | section 8 |
| C7-23 | info | fixed | 10-16 task 3: on both branches without a judge pass the lines that need no judge are still written, `notice present in answers: <share>` among them |
| B7-1 | B | closed | 10-08: the negated check reads `^([-*] )?public identifier list short: ` (the detail line only); the objective says what the continuation run rewrites after answer (a): the answer line, the resumed line, each detail line as `earlier attempt (<UTC time>): ...`. Run as written on the stopped and on the repaired record by the self-test (section 2). Sweep: section 2 |
| B7-2 | W | fixed | 10-09 task 1 verify: `IATE: not used (owner decision 34)` passes only beside `decisions 34=b` |
| B7-3 | W | fixed | 10-22 task 2: the union files are sent too, and the verify matches every `build/union*.csv` with `dry-runs/<file name>.dry-run.response.json`. Rule G6-10 restated |
| B7-4 | W | fixed | 10-10 task 2: a pattern is accepted only with five saved answers that read `success` true (`src/app/api/rag/admin/identifier-patterns/test/route.ts` answers `success: true`); the inline check opens `pattern-tests/<pattern number>-<sample>.response.json` for every pattern of the file. Rule G6-11 restated |
| D7-21 | B | closed | 10-18 task 1 creates `operations-10-18.md` first, on every branch. Sweep (section 3) found three more of the kind: `operations-10-23.md` on the paths with nothing to upload; and, in the helper, a usage file that was never written failed `owner-started`, `auto-step` and `preflight` on registered exits of plans 10-14, 10-16 and 10-21 |
| D7-22 | W | fixed | 10-18 task 1 and rule G12-3: answer (a) to decision 46 applies only when the recorded amount is not what the host billed (the statement is corrected and read again); an amount that stands is closed only by answer (b), on which every task of the plan passes (the leading branch) |
| D7-23 | info | fixed | 10-15 and 10-18: after a phase outcome line of another plan the plan stays open as a wait while the owner's line reads `asked` or `none`; no reading of rule G12-1 |
| D7-11 | W | fixed | 10-17: every apply is made in the mode of its dry run, `replace` for the first file of a build and `merge` for further files (objective bullet, tasks 1 to 3: sources, union, dense build, final layer). New helper command `term-applies`: every apply has its saved dry run with the same counts and is marked applied, and within one build only the apply that saw the lowest layer version deletes. Code: `src/lib/rag/terminology/import.ts:264` (the route deletes only in mode `replace`). Rule G10-1 restated |
| D7-12 | W | fixed | 10-17 task 3: record line `final layer build: dense|union|s<n>|restored`; `layer-state --build-label --imports`: the entries hash of the final layer equals the hash the last apply of that build returned, or the line `layer before` on a restore; `dense` exactly when the dense variant is kept. Rule G10-9 restated |
| D7-13 | info | not changed | Reporting one file per write run would change the owner's protocol of rule V-15 (one report and one go per source); it was not adopted. The path terminates and `owner-go --all W-17` checks every id it makes. Carried, section 8 |
| F7-1 | W | fixed | Rule G16-12 at every start. Write runs: `owner-go` fails a write run whose go is at or after the first `after outcome:` line of a record with an outcome line unless the last such line up to that go reads `run` and names its plan; the plans run `stop-answers --plan <plan id>` before each report (rule bullet in all 23 plans). Calls without a preflight: 10-10 task 2 and 10-22 task 2 save the output of that check (`start-check.txt`) and their verifies read `ok stop-answers`. One part carried (section 8) |
| F7-2 | W | fixed | The outcome line carries `after outcome: asked <UTC time>`, written by the task that writes the outcome; `stop-answers` fails on an outcome line without a line `after outcome: ...`. Named in a rule bullet of all 23 plans and at each outcome-writing sentence of 10-01, 10-12, 10-13, 10-14 and 10-21 |
| F7-3 | W | fixed | `owner-go --all W-<plan>` in 10-04, 10-13 (three calls), 10-14, 10-17 (three calls), 10-19: the helper finds the ids in the record (go lines, `not made` lines, superseded ids) and in the operations file (report and write lines), with its own line prefix |
| F7-4 | info | fixed | OWNER-STEPS Part 6: batch ids `W-13-3` to `W-13-89`, spare ids from `W-13-90` |
| F7-5 | info | not changed | `10-CONTEXT.md` D-01 keeps its locked wording with the amendment line of 2026-11-29; no plan uses the old names |
| A7-1 | W | fixed | 10-04 task 4: `owner-go --all W-04 W-04-1` |
| A7-2 | W | fixed | 10-05 task 3 instructions and OWNER-STEPS OS-05-2: the session names the full path of `$S` and the Management API access the terminal needs, because `env.sh` reads the URL and the keys when it is sourced |
| A7-3 | W | fixed | 10-05 task 1: a copy of `env.sh` is saved as `eval/golden/private/legal/baseline/env.sh`, its hash recorded; the verify greps the mode line in the copy and checks the hash. The plans that write their own `env.sh` later are carried (section 8) |
| A7-4 | info | fixed | 10-04 task 4: the three waits have their record lines |
| A7-5 | info | carried | section 8 |
| A7-21 | W | fixed | 10-01 task 2: record lines `project status`, `region`, `organisation plan`; the verify greps `ACTIVE_HEALTHY`, `eu-west-1` and `pro` |
| A7-22 | W | fixed | 10-01 task 2: the wait writes one line, the continuation run takes it out, the negated check is anchored on it. Run as written by the self-test |
| A7-23 | W | fixed | 10-02: the stop `plan 10-02 stopped: fetch refused` and the wait `waiting for the owner: corpus above 20 M tokens (D-12)` are in the exit list and at their tasks. Rule V-14 restated |
| A7-24 | W | fixed | 10-03 task 3: `results.json` carries `g1_5`; the verify recomputes the line `G1-5` from it. Rule G1-5 restated |
| A7-25 | info | fixed | 10-01 task 3: the line `supabase variables present: ...` with the three names is written and checked |
| A7-26 | info | fixed | 10-01 truths: "none of these is asked again" |

---

## 2. Sweep 1 (B7-1, A7-22): every negated check of every verify

All 104 negated checks of the 69 verify blocks, against every wait, stop, resumed and outcome line the plan can write. Extracted by script (`negsweep.py`, `negsweep2.py` in the scratchpad: each negated grep run against every back-ticked record line of its plan), then read in its verify.

What the continuation run writes or removes is now said in every plan (rule bullet "Going on after a stop"): after answer (a) it writes `decision 46 (<plan id>): (a) <UTC time>`, rewrites `plan <id> stopped: <rule or check>` as `plan <id> resumed after: <rule or check> (owner decision 46 (a))`, and puts `earlier attempt (<UTC time>): ` in front of every other line the stopped attempt wrote for the failed rule or check (or moves it to the operations file); a line `waiting for the owner: ...` is taken out by the continuation run that takes the reply.

| Plan, task | Negated check | Kind | Lines of the plan it can match | After the wait is resolved or decision 46 (a) | Result |
|---|---|---|---|---|---|
| 10-01 T2 | `! grep -Eq '^([-*] )?(waiting for the owner: )?token too wide' README.md` (revision 7; before: unanchored `'token too wide'`) | guard on a wait line | `waiting for the owner: token too wide` | the continuation run takes the line out and repeats the two calls | **was a defect (A7-22), fixed**; self-test: waiting fails, resolved passes, the old check fails on a resolved record that kept the words |
| 10-08 T2 | `! grep -Eq '^([-*] )?public identifier list short: ' resources.md` (revision 7; before: unanchored) | guard on the detail line of a stop | `public identifier list short: <set> <part> <n> of <expected>` | each detail line rewritten as `earlier attempt (<UTC time>): ...`; the stop line becomes the resumed line (read by `stop-answers`) | **was a defect (B7-1), fixed**; self-test: stopped fails, repaired passes, the old check fails on the repaired record |
| 10-02 T4 | `! grep -Eq '^([-*] )?plan 10-02 stopped' corpus.md` | guard on stop lines | the five stop lines of the plan | rewritten as `plan 10-02 resumed after: ...` | passes |
| 10-02 T4 | `! git show ...manifest-public.csv \| head -1 \| grep -q 'split'` | content of a pushed file | no record line | not a wait | n/a |
| 10-05 T2, T3 | `! grep -Eq '^([-*] )?G2-1: FAIL'`, `'^([-*] )?G2-[1-5]: FAIL'`, `'^([-*] )?plan 10-05 stopped'` | guard on a failed reading and on the stop line | `G2-<n>: FAIL`, `plan 10-05 stopped: ...` | the reading behind `earlier attempt (...)`, the stop line rewritten; the new run writes the new reading | passes |
| 10-10 T3 | `! grep -q 'file refused' tenant/rules-dry-run.txt` | guard on the saved output of the dry run | the output file, not the record | the dry run is made again, the saved output replaced (plan text of revision 6) | passes |
| 10-20 T3 | `! grep -Eq '^candidate [a-z0-9-]+ \|.*\| not asked' configuration.md` | guard on a wait state | the candidate lines before the owner's acceptance | the last field of each line is replaced by `accept` or `decline` (task 3) | passes |
| 10-22 T2 | `! grep -q '^dry runs: not completed'` | guard on the detail line of a stop | `dry runs: not completed (deployment changed twice)` | the continuation run takes the line out (plan text of revision 6) | passes |
| 10-09 T2 (3), 10-10 T2, 10-13 T1, 10-14 T1 to T3 (7), 10-15 T3, 10-16 T3 (3), 10-17 T1 to T3 (6), 10-18 T1 to T3 (4), 10-19 T2, T3 (7), 10-21 T1, T2 (4), 10-22 T1, T2 (5), 10-23 T2, 10-20 T2 (first of two) | `! grep` of a registered reading inside `{ ! A \|\| B; }` or in one alternative of a branch | implication or branch selector over registered readings (`terminology build: not built (...)`, `identifier patterns: none accepted`, `review station: not started`, `legal scorecard: not built (...)`, `identifier index: kept`, `G9-6: FAIL`, `stage 1 projection`, `judge pass: not run (...)`, `G13-4: FAIL`, `source <n> reviewed: importable`, `terminology arms: not run`, `source <n>: not run (`, `terminology expansion: kept`, `training: completed`, `scoring: not run (no model)`, `structure: not run (...)`, `stemming: kept`, `stemming rolled back: yes`, `lexical dictionary: ...`, `G10-2: above the chat timeout`, `owner decision on the TEST read: ...`, `public kind runs: scored`, `owner settings decision: candidate`) | the reading lines themselves | a registered reading closes its task; it is no wait and no stop. Where a stop precedes one of them (10-14 `G9-7 FAIL`, 10-17 `G10-6 FAIL` and `no import wrote an entry`), the verify asks for the PASS line or the new reading positively, and the lines of the stopped attempt stand behind `earlier attempt (...)` | passes |
| 10-09 T1, T2 (3), 10-11 T1 (3), 10-12 T1 to T3 (3), 10-13 T1, 10-14 T1, 10-15 T1 (2), 10-16 T2 (2), 10-17 T1 to T3 (3), 10-18 T1, 10-21 T1 | `! <helper> decisions ...=approved`, `! <helper> register ...`, `! <helper> egress --must-allow ...`, `! <helper> prompt-identity ...` | the ground of a registered not-run or FAIL reading: the reading passes only while its cause holds | none (a helper call) | by design of revision 5: a reading whose cause no longer holds does not pass | n/a |
| 10-12 T2, T3; 10-14 T2, T3; 10-19 T2, T3 (2); 10-20 T2 (second) | `! grep -q '"RAG_LEXICAL_SCORING": "bm25"' <arm file>`, `'"RAG_TERMINOLOGY": "true"'`; `! test -f .../l4-bm25/run.json`; 10-21 T2 `! test -f .../run-head.txt` | implication over a registered file | no record line | n/a | n/a |
| 10-18 T3 | `! git show ...:eval-legal/$f \| grep -Eq '(/home/\|...)'` | content of a pushed script | no record line | n/a | n/a |
| 22 verifies (10-01, 10-04, 10-06, 10-07, 10-09 to 10-19, 10-21 to 10-23) | `! grep -Eq '<the two project references this phase must not touch>' <operations file>` | guard on the operations log | no wait, stop, resumed or outcome line holds a reference | n/a | n/a |

Inside the helper: `stop-answers` fails on a standing `plan <id> stopped: ...` line, which the rewrite to the resumed line resolves, and on an outcome line without its answer or question line. No verify negates a line `waiting for the owner: ...` except 10-01 task 2.

Result: two defects of the class (10-01 task 2, 10-08 task 2), both fixed and both run as written by the self-test; no other negated check reads a line that a resolved wait or a repaired stop leaves in place. After answer (b) every task verify of the plan passes on its leading branch (section 6).

---

## 3. Sweep 2 (D7-21): every early exit of every task

For every registered early exit: what the verify of that task and of the later tasks of the plan read outside any branch (extracted by script, `uncond.py`: the top-level conjuncts of each verify), and whether it exists at that exit.

| Plan | Early exit (task that writes it) | Read without a branch by this and the later verifies | At that exit |
|---|---|---|---|
| 10-01 | `legal scorecard: not built (milestone not approved, owner decision 1)` (T1) | T1: the decision lines of the README; T2, T3: the outcome line as an alternative; T3: `stop-answers` | exists; revision 7: the line `after outcome: asked <UTC time>` is written with the outcome |
| 10-02 to 10-08, 10-20 | none: these plans have waits and stops only, and a plan that waits is not complete | | answer (b): the leading branch |
| 10-09 | `terminology build: not built (resource not admitted)` (T1); `(G6-5 FAIL)`, `(empty build)` (T2) | T1: `registered before run`, `sources recorded`, decisions 34 to 36; T2: `build recorded` and, per reading, `g65-codes.json` or the build directory | written on each exit (task text of revision 5) |
| 10-10 | `identifier patterns: none accepted` (T2) | T2: the saved test answers, the pattern file with no entry; revision 7: `start-check.txt` | exists (the tests are made on this path; the start check is the first command) |
| 10-11 | `public-dev probes: not run (...)`, three reasons (T1) | T1: `registered before run`; T3: `public probes recorded`; the operations file only on the branch with runs | exists |
| 10-12 | `legal scorecard: not built (cap not approved, owner decision 25: site-arms)` (T1) | the cap line, the outcome line, the decision; T3: `stop-answers` | exists; revision 7: with `after outcome: asked` |
| 10-13 | `G14: not met: ...` before the station (T1), after it (T1, T2), after the promotion (T3, revision 7) | T1: decisions, `registered before run`, `owner-started`; T2: `owner-started --usage` (no usage file when the station never ran), the closing line and `spend` when it ran; T3: the outcome line | exists; the missing usage file is read as no line (helper, revision 7) |
| 10-14 | the four outcome lines (T1: cap `index-l`, L declined; T2: `G9-2 FAIL` before or after the ingest, `G9-3 FAIL`) | T1: `pushed --registered prices-10-14.md`, `registered before run` (written first); T2 on `G9-2 FAIL` before the ingest: `auto-step --usage usage-l.jsonl --usage l-index/usage.jsonl`, files no step wrote | **was a defect**: the revision-6 helper answered `FAIL auto-step: missing file` on that exit (run on the fixture, section 12); fixed in the helper |
| 10-15 | `fine-tune data: not run (...)` (T1: four reasons; T2, T3: projection, pilot, cap, audit) | T1: the record and the price file (written first), `owner-started OS-15-1` | exists |
| 10-16 | `prompt arm: not run (owner decision 32 \| cap not approved)` (T2); `G13-4: FAIL`, `judge pass: not run (cap)` (T2, T3) | T2, T3: the vendor-rows line, the price and registration files, `owner-started --usage runs/prompt/usage.jsonl` (never written on the first two exits); T3: `notice present in answers` on the judge-not-run branches | **was a defect**: `FAIL owner-started: missing file` with the revision-6 helper; fixed in the helper. The notice line: C7-23, fixed in the text |
| 10-17 | `terminology arms: not run (...)`, five reasons (T1) | branch plus `pushed` in all three tasks | exists |
| 10-18 | `training: not run (no fine-tune data \| cap not approved \| owner decision 32 \| owner)`, `training: failed (...)` (T1) | T2: `scoring: not run (no model)`; T3: the closing lines and `test -s operations-10-18.md` | **was a defect (D7-21)** on the branch `owner decision 32`; fixed: the file is created first, on every branch |
| 10-19 | `site rebuild arms: not run (no organisation L)` (T1); the arm readings (T2, T3) | branches | exists |
| 10-21 | `owner decision on the TEST read: not asked (no arm can run)` (T1); an arm not run; `Reference A: not servable`; `legal candidate: none`; the public kind not run; `restore: not needed` | T2: `owner-started --usage scorecard/usage.jsonl --usage public/test/usage.jsonl`, `scorecard-runs`, `spend`; T3: the preflight of OS-21-5 with both usage files | **was a defect**: on every path on which the probe did not run (also `not run (cap)` of revision 5) the probe's usage file does not exist, and `owner-started` and the preflight of the restore failed on it; fixed in the helper. The path without a candidate: E7-1, section 4 |
| 10-22 | no importable source (T1, T2) | T2: `terminology build recorded` | exists |
| 10-23 | no arm ran, or no candidate (T1) | T2: `test -s operations-10-23.md` | **was a defect**: nothing is uploaded on those paths, so no line was logged; fixed: task 2 creates the file with its header |

Result: four exits could not pass a later verify (10-18, 10-23, and the usage file in 10-14, 10-16, 10-21). All are fixed; the helper change is one function (`usage_rows`: a usage file that does not exist holds no line, as `spend` already read it), and a step that ran without a usage line still fails where its cost is checked (self-test cases).

---

## 4. Sweep 3 (E7-1): the path without a candidate, and with Reference A not servable

Each task and each helper command of plans 10-21 and 10-23, read as code.

| Where | `legal candidate: none` | `Reference A: not servable on this corpus` |
|---|---|---|
| 10-20 task 3 | writes `legal candidate: none (the references are still scored)` into `configuration.md`, deletes the candidate file; the plan file holds `l0-default` and `l1-production` | 10-20 task 2 writes the line into `configuration.md`; the plan file still holds `l0-default` (`scorecard-files` requires both names) |
| 10-21 task 1 (`scorecard-files`, `real-freeze`, `items`, `egress`) | passes: `scorecard-files` takes the candidate only when its file exists | passes |
| 10-21 task 2, the arms | no step OS-21-3; the line `legal candidate: none` is written into `scorecard.md` (E7-3), where `not_run` reads it | no step OS-21-1; the line is written into `scorecard.md`; `scorecard_arms` leaves the arm out by `configuration.md` |
| 10-21 task 2, step OS-21-4 | **revision 7**: not started; `public kind runs: not run (no candidate)`; no `.probe-s` ledger line, no usage file | the stack of Reference A is not scored and has no `.probe-s` line (`scorecard-runs` fails on a ledger line of a name that is no arm of the scorecard) |
| `owner-started OS-21-1 .. OS-21-4 --usage ... --usage ...` | OS-21-3: not run; OS-21-4: not run by the new alternative (`public kind runs: not run (no candidate)` with `legal candidate: none`); the missing usage file of the probe is no line | OS-21-1: not run |
| `scorecard-runs` | arms are the references; no `.probe-s` line is expected; `scored` or `not run (failed)` without a candidate fails; the reading beside a candidate file fails | arms are Reference B and the candidate |
| the public-kind grep of the verify; `public-kind` | the grep accepts `not run (no candidate)`; `public-kind` is called only with `scored` | unchanged |
| `spend --steps OS-21-4` | no usage file, the step not run, `public-test probe spend: $0.00`: passes | unchanged |
| 10-21 task 3, `preflight --step OS-21-5 --prior OS-21-1 .. OS-21-4 --usage ... --usage ...` | passes without the probe's usage file (revision 7); fails when an earlier step that ran has no `actual` line | passes |
| 10-21 task 3, `owner-started OS-21-5`, `spend --steps OS-21-1 OS-21-2 OS-21-3 --need ...` | the references were deployed, so the restore runs; a need of a step that is not run is not asked | the same |
| 10-23 task 1, `verdict` | the manifest and the references' reports are checked; the public kind line must read `not run (no candidate)`; the verdict must start with `no_gain`; no ship check file is asked | the read against Reference A is `not read (not servable)` |
| 10-23 task 1, action | **revision 7**: no ship check, no paired difference, no `phase_compare`; the tables hold the references alone; `verdict: no_gain (no candidate)` | unchanged |
| 10-23 task 2 | `operations-10-23.md` exists although nothing is uploaded (revision 7) | unchanged |

Self-test: `owner-started`, `preflight`, `spend`, `scorecard-runs` and `verdict` on this path, each with the cases that must fail (part 7).

---

## 5. Sweep 4 (C7-11): rule G14 against the code

| Claim | Code | Consequence in the plan |
|---|---|---|
| A promoted item is marked `exported` and is not relabelled | `src/lib/rag/feedback-loop/labels.ts`, `validateAndSaveLabel`: `if (item.status === 'exported') return { ok: false, reason: 'exported' }`; the guard trigger answers `review_item_exported` | a label is repaired only before the promotion |
| The export route returns labelled items only | `src/lib/rag/feedback-loop/exports.ts`, `exportGolden`: `readItems(admin, tenantKey, 'golden', ['labelled'])` | a promotion made again sees only what was labelled since |
| `promote-db` skips the ids it holds and writes all or nothing | `eval/src/rag_eval/review_queue.py`, `promote_db`: `if golden_id in existing_ids: continue`; with refusals `nothing written` and no mark | more items can be added; a refused batch leaves its items open to the reviewer |
| A label carries what the two rules read | `rag-sidecar/src/rag_sidecar/contracts/feedback_loop.py`: `ExpertLabel.answerable`, `.category`, `.evidence[].document_id`; `GoldenExportLine.id`, `.label` | `real-labels` reads exactly these fields of the saved answer |

| Rule | Read before the promotion (task 2, station open) | FAIL after the promotion (task 3) |
|---|---|---|
| G14-3 | `G14-3 before promotion: PASS` or `FAIL (<n> items)`, `real-labels`; FAIL: relabel at the open station | final: `G14: not met: no real set`, outcome line, no reopened station |
| G14-5, number of categories | `G14-5 categories before promotion: PASS` or `FAIL (<n> categories)`; FAIL: relabel | `G14-5: FAIL (more than three categories)`: final, as G14-3 |
| G14-5, a category under 30 | not read (the gated split is known only after the promotion) | `G14-5: FAIL (a category under 30)`: a wait; more questions; reopened station |
| G14-4 | the session's own count of expected gated items (unchanged) | a wait; more questions; reopened station |
| G14-6 | not applicable | a wait; the reviewer rewords at a reopened station; the promotion is made again (W-13-90) |

The reopened station is kept where the code shows it can change the result: more items (G14-4, a category under 30) and a refused batch (G14-6). C7-12, C7-13 and C7-14 were re-checked in the same pass (section 1).

---

## 6. The one mechanical pattern (E7-2, F7-1, F7-2)

Applied to all 23 plans by one script (`pall.py` in the scratchpad), which asserts that every plan has one final `stop-answers` call, as many `fails_when` as verify blocks, and the rule list in the expected place.

| Part | What | Count |
|---|---|---|
| Leading branch | `python3 -I <helper> stop-answers --ended <plan id> --allow-missing --record <record> [--record <record>] 2>/dev/null \|\| { <the verify as it was>; }` | 69 verify blocks |
| `fails_when` | one opening sentence that names the branch | 69 |
| Rule bullets | "Ended by the owner", "The question after an outcome", "Starts after an outcome", "Going on after a stop" | 4 in each of 23 plans |

Proof (`selftest8.py`): every `<automated>` block is taken from the plan file and run with `bash -c` in the scratch repository, where nothing of the phase exists but one record.

| Record holds | Expected | Result over 69 blocks |
|---|---|---|
| the stop line, `decision 46 (<plan>): (b) <UTC time>`, the plan's outcome line, `after outcome: asked <UTC time>` | exit 0 | 69 of 69 |
| the same without the answer line | not 0 | 69 of 69 |
| the same without the question line | not 0 | 69 of 69 |
| only the standing stop line | not 0 | 69 of 69 |
| the outcome line of another plan | not 0 | 69 of 69 |

For plan 10-08, which has two records, the lines stand in the second record while the first does not exist.

The owner lines after revision 7:

| Line | Written into | By | Read by |
|---|---|---|---|
| `decision 46 (<plan id>): (a) <UTC time>` or `(b) <UTC time>` | the record of the plan that stopped | the continuation run, first | `stop-answers` (final verify of every plan, every preflight, the leading branch) |
| `after outcome: asked <UTC time>` (new) | directly under a phase outcome line | the task or continuation run that writes the outcome | `stop-answers` (an outcome line without it fails); `preflight` and `stop-answers --plan` (blocks like `none`); `owner-go` (its time is the time of the outcome) |
| `after outcome: run <plan ids> <UTC time>` or `none <UTC time>` | under it | a session, from the owner's relayed answer | `preflight`, `stop-answers --plan`, `owner-go` |

Why `owner-go` reads times: the plain reading "any record with an outcome line blocks every write run" would fail the write runs of a plan that finished before a later plan wrote its outcome, when the phase verifier runs that plan's verify again. With the question line the helper can tell a go before the outcome from a go after it.

---

## 7. Found beside the issues

| What | Where | Status |
|---|---|---|
| A usage file that was never written failed `owner-started`, `auto-step` and `preflight` (`missing file`), so registered exits on which a step never started could not pass: 10-14 task 2 (`G9-2 FAIL` before the ingest), 10-16 tasks 2 and 3 (`prompt arm: not run (...)`), 10-21 tasks 2 and 3 (no arm can run; the public kind not run) | helper | fixed (`usage_rows`); the revision-6 helper was run on the three fixtures and answered `FAIL ... missing file` on each |
| `layer before: version <n>, entries sha256 <64 hex>` cannot be written for a new organisation: the versions route answers version 0 and no hash before the first write (`layerState`, `src/lib/rag/terminology/admin.ts`), so the main path of 10-17 task 1 could not pass its verify | 10-17 task 1 | fixed: the answer of the versions route is saved (`versions-before.response.json`); a layer never written reads as the empty layer, whose entries hash is the SHA-256 of the empty string, which is what `rag_term__refresh_sha` (migration 0472) computes for a layer without entries; `layer-state` reads the line from the saved answer. The restore to it is carried (section 8) |
| A 'no' to `go W-13-1` had no record form | 10-13 task 3 | fixed: `write W-13-1: not made (owner)`, a wait; a later yes is a new write run |

---

## 8. Carried to execution (the complete current list)

No warning is left neither fixed nor carried. The rows are the parts only a run can show, the info items that were not fixed, and the rows of revisions 5 and 6 that still stand.

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| A7-3 (part) | The scripts `env.sh` and `arm.sh` that later plans write for themselves are not grepped for the mode line | 10-12 task 1, 10-14 task 2, 10-17 task 1, 10-19 task 1 | `run` fails a trace whose `effective_config.deployment_mode` is not `multi-tenant`; `logged --need NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE=multi-tenant` on every rebuild command |
| F7-1 (part) | That the start check was run before the report of a write run and before the label read of 10-13 task 2 has no saved output (10-10 and 10-22 save theirs) | 10-04, 10-13, 10-14, 10-17, 10-19 at each write run | `owner-go` afterwards: a go at or after an outcome's question line without the owner's line fails; the phase verifier runs `stop-answers --plan <plan id>` |
| A7-5 (info) | The registered query `operator-account` shows the account is separate, not its admin row and its three memberships | 10-04 task 4 | the first admin-route call of write run W-13-0 or W-14-1 answers 401 or 403 without them; the phase verifier reads the two tables |
| C7-22 (info) | The tenant key in `tenant-data-e.request.json` is not compared with organisation E's | 10-14 task 3 | the phase verifier compares the key of the saved request with the hash of E in the site record; a request with L's key cannot return zeros after W-14-1 |
| D7-13 (info) | A source of several files can need a further write run, with its own stop, when a further file's repeated dry run gives other counts | 10-17 tasks 1 and 2 | `owner-go --all W-17` checks every id the plan makes; `term-applies` checks every apply against its dry run |
| C7-11 (part) | That no label changed between the last read and the promotion follows from the closed station, not from a comparison of the two reads | 10-13 task 3 | `real-freeze` reads G14-3 again from the promoted file; a difference ends the plan with `G14: not met: no real set` |
| Beside the issues | That the import route accepts the header-only export of an empty layer as a `replace` and returns the empty hash was read in the code (`src/lib/rag/terminology/csv.ts`, migration 0472), not run | 10-17 task 3, only with no kept source | `layer-state --build-label` (`restored`) fails when the hash after the restore differs from the line `layer before` |
| D6-22 (part) | That `window_end` of the usage line is the end time the owner replied, and that the report was saved after it | 10-15 tasks 2 and 3 | the phase verifier compares `window_end` in `usage-pilot.jsonl` and `usage-stage1.jsonl` with the reply and the save time of the report; `spend` checks hash, key label, order and overlap |
| D6-23 (part) | That the line `GPU billed amount` is the total of the saved statement | 10-18 task 1 | the phase verifier reads the statement under `finetune/provider-usage/` against the line; the verify fails above $25.00 |
| A6-1 (part) | That `exp3.py` as written writes `run-head.txt` before any arm | 10-07 task 2 | the task's verify: `FAIL pushed: ... holds no starting commit` |
| A6-2 (part) | That the probe members resolve to R and E | 10-05 task 3 | `isolation --full R` fails when R's probes return no sources; `g2-5-members.log` names the rows made and removed |
| B6-5 (sweep) | Every CLI of the phase loads `.env.local` when present; only 10-10 task 3 checks its checkout by itself | 10-13 tasks 1 and 2, 10-19 task 1, 10-14 task 3, 10-17 (the local processes) | `preflight` of the plan's steps refuses a checkout with a `.env*` file; for a task without a step, `ls -a` before the first command (rule V-7) |
| D6-17 (sweep) | The backfill lines of 10-05 and 10-14 still pipe through `tee` | 10-05 task 2, 10-14 task 2 | the saved reports' own lines and the ingest checks of G2-3 and G9-2; `${PIPESTATUS[0]}` when the executor writes the line |
| C5-14 (sweep, revision 5) | The ingest checks behind G2-3, G2-4, G2-5 and G9-2 rest on read queries the executing session writes, not on registered queries | 10-05 task 3, 10-14 task 2 | the saved query texts and unedited answers (`baseline/g2-queries/`, `runs/l-index/g9-queries/`), which the verifier runs again |

Closed since revision 6: the row "46 (b) branches" (section 6).

---

## 9. Checker claims that are wrong or incomplete

No claim of the issue list was found wrong in substance. Five are incomplete or need a note:

1. **The totals.** The last line counts 22 warnings; the list holds 21 warning ids (slice F is headed "4W" and lists F7-1 to F7-3). All 21 are answered above.
2. **F7-1, the hint.** "`owner-go` calls `outcome_records`" as it stands would fail every write run a plan made before a later plan wrote its outcome, as soon as that plan's verify is run again (10-13 after an outcome of 10-14, for example). The fix keeps the property and adds the time: the outcome line carries `after outcome: asked <UTC time>`, and `owner-go` blocks a write run only when its go is at or after that time.
3. **E7-1, the extent.** Beside the two helper tables the issue names, the path also failed in `owner-started` and in the preflight of the restore, because the usage file of a probe that never ran does not exist. The same failure stood on the reading `public kind runs: not run (cap)` of revision 5 and on registered exits of plans 10-14 and 10-16 (section 7).
4. **C7-11, how far "terminal" goes.** The orchestrator's brief keeps the reopened station for G14-4. The code shows two more readings that a reopened station can change, and they keep it: a category with fewer than 30 gated items (more questions of that category are promoted as new items) and G14-6 (a refused batch wrote and marked nothing, so its items can still be reworded). Final without a reopened station: G14-3 and more than three categories.
5. **D7-12, the hint.** Comparing with the apply response "of the selected build" needs the record to say which build is selected; the line `final layer build: ...` was added and is itself checked against `terminology dense` and `source <n>: kept`.

---

## 10. New owner-facing points

1. At the review station, after "labelling complete" the owner leaves the station running. The session reads the labels and names any item the reviewer has to relabel; the owner closes the station only when the session says the labels pass.
2. `go W-13-1` for the promotion is asked after that, at a stop of its own (plan 10-13 task 3).
3. If a rule of the real set fails after the promotion that no further question can repair (a cited document outside the list, or a fourth category), plan 10-13 ends without a real set, which ends the phase without a scorecard; no station is opened again. A station is opened again only where more questions or a reworded question can help, and the owner then runs the preflight again before starting it.
4. Without a legal candidate the public-test step OS-21-4 is not started.
5. With a line `legal scorecard: not built (...)` the session records that the question was put (`after outcome: asked <UTC time>`). Until the owner's answer names a plan, no step and no write run of that plan starts. A plan the owner ended with answer (b) to decision 46 starts nothing more.
6. For step OS-05-2 the session names the full path of its scratch directory and the Management API access the owner's terminal needs.
7. If the GPU bill is above $25.00, answer (a) to decision 46 helps only when the statement was read wrongly.
8. In plan 10-01 the project must read `ACTIVE_HEALTHY`, `eu-west-1` and a Pro organisation, and the three Supabase variable names must be on the Vercel project; otherwise the plan waits for the owner.

No new owner decision number, no change to MILESTONE-DELTA.

---

## 11. Registrations of revision 7

Listed in the revision note at the top of `10-GATES.md` (bullet "Revision 7", seven points). Restated rules: V-11, V-12, V-14, V-15, G1-5, G6-10, G6-11, G10-1, G10-9, G12-3, G14-2, G14-3, G14-5, G14-6, G14-8, G15-9, G16-7, G16-8 and G16-12. New reading: `public kind runs: not run (no candidate)`. New record lines: `after outcome: asked <UTC time>`; `labelled items read before promotion`, `labels read before promotion sha256`, `G14-3 before promotion`, `G14-5 categories before promotion`; `final layer build`; `earlier attempt (<UTC time>): ...`. New stop and wait: `plan 10-02 stopped: fetch refused`, `waiting for the owner: corpus above 20 M tokens (D-12)`.

Helper: 54 commands (`real-labels` and `term-applies` are new). Changed: `owner-go` (`--all`, the outcome gate), `stop-answers` (`--ended`; the question line), `preflight`, `owner-started`, `auto-step` (a missing usage file), `scorecard-runs`, `verdict` and the not-run table (no candidate), `layer-state` (`--build-label`, `--imports`, `--before-label`; a layer never written), `sql-expect` (`--expect` optional). It stays read-only, standard library, no network.

---

## 12. Self-check results

| Check | Result |
|---|---|
| `python3 -I <scratchpad>/probe.py` | `ISSUES 0` (23 plans, 10 waves, 54 helper commands defined, none unused) |
| `bash -n` on every `<automated>` block | 69 blocks, 0 failures |
| Inline `python3 -I -c "..."` of every verify scanned for an unescaped shell expansion | 0 |
| Helper calls parsed by the helper's own argparse (`rev5/flagcheck5.py`) | 539 invocations, 54 commands used, 0 failures, 4 prose forms skipped |
| `check.decision-coverage-plan` | 63 of 63 covered |
| `verify.plan-structure`, all 23 plans | valid, 0 errors (2 warnings, both as in revisions 5 and 6: a `git` in a pipeline in 10-02 and 10-18) |
| `git diff 495a5a30 -- configs` | empty |
| `git status --short` | only files under the phase directory and `.planning/research/legal/OWNER-STEPS.md`; no git write was made |
| Helper fixture self-test (`runall.sh`, eight parts) | 164 + 28 + 71 + 147 + 137 + 90 + 93 + 351 = 1,081 cases, 0 unexpected. Part 7 is new (93 cases for the helper changes of revision 7); part 8 is new (351 cases: the 69 verify blocks as written on five records each, and the two corrected negated checks on their repair path). Two cases of part 6 were updated: an outcome line now carries its question line |
| The revision-6 helper on the early-exit fixtures | `FAIL owner-started: missing file` (10-16), `FAIL auto-step: missing file` (10-14), `FAIL preflight: missing file` (10-21): the three defects of section 7, shown before the fix |

Files changed: the 23 plan files (each gained the leading branch and four rule bullets; substantive changes in 10-01 to 10-05, 10-08 to 10-10, 10-12 to 10-18, 10-21 to 10-23), `10-GATES.md`, `10-PLAN-INDEX.md`, `10-VALIDATION.md`, `checks/phase10_checks.py`, `.planning/research/legal/OWNER-STEPS.md`, and this ledger.
