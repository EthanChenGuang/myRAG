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

### Step OS-12-2 (the Reference A probe and the ladder runs on R)

estimate OS-12-2 OpenAI openai/text-embedding-3-small token: 656616 (2 x 1280 question bytes of items-5.jsonl, plus 2 x 81757 question bytes of the DEV file x 4 ladder runs that will run: l2-v2-dense, l3-lexical, l5l-local-rerank-ts, l5v-voyage-rerank-ts; l4-bm25 and the two BM25-base rerank arms do not run, statistics not ready; floor 256 per question; each run counted twice for one possible repeat)
estimate OS-12-2 Voyage rerank-3 token: 33903616 (2 x 1 Voyage run x 293 DEV items x (75 rerank input, `rerank_input_cap` of eval/config/retrieval-params.json, no override in the arm file, x 768 chunk tokens + 256 question tokens))
estimate total OS-12-2: $1.71

### Step OS-12-3 (the leader's second run, l5v-voyage-rerank-ts)

estimate OS-12-3 OpenAI openai/text-embedding-3-small token: 163514 (2 x 81757 question bytes of the DEV file, floor 256; one run counted twice for one possible repeat)
estimate OS-12-3 Voyage rerank-3 token: 33903616 (2 x 293 DEV items x (75 rerank input x 768 + 256))
estimate total OS-12-3: $1.70
