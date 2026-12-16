# Plan 10-14 price file (rules V-11, V-12, V-13)

Prices read on the vendor's own price pages on 2026-12-16, in USD per unit. Price lines are not edited afterwards; estimate lines are appended before each step.

Sources:
- `openai/text-embedding-3-small` through OpenRouter (the ingest of L and the question embeddings of every run; rows E-01/E-02): https://openrouter.ai/api/v1/embeddings/models, field `pricing.prompt` `0.00000002`, read 2026-12-16.
- Voyage `rerank-3` (the leader `l5v-voyage-rerank-ts` and the arms built on it; row E-04): https://docs.voyageai.com/docs/pricing, section "Rerankers", `rerank-3` $0.05 per million tokens, read 2026-12-16 (the first 200 million tokens per account are free; not counted here, the estimate is an upper bound).

price E-02 OpenAI openai/text-embedding-3-small token: 0.00000002
price E-04 Voyage rerank-3 token: 0.00000005

## Estimates
