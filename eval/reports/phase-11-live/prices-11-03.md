# Plan 11-03 price file (rules V-5, V-7, V-16)

Prices read on the vendors' own price pages on 2026-12-05, in USD per unit. Each price line stands alone on its line; its page and the date are on the next line. Price lines are not edited afterwards; estimate lines are appended before each step. A free allowance (Voyage) is not counted.

price E-06 Anthropic claude-haiku-5-5 input_tokens: 0.0000001
https://platform.claude.com/docs/en/about-claude/pricing (served at https://docs.claude.com/en/docs/about-claude/pricing) and https://www.anthropic.com/pricing, Claude Haiku 5.5 input "$0.10 / MTok for prompts up to 100,000 tokens", read 2026-12-05
price E-06 Anthropic claude-haiku-5-5 output_tokens: 0.0000005
same pages, Claude Haiku 5.5 output "$0.50 / MTok" for prompts up to 100,000 tokens, read 2026-12-05
price E-02 OpenAI openai/text-embedding-3-small tokens: 0.00000002
https://openrouter.ai/api/v1/embeddings/models, model `openai/text-embedding-3-small`, field `pricing.prompt` "0.00000002", read 2026-12-05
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

No price line for Cohere `rerank-v5.0-pro` (row E-05): https://cohere.com/pricing, read 2026-12-05, lists no per-model price for the rerank models (the rerank cards carry no price row). Its arm reads `not run (no price line)`.

The in-memory arms (`intfloat/multilingual-e5-large`, BM25 and its stemmed variant, the RRF fusions) call no provider and have no price line.

## Estimates

### Step OS-03-1 (provider check and question generation)

Sources of the counts: 1,020 question calls (100 per cell for nine cells, 40 no-answer per question language for three); input reserved at twice the 1,500-token `cl100k_base` cut set in `exp1.py` (rule V-16 planning bound), output at `max_tokens` 1,024 set in `exp1.py`; the provider check reserves 100 input and 64 output tokens for the question model, 10 tokens per embedding model and 30 tokens for the Voyage reranker (Cohere has no price line and is not called).

estimate OS-03-1 Anthropic claude-haiku-5-5 input_tokens: 3060000
estimate OS-03-1 Anthropic claude-haiku-5-5 output_tokens: 1044480
estimate OS-03-1 Anthropic claude-haiku-5-5 input_tokens: 100
estimate OS-03-1 Anthropic claude-haiku-5-5 output_tokens: 64
estimate OS-03-1 OpenAI openai/text-embedding-3-small tokens: 10
estimate OS-03-1 DeepInfra BAAI/bge-m3 tokens: 10
estimate OS-03-1 DeepInfra Qwen/Qwen3-Embedding-8B tokens: 10
estimate OS-03-1 DeepInfra Qwen/Qwen3-Embedding-4B tokens: 10
estimate OS-03-1 Voyage voyage-4-large tokens: 10
estimate OS-03-1 Voyage voyage-finance-2 tokens: 10
estimate OS-03-1 Voyage rerank-3 tokens: 30
estimate total OS-03-1: $0.83

### Step OS-03-2 (dense arms)

Source of the counts: `exp1.py count --for arms`, run locally before the step: the subset chunks plus the 960 kept questions, by each model's own tokenizer (`cl100k_base` for `text-embedding-3-small`; the Hugging Face tokenizers of the other models); `voyage-finance-2` counts the 1,975 English chunks and the 98 kept `en->en` questions only.

estimate OS-03-2 OpenAI openai/text-embedding-3-small tokens: 1330273
estimate OS-03-2 DeepInfra BAAI/bge-m3 tokens: 1171201
estimate OS-03-2 DeepInfra Qwen/Qwen3-Embedding-8B tokens: 1328123
estimate OS-03-2 DeepInfra Qwen/Qwen3-Embedding-4B tokens: 1328123
estimate OS-03-2 Voyage voyage-4-large tokens: 1292210
estimate OS-03-2 Voyage voyage-finance-2 tokens: 626450
estimate total OS-03-2: $0.31

### Step OS-03-3 (rerank leg)

Source of the count: `exp1.py count --for rerank`, run locally before the step: for each of the 851 kept answerable questions, the pool of the top 50 of the RRF of BM25 and the reference, billed by Voyage's formula (query tokens times the number of documents, plus the tokens of every document), by the `voyageai/rerank-2` tokenizer. This is above the plan's planning figure of $0.46 per reranker; the step stays under $3.00 and the cap `exp1` covers it. Cohere `rerank-v5.0-pro` has no price line and is not called.

estimate OS-03-3 Voyage rerank-3 tokens: 14233570
estimate total OS-03-3: $0.71
