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
