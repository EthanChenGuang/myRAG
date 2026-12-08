# Routing eval results (quick 261208-rte)

| Metric | base | routing | routing-small |
|---|---|---|---|
| Answer score (all 100, primary) | 0.835 | 0.825 | 0.815 |
| Answer correct rate (answerable) | 0.765 | 0.735 | 0.735 |
| Refusal rate | 0.410 | 0.410 | 0.410 |
| False refusal (answerable) | 0.121 | 0.106 | 0.121 |
| False answer (unanswerable) | 0.029 | 0.000 | 0.029 |
| Invalid citation rate | 0.000 | 0.000 | 0.000 |
| Citation coverage | 0.987 | 0.948 | 0.974 |
| Cited gold hit | 0.935 | 0.935 | 0.935 |
| Recall@5 | 0.810 | 0.810 | 0.810 |
| Generator USD / question | 0.00637 | 0.00569 | 0.00568 |
| Judge errors | 0 | 0 | 0 |
| Route tiers | quality 100 | fast 20, quality 80 | fast 20, quality 80 |
| Latency ms p50 / p95 `_ttft` | 3105 / 5284 | 3018 / 7138 | 3020 / 7213 |
| Latency ms p50 / p95 `_pre_generation` | 306 / 553 | 334 / 629 | 320 / 676 |
| Latency ms p50 / p95 `_total_stages` | 1832 / 5080 | 2158 / 6949 | 2222 / 7155 |
| Latency ms p50 / p95 `query_gate` | n/a | 0 / 2 | 0 / 2 |
| Latency ms p50 / p95 `condense` | n/a | 0 / 1 | 0 / 1 |
| Latency ms p50 / p95 `embed` | 2 / 6 | 2 / 8 | 2 / 7 |
| Latency ms p50 / p95 `search` | 28 / 51 | 30 / 99 | 31 / 98 |
| Latency ms p50 / p95 `rerank` | 243 / 492 | 259 / 570 | 245 / 698 |
| Latency ms p50 / p95 `assemble` | 3 / 5 | 3 / 5 | 2 / 5 |
| Latency ms p50 / p95 `generation` | 2724 / 4964 | 2710 / 6670 | 2678 / 6908 |

## Decisions against base (PREREG section 6)

| Arm | Δ score | 95% CI | Quality | Safety | Citations | Cost reduction | p95 latency flag | Recommend trial |
|---|---|---|---|---|---|---|---|---|
| routing | -0.010 | [-0.045, +0.030] | non_inferior | ok | ok | 0.106 | yes | no |
| routing-small | -0.020 | [-0.055, +0.015] | inconclusive | ok | ok | 0.109 | yes | no |

Judge cost USD: base 0.0210, routing 0.0215, routing-small 0.0216
