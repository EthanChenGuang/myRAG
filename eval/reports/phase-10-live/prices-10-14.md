# Plan 10-14 price file (rules V-11, V-12, V-13)

Prices read on the vendor's own price pages on 2026-12-16, in USD per unit. Price lines are not edited afterwards; estimate lines are appended before each step.

Sources:
- `openai/text-embedding-3-small` through OpenRouter (the ingest of L and the question embeddings of every run; rows E-01/E-02): https://openrouter.ai/api/v1/embeddings/models, field `pricing.prompt` `0.00000002`, read 2026-12-16.
- Voyage `rerank-3` (the leader `l5v-voyage-rerank-ts` and the arms built on it; row E-04): https://docs.voyageai.com/docs/pricing, section "Rerankers", `rerank-3` $0.05 per million tokens, read 2026-12-16 (the first 200 million tokens per account are free; not counted here, the estimate is an upper bound).

price E-02 OpenAI openai/text-embedding-3-small token: 0.00000002
price E-04 Voyage rerank-3 token: 0.00000005

## Estimates

### Step OS-14-1 (the ingest of L)

estimate OS-14-1 OpenAI openai/text-embedding-3-small token: 61311947 (1.15 x 53314736 bytes, the line `corpus bytes` of the baseline record; an upper bound in tokens, rule V-11)
estimate total OS-14-1: $1.23

### Step OS-14-2 (the leader l5v-voyage-rerank-ts on L; one run, no twin: the leader does not score with BM25)

estimate OS-14-2 OpenAI openai/text-embedding-3-small token: 163514 (2 x 81757 question bytes of the DEV file, floor 256; one run counted twice for one possible repeat)
estimate OS-14-2 Voyage rerank-3 token: 33903616 (2 x 293 DEV items x (75 rerank input, `rerank_input_cap` of eval/config/retrieval-params.json, no override in the arm file, x 768 + 256))
estimate total OS-14-2: $1.70
