---
quick_id: 261128-sex
slug: release-gate-judge-speed
status: complete
date: 2026-11-28
branch: quick/release-gate-judge-speed
base: main 4a18f687 + merge (--no-ff) of debug/release-gate-timeout 6f32b2ce
commits: [f177f897, e09a1bfc]
---

# Quick 261128-sex: release gate judge speed (SUMMARY)

Applies fix 1 + 2 of `.planning/debug/release-gate-timeout.md`.

## Changes
1. `eval/src/rag_eval/judge/run.py`: `run_judge` scores DeepEval and Ragas at the same time through `run_libraries`. Each library runs its own existing scoring coroutine on its own event loop and thread, like the per-library `asyncio.run` it replaces. Outcomes are keyed by library and merged before the report is built, so items, ordering, aggregates, judge.json and judge.md stay the same. Any exception in one library (a `JudgeFatalError` included) cancels the other library's task. The first error in library order (DeepEval, then Ragas) is then raised, which is the error the sequential run raised. Per-item errors and timeouts stay per (item, metric, library) as before. New `ascore_deepeval` / `ascore_ragas` wrap the existing `_score_all`. `score_deepeval` / `score_ragas` are unchanged for calibration and the online judge.
2. `eval/config/judge.json`: `max_concurrency` 4 -> 12 (the test `test_judge_config.py` pin was updated with it). Checked first:
   - not in `judge_fingerprint`, whose payload is role, judge_model, judge_family, temperature, max_output_tokens, library versions and rubrics;
   - not one of `release_gate.GATE_FILES` (quality-gates, release-gate, noise);
   - not a D-37 pre-registered gate file.
   No calibration cell goes stale.

Not changed: workflow timeout, thresholds, metrics, golden sets, judge model, prompts, the release-gate workflow. No TypeScript touched (tsc not needed).

## Proof
- `eval/tests/test_judge_concurrent.py` (7 tests, fake judges):
  - The concurrent report is byte-identical (judge.json, judge.md, item order) to the sequential one on a 19-item set that includes refusals, missing answers, no-answer items and a judge_error item.
  - The two libraries really overlap: DeepEval's calls block until Ragas has started. As a negative control, the sequential runner fails this test (run separately and confirmed).
  - A fatal error in DeepEval cancels Ragas, and a fatal error in Ragas cancels DeepEval; each is raised.
  - Per-item timeouts in DeepEval leave every Ragas score unchanged.
  - When both libraries fail, the error raised is DeepEval's (library order).
  - Results are keyed by library name.
- `uv run --directory eval pytest` on judge + gate tests (`test_judge_*`, `test_*gate*`, `test_online_judge*`, `test_calibrate_groundedness_judge`, `test_absolute_gate_measurement`): 507 passed, 4 skipped (they need node_modules).
- Full eval suite `uv run --directory eval pytest`: 3055 passed, 6 skipped (node_modules), 0 failed.
- Local dry run with fake judges (40 cases, 240 calls per library, 20 ms per call):
  - sequential, max_concurrency 4 (old): 2.43 s
  - concurrent, 4: 1.29 s
  - concurrent, 12 (new): 0.47 s, about 5.2x faster.

## Expected duration at HEAD
At HEAD (524 golden items, ~355 judged cases), with per-call latency as measured in the debug record: harness ~18.5 min + judge ~27 min + ~2 min, so **about 45–60 min** for the gate step, inside the 120-minute job timeout. It assumes OpenRouter has no request-rate cap at 24 calls in flight (12 per library). Verify with one `workflow_dispatch` run on the fixed sha and record the per-phase times in the debug record.

## Owner items (not acted on)
- **ragas answer_relevance RateLimitError on api.openai.com.** Every call fails, which suggests `OPENAI_API_KEY` has no quota (`insufficient_quota`), so `ragas.answer_relevance` is `judge_error` for every item. The workflow sets `RAG_EVAL_OPENAI_VIA: ${{ vars.RAG_EVAL_OPENAI_VIA || (secrets.OPENAI_API_KEY == '' && 'openrouter' || 'openai') }}`. The debug record's job logs show the effective value `openai`, so the repo variable is unset (or set to `openai`). Repository variables cannot be read from this session, so check Settings -> Secrets and variables -> Actions -> Variables. Setting `RAG_EVAL_OPENAI_VIA=openrouter` changes only the judge's embedding client (`openai_route.resolve_embedding_route`):
  - base URL `https://openrouter.ai/api/v1`, key `OPENROUTER_API_KEY`, model `openai/text-embedding-3-small`;
  - `OPENAI_API_KEY` is then no longer required (`HAS_JUDGE_KEYS` needs only the OpenRouter key);
  - the judge LLM already goes through OpenRouter in both modes;
  - it is not a workflow edit, and it does not change judge_fingerprint.
  The other fix is to top up the OpenAI project.
- **Cost.** Each push to main runs the gate, at roughly USD 10–20 per run (gpt-5-mini, ~3.5–4k judge calls). Runs for different shas run in parallel. The OpenRouter key's credit limit must cover full runs; run 46166658329 already hit a 402.
