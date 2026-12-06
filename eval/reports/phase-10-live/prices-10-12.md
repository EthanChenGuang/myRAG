# Plan 10-12 price file (rules V-11, V-12, V-13)

Prices read on the vendor's own price pages on 2026-12-06, in USD per unit. Price lines are not edited afterwards; estimate lines are appended before each step.

Sources:
- `openai/text-embedding-3-small` through OpenRouter (question embeddings of every run; rows E-01/E-02): https://openrouter.ai/api/v1/embeddings/models, field `pricing.prompt` `0.00000002`, read 2026-12-06.
- Voyage `rerank-3` (the two Voyage arms; row E-04): https://docs.voyageai.com/docs/pricing, section "Rerankers", `rerank-3` $0.05 per million tokens, read 2026-12-06 (the first 200 million tokens per account are free; not counted here, the estimate is an upper bound).

price E-02 OpenAI openai/text-embedding-3-small token: 0.00000002
price E-04 Voyage rerank-3 token: 0.00000005

## Estimates

### Step OS-12-1 (the 20-item tracer, two harness runs)

estimate OS-12-1 OpenAI openai/text-embedding-3-small token: 21712 (2 runs, each counted twice for one possible repeat, x the question bytes of subset-20.jsonl, floor 256: 4 x 5428; the bound of rule V-11)
estimate total OS-12-1: $0.00
