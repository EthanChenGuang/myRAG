# Phase 10 (Legal Domain Site), plan set v2 — planning report

**State, 2026-11-29:** the plan check passed at zero blockers at `2228ea3` (record: `10-PLAN-CHECK.md`, section "Plan set v2"). Nothing was run: no evaluation, no deployment, no paid call. The plan set waits for the owner's approval. No pull request exists.

## What the set holds

- 23 plans, 10-01 to 10-23, in 10 waves (table in `10-PLAN-INDEX.md`): 1 owner steps and registers; 2 corpus, schema and first deployment; 3 first experiment, baseline ingest, golden set, terminology build, tenant files; 4 baseline evaluation, public probes, ladder on R, the lawyer's real set, dictionary review; 5 second index L, fine-tune data, prompt arm; 6 terminology arms, training; 7 structure and stemming arms; 8 configuration record and registration; 9 the scorecard reads and the restore; 10 the verdict and the owner's settings decision.
- Gates: groups G1 to G17 and vocabulary V-1 to V-15 in `10-GATES.md`, registered before any run. Check helper `checks/phase10_checks.py`, 55 commands, read-only. Arm files under `configs/`, unchanged since `f534917f`.
- Steps: 16 automatic (List 1) and 18 owner-started (List 2), in `OWNER-STEPS.md` Part 6. Write runs with one go each: the table "Write runs" of the index.
- The phase ends with a verdict of plan 10-23 (`better` or `no_gain`) or with one line `legal scorecard: not built (<reason>)`.

## Requirement map

| Requirement | Plans |
|---|---|
| SITE-01 | 10-01 |
| SITE-02, SITE-03, ENV-08 | 10-04 |
| SITE-04, SITE-05 | 10-02 |
| SITE-06 | 10-03 |
| SITE-07 | 10-05 |
| SITE-08 | 10-06 |
| SITE-09 | 10-07, 10-10, 10-12, 10-14, 10-17, 10-19 |
| SITE-10 | 10-07 |
| SITE-11 | 10-20, 10-23 |
| SITE-12 (partial) | 10-23 |
| SITE-13 | 10-09, 10-22, 10-17 |
| SITE-14 | 10-08, 10-11, 10-21 |
| SITE-15 | 10-15, 10-18 |
| SITE-16 | 10-16 |
| DOM-01, DOM-04 | 10-21, 10-23 |
| DOM-02 | 10-12, 10-20 |
| DOM-03, DOM-05 | 10-23 |
| DOM-06 | 10-13 |
| DOM-07 | 10-10, 10-19 |
| DOM-08, DOM-10 | 10-08, 10-20 |
| DOM-09 (partial) | 10-23 |
| DOM-11 | 10-11, 10-14, 10-17, 10-18, 10-19 |
| DOM-12 | 10-13, 10-21, 10-23 |
| DOM-13 | 10-02, 10-09, 10-15 |
| DOM-14 | 10-01, 10-11, 10-12, 10-15, 10-18 |

Decision coverage of `10-CONTEXT.md`: 63 of 63.

## For the owner: what the approval covers

1. **The plan set itself**: 23 plans, the gates as registered, and the execution carry list (69 rows in `10-PLAN-CHECK.md`; none is a blocker; each names the plan and task that handles it and the check that catches it).
2. **Orders and decisions that reached the planning sessions by relay, to confirm**:
   - Rule V-13 as amended: a step under USD 3.00 that the session can count runs automatically; everything else you start.
   - Names `rag-leg`, `rag-med`, `myrag-legal`.
   - Decision 45 (a): the review station's searches are paid from the baseline-ingest cap, at most $0.50.
   - Decision 41 (a): the session writes with an operator account, one go from you before each write run.
   - Already decided on 2026-11-28: decisions 2, 3 (a), 7 (a), 12, 13.
3. **Decision 46 (new in revision 5)**: when a plan stops on a check no registered reading covers, you choose (a) repair and run the task again or (b) end the phase. No session answers for you; your answer is recorded with its time. After (b) a plan starts nothing more but still cleans up what it opened.
4. **The "not built" triggers**: the phase ends without a legal scorecard, with one line `legal scorecard: not built (<reason>)`, when decision 1 is not approved; the cap `site-arms` or `index-l` is not approved (decision 25); decision 39 is answered (b); the second index fails its ingest rule or its equivalence rule (G9-2, G9-3); there is no real set (decision 19 (b), no review route, or no questions from the reviewer); or you answer decision 46 with (b). After such a line nothing paid starts until you say which of the still possible plans may run.
5. **Write run W-13-0**: you no longer grant the reviewer anything at the review station; the session makes the grant with the operator account after your `go W-13-0`.
6. **Plan 10-17: up to 6 stops** instead of 5. Each dictionary source has its own go (`W-17-1`, `W-17-2`, `W-17-6`), then the union, the dense build and the final layer. A write run that must be made again comes back under a new id with a new report.
7. **Review station, preflight paste**: you run the preflight in a checkout of the commit the session names and paste its output into your reply 'station started'.
8. **Review station, reopen once**: if a composition rule of the real set fails after you closed the station, you make a new station key and open it once more; all windows together stay under the same $0.50.
9. **GPU statement**: you tell the session the total of the billing statement; above $25.00 plan 10-18 stops. Answer (a) to decision 46 then helps only when the statement was read wrongly.
10. **Revision 10, plan 10-21**:
    - The scripts leave every variable alone whose value Vercel does not show (a Secret, formerly Sensitive). `RAG_SIDECAR_SECRET` stays on the site during the arms.
    - From the first preflight of the arms until the restore, do not remove, add again or edit such a variable by hand, for example by rotating a provider key.
    - If such a variable is found changed after the restore, plan 10-21 cannot close on its check on either answer to decision 46. You set the variable again by hand, and the orchestrator handles the rest in person (restore first, compare with the first recorded state, then continue or end). Carry row R10-3.
    - Carry row R9-7 stays open as a narrow silent case on the legal eval index: after any decision-46 answer in plan 10-19 that follows a relex, the phase verifier runs the `index-state` lexical-version check before the plan is closed.
11. **Still to be answered when plan 10-01 asks**: decision 1 (the milestone), decision 25 per cap ($141.50 of new caps beside the approved $32), and the other open rows of `OWNER-STEPS.md` Part 3 (19 to 44).

Owner-facing detail per revision: `10-REVISION-5-LEDGER.md` section 8, `-6-` section 9, `-7-` section 10, `-8-` section 7, `-9-` section 7, `-10-` section 5.

## Limits

The last full read of all 23 plans was iteration 8; revisions 8 to 10 were read by targeted checks. All checks read documents and fixture records. The Vercel fields used by revision 10 come from public documentation, not from a call. See "Limits of this record" in `10-PLAN-CHECK.md`.
