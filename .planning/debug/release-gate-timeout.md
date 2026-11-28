---
status: diagnosed
trigger: "rag-release-gate job `gate` cancelled at timeout-minutes 120 in step 'Release gate run on the exact commit' (runs 46170938033 @607e263d, 46175230890 @1e18d2a6) after the OpenRouter key was replaced"
found_by: GitHub Actions job logs + uploaded partial artifact of run 46175230890
base: main 4a18f687
classification: capacity — the judge tier (DeepEval then Ragas, each at max_concurrency 4 with a reasoning judge) needs ~145 min for 319 cases; not rate limiting, not a hang, not the new key
fix_applied: false (diagnosis only; fix proposed below)
---

# Debug: release gate runs past 120 minutes

## Symptom
Job `gate` of `.github/workflows/rag-release-gate.yml` ends CANCELLED at exactly 120 min in step
"Release gate run on the exact commit" (`rag_eval.release_gate run` -> `rag_eval.nightly_run` -> harness, score, `rag_eval.judge.run`, absolute gate).

## There is no successful baseline
All 24 runs of the workflow were listed. None ever succeeded:
- 3 cancelled at 120 min: run 45973695048 (7651adbc, 2026-11-27, old key, golden 356 items), 46170938033, 46175230890.
- 21 failed in 1-10 min (before or at the judge tier; 46166658329 @5b5c1e03 failed in 36 s with OpenRouter 402).
So the "last successful gate run" does not exist. Every run that reached the judge tier timed out, including the first one with the
old key and 98 fewer golden items.

## Evidence: timeline of run 46175230890 (1e18d2a6, 454 golden items)
From the job log (stderr lines are printed live) and the artifact uploaded at cancel (`nightly/traces.jsonl`, `run.json`, `report.json`):

| Phase | Start | End | Duration |
|---|---|---|---|
| setup (checkout, npm ci, uv sync) | 18:21:17 | 18:22:09 | 1 min |
| harness, 454 items -> traces | 18:22:12 | 18:37:59 | 16 min |
| score report | 18:38:00 | 18:38:01 | <1 min |
| judge: DeepEval, 319 cases | 18:38:01 | ~19:49 | ~71 min |
| judge: Ragas, 319 cases | ~19:49 | cancelled 20:21:30 at case 140/319 | 32 min (needs ~73) |

Judge cases: 454 traces, 132 refused, 3 empty answers -> 319 judged cases, all with context (mean 3.2 kept chunks, ~1.1k chars).

DeepEval progress (only failures are logged, sorted item order lets us place them):
case 20 at +6 min, 38 at +10.5, 125 at +30, 241 at +57 -> steady ~4.4 cases/min.
Ragas progress: case 1 at 19:50, case 140 at 20:21 -> the same ~4.4 cases/min.

Projected step length at 454 items: 16 + 71 + 73 ≈ 160 min. At HEAD (4a18f687, golden 524 items, ~355 judged cases estimated)
≈ 18.5 + 81 + 81 ≈ 180 min. The three in-progress runs (8433fdfb, c5947705, 4a18f687) will be cancelled the same way.

## Why it is this slow (code)
- `eval/src/rag_eval/judge/run.py` `run_judge`: `score_deepeval(...)` runs to completion, then `score_ragas(...)` starts. The two
  libraries are serial.
- Each library gates all its (case, metric) tasks behind `asyncio.Semaphore(config.max_concurrency)`; `eval/config/judge.json`
  has `max_concurrency: 4`, so at most 4 requests are in flight.
- Per case: answer_relevance + faithfulness (+ context_recall when answerable); DeepEval faithfulness alone is several LLM calls
  (truths, claims, verdicts). The judge is `openai/gpt-5-mini` (reasoning) with `JUDGE_MAX_OUTPUT_TOKENS = 16384`, so each call
  spends reasoning tokens. 4 slots / 4.4 cases per min ≈ 55 s of slot time per case.
- Work grows linearly with the golden set (356 -> 454 -> 524). Even 356 items did not fit (run 45973695048 was still in Ragas,
  at zh-identifier-near-miss-002, when cancelled).

## Candidates tested
| Candidate | Verdict | Evidence |
|---|---|---|
| 429 back-off with the new OpenRouter key | No | DeepEval (all calls via OpenRouter) logs zero RateLimitError; the only DeepEval errors are 4 LengthFinishReasonError. Throughput is flat from first to last case. |
| Lower per-key throughput of the new key | No | Ragas cadence on 2026-11-27 with the old key (~10-20 s per logged case) equals today's. Two runs overlapping on the same key (17:52-19:54 and 18:21-20:21) did not slow either. |
| Retries looping | No (minor) | Every Ragas answer_relevance fails with RateLimitError, but Ragas still runs at the DeepEval rate; the openai client's 2 retries cost seconds, not minutes. See secondary finding. |
| Hung request without a timeout | No | Log lines arrive every 2-30 s until the cancel; no gap longer than ~30 s in the judge phase. |
| Serial runs grown with the golden set | Yes, contributing | Linear in judged cases; 356 items already exceeded 120 min. |
| Step waiting on input | No | Non-interactive; steady output to the end. |

Root cause: the judge tier's design throughput (two libraries run one after the other, 4 concurrent reasoning-model calls each)
is ~4.4 cases/min per library, so 319+ cases need ~145+ min of judging on top of a 16-18 min harness. It never fit in 120 min.

## Secondary finding (separate defect, owner check)
Every `ragas answer_relevance` fails with `RateLimitError` in both 2026-11-27 and 2026-11-28 runs, while Ragas faithfulness and
context_recall (OpenRouter) do not log errors. answer_relevance is the only Ragas metric that calls the embedding model, which
goes to api.openai.com with `OPENAI_API_KEY` (the job sets `RAG_EVAL_OPENAI_VIA=openai` because that secret is present).
A RateLimitError on every call at ~4 requests/min is the signature of OpenAI 429 `insufficient_quota`, not a burst limit.
Effect: `ragas.answer_relevance` is `judge_error` for every item. `raise_if_fatal` treats only 401/403 (and some 400s) as fatal,
so the run keeps going.

## Proposed fix (no change to the timeout, thresholds, metrics, golden set or workflow)
1. `eval/src/rag_eval/judge/run.py`: run DeepEval and Ragas concurrently (two threads, or one event loop gathering both
   `_score_all` coroutines) instead of one after the other. Scores are per (item, metric, library) and independent, so results
   are unchanged.
2. `eval/config/judge.json`: raise `max_concurrency` from 4 to 12. It is not part of `judge_fingerprint`
   (`eval/src/rag_eval/judge_calibration.py`: role, model, family, temperature, output limit, library versions, rubrics), so no
   calibration cell goes stale, and judge.json is not one of the release gate's `GATE_FILES`.
3. Optional hardening: treat an OpenAI 429 with code `insufficient_quota` as `JudgeFatalError`, or record it once, so a dead
   embedding key is reported instead of silently scoring nothing.

Expected step length at HEAD (524 items, ~355 judged cases), assuming per-call latency stays as measured:
- fix 1 only: 18.5 + ~81 + 2 ≈ 100-105 min (fits, ~15 min slack, shrinks as the golden set grows)
- fix 1 + 2: 18.5 + ~27 + 2 ≈ 45-60 min
Recommended: 1 + 2. Verify with one `workflow_dispatch` run on the fixed sha and record the per-phase times here.

## Owner checks
- OpenAI: the `OPENAI_API_KEY` repository secret's project/org at platform.openai.com -> Usage and Billing (credit balance,
  monthly budget) and Limits (rate tier for text-embedding-3-small). If it has no credit, either top it up, or set the repository
  variable `RAG_EVAL_OPENAI_VIA=openrouter` so embeddings use the OpenRouter key (variable, not a workflow edit).
- OpenRouter: the new key's credit limit (openrouter.ai -> Settings -> Keys -> the key's limit) must cover a full run, which no
  run has finished so far. Rough estimate, not measured: ~3.5-4k judge calls per run (~12 per case), on the order of USD 10-20
  per run with gpt-5-mini; each push to main runs the gate, and runs for different shas run in parallel. The 402 on run
  46166658329 was this limit. With fix 2 (24 calls in flight across both libraries) confirm the key has no low request-rate cap.
- Cancel the three in-progress runs (8433fdfb, c5947705, 4a18f687) if spend matters: on current code they are projected to be
  cancelled at 120 min after spending most of a run's judge budget.
