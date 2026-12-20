# 07-33 Task 3, Stage A (plan live-a2): result

Plan `eval/decisions/regression-plan-live-a2.json`, canonical sha256 `5dc117e7271a051985da97aa592e8ba8316bc5f2a1f8ec53d71fc345883c5dc6`, registered before any a2 result (`07-33-STAGE-A2-REGISTRATION.md`).

- Site: finance, rag-fin Preview on ref owner-test/11-11 @07f25d57, reached through the eval domain.
- Golden: finance golden v1, dev split, 357 items (280 answerable, 77 no-answer).
- Retrieval only: no answers generated, no test-split use, no ledger line.
- ADM-02 is read per site (orchestrator's provisional ruling).

## Runs

| Config | Pipeline / reranker | Deployment | Items | Edge errors | retrieval_config_hash |
|---|---|---|---|---|---|
| c1v `a.openai-3-small-1536.none.v2` | v2 / none | dpl_EeVhLwFTzq99HnqBASYtXwTzfTyZ | 357 | 0 | d0daae4b… |
| c2 `a.openai-3-small-1536.local_bm25` | v2 / local_bm25 | dpl_BSdUhCJFfXeuN9rNwqp5CLK8uMo6 | 357 | 0 | e84c5eb3… |
| c3 `a.openai-3-small-1536.voyage` | v2 / voyage | dpl_3vCcBwftfLu5zqFyJUs8tDdwxeGh | 357 | 0 | e6de9df0… |
| c1 `a.openai-3-small-1536.none` (incumbent) | legacy / none | dpl_Ev2wQAuuDZB2CNoC9w2GNevdVkqJ | 357 | 0 | legacy (no hash) |

c1 reuses the live-a config 1 result: its config sha256 `bcf8f36a…` is identical in both plans, as the orchestrator's ruling allowed. In c3 the Voyage rerank ran on all 357 traces (75 candidates each).

## Dev overall

| Config | Recall@10 (n=280) | Recall@5 | MRR | Correct refusal (n=77) | False refusal (n=280) |
|---|---|---|---|---|---|
| c1 legacy/none | 0.471 | 0.375 | 0.280 | 0.338 | 0.093 |
| c1v v2/none | 0.368 | 0.311 | 0.246 | 0.805 | 0.371 |
| c2 v2/local_bm25 | 0.382 | 0.314 | 0.266 | 0.805 | 0.371 |
| c3 v2/voyage | 0.514 | 0.507 | 0.464 | 0.805 | 0.371 |

## Pre-registered reading (registered rule functions, no change)

These are `primary_outcome` and `gate_slices` from `rag_eval.regression_rules`, with `eval/config/noise.json` (band 0.020) and paired bootstrap 95% CIs.

- **Reranker effect, c2 against c1v:** no gain and no loss.
  - Recall@10 +0.014, CI [−0.025, +0.057].
  - Correct refusal ±0.
  - Gated slices fail: 11 slice regressions (category and language-pair Recall@5/MRR).
- **Reranker effect, c3 against c1v:** gain.
  - Recall@10 +0.146, CI [+0.107, +0.189], beyond the band.
  - Correct refusal ±0.
  - Gated slices hold (0 regressions).
- **Pipeline effect, c1v against c1** (reported separately):
  - Recall@10 −0.104, CI [−0.157, −0.050]: a loss.
  - Correct refusal +0.468, CI [+0.364, +0.584]: a gain.
  - Gated slices fail, including false-refusal regressions in every language.
- **Tool `decide`** (ranks every config against the incumbent c1, unchanged):
  - Ranking by the pair score: c3 0.660, c2 0.594, c1v 0.587, c1 0.405. All four are eligible.
  - Stage A top two: **c3 (v2/voyage)** and **c2 (v2/local_bm25)**, written to `eval/decisions/regression-plan-live-a2.decision.json`. These are Stage B's challengers.
- **Not decided here:** Stage A adopts no default. Adoption happens only in Stage B (`decide` on the test split, with gated slices including false refusal).
  - Note for Stage B: every v2 arm has a false-refusal rate of 0.371 against 0.093 for the incumbent, from the v2 similarity floor. The registered Stage B gates read it.

## Spend

| Item | Cost |
|---|---|
| Voyage rerank, c3 | 12,604,299 tokens: about $0.63 at rerank-2.5 ($0.05/M); $0.25 if the lite model served |
| Query embeddings via OpenRouter | under $0.01 |
| c1, c1v, c2 | about $0 |
| **Total** | **≤ $0.65**, under the $3 cap |

`config/rag/price-table.json` has no Voyage rerank price (`rerank:voyage` usd null).

## Invalidated or superseded

live-a config 2 (legacy/local_bm25) is invalid; see the registration record.
