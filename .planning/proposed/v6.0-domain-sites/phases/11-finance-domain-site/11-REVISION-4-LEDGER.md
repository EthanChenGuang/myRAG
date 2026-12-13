# Phase 11 Revision 4 Ledger: group G10, organisation L (plan 11-21)

Source: the stub `11-21-PLAN.md` of Revision 3 (its contract, its proposed namespace and its list "What the detailed plan must settle"), `11-RESEARCH-LATER-A.md` Q8 (a) and Q9, Legal's plan 10-14, the records of plan 11-05, and the dispatcher's brief of 2026-12-13. Branch `plan/11-21`. Planning only: nothing of plan 11-21 was run, called or spent; no record of it exists; no result stood behind any choice below. Files changed: `11-21-PLAN.md` (the stub replaced), `11-GATES.md` (Revision 4), `11-OWNER-STEPS.md`, `11-PLAN-INDEX.md`, this ledger. No other plan was edited.

## What was registered

| Id | What | Files |
|---|---|---|
| R4-01 | Group G10 in the gates file, before the note "Stub plans": steps OS-21-1 and OS-21-2, the cap `index-l` $3.00, owner decision 30, write runs W-21-1 and W-21-2 on, the read query `ingest-fingerprint`, the exits and four phase outcomes of plan 11-21, rules G10-1 to G10-9. Three sentences elsewhere are marked `Revision 4` (section LW twice, the stub note) | `11-GATES.md` |
| R4-02 | Owner steps O-40 and O-41 are registered (they were proposed rows); decision 30 joins Part 2; OS-21-1 joins List 2 and OS-21-2 List 1 of Part 3, which the preflight reads; the cap row joins Part 6 | `11-OWNER-STEPS.md` |
| R4-03 | The index: plan 11-21 is a detailed plan in wave 8 with `depends_on` 11-05, 11-10, 11-11, 11-25; step, decision and write-run rows; the contract section | `11-PLAN-INDEX.md` |
| R4-04 | The helper change is task 1 of plan 11-21 itself ("Amendment 7"), in the form of plans 11-10, 11-24 and 11-25 (tests first, one commit, README paragraph, `VerifyLinesParse` over the plan). A separate registration plan was not written: one plan needs the entries, and task 1 needs nothing of plan 11-11, so it can run before the ladder closes | `11-21-PLAN.md` |

## What the stub left open and how each was settled

| Id | Open point of the stub | Settled as | Why |
|---|---|---|---|
| R4-05 | Decision 30's text and projection (item 1) | `storage projection (L): <now> MB now, <now + 1150> MB with L, of 4096` from the saved `db-size` answer; the candidate vectors of plan 11-12 named in a fixed line as not counted (at most 988 MB: 3 profiles x 42,167 rows x 8,192 bytes) | 1,150 MB is the figure rule G7-4 already reserves for L; plan 11-12's vectors are projected by its own rule at their write, and whether they exist when task 2 runs depends on decision 19 and on timing |
| R4-06 | The kind of OS-21-1 (item 2): automatic or owner-started | **Owner-started**, word `start finance index L` | It is the largest write of the phase (about 43,000 chunks) and runs with the project's service key in a local process; `.claude/rules/supabase-access.md` (owner decision of 2026-12-07, after plan 11-05 ran) asks the owner's approval for every write. The stub proposed "automatic, as OS-05-1" before that rule existed |
| R4-07 | The cap line and A-21 (cost basis of the stub) | The owner's own line; A-21 is not extended to `index-l` | One step of the cap is owner-started, so A-21's condition (every step automatic) does not hold; the line is asked in the same reply as decision 30 |
| R4-08 | The stack of the ingest (item 3) | A worktree of `e1c31e7fd59373ce82c097d929209315f2e03b3c` with the sidecar extras `chunking` and `hidden-text`, `RAG_EMBEDDING_PROFILES` unset; the runs on L use the ladder's stack commit | `e1c31e7f` is the later of the two commits R was ingested on and holds the fixes of merge train 85; R's other 210 documents were ingested at its ancestor `036062be`. What the 185 commits between them change in a stored chunk is not claimed: rule G10-3 measures it. A newer commit would add every later ingest change to the comparison |
| R4-09 | The equivalence criterion and arm (item 4) | As the stub proposed: the leader, or the base arm of a hosted leader; `no difference shown` on `recall_at_10` on each of the six pooled sets; a `shown better` fails like a `shown worse`; mean differences and the changed-hit count shown, not read | Fixed before any run on L. Stated limit in the rule: the reading shows the set cannot tell the indexes apart, not that they are equal |
| R4-10 | Helper entries (item 5) | The table "Helper entries of group G10" of the plan: one query, one flag, four commands, one rule set | `index-state` compares two answers of one organisation as equal, so the three state lines of L and the projection need their own commands; `l-ingest` shares the arithmetic of `ingest-check` and prints the `(L)` lines |
| R4-11 | The order with plan 11-12 under decision 19 (b) (item 6) | Unchanged: plan 11-12 waits for `11-21-SUMMARY.md` on `origin/exec/11-21`; this plan writes nothing on L after its closing line | Section LW already registers it |

## What differs from the stub's proposal

| Id | Stub | Revision 4 | Why |
|---|---|---|---|
| R4-12 | `index-state` of R unchanged before and after | The comparison leaves `profile_vectors` of R out (flag `--not-compared profile_vectors`) | Under decision 19 (a) plan 11-12 may write candidate vectors for R while L is ingested; that write has its own proof (rule G7-5). Every column an ingest into R would move is still compared |
| R4-13 | No retry of failed ingest jobs named | Write run W-21-2 on: report, go, then `rag_retry_ingestion_job` | Plan 11-05 retried 30 jobs by that function under the service role without a go (its deviation 3); since 2026-12-07 a database write outside the product CLI needs the owner's approval |
| R4-14 | W-21-1: `go W-21-1` only | Under decision 18 (b) with an equivalence arm other than `f4-bm25` the owner may reply `skip W-21-1` (`lexical rung (L): f3-lexical`) | Mirrors `write W-11-1: not made (owner skipped)` of rule G6-5; a declined go would otherwise be a wait without an end. Never offered where the equivalence itself needs BM25 |
| R4-15 | Wave 7, `depends_on` 11-05, 11-10, 11-11 | Wave 8, plus 11-25 | Task 1 changes the helper as plan 11-25 left it |
| R4-16 | Private paths `runs/equivalence/`, `runs/bm25-l/` | `runs/tracer/` and `runs/full/` with one directory per arm | The BM25 check then names fixed directories and no verify lists a directory itself |
| R4-17 | Stops not listed | `tenant of another organisation`, `L not empty`, `G10-1 FAIL`, `G10-5`, `rag:backfill exit <code>`; a partial L is never deleted by this plan (cleanup after decision 16 (b)) | A removal of tenant data is a write the owner asks for, not a cleanup a session decides |
| R4-18 | An ingest that outlives its session: not said | `ingest in progress (OS-21-1): <rank file>, batch <12 hex>, started <UTC minute>`, neither a wait nor a stop | R took 266 minutes; pitfall 13 of research A |

| R4-22 | (plan check 1, warning 7) A sample dry run above the cap was the outcome `G10-2 FAIL` in the stub | The wait `OS-21-1 (estimate above the cap index-l)`; `G10-2 FAIL` is left for what the ingest stored | Ending the phase over a cap the owner could raise would be a decision taken for the owner; both over-cap routes now read the same |
| R4-23 | (plan check 1, warning 6) The read of failed ingest jobs was a query the session writes | The registered query `ingest-jobs-failed`; the retry runs through `stack_l.sh retry-failed`, inside the stack's environment | Rule V-15; the service key never reaches the session's shell |
| R4-24 | (plan check 1, warning 8) `GATE_AMENDMENTS` took every gates commit after `a2252a33` on the executing branch | Only the commits on `origin/plan/11-21`; another gates commit is a stop and a report; the merge order is a rule of the index | A commit of another revision must not be narrowed to OS-21-1 and OS-21-2 |

## For the dispatcher

- **Merge order (rule V-4, `11-10-SUMMARY.md` open item R3-40).** A commit of `11-GATES.md` that the helper does not name becomes the gates commit every step must have started from. Until task 1 of plan 11-21 has added the Revision 4 commits to `GATE_AMENDMENTS`, a branch that holds this revision must not be merged into a branch on which a later-wave step has started and not closed (plan 11-15 is one today). The safe order: `plan/11-21`, then task 1 on `exec/11-21`, then both together into `main`.
- **Task 1 can start now.** It needs the helper of plan 11-25 and this planning branch, and nothing of plan 11-11.
- **Plans not edited.** Plans 11-12, 11-13, 11-16 and 11-18 read the contract lines the stub fixed; none of them changes.

## Carried to execution

| Id | Point |
|---|---|
| R4-19 | The scorer of plan 11-11 does not exist yet (`eval-finance/site_score.py` is not on `ops/orchestrator-briefs` on 2026-12-13). Task 5 names its subcommands as plan 11-11 registers them; where `11-11-SUMMARY.md` gives another flag spelling, the summary counts. The join table of two organisations is this plan's own input and is checked by `readings --rules g10` |
| R4-20 | Whether `documents.ingest_fingerprint` is written by the baseline ingest path at `e1c31e7f` for every document was not read on the database (no hosted call in planning). A missing value counts as one value in the registered query, so R and L compare equal when both lack it |
| R4-21 | The application at `e1c31e7f` runs against a schema that has moved since 2026-12-05 (migrations 1028 to 1033 and whatever the owner desk applied later). Task 2 records `newer-migrations` as found; an ingest that fails on the schema ends as `rag:backfill exit <code>`, a stop for decision 16, never a repair of the schema by this plan |
