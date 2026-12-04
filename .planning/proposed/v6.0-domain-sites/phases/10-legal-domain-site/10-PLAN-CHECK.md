# Phase 10 (Legal Domain Site) — Plan Check

**Result:** VERIFICATION PASSED after revision 2 (iteration 3 of 3), 2026-11-28. Checker: `gsd-plan-checker` on opus, independent of the planning session, read-only. Iteration 1 checked `c86a98d2` (plans then numbered 09-xx), iteration 2 checked `632ea909`, iteration 3 checked `a74f8e4a`.

## Iteration 1 (ISSUES FOUND: 3 blockers, 6 warnings, 4 info)

| # | Severity | Plan(s) | Finding | Fix applied |
|---|----------|---------|---------|-------------|
| 1 | blocker | 02, 01 | The corpus plan used the owner's answers to decisions 3, 4 and 6 but did not depend on the plan that records them | 10-02 depends on 10-01 and stops unless the record has the three decision lines; 10-03 reads decision 8; waves re-laid |
| 2 | blocker | 07, GATES | A failure cause was decided by a private pattern file that no plan creates | G4-7 is an ordered first-match rule list using the golden tag `norm_reference` and a quote-in-single-chunk flag computed in 10-07 task 1 |
| 3 | blocker | GATES G3-3, GOLDEN-SET, SITE-08 | The design's counts could not meet "at least 30 per type in each half" | 600 items (480 answerable, 120 no-answer in four kinds of 30); floors 30 per answerable type and 15 per refusal kind per half; review at least 150; drafting cap $15; every document aligned |
| 4 | warning | 05 | A manifest refuses a repeated `source_key`; version creation on a second batch was assumed | One manifest per version rank; a one-file probe before rank 2 checks that a new version of the same lineage is created; versions-per-lineage check |
| 5 | warning | 02 | Verify read manifest columns the action named only in prose | Exact CSV header fixed in the action and used by the verify |
| 6 | warning | 01, 04–07 | `git diff --quiet HEAD` misses untracked files | `git status --porcelain` on the product paths in every plan |
| 7 | warning | 02 | The manifest with the split column would be on a shared branch | `manifest-public.csv` without `split` goes to the ops branch; the full manifest stays private; the cross-branch write is declared |
| 8 | warning | 05, 03 | 10-05 uploaded exp1 files without depending on 10-03 | Upload moved to 10-07 |
| 9 | warning | SITE-02 | Requirement named "two RLS helpers"; the repository allows more | Requirement refers to the grant tests' allow-list |
| 10–13 | info | REQUIREMENTS, GATES, 02, 03 | SITE-09 traceability; "stored text" in G3-2; licence column; answerable count in the exp1 record | All applied |

## Iteration 2 (ISSUES FOUND: 0 blockers, 2 warnings, 3 info)

All iteration-1 items confirmed fixed; renumbering to 10-xx left nothing stale; lifecycle framing and the cost arithmetic consistent.

| # | Severity | Plan(s) | Finding | Fix applied |
|---|----------|---------|---------|-------------|
| W1 | warning | 06, GATES | Counts equalled the floors, so one review rejection failed G3-3 | 15% surplus draft per type, kind and half; one follow-up review round; seeded trim at freeze that reads no result |
| W2 | warning | 06 | Four tasks | Machine checks merged into task 1; three tasks |
| I1 | info | 05 | Wave later than its dependencies need | 10-05 in wave 3; 10-07 in wave 4; 4 waves |
| I2 | info | 05 | The probe row would be submitted twice; byte-identical versions | Probe row left out of `rank-2.jsonl`; 10-02 drops identical consecutive versions |
| I3 | info | 03 | Question count check loose | The record carries `questions requested: 150`; fewer kept is the registered "underpowered" case |

## Iteration 3 (VERIFICATION PASSED: 0 blockers, 0 warnings, 0 info)

All five items fixed; no regression from the edits; the trim cannot tune results; G3-3 and G3-5 stay coherent with the surplus draft.

## Clean dimensions

- Requirement coverage: SITE-01 to SITE-08 and SITE-10 each have a task with an automated verify; SITE-09 is partial in wave 4; SITE-11 and SITE-12 are declared later waves.
- Waves and `depends_on` agree with the plan index; no same-wave file overlap; shared record files have a dependency path.
- Code grounding at `8433fdfb`: backfill flags, manifest schema and duplicate-key refusal, plain-text parser for Markdown, `--list-migrations`, the drafter's flags, the golden contract's fields, categories, provenance values and two-valued `split`, the `contract_legal@1` profile, the language declaration of `voyage-law-2`, every switch name, the quality-gate shares, storage buckets in the setup file, the git-ignore of the private path.
- Owner constraints: production and medical excluded by the target check; the owner creates projects; no corpus or golden text in git; Italian only; no product-code edit; Management API operations logged; gates registered before runs; spend caps enforced before each paid call.
- Every plan has a threat model whose high-severity threats are tied to a step or a verify.

## Not covered by this check

Phases 8 and 9 have roadmap entries and requirements only; they are planned and checked when `/gsd-plan-phase` runs for them.

---

# Plan set v2 — plan check record

**Result: PASSED at zero blockers, 2026-11-29, HEAD `2228ea3` (revision 10).** 23 plans (10-01 to 10-23), 10 waves, gate groups G1 to G17 and vocabulary V-1 to V-15 in `10-GATES.md`, check helper `checks/phase10_checks.py` with 55 commands. Planner: `gsd-planner`; checkers: `gsd-plan-checker`, independent of the planning sessions and read-only. No model deviation is recorded for revision 10 and its check. The record above this line is the v1 check of 2026-11-28 and is unchanged.

## Iterations

| Check | Head checked | Readers | Blockers | Warnings | Info | Issue file | Revision that followed |
|---|---|---|---|---|---|---|---|
| Iteration 2, full read | `f534917f` | six | 10 | 21 | 13 | `10-PLAN-CHECK-V2-ITER2-ISSUES.md` | 2 (`495a5a30`) |
| Iteration 3, full read | `495a5a30` | six | 2 | 23 | 5 | `...ITER3-ISSUES.md` | 3 (`7de1e824`) |
| Iteration 4, full read | `7de1e824` | eight | 4 | 34 | not totalled in the commit | `...ITER4-ISSUES.md` | 4 (`79087ee7`) |
| Iteration 5, full read | `79087ee7` | eight | 5 | 31 | not totalled in the commit | `...ITER5-ISSUES.md` | 5 (`a3a21b09`) |
| Iteration 6, full read | `a3a21b09` | by slice | 6 | 27 | 6 | `...ITER6-ISSUES.md` | 6 (`31992fb5`) |
| Iteration 7, full read | `31992fb5` | by slice | 4 | 22 | 12 | `...ITER7-ISSUES.md` | 7 (`9539bf59`) |
| Iteration 8, full read | `9539bf59` | by slice | 1 | 17 | 11 | `...ITER8-ISSUES.md` | 8 (`79f486ec`) |
| Targeted re-check | `79f486ec` | two | 2 | 6 | 1 | `...ITER9-ISSUES.md` | 9 (`3d5a4f99`) |
| Final targeted re-check | `3d5a4f99` | two | 1 | 1 | 2 | `...ITER10-ISSUES.md` | 10 (`2228ea3`), E10-1 only |
| Re-check of plan 10-21 | `2228ea3` | one | 0 | 0 | 0 | `10-PLAN-CHECK-V2-ITER11-ISSUES.md` | none |

Iteration 1 of the v2 set was the revision 1 pass of 2026-11-28 (`e20b2be`), before the full reads. Ledgers: `10-REVISION-2-LEDGER.md` to `10-REVISION-10-LEDGER.md`.

## Limits of this record

- The last full read of all 23 plans was iteration 8. After it, revisions 8, 9 and 10 were read by targeted checks only: plan 10-21, the cleanup sweep, the helper, plan 10-17 and the gates diff. Revision 10 changed one plan file (10-21); the other 22 are byte-identical to revision 9.
- Every check read documents. No plan was run, no evaluation, deployment, paid call or Vercel or Supabase call was made, and the scratch scripts the plans describe do not exist yet.
- The helper was tested on fixture records only. The fixture self-tests of revisions 5 to 9 lived in a container that is gone; revision 10 rebuilt the cases of `first-state` (85 cases, 0 unexpected). The normal branch of the task 3 verify of plan 10-21 was not run end to end.
- The fields of the Vercel list answer that revision 10 uses (`id`, `updatedAt`, `type`, `visibility`, `decrypted`) come from Vercel's public documentation as read on 2026-11-29, not from a call (carry rows R10-2 and R10-6).
- The GSD tools cannot resolve this proposed phase by number; the checks were run with explicit paths (`verify plan-structure` on 23 files, `check.decision-coverage-plan`: 63 of 63).

## Stop rule and its provenance

- Orchestrator ruling of 2026-11-29 (stated in the issue files from iteration 6 on): the set passes at ZERO BLOCKERS; a warning that is not fixed goes to the carry list with the plan and task that handles it at execution and the check that catches it.
- Orchestrator escalation point of 2026-11-29 (iteration 8): with a blocker left, no further revision starts before the owner decides.
- After the final targeted re-check left E10-1, the owner chose option 2 (recorded in the pause commit `a8b0e718` as typed by the owner in the planning session of that time): one small revision for E10-1 only, then one reader on plan 10-21. Carried row R9-7 stays carried as a silent case with the `index-state` check. This session received the choice from the orchestrator and did not hear the owner directly.

## Relayed owner orders and decisions applied in the plans

Each was relayed by the orchestrator and is to be confirmed by the owner with the plan-set approval.

- Rule V-13 as amended: a paid or live step with an estimate under USD 3.00 that the session can count itself runs automatically; every other one is started by the owner (16 automatic steps, 18 owner-started steps).
- Names: Vercel projects `rag-leg` and `rag-med`, Supabase project `myrag-legal`.
- Decision 45: (a). Decision 41: (a), with one go of the owner before each write run.
- Decided on 2026-11-28 and recorded by plan 10-01 without being asked again: decisions 2, 3 (a), 7 (a), 12, 13.
- Decision 39 (b) and the other cases of rule G16-12 end the phase with `legal scorecard: not built (<reason>)`.
- Decision 46 (repair and run again, or end) is always the owner's; no session answers it.

## Execution carry list

Copied from `10-REVISION-10-LEDGER.md` section 4, row for row (69 rows). None of them is a blocker. The re-check of `2228ea3` added no row.


Eight groups. 4.1 to 4.5 are the tables 6.1 to 6.5 of the revision-9 ledger as they stand; this revision fixes none of their rows. 4.6 is table 6.6 of that ledger with three rows changed, each marked. 4.7 holds the items of the final re-check that were not in scope. 4.8 holds what revision 10 itself leaves to a run.

#### 4.1 Rows of revisions 5 to 7 that still stand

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

#### 4.2 Warnings of iteration 8 (not fixed in revision 8)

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

#### 4.3 What revision 8 itself leaves to a run

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| R8-1 | The cleanup lines `station closed: ...`, `pod and volume deleted: yes`, `local processes after the end: none running` and `probe members left after the end: 0` are written from the owner's reply or after the session's own command and are not recomputed from a file | the last task of 10-05, 10-13, 10-14, 10-17, 10-18 on the ended path | the verify fails without the line; the phase verifier reads `g2-5-members.log` (as many removals as writes) and the output of `stack.sh stop`, and asks the owner for the host account's pod list |
| R8-2 | A wrapper call that dies between starting and stopping its application process (`arm.sh`, `cold.sh`, `prompt-arm.sh`; the one process of 10-10 task 2 and of 10-19 task 1) leaves a local process, on every path, and no line asks for it | 10-10 task 2, 10-12, 10-16, 10-17, 10-19, when the wrapper is written (a shell trap ends the process on every exit) | rule V-14 (revision 8) tells the session to end a process left running; the phase verifier lists the processes of the run checkout |
| R8-3 | Between a stop of 10-21 task 2 that follows a deployment and the owner's answer to decision 46, the eval endpoint stays enabled on the public address (the secret lives only in the owner's terminal); nothing is skipped, the restore waits for the answer | 10-21 task 2 (the stop report says so) and the owner | after the answer: the task 3 verify, on both answers. Before it: none; the restore's preflight fails while the stop line stands |
| R8-4 | The statistics rebuild that follows a roll-back on the ended path of plan 10-19 has no saved output (it has none on the normal path either) | 10-19 task 3 | `rag:lexstats -- check` in a BM25 process, which the verifier can run; the roll-back itself is read by `logged` |
| R8-5 | `probe_g25.py --remove-only` finds the members by the address form the script gives them; that form is fixed when the script is written | 10-05 task 3 | `g2-5-members.log` after the mode ran; the phase verifier counts `member` rows of R and E |

#### 4.4 Info items of iteration 8 (carried as they stand)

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

#### 4.5 Items of the targeted re-check after revision 8 that were not in scope (carried as they stand)

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| E9-4 (warning) | The stop report after a deploy says only that the eval endpoint is enabled until the restore; what it has to tell the orchestrator is not specified (the endpoint is enabled on `rag-leg.laoxiang.app`, the scopes are R and L only, the secret is only in the owner's terminal, the restore waits for the answer to decision 46, and both answers lead to the restore) | 10-21 task 2, point (0) | the phase verifier reads the stop report for that sentence (the same state as row R8-3) |
| F9-2 (warning) | In plans 10-17 and 10-14 the local application process is started before the line the leading branch reads (`layer before: ...`, `owner go W-14-<n>`); a stop in between and answer (b) pass with the process possibly running | 10-17 task 3, 10-14 task 3 | `stop-answers --unless-label` on a line written when the process is started; until then rule V-14 (revision 8) tells the session to end a process left running, and the phase verifier lists the processes of the run checkout |
| F9-3 (warning) | On the ended path of plan 10-19 the statistics rebuild that follows a roll-back is not checked (the same as row R8-4) | 10-19 task 3 | `logged` on the two saved statistics outputs when the base scores with BM25; `rag:lexstats -- check` in a BM25 process |
| F9-4 (warning) | `probe members left after the end: 0` is read by `--closed-label` only; the made and removed lines of `g2-5-members.log` are not counted (part of row R8-1) | 10-05 task 3 | the count of made against removed lines in `g2-5-members.log`; the phase verifier counts the `member` rows of R and E |
| F9-5 (info) | For `probe_g25.py --remove-only` the scratch script may be gone in a continuation session; the plan does not say to write it again | 10-05 task 3, the continuation run | `g2-5-members.log` after the mode ran (row R8-5) |

#### 4.6 What revision 9 itself leaves to a run (three rows changed by revision 10, each marked)

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| R9-1 (changed in revision 10) | The lines `state to restore: ...` and `state after restore: ...` are written by the session from the list answer and are not recomputed from a saved answer, because a saved answer would hold the values; `first-state` compares the two lists and their order in time, not the deployment; since revision 10 a variable whose value cannot be read is no longer compared by its name only but by the hash of its identity, which the session writes as well | 10-21 tasks 2 and 3 | the phase verifier reads the list answer of `rag-leg` against the lines `state to restore: ...`: the names, and for every `unreadable` variable the SHA-256 of `<id> <updatedAt>`, for which no value is needed; `git log -p -- eval/reports/phase-10-live/scorecard.md` shows whether the recording changed after its first commit |
| R9-2 | A recording replaced in place after a preflight of an arm passed, while no start line of that step stands, is not seen by `first-state` (the saved preflight carries no time); it needs two rules broken at once | 10-21 task 2, the continuation run | the history of the record, as in R9-1; `owner-started` in the task 2 verify asks every step that ran for its start line |
| R9-3 (rewritten in revision 10) | Where `score-arm.sh` keeps the values of the readable variables that its first `deploy` replaces or removes is not specified (the record holds hashes, the script files hold no key value); after a stop that outlasts the owner's terminal, or after the scripts were written again, the script may no longer have them. The part of this row about a variable whose value cannot be read is gone: the script no longer removes or changes one (it was the defect E10-1, and the row called it loud, which was wrong) | 10-21 task 2 (when the script is written) and task 3 | loud: `first-state --equals` fails until the lines after the restore hold the names and hashes of the first recording, so a restore to another state cannot close the plan; a readable variable can be set back by hand from the site record of plan 10-04 and is then proven by its hash |
| R9-4 (E9-3) | That `score-arm.sh` runs `restore` and nothing else under step OS-21-5, and `restore` under no other step, is a requirement on a scratch script; no saved file shows it | 10-21 task 2 | the phase verifier greps `score-arm.sh` for the binding of subcommand and step; a `deploy` or a read under OS-21-5 would also need an owner command that no session prints |
| R9-5 (E9-2) | `owner ran no deploy for <step id>: <UTC time>` is the owner's statement, written by a session from the relayed reply | 10-21 task 3 | `owner-started` refuses the reading without the line; the phase verifier reads the deployment list of `rag-leg` for a production deployment after the passed preflight |
| R9-6 (sweep) | A before-read that only a guard uses is saved again when its task is run again after the plan changed the state: `status-before.txt` after `create` (10-19), the read of the review items when more than the check item exists (10-13); the guard then fails, and the plan does not say that the first file is kept | 10-19 task 1, 10-13 task 1, the continuation run | loud: `chunking-status` (`profile rules-768 already existed before create`), `real-freeze` (the answer must hold exactly the check item) |
| R9-7 (beside the sweep, not swept; described again in revision 10) | A narrow SILENT case on the legal eval index: in plan 10-19, after a roll-back of the stemming relex, a stop, an answer (a) whose rerun runs the stemming relex again, and then an answer (b), the old line `stemming rolled back: yes` and the old roll-back output `relex-stem-rollback.txt` satisfy the ended branch, which does not run the `index-state` lexical-version check, so L can keep the stemmed lexical text under a record that reads rolled back; not followed through the other plans of the revision-8 sweep, not run | 10-19 task 3, and the last task of the plans of the revision-8 sweep, on the path (a) then (b) | after any decision-46 answer in 10-19 that follows a relex, the phase verifier runs the `index-state` lexical-version check before the plan is closed; the verifier also compares the file times of a relex output and its roll-back output. Silent without that check |

#### 4.7 Items of the final re-check after revision 9 that were not in scope (carried as they stand)

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| E10-2 (warning) | If the Vercel team enforces Sensitive variables for production, every variable that `deploy` or `restore` adds again comes back unreadable, so a variable recorded with a hash reads `unreadable` after a correct restore and `first-state` fails for good, with no registered reading; still open, and narrower than the issue states, because Vercel's documentation of 2026-08-28 calls that team policy deprecated | 10-21 task 3 | loud: `first-state --plan 10-21 --equals 'state after restore'` fails on the first such variable (it is readable in one list and `unreadable` in the other); when the policy made the `RAG_*` variables unreadable before the recording, the check of revision 10 stops the plan earlier, before the first preflight |
| F10-1 (info) | Once a plan is ended by decision 46 (b), any write run of that plan whose report word is `cleanup` passes the `after outcome:` gate; the helper cannot tell a real restore from another write with that word | 10-17 task 3, the cleanup write run (helper `owner-go`, `ended_by_owner`) | held by the owner's go and the report before it, and in plan 10-17 by `layer-state --equals-label 'layer before'`; the phase verifier reads the write lines of a cleanup write run against its report. Silent for a write that is no restore, which needs the owner's go on its report |
| F10-2 (info) | `ended_by_owner` reads any record of the phase that carries both lines naming the plan, not only the plan's own record | 10-17 task 3 (helper `owner-go`) | none needed: the two lines are bound to the plan id, so the lines of another plan never match. Harmless |

#### 4.8 What revision 10 itself leaves to a run

Each row says whether it is loud or silent.

| Id | What stays open, in one sentence | Plan and task that handles it | Check that would catch it |
|---|---|---|---|
| R10-1 | That `score-arm.sh` leaves every variable recorded as `unreadable` alone, removes or changes only what the recording lists with a hash or the plan itself set, refuses on a `RAG_*` variable that the recording does not list, and runs `first-state` before the first change of every `deploy`, is a requirement on a scratch script; no saved file shows it | 10-21 task 2, when the script is written | read after the fact by the identity comparison of `first-state --equals` (a recorded `unreadable` variable that was touched is missing or has another identity) and by the phase verifier, who greps `score-arm.sh` for the four rules. Loud for every recorded variable; silent only for a variable added to the deployment after the recording that a script without the refusal removes, which needs two faults at once |
| R10-2 | That `updatedAt` changes when a variable is edited, and at no other time, is taken from the name of the field; the documentation names the field and does not describe it (list call, page dated 2026-11-29) | 10-21 tasks 2 and 3 | none before a run. If an edit left `updatedAt` as it was, an edit in place by a script that breaks R10-1 would not be seen: silent, two faults at once (a removal and a new variable still give another `id`). If `updatedAt` changed without an edit, `first-state --equals` would fail after a correct restore: loud, then row R10-3 |
| R10-3 | When the identity check fails after a real run (an `unreadable` variable is missing or has another identity after the restore), the plan cannot close on its verify on either answer to decision 46: the first identity cannot be made again, no script or session can put the value back, and no reading is registered for the case; the owner sets the variable again by hand | 10-21 task 3 (`plan 10-21 stopped: unreadable variable changed`; `eval endpoint disabled: yes` is still written on its own conditions) | loud: `first-state --equals` fails and stays failed. What follows is the orchestrator's standing rule for a stop after a deployment (restore first, compare against the first recorded state, then continue or end), decided outside the plan |
| R10-4 | That the session ran `first-state --names` on the recording before the first preflight has no saved output | 10-21 task 2, point (e) | every `deploy` runs the same check before its first change (row R10-1), and the task 3 verify runs it on the same lines. Loud; with the session's run and the script's run both skipped it is loud only after the reads, at the task 3 verify |
| R10-5 | A recording that fails `first-state` and is found only after the first preflight passed cannot be made again (revision 9: the recording is kept once a step of an arm may have started), so the plan cannot close on its verify; it needs the session to have skipped the check of point (e) | 10-21 task 2 | loud: `deploy` refuses (`deploy refused: first-state`, then `plan 10-21 stopped: deploy refused`) and the task 3 verify fails; then as row R10-3, the orchestrator's standing rule |
| R10-6 | Whether the list answer carries `id` and `updatedAt` for a variable whose value it does not show, whether `decrypt=true` returns the values of the readable ones on the list call, and whether the answer given to the session's token is complete, is known only at the first read: the documentation names the fields, marks neither `id` nor `updatedAt` as required, and no call was made | 10-21 task 2, points (a) to (e) | loud, before anything is deployed: `plan 10-21 stopped: state to restore not recordable`, or, when no value comes back decrypted, `plan 10-21 stopped: unreadable variable in the way of the deploy`. The repair of rule (b) or (c) would be a new commit of the gates file and the plan before the run (D-13) |
| R10-7 | `RAG_SIDECAR_SECRET`, left in place during the arms, keeps six internal routes (the ingest callbacks, maintenance, source reconcile) open to a caller who holds it, as on every day before the plan; until revision 10 `deploy` took the secret away for the time of the arms. None of the routes is the eval route, and a write to an index through them during an arm is read by no check of plan 10-21 (the index state of L is read in task 1, before the runs) | 10-21 task 2 | the phase verifier reads the registered query `index-state` for R and L after the runs against the records of plans 10-13 and 10-19. Silent, and it needs a caller who holds the secret |
| R10-8 | A variable of `rag-leg` that the owner removes, adds or edits by hand between the recording and the restore makes the lists differ; the plan asks the owner not to do so for a variable whose value Vercel does not show, and cannot prevent it | 10-21 tasks 2 and 3 (the instructions of both tasks; `OWNER-STEPS.md` line 358) | loud: `deploy refused: variable not in the recording` for a new `RAG_*` variable, and `first-state --equals` for every other change; for an `unreadable` variable then row R10-3 |
