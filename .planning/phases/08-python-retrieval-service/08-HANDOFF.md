# Phase 8 handoff (executor session for exec/08-python-retrieval)

Updated: 2026-12-03 (stage 3 done; stopped before 08-17). Update this file after every plan, checkpoint or ~30 min of work, and commit and push it at once.

## Where things stand

- Branch: `exec/08-python-retrieval`, based on `plan/python-retrieval` (358d870f), pushed to origin.
- Head at the last update: see `git log -1 origin/exec/08-python-retrieval` (this file is committed in that head).
- Orchestrator session: `session_01X342shLsAZx6PYph2vA7hc`. It merges branches. Report to it with `send_message`.
- **Stage 1 (08-01 to 08-06): done.**
  - Gate PASS: 571/571 items, 0 differing.
  - The owner approved it in this session on 2026-12-02 ("approved").
  - Evidence: `eval/reports/phase-08/stage-1/`. Report: `08-STAGE-1-REPORT.md`. Review: `08-REVIEW.md`. Verification: `08-STAGE-1-VERIFICATION.md`.
- **Stage 2 (08-07 to 08-11): done.**
  - Gate PASS: 7 command groups, re-run comparison 571/0.
  - The owner accepted it on 2026-12-02.
  - Evidence: `eval/reports/phase-08/stage-2/`. Report: `08-STAGE-2-REPORT.md`. Review: `08-STAGE-2-REVIEW.md`; WR-01 to WR-04 are fixed and WR-02 is confirmed by the owner.
- **Stage 3 (08-12 to 08-16): done.**
  - 08-12: done. The owner chose `ts-computes` and `plain-httpx`, with no package (see `08-12-SUMMARY.md` and the decision log in `08-CONTEXT.md`).
  - 08-13: DONE (status complete). Python `condense` matches TS on 27 shared cases.
    - `HttpQueryLlm` is deferred to stage 4 by the owner, 2026-12-03 (option c; see the decision log in `08-CONTEXT.md`).
    - The boundary rule is unchanged, and the tree is clean.
  - 08-14: DONE (536b0aca). Four transforms plus the concurrent group equal TS on 78 shared cases.
  - 08-15: DONE (f4c8b9d9; resumed after a container restart). With the Python transformer, the stage-3 comparison into eval/out shows 571 items compared, 0 differing, 202 rewritten.
  - Stage-3 review (584ea428): 0 BLOCKER, 3 WARNING, 5 INFO. WR-01 to WR-03 are fixed (1c7b35ee, 6036cffd, 9fdd78c1; table ead342c0). Stage-3 comparison into eval/out: PASS, 571 items, 0 differing.
  - 08-16: DONE. Stage-3 gate PASS: 8 command groups exit 0; query-plan comparison 571 items, 0 differing; stage-1 re-check 571/0. Report: `08-STAGE-3-REPORT.md`.
- **STOPPED at the end of stage 3.** Next is 08-17 (and 08-19). Both need the owner's go-ahead, and the owner confirms the end of stage 3 at their first task. Any vendor page, paid call or live touch needs the owner's own words in the executor session.

## Exact next steps

1. 08-13 is done. If `08-14-SUMMARY.md` exists, 08-14 is done. If commits exist without a SUMMARY, inspect them and finish or re-dispatch (see the safe_resume_gate in `.claude/gsd-core/workflows/execute-phase.md`).
2. Dispatch 08-14, then 08-15: one opus `gsd-executor` each, sequential on the main tree. Use the same prompt shape as for 08-13:
   - commit each task by explicit path;
   - run `bash .git/gsd-rootpin.sh` before edits and commits;
   - no STATE, ROADMAP or REQUIREMENTS edits;
   - $0, fixtures and the fake LLM only;
   - no packages, env vars or SQL.
   The root-pin script lives only in this container. In a new container, rebuild it from `worktree-path-safety.md` step 0p with `PINNED_ROOT` set to the checkout root, or skip the pin and verify `git rev-parse --show-toplevel` by hand.
3. Run an opus `gsd-code-reviewer` over `git diff beda01e2..HEAD -- . ':!.planning'` and write `08-STAGE-3-REVIEW.md`. Fix blockers, and cheap warnings that touch tenant or security, with an opus `gsd-code-fixer`.
4. Dispatch 08-16 (the stage-3 gate and the Chinese report `08-STAGE-3-REPORT.md`).
5. STOP at the end of stage 3. Report to the orchestrator: gate result, report path, test results, review findings, head sha.
   - Plan 08-17 and later (host candidates, the latency probe, and the vendor pages for stage 4) need the owner's go-ahead.
   - Any paid call or live-system touch needs the owner's own start words typed in the executor session.

## Rules in force

- $0: fixtures and fakes only. No live database, no paid API, no deploy, no Vercel change, no keys printed, and never read the service-role key.
- No release gate, no nightly, no force-push, no PR, no merge. Never skip or loosen tests, never add tolerances, never hand-edit tool-written reports.
- The medical DB `fsgaeysipkukqoocgzbx` is never called "EVAL". Four sites share one codebase; never fork per site.
- STATE.md and state.json are touched only by `9f7ffa77` (phase start). Leave PYR-0x completion and roadmap progress to the orchestrator at merge.
- Models:
  - executors, fixers, reviewers and verifiers run on opus;
  - Fable is unavailable until 2026-12-08 07:00Z, so fable-role agents run on opus.
- Owner instruction (2026-12-02): write state into GSD files often, commit and push immediately, and sub-agents do the same.

## Open items carried forward

- Stage-1 review WR-03: failure, timeout and abort parity of the Python seam is not done yet. The equality evidence covers the success path only. It belongs to stage 4 (D-35).
- Stage-1 IN-02 to IN-07 and IN-09 are open, and stage-2 IN-01 to IN-06 are open (see the two review files).
- Stage 4 must handle the mint refusal `too_long` and use exactly `src/lib/rag/v2/python-runtime-client.ts` and `RAG_RETRIEVE_TOKEN_SECRET`.
- Setup for a fresh container:
  - `npm ci --ignore-scripts`
  - `uv sync --directory rag-sidecar --locked`
  - `uv sync --directory eval --locked --all-extras`
  - `python3 scripts/ci/fill-tiktoken-cache.py`
