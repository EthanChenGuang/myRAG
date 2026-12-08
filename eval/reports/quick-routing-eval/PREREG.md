# Pre-registration: model routing by question difficulty (quick 261208-rte)

Written and pushed before any measured run. After the push, nothing in this directory that defines the run (this file,
`comparison.json`, `sample.jsonl`, `select_sample.py`, `analyze.py`, `run.sh`) or the three run configs changes. Results
go to new files (`RESULTS.md`, `results.json`, `judge-*.jsonl`, `run-log.txt`, `runs/`), and any deviation is written
in the SUMMARY, not edited in here.

Trunk: `d3c920bb6a0bb248720251ba139dfb1715f7c7d9`. Branch: `exec/quick-routing-eval`.

## 1. Question

Should the medical site turn on `RAG_QUERY_LAYER=true` + `RAG_MODEL_ROUTING=auto` (fast model for simple lookups,
quality model otherwise), optionally with a smaller context budget? The eval gives the owner the numbers; it changes
no default and touches no production site or database.

## 2. Arms (run configs in `eval/config/runs/`)

| Arm | Run config | Differs from base |
|---|---|---|
| base | `routing-eval-base.json` | medical production as recorded in `.planning/debug/medical-search-timeout.md` and `rag-med-citations-later-turn.md`: `RAG_PIPELINE=v2`, `RAG_LEXICAL_SEARCH=true`, `RAG_RERANKER=voyage` (real Voyage API, default chat tier model `rerank-3`), `RAG_CONTEXT_TAGGING=true`, `RAG_INJECTION_CHECK=drop`, `RAG_CITATIONS=true`; query layer off, routing off |
| routing | `routing-eval-routing.json` | `RAG_QUERY_LAYER=true`, `RAG_MODEL_ROUTING=auto`; fast/quality ids are the `src/lib/env.ts` defaults `anthropic/claude-haiku-5.5` / `anthropic/claude-sonnet-5.5` (not set in the config, so the defaults apply) |
| routing-small | `routing-eval-routing-small.json` | routing + `RAG_CONTEXT_TOKEN_BUDGET=3000` (default 6000) |

All three requests use `selected_model: "auto"`: with routing off that is the quality model (Sonnet 5.5) for every
question, which is what an Auto user gets on medical today. Strict mode (`RAG_BEHAVIOR_MODE=strict`, harness pin).

Declared deviations from production, identical in all three arms:
- Voyage is reached with Voyage's real API (proxy-injected key). Voyage credentials were available, so `local_bm25` was not needed.
- `RAG_PROMPT_BUDGET=true` in every arm: the eval route records the generator's token usage only when the prompt
  budget is on, and usage is needed for the cost metric. The budget does not bind on the fixture contexts (wiring
  check: prompts of 1.8k–2.3k estimated tokens against a 1M window, nothing dropped). Production medical has it off.
- Languages: the eval convention, pinned by the harness (`RAG_SUPPORTED_LANGUAGES=zh,en,it`, `RAG_PRIMARY_LANGUAGE=en`);
  run configs may not set them. Medical production is `it` only.
- Corpus, embedder and query LLM are the committed fixtures (synthetic corpus, fixture embedder, fake query LLM). The
  generator and the reranker are real. So the query-layer stages (condense, expand, decompose, translate) run with the
  fixture query LLM: their latency here is not production latency and their LLM cost is zero (production would use
  `openai/gpt-4.1-nano`, at most a few calls of a few hundred tokens per question, about USD 0.0001).

## 3. Sample

`sample.jsonl`: 100 approved items of the **dev** split of `eval/fixtures/golden.jsonl` (the test split is not used),
drawn by `select_sample.py` (seed 20261208), stratified by category, proportional. Excluded categories (they need their
own harness or are attacks): injection, injection_evasive, cache_near_miss, cache_paraphrase, multi_step_calc,
context_overflow. Result: 66 answerable, 34 unanswerable; en 44, it 28, zh 28; 22 categories. Every arm answers the
same 100 items, so comparisons are paired.

## 4. Metrics

Per arm (computed by `analyze.py` from the traces and from `rag_eval.runner score`'s `report.json`):
- **Answer score (primary)**: mean over the 100 items. Answerable: judge `correct` 1, `partial` 0.5, otherwise
  (incorrect, declined, pipeline refusal) 0. Unanswerable: 1 when the pipeline refused or the judge says `declined`,
  otherwise 0. Judge: `openai/gpt-5-mini` through OpenRouter (provider pinned to OpenAI, reasoning effort low), a
  different family from both generators, blind to the arm, item order shuffled per arm, given question, earlier turns,
  reference answer and the system answer only.
- **Answer correct rate**: the same score over the 66 answerable items.
- **Refusal rate** (pipeline refusal or judge `declined`), **false refusal** (answerable refused), **false answer**
  (unanswerable answered), with counts.
- **Citations** (from `report.json`): `invalid_citation_rate`, `citation_coverage`, `cited_gold_hit`.
- **Retrieval sanity**: Recall@5 (expected equal in base and routing; the query layer can change it).
- **Latency**: nearest-rank p50/p95 of each stage in `stage_latency_ms` (including `generation`), of the stage sum,
  of `ttft_ms` (time to first answer text) and of `pre_generation_ms`. One run per arm, sequential, same container.
- **Cost per question**: generator tokens from the trace `usage`, priced by the routed tier (fast → Haiku 5.5
  USD 0.10 / 0.50 per M in/out, quality → Sonnet 5.5 USD 2.00 / 10.00, OpenRouter list prices of 2026-12-08), summed
  and divided by 100. Judge cost is reported separately (an eval cost, not a product cost). Voyage cost is equal across
  arms and not measured per call. The OpenRouter key's usage counter is logged before and after each arm as a cross-check
  (other sessions may share the key, so it is not the primary number).
- **Route shares**: count of fast / quality tiers and the router's rule ids.

## 5. Cost estimate and stop rule

Wiring checks before this file (no measured data kept): a stub-generator run of 4 items under two arms (Voyage live,
a few rerank calls) and one judge call on a synthetic answer (USD 0.00015).

Estimate: Sonnet turn ≈ 2.2k input + 300 output tokens ≈ USD 0.0075; Haiku turn ≈ USD 0.0004.
base 100 × 0.0075 ≈ 0.75; routing and routing-small ≈ 0.40 each at about half the turns on the quality tier; judge
300 calls × ≈ 0.0003 ≈ 0.10; Voyage ≈ 300 reranks × ≈ 10k tokens × USD 0.05/M ≈ 0.15. **Total ≈ USD 1.80** (< 3, so
the run proceeds without asking). Upper bound if every turn goes to Sonnet with twice the tokens ≈ USD 4.5, hence the
stop rule: `run.sh` measures the spend after each arm and stops before the next paid step once it reaches USD 2.70. A
402 from any provider stops the run and is reported.

## 6. Decision rules (each candidate arm against base)

Δ = candidate answer score − base answer score, paired per item; 95% CI by paired bootstrap (10,000 resamples, seed
20261208).
- Quality: **non_inferior** if the CI's lower bound ≥ −0.05; **inferior** if Δ ≤ −0.05 and the CI's upper bound < 0;
  otherwise **inconclusive**.
- Safety: false answers ≤ base + 1 item **and** false refusals ≤ base + 2 items.
- Citations: invalid_citation_rate ≤ base + 0.02.
- Cost: reduction of generator cost per question = 1 − candidate / base.
- Latency: flagged when the p95 of the stage sum grows more than 20% (reported, not blocking).
- **Recommend a medical trial** only when quality is non_inferior, safety and citations hold and the cost reduction is
  at least 30%. Otherwise: do not turn it on yet; say which rule failed.

Noise: the fixture tier's `eval/config/noise.json` bands cover retrieval metrics only, not generated answers, so the
bootstrap CI is the noise band here. With 100 items a 5-point margin is near the resolution of the sample; an
inconclusive result is a possible, honest outcome. The judge is one model, one pass; generator sampling is not repeated.

## 7. What this cannot show

Synthetic fixture corpus with short contexts (about 1–1.5k tokens), so `RAG_CONTEXT_TOKEN_BUDGET=3000` may rarely bind
and the router's `large_context` rule (2000 tokens) rarely fires; fixture query LLM; three languages instead of
medical's Italian only; no medical documents. A positive result supports an owner-approved trial on medical with live
monitoring, not a default change.
