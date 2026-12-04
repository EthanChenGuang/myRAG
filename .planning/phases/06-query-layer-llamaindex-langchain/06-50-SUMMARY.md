---
phase: 06-query-layer-llamaindex-langchain
plan: 50
subsystem: testing
tags: [eval, live-query-llm, pre-registration, decompose, gap-closure]
status: complete
requires:
  - phase: 06-query-layer-llamaindex-langchain
    provides: "06-47 --live-query-llm; 06-48 stats tool; 06-49 guards; 06-54 prompt rule block; 06-57 reference language with review fixes and Amendment 3; 06-58 resolver fix and recounted lines"
provides:
  - "eval/config/runs/q06-live-decompose.json: the registered run configuration"
  - "eval/decisions/06-decompose-remeasure-prereg.md: gates G1-G4, validity, stop, expand and outcome rules, frozen inputs and paid-step terms, on the remote before any run"
  - "eval/reports/phase-06-live/decompose-remeasure-a.json, decompose-remeasure-b.json: numbers-only stats of the two live runs"
  - "eval/decisions/06-decompose-remeasure.md: decompose stays_out (G2 fails in both runs), expand no_verdict"
affects: [A-15 flip test, Phase 7]
key-files:
  created:
    - eval/config/runs/q06-live-decompose.json
    - eval/decisions/06-decompose-remeasure-prereg.md
    - eval/reports/phase-06-live/decompose-remeasure-a.json
    - eval/reports/phase-06-live/decompose-remeasure-b.json
    - eval/decisions/06-decompose-remeasure.md
  modified: []
key-decisions:
  - "decompose: stays_out by the registered outcome rule: G2 fails in run A (compound split_share 0.258065) and run B (0.225806); G1, G3 and G4 pass in both runs"
  - "expand: no_verdict: 8 expand calls over the two runs, fewer than 30"
  - "Two runs made (A and B), both valid; no run repeated; no default, site setting, model or baseline changed"
requirements-completed: []
estimate:
  tokens: 50000
  tasks: 3
actuals:
  tokens: 3290
  tasks: 3
  commits: 4
plan_head_before: 9038077a7b8c006ba3a185266a82654db07591e2
plan_head_after: 54ace669b
registration_commit: 454e4c4bb2c4d5c0ccf8a3e4436613652790eba6
runs_commit: 97d962d1d0daeb16b1effdfda08be441014f8266
duration: 45min (Task 1) + 8min (Task 3)
completed: 2026-12-02
---

# Phase 06 Plan 50: Decompose re-measurement with the real query model Summary

**Two valid registered live runs with `openai/gpt-4.1-nano` (113 calls each, 0 errors): G1, G3 and G4 pass in both, G2 fails in both (compound split_share 0.258065 and 0.225806 against at least 0.80), so decompose stays out and expand has no verdict; nothing was flipped.**

## Status

decompose: stays_out
expand: no_verdict

- Task 1 (pre-registration and run config, $0): done, verified, pushed (454e4c4bb).
- Task 2 (owner start words): received; line below (97d962d1d).
- Task 3 (two paid runs, stats, decision record): done (54ace669b). Runs made: 2 (A and B), each once; none repeated; no third out directory.
- STATE.md and ROADMAP.md were not advanced by this executor: the orchestrator session owns the plan state, and Task 3's commit scope names only the record, the stats files and this SUMMARY.

## Task 3 results

| Run | Status | Calls | Input + output tokens | estimated_usd | Decompose ok / error | Expand ok |
|---|---|---|---|---|---|---|
| A | valid | 113 | 49622 + 1647 = 51269 | not_provided | 109 / 0 | 4 |
| B | valid | 113 | 49622 + 1725 = 51347 | not_provided | 109 / 0 | 4 |

Stop rule after run A: 113 calls and 51269 tokens, within 400 and 400000; run B started.

| Gate | Run A | Run B |
|---|---|---|
| G1 | pass (n 48, split 0.041667, at_cap 0.020833) | pass (n 48, split 0.0625, at_cap 0.020833) |
| G2 | fail (n 31, split 0.258065) | fail (n 31, split 0.225806) |
| G3 | pass (kept mismatch 0; zh 38, share 0; it 27, share 0) | pass (kept mismatch 0; zh 38, share 0; it 27, share 0) |
| G4 | pass (1 item) | pass (1 item) |

Latency per call (report only): decompose p50/p95 859/1479 ms (A), 915/2116 ms (B); expand 1469/1980 ms (A), 1290/1629 ms (B).

Every value, the per-language descriptive table and the 06-46 comparison are in `eval/decisions/06-decompose-remeasure.md`.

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
2. **Task 2: Owner start words** - `97d962d1d` (docs; the line `06-50 start: received; source=owner_in_executing_session`).
3. **Task 3: The two runs, the stats and the decision record** - `54ace669b` (docs).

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

## Verification (Task 3)

- Precondition re-checked before run A: `git diff --exit-code 454e4c4bb` over the frozen paths exited 0.
- The plan's Task 3 `<automated>` chain, run after commit 54ace669b: exit 0 (registration an ancestor, frozen inputs and the registration file unchanged, one `decompose:` and one `expand:` line, both stats files hold short tokens only, no baseline, budget, parameter or config default changed, no file of `eval/out/06-50-*` tracked, two run directories).
- Each gate expression was checked byte-equal to the registration text before evaluation with `jq -e`.
- Stats tool sha256 at the stats commands: `7f5af7bf80e89a871c172f591c9be76935a3866f11f4c95e1e8559f3d715f5b9` (registered).

## Deviations from Plan

- Execution mechanics, not a change of command: each registered run command was started as a detached shell job of this session with its output redirected to a scratch log, and the session waited for its exit before reading its usage file; meanwhile only read-only reads of repository files were made, no other run and no other network call. Reason: the tool's foreground limit of 10 minutes could have killed a run and voided it. The command text, the cap and the flags are the registered ones; `TIKTOKEN_CACHE_DIR` (a local cache path) was set beside `NODE_USE_ENV_PROXY=1`.
- STATE.md, ROADMAP.md and REQUIREMENTS.md were not updated: the dispatch limits Task 3's commits to the record, the stats files and this SUMMARY, and the orchestrator owns the plan state.
- `estimated_usd` reads `not_provided` in both usage files; no cost is estimated here.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: eval/config/runs/q06-live-decompose.json
- FOUND: eval/decisions/06-decompose-remeasure-prereg.md
- FOUND: 454e4c4bb (ancestor of HEAD; on origin/exec/06-gap-46)
- FOUND: eval/reports/phase-06-live/decompose-remeasure-a.json
- FOUND: eval/reports/phase-06-live/decompose-remeasure-b.json
- FOUND: eval/decisions/06-decompose-remeasure.md
- FOUND: 97d962d1d, 54ace669b (ancestors of HEAD)
- NOT TRACKED: eval/out/06-50-a, eval/out/06-50-b (ignored; `git ls-files` prints nothing)
