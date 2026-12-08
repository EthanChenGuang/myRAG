# Plan 11-17 price file (rules V-5, V-7, V-16)

Prices read on the vendors' own price pages on 2026-12-08, in USD per unit, for every model step OS-17-1 may call. Each price line stands alone on its line; its page and the date are on the next line. Price lines are not edited afterwards; the estimate lines of step OS-17-1 are appended before the step. A free allowance (Voyage) is not counted. Cap `xling-estimate`: $3.00 (decision 4, owner line in `xling.md`).

price E-06 Anthropic claude-haiku-5-5 input_tokens: 0.0000001
https://docs.claude.com/en/docs/about-claude/pricing, Claude Haiku 5.5 input "$0.10 / MTok for prompts up to 100,000 tokens", read 2026-12-08
price E-06 Anthropic claude-haiku-5-5 output_tokens: 0.0000005
same page, Claude Haiku 5.5 output "$0.50 / MTok" for prompts up to 100,000 tokens, read 2026-12-08
price E-02 OpenAI openai/text-embedding-3-small tokens: 0.00000002
https://openrouter.ai/api/v1/embeddings/models, model `openai/text-embedding-3-small`, field `pricing.prompt` "0.00000002", read 2026-12-08 (questions and translations on the product's route through OpenRouter, row E-01)
price E-04 Voyage voyage-4-large tokens: 0.00000012
https://docs.voyageai.com/docs/pricing, `voyage-4-large` "$0.12" per million tokens (200 million free, not counted), read 2026-12-08 (register row M-07: `K register --use eval M-07` ok)

The in-memory arms (BM25, the RRF fusions, the floor estimate) call no provider and have no price line.

## Estimates

### Step OS-17-1 (cap xling-estimate $3.00)

Source: `xling.py count`, run locally before the step (no call). Anthropic: 714 plain requests (357 DEV questions into the two other languages), input counted as the pre-call reservation counts it (twice the `cl100k_base` tokens of system prompt and question, plus 8), output at `max_tokens` 1,024 each, plus one provider check. `text-embedding-3-small`: the 357 questions by `cl100k_base`, plus a planning bound of 200 tokens for each of the 714 translations, plus a host check. `voyage-4-large`: the registered DEV index (29,880 chunks, 12,751,884 tokens by the Voyage tokenizer, as plan 11-07 counted the same index) and its questions, plus 200 tokens for each translation, plus a host check.

estimate OS-17-1 Anthropic claude-haiku-5-5 input_tokens: 180450
estimate OS-17-1 Anthropic claude-haiku-5-5 output_tokens: 731152
estimate OS-17-1 OpenAI openai/text-embedding-3-small tokens: 161911
estimate OS-17-1 Voyage voyage-4-large tokens: 12912532
estimate total OS-17-1: $1.94
