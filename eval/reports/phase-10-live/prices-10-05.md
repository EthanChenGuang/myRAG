# Plan 10-05 price file (rules V-11, V-12, V-13)

Prices read on the vendor's own price pages on 2026-12-04, in USD per unit. Price lines are not edited afterwards; estimate lines are appended before each step.

Sources:
- `openai/text-embedding-3-small` through OpenRouter (embedding of the ingest and of the probe questions; rows E-01/E-02): https://openrouter.ai/api/v1/embeddings/models, field `pricing.prompt` `0.00000002`, read 2026-12-04.
- `openai/gpt-4.1-mini` through OpenRouter (answer model the probe script names for the five answers in R; row E-01): https://openrouter.ai/api/v1/models, fields `pricing.prompt` `0.0000004` and `pricing.completion` `0.0000016`, read 2026-12-04.

price E-02 OpenAI openai/text-embedding-3-small token: 0.00000002
price E-01 OpenRouter openai/gpt-4.1-mini input_tokens: 0.0000004
price E-01 OpenRouter openai/gpt-4.1-mini output_tokens: 0.0000016

## Estimates

### Step OS-05-1 (sample dry run and backfill into R)

estimate OS-05-1 OpenAI openai/text-embedding-3-small token: 61311947 (1.15 x 53314736 bytes of 699 files; an upper bound in tokens, rule V-11)
estimate total OS-05-1: $1.23
