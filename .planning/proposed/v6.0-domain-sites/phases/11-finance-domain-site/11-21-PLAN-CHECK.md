# Plan check, plan 11-21 (organisation L), branch plan/11-21

## Iteration 1 (2026-12-13, gsd-plan-checker on Opus, commit 55414d05f)

Verdict: ISSUES FOUND: 1 blocker, 8 warnings, 3 info. Partial coverage: the exits table in both directions, the owner-points table, the index rows and the contradictions with rules V, G2 and G6 were not fully read; iteration 2 covers them.

Checked: the commit stat; frontmatter, objective, contract and helper tables, all five tasks; `bash -n` on the five automated lines (all pass); every helper call against the parser (only the entries of the table "Helper entries of group G10" are missing today); `GATE_AMENDMENTS`, `gates_commit`, `check_pushed`, `no_organisation_l`; group G10 and the Revision 4 sentences; what plans 11-12, 11-13, 11-15, 11-16 and 11-18 read of plan 11-21 (nothing renamed).

| Id | Severity | Finding | Fix made |
|---|---|---|---|
| B-1 | blocker | task 3: `k logged --file $B/rank-*.txt` expands to several files; `logged` takes one per flag | a loop, one call per file |
| W-1 | warning | task 3: the "not started" branch of `G10-2 FAIL` did not re-check its cause | branch removed with W-7; `G10-2 FAIL` always needs `owner-started`, `spend` and `l-ingest` |
| W-2 | warning | task 5: `bmfail` did not show that the BM25 check fails | `! bm` and the arm check added |
| W-3 | warning | task 5: `statsfail` skipped G10-1, the spend and the cause | arm, saved check `exit: 1`, spend of OS-21-1, R and E, `L after` added |
| W-4 | warning | task 4: two branches did not prove their condition | decision 18 by value, the ladder line, the BM25-arm condition added |
| W-5 | warning | task 1: the verify read the README and piped help output | moved into `RevisionFourEntry` |
| W-6 | warning | the read of failed jobs was no registered query; how the retry is called was not said | query `ingest-jobs-failed`; `stack_l.sh retry-failed` |
| W-7 | warning | a dry run above the cap ended the phase | it is the wait `OS-21-1 (estimate above the cap index-l)` |
| W-8 | warning | merge-order hazard only in the gates header; `GATE_AMENDMENTS` took every later gates commit | only the commits on `origin/plan/11-21`; the rule is in the index and the ledger |
| I-1 | info | "expected about $0.40" had no source | replaced by R's own figures |
| I-2 | info | task 5 had no continuation line | `runs in progress (OS-21-2)` registered |
| I-3 | info | task 4 `pushed` without the price file | added |

## Iteration 2 (2026-12-13, gsd-plan-checker on Opus, commit f43b351d3)

Verdict: ISSUES FOUND: 1 blocker, 9 warnings, 9 info. Coverage: all twelve fixes of iteration 1 confirmed made; the exits table in both directions, the owner points, the owner steps and index rows, the gates diff (only Revision 4 sentences outside group G10), requirement coverage and executability all read. `bash -n` passes on the five lines; every helper call exists today or is in the table "Helper entries of group G10".

| Id | Severity | Finding | Fix made |
|---|---|---|---|
| B-1 | blocker | task 2: a reply `30 b` without a cap line could never pass the verify | the declined branch no longer needs the cap line; a reply (a) without a cap line is the wait `decision 4` |
| W-1 | warning | the wrapper's lexstats files may name R, so part (a) of the BM25 check on L was vacuous | two checks of L saved by the session around each `f4-bm25` run; the `bm25` call reads them; rule G10-3 says so |
| W-2 | warning | the retry ran with the stack stopped; the saved-answer sentence contradicted itself | the stack is started for the retry; the later answer goes to `.after.*` |
| W-3 | warning | the sample dry run ingests sample jobs: spend and rows before a wait | usage and `actual` are written before any wait or stop; `projection unknown` is a registered stop kind |
| W-4 | warning | task 3 outcome branch skipped `owner-go` | added |
| W-5 | warning | task 4 made branch and `bmfail` could pass on absent evidence | the go line is required; `bmfail` needs both runs accepted |
| W-6 | warning | inputs not pinned; `env-sh` and hashes not in a verify | the one archive named and hashed; manifest hash; `env.sh` saved, checked and hashed; the scripts of plan 11-11 checked on the ops branch |
| W-7 | warning | a continuation session could not rebuild the scratch directory | a rule for every task says what each session builds first |
| W-8 | warning | two registered waits written by no action; one reading missing from the exits table | actions write them; the reading added |
| W-9 | warning | five tasks, 190,000 tokens | stated in the objective: three blocking checkpoints, one task a session; task 1 may be given to its own executor |
| I-1 to I-9 | info | wording of the run-head check and of the skipped write run, the lexstats environment, stale index text, the ledger table, the proxy reply | fixed, except three left as they are: the closing line's position and four record lines are written and not verified (I-5); the cleanup branch reads one closing label (I-6); the G10-4 wording under decision 18 (a) when the rung was not proven on R (I-3) |

Blockers open after the fixes: 0. No third checker pass was run on the iteration 2 fixes; `bash -n` was run again on the five lines and passes.
