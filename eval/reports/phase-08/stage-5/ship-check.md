# Phase 8 stage 5: ship check (plan 08-31)

Owner choice (2026-12-21): "08-31 no-cost run". Cost 0 USD; no eval run on the private real set.

## Inputs

The existing reports of the stage-4 standing spec `eval/config/phase8-stage4-comparison.json`, fixture mode prechunked, re-run locally on 2026-12-20 into an untracked directory. Each pair is the TS v2 reference (baseline) and the Python-runtime run (candidate) on the same frozen manifest (manifest hash `d49a43cc…`, 571 items). The local run stopped at its time limit before the last two pairs (`python-floor-translated`, `python-access-groups`) wrote reports, so those two were not checked here; both are equal to TS in the committed stage-4 comparison.

## Command

```
uv run --directory eval python -m rag_eval.ship_check --baseline <ts report.json> --candidate <python report.json> --target recall_at_10 --out eval/golden/private/ship/stage5-<candidate>.json
```

Target `recall_at_10`: the retrieval target of the registered ship checks (`eval/decisions/06-flip-test-prereg.md`). Noise `eval/config/noise.json`, seed 0, 10000 resamples (tool defaults). The result files stay in `eval/golden/private/ship/` and are not committed.

## Outcome (as the tool printed it)

| Baseline | Candidate | Tool line | Exit | Reason |
| --- | --- | --- | --- | --- |
| `v2-all-off` | `python-dense` | `[Ship Check] FAIL target=recall_at_10 ci95=n/a` | 1 | `not_real_population` |
| `v2-all-off` | `python-fallback` | same | 1 | `not_real_population` |
| `v2-lexical` | `python-lexical` | same | 1 | `not_real_population` |
| `v2-lexical-bm25-on` | `python-lexical-bm25` | same | 1 | `not_real_population` |
| `v2-lexical-bm25-cluster-df-on` | `python-lexical-bm25-cluster-df` | same | 1 | `not_real_population` |
| `v2-default-hosted-fake` | `python-rerank-hosted` | same | 1 | `not_real_population` |
| `v2-refusal-threshold` | `python-refusal-threshold` | same | 1 | `not_real_population` |
| `query-layer-llamaindex` | `python-query-variants` | same | 1 | `not_real_population` |
| `q62-subq-filters` | `python-variant-filters` | same | 1 | `not_real_population` |

Gate population: `eval/config/gate-population.json` mode `legacy`; both reports carry population `all` (fixture). Items per report: 571. `passed: false` in every result.

## Why (D-36)

The ship check passes only when both reports are on the real population and the target metric shows a strictly positive paired improvement whose 95% interval is above zero. The Python runtime is equal to TS v2 by design (0 differing items on every pair), so it cannot show an improvement: on fixtures the check stops at `not_real_population`, and on a real set it would stop at `target_not_improved`. This is a recorded failure, not a pass.
