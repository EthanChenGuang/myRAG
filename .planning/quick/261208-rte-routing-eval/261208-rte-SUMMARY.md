---
quick_id: 261208-rte
slug: routing-eval
date: 2026-12-08
status: done (measured; no default changed)
branch: exec/quick-routing-eval
prereg_commit: e53ffd11f55dcafc84e0aa3c59b44bfbfd9cc406
trunk: d3c920bb6a0bb248720251ba139dfb1715f7c7d9
---

# Quick 261208-rte: model routing by question difficulty, eval for the medical site

Pre-registration (`eval/reports/quick-routing-eval/PREREG.md`, `comparison.json`, sample, analysis and run scripts, three
run configs `eval/config/runs/routing-eval-{base,routing,routing-small}.json`) was committed and pushed as `e53ffd11`
before any measured run and was not edited afterwards. Fixture corpus, live generator (OpenRouter), live Voyage rerank,
in-process; 100 dev-split items (66 answerable, 34 unanswerable; en 44 / it 28 / zh 28). No production site or database.

## Results (`eval/reports/quick-routing-eval/RESULTS.md`, `results.json`)

| Metric | base | routing | routing-small |
|---|---|---|---|
| Answer score, all 100 (primary) | 0.835 | 0.825 | 0.815 |
| Correct rate, answerable | 0.765 | 0.735 | 0.735 |
| Refusal rate | 0.41 | 0.41 | 0.41 |
| False refusal (answerable) | 0.121 (8) | 0.106 (7) | 0.121 (8) |
| False answer (unanswerable) | 0.029 (1) | 0.000 (0) | 0.029 (1) |
| Invalid citation rate | 0.000 | 0.000 | 0.000 |
| Citation coverage / cited gold hit | 0.987 / 0.935 | 0.948 / 0.935 | 0.974 / 0.935 |
| Recall@5 | 0.810 | 0.810 | 0.810 |
| Generator USD / question | 0.00637 | 0.00569 | 0.00568 |
| Route tiers (all items) | quality 100 | fast 20, quality 80 | fast 20, quality 80 |
| TTFT ms p50 / p95 | 3105 / 5284 | 3018 / 7138 | 3020 / 7213 |
| Pre-generation ms p50 / p95 | 306 / 553 | 334 / 629 | 320 / 676 |
| Generation stage ms p50 / p95 | 2724 / 4964 | 2710 / 6670 | 2678 / 6908 |
| Stage sum ms p50 / p95 | 1832 / 5080 | 2158 / 6949 | 2222 / 7155 |

Pre-registered decisions against base:

| Arm | Δ score [95% CI] | Quality | Safety | Citations | Cost reduction | p95 latency flag | Recommend trial |
|---|---|---|---|---|---|---|---|
| routing | −0.010 [−0.045, +0.030] | non_inferior | ok | ok | 10.6% | yes (+37%) | **no** (cost < 30%) |
| routing-small | −0.020 [−0.055, +0.015] | inconclusive | ok | ok | 10.9% | yes (+41%) | **no** |

Exploratory (not pre-registered, read with care):
- Only 20 of 77 generated turns went to the fast tier. The router keeps the quality model mainly because the query
  classifier does not label the question `document_search` (rule `not_document_search`: 49 items); 23 items were
  refused before generation (`not_generated`).
- The 20 fast-routed items scored 19/20 under Haiku and 19/20 under Sonnet (base): no loss where routing acted. Every
  score change between arms is on items that stayed on the quality model (same Sonnet model as base), so the Δ is
  generator and query-layer variance, not routing.
- Haiku was not faster here: on the 20 fast items generation p50/p95 was 2225/3784 ms under Haiku vs 1620/3769 ms
  under Sonnet (base). The p95 growth comes from quality-tier turns (6929 ms p95), i.e. provider variance across runs.
- `RAG_CONTEXT_TOKEN_BUDGET=3000` changed the context of only 2 items (fixture contexts reach at most 3063 tokens), so
  routing-small barely differs from routing on this corpus.

## Recommendation

Do not turn routing on for medical as a cost measure: on this population it saves about 11% of generator cost (rule
needs ≥ 30%), and it brings no latency gain. Quality is non-inferior and safe, so it is not harmful; the lever that
would matter is how many medical questions the classifier labels `document_search`. Before a trial, measure the route
shares on real medical questions (Italian, real documents; e.g. the retrieval log in `ids` mode with the trace's
`model_route`) or widen the fast rule, then re-run this eval. Do not ship the smaller context budget: it is untested on
real context sizes here. No default was changed.

## Spend

Generator (from trace usage, OpenRouter list prices): base 0.6367 + routing 0.5692 + routing-small 0.5675 = USD 1.773.
Judge (gpt-5-mini): USD 0.064, plus one wiring call USD 0.00015. OpenRouter key counter: 20.7421 → 22.5790 = USD 1.837
(matches; includes judge and wiring). Voyage rerank: not metered per call, estimated ≈ USD 0.15. Total ≈ USD 2.0
(estimate 1.80, stop limit 2.70 never reached). No 402.

## Deviations

- `run.sh` (frozen) has a path bug in the score step: `uv run --directory eval` keeps the caller's cwd, so its `../`
  paths miss. The base arm's generation had already finished; the score step was re-run with repo-relative paths. All
  arms were then run one at a time in the foreground with the same commands and environment as `run.sh` (split per arm
  to stay under the foreground time limit). Analysis code and rules unchanged.
- Mid-run, the dispatcher noted that SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SUPABASE_URL exist in this environment.
  Checked by name only: ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN and FT_ANTHROPIC_API_KEY were unset throughout; the
  harness's fake edge overrides both Supabase variables with fixture placeholders (local pglite), and no run log names
  a Supabase host. The judge and report steps ran under `env -u` for all five names. No value was read or printed.

## Gates run

No product code changed (run configs, eval report files and scripts only). `npx vitest run
tests/rag/v2/params-hash.test.ts tests/eval-phase54-run-configs.test.ts tests/eval-phase33-run-configs.test.ts
tests/scripts/config-server-red-team.test.ts` (they enumerate `eval/config/runs/`): 4 files, 247 tests passed. The run
configs load through `loadRunConfig`; every trace and manifest passed the Pydantic validation in `run-nightly.mts`.
tsc and the project check scripts were not run (no TypeScript or config source changed).
