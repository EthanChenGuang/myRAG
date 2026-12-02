---
quick_id: 261128-sex
slug: release-gate-judge-speed
mode: quick
---

# Quick 261128-sex: release gate judge speed

Source: `.planning/debug/release-gate-timeout.md` (fix 1 + 2). Branch `quick/release-gate-judge-speed`.

## Task 1: run DeepEval and Ragas concurrently
- files: `eval/src/rag_eval/judge/run.py`, `eval/src/rag_eval/judge/deepeval_judge.py`, `eval/src/rag_eval/judge/ragas_judge.py`, `eval/tests/test_judge_concurrent.py`
- action: each library runs its existing `_score_all` coroutine on its own event loop in its own thread; outcomes are merged by library name, so the report is built exactly as before. A `JudgeFatalError` (or any exception) in one library cancels the other and is re-raised; with both failing, DeepEval's error wins (the order the sequential code would raise in). Non-fatal per-item errors stay per (item, metric, library).
- verify: a fake-judge test compares `run_judge` concurrent vs sequential JSON byte for byte, proves the two libraries overlap in time, proves a fatal error in one library cancels the other and surfaces, and that a per-item error in one library leaves the other's scores intact.

## Task 2: max_concurrency 4 -> 12
- precheck: not in `judge_fingerprint` (role, model, family, temperature, output limit, library versions, rubrics), judge.json not in `release_gate.GATE_FILES`, not a D-37 pre-registered gate file.
- files: `eval/config/judge.json`, `eval/tests/test_judge_config.py`
- verify: `uv run --directory eval pytest` on judge and gate tests.

Do not change: workflow timeout, thresholds, metrics, golden sets, judge model, prompts.
