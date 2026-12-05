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
