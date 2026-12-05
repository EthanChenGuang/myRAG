# Plan 11-05 price file (rules V-5 to V-7, G2-1, G2-2)

Prices read on the vendor's own pages on 2026-12-05, in USD per unit, before any paid step of this plan. Price lines are not edited afterwards; estimate lines are appended before each step. Cap `baseline-ingest`: $3.00 (owner decision 4).

price E-02 OpenAI openai/text-embedding-3-small tokens: 0.00000002
(https://openrouter.ai/api/v1/embeddings/models, model `openai/text-embedding-3-small`, field `pricing.prompt`, read 2026-12-05)
price E-01 OpenRouter openai/gpt-4.1-mini input_tokens: 0.0000004
(https://openrouter.ai/api/v1/models, model `openai/gpt-4.1-mini`, field `pricing.prompt`, read 2026-12-05)
price E-01 OpenRouter openai/gpt-4.1-mini output_tokens: 0.0000016
(https://openrouter.ai/api/v1/models, model `openai/gpt-4.1-mini`, field `pricing.completion`, read 2026-12-05)

The answer model of the answer check is `openai/gpt-4.1-mini` through OpenRouter (rows E-01 and E-02). Rule V-16 does not move step OS-05-2 to the direct Anthropic API: the eval route of the product builds its answer model with the OpenRouter provider (registered exception, `11-OWNER-STEPS.md` Part 3).

## Estimates

### Step OS-05-1 (sample dry run and backfill into R)

estimate OS-05-1 OpenAI openai/text-embedding-3-small tokens: 81293030 (1.35 x 60217059 bytes of 212 files, bytes counted as tokens, rule G2-1)
estimate total OS-05-1: $1.63

### Step OS-05-2 (isolation probes and answer check through the local eval route)

estimate OS-05-2 OpenAI openai/text-embedding-3-small tokens: 2624 (377 bytes of the 5 probe questions x 6, for two organisations and two replacement rounds, plus 181 bytes of the 3 answer questions x 2)
estimate OS-05-2 OpenRouter openai/gpt-4.1-mini input_tokens: 72000 (at most six answered requests x 12000 tokens)
estimate OS-05-2 OpenRouter openai/gpt-4.1-mini output_tokens: 49152 (six x the route's output limit 8192 for gpt-4.1-mini, `maxOutputTokensForModel` in src/lib/rag-eval/answer.ts at e1c31e7f)
estimate total OS-05-2: $0.11
