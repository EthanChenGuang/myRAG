# Plan 11-07 price file (rules V-5, V-7, V-16)

Prices read on the vendors' own price pages on 2026-12-05, in USD per unit, for every model step OS-07-1 may call. Each price line stands alone on its line; its page and the date are on the next line. Price lines are not edited afterwards; the estimate lines of step OS-07-1 are appended before the stop. A free allowance (Voyage) is not counted. Step OS-07-1 calls no generation model (rule V-16: embeddings and rerankers only).

price E-02 OpenAI openai/text-embedding-3-small tokens: 0.00000002
https://openrouter.ai/api/v1/embeddings/models, model `openai/text-embedding-3-small`, field `pricing.prompt` "0.00000002", read 2026-12-05 (arm 0 question embeddings, the product's route through OpenRouter, row E-01)
price E-03 DeepInfra BAAI/bge-m3 tokens: 0.00000001
https://api.deepinfra.com/models/list, model `BAAI/bge-m3`, `cents_per_input_token` 1e-06, read 2026-12-05
price E-03 DeepInfra Qwen/Qwen3-Embedding-8B tokens: 0.00000001
https://api.deepinfra.com/models/list, model `Qwen/Qwen3-Embedding-8B`, `cents_per_input_token` 1e-06, read 2026-12-05
price E-03 DeepInfra Qwen/Qwen3-Embedding-4B tokens: 0.00000002
https://api.deepinfra.com/models/list, model `Qwen/Qwen3-Embedding-4B`, `cents_per_input_token` 2e-06, read 2026-12-05
price E-04 Voyage voyage-4-large tokens: 0.00000012
https://docs.voyageai.com/docs/pricing, `voyage-4-large` "$0.12" per million tokens (200 million free, not counted), read 2026-12-05
price E-04 Voyage voyage-finance-2 tokens: 0.00000012
https://docs.voyageai.com/docs/pricing, `voyage-finance-2` "$0.12" per million tokens (50 million free, not counted), read 2026-12-05
price E-04 Voyage rerank-3 tokens: 0.00000005
https://docs.voyageai.com/docs/pricing, `rerank-3` "$0.05" per million tokens (200 million free, not counted), read 2026-12-05

No price line for Cohere `rerank-v5.0-pro` (row E-05): https://cohere.com/pricing, read 2026-12-05, defines a rerank "search" (one query with up to 100 documents) and lists no per-model price for the rerank models. Its arms read `not run (no price line)`.

No price line for `intfloat/multilingual-e5-large`: rule G1-6 dropped it in plan 11-03 (`exp1.md`), so it is not run. The in-memory arms (arm 0 over stored vectors apart from its question embeddings, BM25 and its stemmed variant, the RRF fusions, the RRF pool) call no provider and have no price line.

## Estimates

### Step OS-07-1 (cap exp2 $5.00: question embeddings of arm 0 and the dense candidates on the DEV index; cap exp3 $5.00: rerankers)

Sources of the counts: `exp2.py count` and `exp3.py count`, run locally before the step (no call). exp2: the registered DEV index (29,880 chunks, 11,999,595 `cl100k_base` tokens) and the 357 DEV questions, by each model's own tokenizer (`cl100k_base` for `text-embedding-3-small`; the Hugging Face tokenizers of the others; the Qwen query instruction included), plus one host check of a few tokens per model; `voyage-finance-2` counts the 15,909 English chunks of the index and the 85 English questions (`en->en` answerable and English no-answer) only. exp3: an upper bound, because the pool exists only after arm 0 has run: for each of the 357 DEV items its question times 50 plus the 50 largest chunks of R by the `voyageai/rerank-2` tokenizer, and one host check.

estimate OS-07-1 OpenAI openai/text-embedding-3-small tokens: 19111
estimate OS-07-1 DeepInfra BAAI/bge-m3 tokens: 11341145
estimate OS-07-1 DeepInfra Qwen/Qwen3-Embedding-8B tokens: 12811327
estimate OS-07-1 DeepInfra Qwen/Qwen3-Embedding-4B tokens: 12811327
estimate OS-07-1 Voyage voyage-4-large tokens: 12769732
estimate OS-07-1 Voyage voyage-finance-2 tokens: 7617724
estimate OS-07-1 Voyage rerank-3 tokens: 37764341
estimate total OS-07-1: $4.83

Subtotals: exp2 $2.94 (cap $5.00), exp3 $1.89 (cap $5.00). Cohere `rerank-v5.0-pro` has no price line and is not called.
