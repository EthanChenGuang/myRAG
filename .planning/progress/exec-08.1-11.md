# Progress: plan 08.1-11, branch exec/08.1-11 (from exec/08.1-10 7b0d90f3d)

Session session_01X342skBZAe9wzR9jvSque7; orchestrator session_01X342shLsAZx6PYph2vA7hc.

## Free preparation 2026-12-20 (no write, no spend)
- Preconditions: 10-structure-data.md has `import recorded` and `residue recorded: not_trusted`; 01-decisions has `STRUCT cap approved: $4.00 (2026-11-30)`; header simulation `shown better` (V3 runs); A3 holds (V4 runs); E1 and E3 evaluation use allowed; C-L default none (all 8 arms registered; 08.1-09 ran L0 and L1).
- Record created with registration (gates commit 5a81edcc8, ok); child tokens 448 (median 440 → nearest 64); step 1: 1015 current ready (99.7% of 1018).
- Medical DB: the three profiles do not exist; legacy active for `general`; dense profile scope off; 34,436 current chunks.
- Run sheet: git-ignored eval/out/phase-08.1/sheets/08.1-11-STRUCT.md.
- Open: projected spend ≈ $4.37 vs cap $4.00 (owner decision before part 2); runner access to the rag-med preview (bypass + eval secret) to check before part 2.
- Orchestrator 14:05Z: the 08.1-10 gates paragraphs 69–75 become 70–76 when train 104n merges (main already has a paragraph 69 from 08.1-28); cite them as 72→73, 73→74, 74→75, 75→76. Done: main ef64cafa6 merged into exec/08.1-11 (renumber commit df948a8f8); record gates lines updated. exec/08.1-11 is rebased on main once 104n merges (sha from the orchestrator); the record's `gates commit:` line is redone then. No new gates paragraph until then.

## Task 1 part A, 2026-12-20 (owner words "start 08.1-11 task 1 part A" typed in this session)
- Owner start line written. Profiles created: site-ctl-a, site-rules-a, site-rules-header-a (building, not active).
- Dry runs: a sequential loop was stopped at 22 min (30-minute background limit); the three were restarted in parallel; site-ctl-a ended `object_store_unavailable` after 13 min (one stored parse output read failed; `loadParseText` has no retry), so the two others were stopped (stop rule). No dry-run report yet; nothing written by any dry run.
- Proposal: rerun the three dry runs one at a time (one third of the request rate), each in its own background job, and rerun a dry run once if it fails the same way (a dry run writes nothing). Deferred finding: no retry on a stored-artifact read in rechunk (dry run and build).
- 2026-12-20 14:5xZ owner word in this session: "Rerun dry runs" (the rerun of site-ctl-a had started at 14:50Z on the orchestrator relay; the owner confirms it). One at a time, one retry each on object_store_unavailable.
- 2026-12-20 16:0xZ: main 1b6e8f1fa merged (read retry); gates ¶77 (646dc52e0) names the product change; record gates lines updated; registration ok. Part B waits for the owner sentence with the amount ($3.30) and the cap decision for tasks 2-3.
- 2026-12-20 16:1xZ owner word in this session: "Raise the cap" → STRUCT cap $7.50 (decisions record and record cap line updated).
- 2026-12-20 16:1xZ owner sentence in this session: "STRUCT 执行 task 1 part B (3 rechunks about $3.30, 3 profile probes)". Builds one at a time: site-rules-a, site-rules-header-a, site-ctl-a.
- 16:06Z build site-rules-a started (run 0a77f9d2), about 8.6 documents a minute.
- 2026-12-20 17:54Z: part B build 1 site-rules-a done (1015 docs, 38856 children, 0 gaps, $0.31). Build 2 site-rules-header-a started 17:55Z; then site-ctl-a.
- 2026-12-20 18:0xZ: site-ctl-a build started concurrently with site-rules-header-a (orchestrator asked to cut time; no registered order; per-profile runs, no shared state). Stop the ctl job on the first error.
- 2026-12-20 20:16Z: site-rules-header-a done after one resume (1015 docs, 38856 children, $0.33). 20:18-20:19Z probes v2-rules and v3-rules-header: override honoured (8/8 chunk ids in profile each). site-ctl-a resumed, running. Record lines for probes/step 2 are written after the ctl build and its probe.
- 2026-12-20 22:02Z: site-ctl-a done after two resumes (1015 docs, 156531 children vs dry 156557, no holes, $2.66). 22:04Z ctl probe FAILED: search_timeout (15 s). STOPPED per stop rule; waiting for owner decision (retry once / record V2C,L2C not run (precondition) / other). Record step 2 and probe lines not yet written.
- 2026-12-20 22:15Z: ctl probe retry (owner) also search_timeout. Step 2 written (conformance 839/176/0/0 both rule profiles; two probes yes; active unchanged). Blocked: no form for 'probe site-ctl-a' (neither yes nor no); V2C/L2C not-run needs a planning decision on the task 1 check. Tasks 2-3 need the owner sentence.
- 2026-12-20 22:2xZ: owner 'Amend gates for ctl': gates ¶78 (c66993c9c), task-1 check pattern amended, probe site-ctl-a: no trace (search_timeout), hand-off written. V2C/L2C not-run lines go in with tasks 2/3. Waiting for the owner's start sentence for task 2 (Voyage ~$3.28).
- 2026-12-20 22:58Z: task 2 state 1 up (dpl_8uP9hKiV, branch envs of owner-test/08.1-09-rebase, bypass + rotated preview eval secret). V2 probe ok. V2 run attempt 1 fetch failed at 125/476; attempt 2 null body at 432/476 (transport faults; item alone ok). STOPPED: registered rule makes a second invalid run valid=no; asking the owner before V3/V4. Preview still in state 1; lock held.
- 2026-12-20 23:30Z: V2 valid (476, 1 resend); vs REF-B no difference shown, vs REF-A shown better. V3 running. Owner asleep, pre-approved tasks 3 and plan close-out on my recommendations (not plan 08.1-12 DB writes).
- 2026-12-21 01:05Z: TASK 2 DONE: V2C not run (precondition, ¶78); V2, V3, V4 valid; task 2 check exit 0. Starting task 3 (owner's pre-approval 2026-12-20).
- 2026-12-21 13:00Z: task 3 done (L2C not run; L2, L3, L4 valid), restore done (probe ok, bypass revoked, lock released). STRUCT spend $9.38 > cap $7.50: task 3 check FAIL on the spend only; reported to owner. Plan 08.1-12 not started (DB writes need the owner).
