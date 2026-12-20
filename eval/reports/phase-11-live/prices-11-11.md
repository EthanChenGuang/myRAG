# Plan 11-11 price file (rules V-5, V-7, V-16, G6-12)

Prices read on the vendors' own pages on 2026-12-16, in USD per unit, for every model step OS-11-1 to OS-11-4 may call. Each price line stands alone; its page and the date are on the next line. Price lines are not edited afterwards; estimate lines are appended before each step. A free allowance (Voyage) is not counted. No step calls a generation model (rule V-16: question embeddings and rerankers only; a `--base-url` run sends no `include_answer`).

price E-02 OpenAI openai/text-embedding-3-small tokens: 0.00000002
https://openrouter.ai/api/v1/embeddings/models, model `openai/text-embedding-3-small`, field `pricing.prompt` "0.00000002", read 2026-12-16 (the question embeddings of every arm, through the Preview deployment's OpenRouter route, row E-01)
price E-04 Voyage rerank-3 tokens: 0.00000005
https://docs.voyageai.com/docs/pricing, `rerank-3` "$0.05" per million tokens (200 million free, not counted), read 2026-12-16
price E-04 Voyage rerank-3-lite tokens: 0.00000002
https://docs.voyageai.com/docs/pricing, `rerank-3-lite` "$0.02" per million tokens (200 million free, not counted), read 2026-12-16

## Estimates

### Step OS-11-1 (cap site-ladder $1.00, automatic): the tracer, 3 runs of 20 items

Basis `query_bytes` (registered): UTF-8 bytes of each question, at least 256, counted as tokens; the 20 questions of `tracer subset sha256` give 5162, run three times (f2-v2-dense, its twin, f3-lexical).

estimate OS-11-1 OpenAI openai/text-embedding-3-small tokens: 15486 (5162 query bytes of the 20 tracer questions x 3 runs)
estimate total OS-11-1: $0.01

### Step OS-11-2 (cap site-ladder $1.00, automatic): Reference A probe and the ladder runs on the DEV half

Basis `query_bytes`: the 357 DEV questions give 92328, run six times (the reference twin `f2-v2-dense-twin` twice, `f2-v2-dense.served`, `f2r-legacy-rule`, `f3-lexical-twin`, `f5l-local-rerank-twin`), plus the 5 probe questions of `f0-default` (1280). The local reranker calls no provider.

estimate OS-11-2 OpenAI openai/text-embedding-3-small tokens: 555248 (92328 query bytes x 6 runs + 1280 for the probe)
estimate total OS-11-2: $0.02

### Step OS-11-2, rerun after the hand-over (2026-12-20)

The outputs of the first runs of the reference twin (twice), the served reference and f2r-legacy-rule were lost with the earlier container. They are run again on new Preview builds made after the Preview eval secret was reset. Same basis: 92328 query bytes a run, 4 runs. The local reranker calls no provider. Lines above are not edited.

estimate OS-11-2 OpenAI openai/text-embedding-3-small tokens: 369312 (92328 query bytes x 4 reruns: f2-v2-dense-twin, its repeat, f2-v2-dense.served, f2r-legacy-rule)
estimate total OS-11-2: $0.02
