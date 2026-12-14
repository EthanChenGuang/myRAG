# Phase 11, Revision 7 of the gates: plans 11-12, 11-13, 11-14, 11-16, 11-18 and 11-21 run through the Preview deployment of `rag-fin`, and their database commands at the owner desk

Status: **registered on branch `plan/11-finance-preview`, proposed to the owner.** Written 2026-12-14 on base `plan/11-11-preview` at `24d8139a4dc3828c16b638e7fd7a551c215caaef` (Revision 6). Planning only: no helper code, no call to a project, a vendor or Vercel, nothing spent. Gates commit of this revision: `43d3dbd9f5be93839a5a334741125fcb637ea2b0`.

## 1. Reason

Revision 6 moved plan 11-11 off the local application process, because that process needs the finance `SUPABASE_SERVICE_ROLE_KEY` and the owner's rule of 2026-12-07 (`.claude/rules/supabase-access.md`) lets no session read or use it. Its ledger named six more plans with the same blocker and left them for a revision of their own. This is that revision. The six plans meet the rule in two ways: each runs its arms in a local process that holds the key, and five of them run a `rag:` command that needs it.

## 2. Decision

The orchestrator decided on 2026-12-14, under the standing authority the owner relayed at 2026-12-06T11:43Z. The owner may overturn it. Two parts:

1. Every arm run of the six plans goes through the Preview deployment of `rag-fin` (eval route `/api/internal/rag/run`, header `x-rag-eval-secret`, `RAG_EVAL_ENDPOINT_ENABLED=true` on Preview only, under the deployment lock), as section G6-R6 states it for plan 11-11.
2. Every command that writes the finance database, or needs the service-role key in a process, is an owner-desk command: the session saves a read-only check, writes a private sheet with the SQL statement or the command line, and the owner answers `执行` after the registered go or word. A single SQL statement is then sent by the session through the Management API. A command line is run by the owner at the owner's desk.

No Preview write of these plans is made before the owner's own line `preview route (Revision 7): approved`.

## 3. Before any run

None of the six plans has a record, a preflight, a run, a write or a spend. The helper task of plan 11-21 (Amendment 7) is on the branch and made no call. Step OS-21-1 is held by the proposed Revision 5 (`11-21-GATES-REVISION-5.md`), which is not registered. This is a revision in the sense of "How a rule changes" of `11-GATES.md`.

## 4. What changed

| Id | What | Where |
|---|---|---|
| R7-01 | The paragraph "Revision 7", the new section "G6-R7" (rules R7-1 to R7-10) after section G6-R6, and one sentence under the headings of G7, G8, G9 and G10. No cell of a table of groups G7 to G10, of section LW or of the V rules was edited | `11-GATES.md` |
| R7-02 | Scope: rules R6-1 to R6-5, R6-7, R6-9 and R6-10 hold for the six plans with the plan's own number; the vehicle is built from the ladder's stack commit on `owner-test/11-NN`; the owner's line `preview route (Revision 7): approved` | R7-1 |
| R7-03 | One deployment lock for all plans; the Preview restored before every stop that ends a session and before every owner-desk command | R7-2 |
| R7-04 | The state of a run: one organisation per state (R, L, or E for the isolation runs); delta files; request options in the request; "in a local process only" read as "on Preview only, under the lock"; the cold load of rule G8-11 on one deployment | R7-3 |
| R7-05 | The fixed line of rule G7-12 reads `rerank latency: preview deployment; not the site's latency`; the registered words `(local)` of rules G7-12 and G7-14 are kept and mean this phase's own runs on the Preview deployment | R7-5; helper constant (task 0) |
| R7-06 | Owner-desk commands: which, the sheet, class S (one SQL statement) and class C (a command line), the order report, go, `执行`, write; the record lines `owner 执行 <label>: <UTC minute>` and `owner desk processes after the end: stopped (owner <UTC minute>)` | R7-6 |
| R7-07 | Operator sign-in of plans 11-16 and 11-18 without the Auth admin interface: an admin account the owner names; no session resets a password | R7-7 |
| R7-08 | Keys on Preview per step (`RAG_EVAL_SECRET` again per plan; `VOYAGE_API_KEY`, `DEEPINFRA_API_KEY` where a run needs them) | R7-8 |
| R7-09 | Plan 11-14: only step OS-14-1 is on the route; the site change (W-14-1, W-14-2, OS-14-2 to OS-14-4) stays the owner's registered act, made with no lock open | R7-9 |
| R7-10 | Plan 11-21: step OS-21-1 (the ingest of L) has no Preview form and is a class C run of `stack_l.sh` at the owner's desk; the retry of W-21-2 is class S; step OS-21-2 runs on the route with `P11_ORG=L` | R7-10 |
| R7-11 | New wait reasons in registered forms: those of G6-R6 with the plan's step id, `deployment lock held by plan 11-<nn>`, `preview route not approved`, `owner desk: <label> not returned`. Plans 11-18 and 11-21 gain the form `OS-<plan>-<n> (<reason>)` for these reasons only | R7-1, R7-2, R7-6 |
| R7-12 | The six plans: a Revision 7 paragraph with a table (what runs where), the Preview variables, the signed addresses and the owner lines; a Revision 7 bullet under "Rules for every task"; task 0 (the helper's "Amendment 9", checked or made once); the stack step replaced by the vehicle; each `rag:` command turned into a desk line; the restore before each stop and at the end; the final verify extended by the restore lines; one threat row per plan | `11-12-PLAN.md`, `11-13-PLAN.md`, `11-14-PLAN.md`, `11-16-PLAN.md`, `11-18-PLAN.md`, `11-21-PLAN.md` |
| R7-13 | Owner step O-19a added; O-20, O-21, O-30, O-33, O-36, O-37, O-40 and O-41 carry a Revision 7 sentence; the keys row of the later plans is rewritten. The two step lists of Part 3 are unchanged | `11-OWNER-STEPS.md` |
| R7-14 | One paragraph for the reader; the Revision 6 paragraph's last sentence brought up to date | `11-PLAN-INDEX.md` |
| R7-15 | The owner checklist | `11-FINANCE-PREVIEW-OWNER-CHECKLIST.md` |

Per plan:

| Plan | On the Preview route | At the owner desk | New threat row | Estimate |
|---|---|---|---|---|
| 11-12 | the runs of OS-12-1 and OS-12-2 | `rag:reembed` (class C: dry runs, runs, resume, rollback); `rag:embedding` bind, bind-status, set-status (class S or C) | `T-11-119` | 130,000 to 150,000 tokens, 2 to 3 tasks |
| 11-13 | every run | none | `T-11-129` | 145,000 to 150,000, 2 to 3 tasks |
| 11-14 | the runs of OS-14-1 | none (W-14-1 writes no database row) | `T-11-138` | 125,000 to 140,000, 3 to 4 tasks |
| 11-16 | every run of OS-16-1 to OS-16-3 | `rag:relex` (class C: dry run, forward, back); `rag:lexstats check` for a BM25 leader | `T-11-159` | 110,000 to 125,000, 3 to 4 tasks |
| 11-18 | the arm runs of OS-18-2 and OS-18-4 | `rag:translate` (class C: dry run, runs, resume) | `T-11-178` | 120,000 to 135,000, 4 to 5 tasks |
| 11-21 | the runs of OS-21-2 | the ingest of OS-21-1 (class C: `stack_l.sh`, `rag:backfill`); the retry of W-21-2 (class S); `rag:lexstats` status, enable, check | `T-11-203` and `T-11-207` restated (ids 200 to 209 are all in use) | 190,000 to 200,000, 5 to 6 tasks |

## 5. What did not change

Every arm, twin, delta and file under `configs/`; the item file, the metrics, the seed, the readings and the keep rules; every step with its kind, estimate and usage line; every cap; every word and go; owner decisions 4, 11, 14, 16, 18 to 30; every write run with its report and its `not made` readings; the read queries; every registered stop and not-run reading; the order on organisation L; no threat id, step id, write id, decision number or rule id that another plan cites was renumbered. Section G6-R6, plan 11-11, plans 11-15 and 11-17, the stubs 11-19, 11-20, 11-22 and 11-23 are untouched. No file under `configs/` and no file under `checks/` changed.

## 6. Checks run by this planning session

- `python3 checks/test_phase11_checks.py VerifyLinesParse` on the base (`24d8139a`): `OK`, 695 distinct helper calls in the later plans. On this revision: see the hand-over message of the planning session (the same class; every automated line passes `bash -n`, every helper call parses).
- The whole self-test on the base and on this revision: the classes that count the gates commits (`RevisionFourEntry` and its neighbours) report the Revision 6 and Revision 7 commits until tasks 0 name them, as section 6 of `11-REVISION-6-LEDGER.md` says; the result is in the hand-over message.

## 7. Not done by this revision, and why

- **The helper is not edited here.** It needs the Revision 7 entries of `GATE_AMENDMENTS` (they name this revision's gates commits by hash) and the fixed line of rule G7-12. Both are task 0 of each plan, made once on `exec/11-r7-helper`, on top of plan 11-11's task 0 (Amendment 8). Until then a branch that holds this revision must not be merged into a branch on which a later-wave step has started and not closed.
- **Not verified by this planning session** (no call was allowed): the four points section 6 of the Revision 6 ledger lists for the vehicle; whether a `rag:lexstats` or `rag:embedding` command is exactly one function call at the stack commit (the executing task reads the source and takes class C in doubt); which admin account can make the admin calls of plans 11-16 and 11-18 for organisation L.

## 8. Open points for the owner and the orchestrator

1. **The ingest of L at the owner's desk (R7-10).** It is the largest owner-desk run: about 4.5 hours with the application, the sidecar and the worker on the owner's machine. No other form keeps the equivalence with R that rule G10-2 needs. If the owner cannot run it, plan 11-21 waits, and with it plans 11-16 and 11-18 and decision 19 (b).
2. **Paid owner-desk commands are billed to the owner's desk keys** (the re-embed, the translation, the ingest). Caps, estimates and recounts are unchanged; the host preflight is read from the returned output.
3. **Operator sign-in (R7-7).** Plan 11-15 stopped at the same point (`11-15-CHECKPOINT.md`, open item 1). The owner names an admin account; whether the environment's test admin account is admin of organisation L is not checked here.
4. **One lock (R7-2).** Plans the waves allow in parallel (11-12 with 11-14 and 11-21's step OS-21-2) now run one after another on the Preview. The orchestrator's ledger orders them.
5. **`RAG_EVAL_SECRET` is set again for each plan**, because each restore removes it (R6-2). The owner may instead write that the entry stays between plans; the restore lines then read as R6-2 allows for a kept key, by a later gates commit.
6. **Task 0 six times.** The helper change is made once; the orchestrator may give it to its own executor on `exec/11-r7-helper` before any of the six plans starts, and each task 0 then only checks.
7. **Revision 5** is still a proposal; when it is registered its SQL (migration 1051, the tenant indexes) falls under R7-6 as class S or as the owner's own psql commands, as that proposal states.
