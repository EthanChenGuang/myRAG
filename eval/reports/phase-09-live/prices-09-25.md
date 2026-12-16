# Plan 09-25 price file (rule V9-3)

Price read on the vendor's own page on 2026-12-07, in USD per unit, before any paid call of step S25-1. The price line is not edited afterwards; estimate lines are appended.

Source: `openai/text-embedding-3-small` (row E-02, served through OpenRouter): https://openrouter.ai/api/v1/embeddings/models, field `pricing.prompt` `0.00000002`, read 2026-12-07T09:49Z.

## Price lines

price E-02 OpenAI openai/text-embedding-3-small tokens: 0.00000002

## Estimate lines (step S25-1, exact local cl100k_base counts x price x 1.05)

estimate S25-1 OpenAI openai/text-embedding-3-small tokens: 2042430 (control texts of the later pieces that get a lead-in)
estimate S25-1 OpenAI openai/text-embedding-3-small tokens: 968159 (L1 treatment texts)
estimate S25-1 OpenAI openai/text-embedding-3-small tokens: 2252450 (L2 treatment texts)
estimate S25-1 OpenAI openai/text-embedding-3-small tokens: 0 (superseded chunk texts and questions: cached vectors of plan 10-07 present)
estimate total S25-1: $0.11
