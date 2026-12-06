# Plan 10-07 price file (rules V-11, V-12, V-13)

Prices read on the vendors' own price pages on 2026-12-05, in USD per unit, before any paid call of step OS-07-1. Price lines are not edited afterwards; estimate lines are appended.

Sources, one per line below:
- `openai/text-embedding-3-small` (rows E-01 and E-02, served through OpenRouter): https://openrouter.ai/api/v1/embeddings/models, field `pricing.prompt` `0.00000002`, read 2026-12-05.
- `BAAI/bge-m3`, `Qwen/Qwen3-Embedding-8B` (row E-03): https://api.deepinfra.com/models/list, `cents_per_input_token` `1e-06` for both, read 2026-12-05.
- `voyage-law-2`, `voyage-4-large`, `rerank-3`, `rerank-3-lite` (row E-04): https://docs.voyageai.com/docs/pricing, "$0.12" per million tokens (both embedding models), "$0.05" (`rerank-3`) and "$0.02" (`rerank-3-lite`) per million tokens, read 2026-12-05. The page lists free tokens per account (50 million for `voyage-law-2`, 200 million for `voyage-4-large`, `rerank-3` and `rerank-3-lite`); they are not counted here, so every spend below is at list price.
- Cohere `rerank-v5.0-pro` (row E-05): https://cohere.com/pricing, read 2026-12-05: the page defines a search unit ("one query with up to 100 documents to be ranked") but shows no number for the model in its served text, so no price line is written; the arm is not called (see `baseline-eval.md`).

Local arms (BM25 with Italian stemming, RRF, the `local_bm25` reranker) call no provider and have no price line.

## Price lines

price E-02 OpenAI openai/text-embedding-3-small tokens: 0.00000002
price E-03 DeepInfra BAAI/bge-m3 tokens: 0.00000001
price E-03 DeepInfra Qwen/Qwen3-Embedding-8B tokens: 0.00000001
price E-04 Voyage voyage-law-2 tokens: 0.00000012
price E-04 Voyage voyage-4-large tokens: 0.00000012
price E-04 Voyage rerank-3 tokens: 0.00000005
price E-04 Voyage rerank-3-lite tokens: 0.00000002

## Estimates

### Step OS-07-1 (exp2 and exp3)

Counts from the local tokenizers over the exported files (no call). Every component the two scripts may call is listed, so the total is an upper bound of what they could attempt; the caps bound what they can spend.

- `estimate OS-07-1 OpenAI openai/text-embedding-3-small tokens: 1257369` (arm 0: 3,662 superseded chunk texts not stored as vectors (1,237,033) and the 293 questions (20,336); `cl100k_base`; $0.0251)
- `estimate OS-07-1 DeepInfra BAAI/bge-m3 tokens: 9987862` (41,777 distinct chunk texts (9,971,533) and the questions (16,329); model's own tokenizer; $0.0999)
- `estimate OS-07-1 Voyage voyage-law-2 tokens: 13545564` (chunk texts (13,523,485) and questions (22,079); model's own tokenizer; $1.6255)
- `estimate OS-07-1 Voyage voyage-4-large tokens: 12989139` (chunk texts (12,967,595) and questions (21,544); model's own tokenizer; $1.5587)
- `estimate OS-07-1 DeepInfra Qwen/Qwen3-Embedding-8B tokens: 13037827` (chunk texts (13,009,372) and questions with the query instruction (28,455); model's own tokenizer; $0.1304)
- `estimate OS-07-1 Voyage rerank-3 tokens: 29818288` (upper bound: 293 questions x 2 pools x (50 x question tokens + the 50 largest chunks); `voyage-4-large` tokenizer as a stand-in; $1.4909)
- `estimate OS-07-1 Voyage rerank-3-lite tokens: 29818288` (same upper bound; $0.5964)
- `estimate total OS-07-1: $5.53`

Under the caps (each script reserves a whole candidate before its first call, and each batch or rerank call at its local count x 1.05 before the call):
- exp2, cap $3.00 (G4-3), candidates in the order of the frozen list (`BAAI/bge-m3`, `voyage-law-2`, `voyage-4-large`, `Qwen/Qwen3-Embedding-8B`): arm 0 $0.03, `bge-m3` $0.10, `voyage-law-2` $1.63; `voyage-4-large` ($1.56, reserved at $1.61) would cross $3.00, so it reads `not run (cap)` and nothing is sent for it; `Qwen3-Embedding-8B` $0.13. Projected exp2 spend: $1.88.
- exp3, cap $10.00 (G4-5): `rerank-3` at most $1.49, `rerank-3-lite` at most $0.60; typical about half of that. Projected exp3 spend: at most $2.09.
- Projected OS-07-1: at most $3.97 at list price. Voyage's free tokens per account (50 million for `voyage-law-2`, 200 million for `voyage-4-large`, `rerank-3`, `rerank-3-lite`) are not counted; the invoice may be lower.
