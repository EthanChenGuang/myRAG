---
phase: 06-query-layer-llamaindex-langchain
plan: 50
subsystem: testing
tags: [eval, live-query-llm, pre-registration, decompose, gap-closure]
status: task3_in_progress
requires:
  - phase: 06-query-layer-llamaindex-langchain
    provides: "06-47 --live-query-llm; 06-48 stats tool; 06-49 guards; 06-54 prompt rule block; 06-57 reference language with review fixes and Amendment 3; 06-58 resolver fix and recounted lines"
provides:
  - "eval/config/runs/q06-live-decompose.json: the registered run configuration"
  - "eval/decisions/06-decompose-remeasure-prereg.md: gates G1-G4, validity, stop, expand and outcome rules, frozen inputs and paid-step terms, on the remote before any run"
affects: [06-50 Task 2 (owner start words), 06-50 Task 3 (paid runs), A-15 flip test]
key-files:
  created:
    - eval/config/runs/q06-live-decompose.json
    - eval/decisions/06-decompose-remeasure-prereg.md
  modified: []
key-decisions:
  - "Only Task 1 ($0) executed, by the orchestrator's dispatch; Task 2 (blocking-human owner checkpoint) and Task 3 (paid live runs) not started; no model host was called"
  - "G3 registered on same_reference_dropped_share (A-19) with the zero-kept term retained (A-21 (1)); thresholds 0.05 and 20 unchanged"
  - "Registration quotes the recorded 06-57 and 06-58 lines; the counts in effect are 06-58's (prompt language 8 items, 3 routed; routing 109 and 4; G3 population zh 38, it 27)"
requirements-completed: []
estimate:
  tokens: 50000
  tasks: 3
actuals:
  tokens: 4633
  tasks: 1
  commits: 1
plan_head_before: 9038077a7b8c006ba3a185266a82654db07591e2
plan_head_after: 454e4c4bb2c4d5c0ccf8a3e4436613652790eba6
registration_commit: 454e4c4bb2c4d5c0ccf8a3e4436613652790eba6
duration: 45min
completed: 2026-12-02
---

# Phase 06 Plan 50: Decompose re-measurement, registration only (paused at the owner checkpoint) Summary

**The run config `q06-live-decompose` and the pre-registration of the decompose re-measurement (gates G1-G4 as jq expressions, G3 on `same_reference_dropped_share` with the zero-kept term retained, validity/stop/outcome rules, frozen hashes, paid-step terms) are committed and pushed in 454e4c4bb; no live run was made, and the plan waits for the owner's start words at Task 2.**

## Status

- Task 1 (pre-registration and run config, $0): done, verified, pushed.
- Task 2 (owner start words, `checkpoint:human-action`, `gate="blocking-human"`): not started. The owner's start words have not been given. No start line is recorded here.
- Task 3 (two paid runs, stats, decision record): not started. `eval/out/06-50-a`, `eval/out/06-50-b` and `eval/reports/phase-06-live/decompose-remeasure-*.json` do not exist.
- STATE.md and ROADMAP.md were not advanced: the plan is not complete, and the orchestrator session owns the plan state.

## Owner start (Task 2)

06-50 start: received; source=owner_in_executing_session

The owner typed, in this executing session on 2026-12-02, the line 「START 06-50 DECOMPOSE LIVE RUN；接受提示语言偏差；接受审查修正」: the start phrase plus the explicit acceptance of the two points that are not owner decisions (the prompt-language change and the corrections after the 06-57 review with Amendment 3). Registration `454e4c4bb` was checked unmoved (`git diff --exit-code` over the frozen paths exited 0) before the line was recorded.
Terms shown before the start words, in this session: the prompt-language change of plan 06-57 was named as the planner's choice with no owner decision behind it, with the counts in effect of the `06-58 prompt language:` line (8 items, 3 routed). The three corrections after the 06-57 review (Han-script language only when enabled; the request's resolved language on a turn condense rewrote; the guard judging completeness-repair sub-questions) and the stats-tool change registered as Amendment 3 were named as orchestrator decisions, with the statement that they change nothing in these runs and matter for sites without Chinese and for follow-ups, and that an objection is a decline. The cap, estimate, host, data sent and stop rule were shown. The owner's own decisions A-19, A-20 and A-21 (1) to (3), the zero-kept term of G3 among them, were relayed to the owner by the orchestrator session and are quoted in the registration; this session's short form did not restate the zero-kept term separately.

## Precondition (Task 1), re-checked on `exec/06-gap-46` @ 9038077a7

| Check | Result |
|---|---|
| SUMMARYs of 06-47, 06-48, 06-49, 06-54, 06-57, 06-58 on the branch | all present |
| `eval/harness/query-llm-stats.mts` imports `rewriteReferenceLanguage`, writes `reference_other_n` and `same_reference_dropped_share` | yes |
| `eval/harness/run-smoke.mts` knows `--live-query-llm` (and `--live-query-llm-cap`, `--no-answers`) | yes |
| `06-57 deviation:`, `06-57 review fixes:` (fixed form), `06-57 registration 3:` lines | present (lines 85, 190, 191) |
| `eval/decisions/06-query-timeouts-prereg.md` has `### Amendment 3 ` | yes |
| stats tool sha256 `7f5af7bf…f5b9` in section 8 (exactly two sha256 values there), in the Amendment 3 section and in the `06-57 registration 3:` line | yes |
| last commit touching that registration (430a6032a) on a remote branch | `origin/exec/06-gap-46` |
| `06-58 routing:`, `06-58 g3 population:`, `06-58 prompt language:`, `06-58 resolver:` lines | present |
| `src/lib/rag/lang/resolve-query-language.ts` sha256 equals the `06-58 resolver:` line | `9e8f4b95…88c3`, equal |
| `06-58 g3 population:` zh_same_reference and it_same_reference at least 20 | 38 and 27 |
| no `eval/out/06-50-a`, no `decompose-remeasure-a.json` before registration | none |

No check tripped, so A-23 (the 06-58 ordering deviation and the `loadPinnedEvalEnv` override) was not needed to pass any of them; it is recorded in the registration for completeness.

## Task Commits

1. **Task 1: Pre-registration and run config, pushed before any run** - `454e4c4bb` (docs), pushed to `origin/exec/06-gap-46`; `git branch -r --contains 454e4c4bb` prints `origin/exec/06-gap-46`.

Registration commit: 454e4c4bb2c4d5c0ccf8a3e4436613652790eba6

## Verification (Task 1)

- The plan's `<automated>` verify chain, run after the push: PASS (exit 0).
- `node --import tsx --test tests/rag-db/eval-query-layer-overlay.test.mts`: 13 tests, 13 pass, 0 fail.
- The run config loads through `loadRunConfig` (allowlist and constrained values) unchanged.
- The four gate expressions, copied from the file, give `true` on a synthetic passing stats object and `false` (exit 1) for G3 when the zh share is null or the it block is missing.
- `git diff --name-only 9038077a7 454e4c4bb`: only the two files; nothing under `src/`, `config/rag/`, `eval/harness/` or `eval/fixtures/` changed.

## Frozen inputs recorded by the registration

- `eval/harness/query-llm-stats.mts` `7f5af7bf80e89a871c172f591c9be76935a3866f11f4c95e1e8559f3d715f5b9`
- `src/lib/rag/lang/resolve-query-language.ts` `9e8f4b9574d6426e409b3573b4541175ec13dc894605e0edcfd53674fc6588c3`
- `src/lib/rag/query/rewrite-language.ts` `2f6c70066ba4b6baebb9e14fde76c5541ad5a3c1ab8e63bdf1902252df168d47`
- `config/rag/language-packs.json` `57a2d55903e6f0cc71cd4d68f4b168e73bbfd30750e4940e9ac64ef7f706ee72`
- `eval/config/runs/q06-live-decompose.json` `d4a9a78c2d19d0ce0a7bc5db663bee1386b6b521594a7768f78889ba51cf6504`
- `eval/fixtures/golden.jsonl` `d49a43cc291670f8fab704a047694c59810a8c962a0491ba771527aa43ba8eb8` (571 items)
- `eval/config/rag-eval-env.json` `0468cc522afc198fd466748ee0d190bb14e19c04b7894cd0bfbae9140c1e4502`
- tree ids at 9038077a7: `src/lib/rag/query` `166893cd…1c30`, `src/lib/rag/lang` `421f4f64…0875`, `eval/harness` `5e13bd3e…7efa`, `eval/fixtures` `97f3c57e…72f1`

## Resume (Task 2)

Precondition: `git diff --exit-code 454e4c4bb -- src/lib/rag/query src/lib/rag/lang eval/harness eval/fixtures config/rag/language-packs.json eval/config/runs/q06-live-decompose.json` exits 0 (blocker `registration_moved` otherwise). The owner reads the paid-step terms of section 10 of the registration and the two undecided terms of section 5, then either types the start phrase in the executing session or declines (`reason=prompt_language_not_accepted` or `reason=review_corrections_not_accepted` for an objection to either undecided term). The start line is written into this SUMMARY only then.

## Deviations from Plan

None in Task 1. Scope was limited to Task 1 by the orchestrator's dispatch; Tasks 2 and 3 are not deviations but not yet reached.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: eval/config/runs/q06-live-decompose.json
- FOUND: eval/decisions/06-decompose-remeasure-prereg.md
- FOUND: 454e4c4bb (ancestor of HEAD; on origin/exec/06-gap-46)
