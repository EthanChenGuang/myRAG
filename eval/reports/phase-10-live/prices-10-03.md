# Plan 10-03 price file (rules V-11, V-12, V-13)

Prices read on the vendors' own price pages on 2026-12-04, in USD per unit. Price lines are not edited afterwards; estimate lines are appended before each step.

- `price E-01 OpenRouter openai/gpt-4.1-mini input_tokens: 0.0000004` (https://openrouter.ai/api/v1/models, model `openai/gpt-4.1-mini`, field `pricing.prompt`, read 2026-12-04)
- `price E-01 OpenRouter openai/gpt-4.1-mini output_tokens: 0.0000016` (https://openrouter.ai/api/v1/models, field `pricing.completion`, read 2026-12-04)
- `price E-02 OpenAI openai/text-embedding-3-small tokens: 0.00000002` (https://openrouter.ai/api/v1/embeddings/models, model `openai/text-embedding-3-small`, field `pricing.prompt`, read 2026-12-04)
- `price E-03 DeepInfra BAAI/bge-m3 tokens: 0.00000001` (https://deepinfra.com/BAAI/bge-m3 "$0.010 / 1M tokens"; https://api.deepinfra.com/models/list `cents_per_input_token` 1e-06; read 2026-12-04)
- `price E-03 DeepInfra Qwen/Qwen3-Embedding-8B tokens: 0.00000001` (https://api.deepinfra.com/models/list `cents_per_input_token` 1e-06; read 2026-12-04)
- `price E-04 Voyage voyage-law-2 tokens: 0.00000012` (https://docs.voyageai.com/docs/pricing "$0.12" per million tokens, read 2026-12-04; the page lists a free allowance, which is not counted here)
- `price E-04 Voyage voyage-4-large tokens: 0.00000012` (https://docs.voyageai.com/docs/pricing "$0.12" per million tokens, read 2026-12-04; free allowance not counted)

Local arms (BM25 with Italian stemming, `dlicari/distil-ita-legal-bert` on CPU) call no provider and have no price line.

## Price lines in the helper's form

The lines of the first list above carry their source after the closing backtick, so the check helper (which reads a price line only when it ends the line) does not read them. The same prices, read on the same pages on 2026-12-04, are written here one per line with nothing after them; these are the price lines of this plan (added before any paid call; no value differs from the list above). Sources: as listed above.

price E-01 OpenRouter openai/gpt-4.1-mini input_tokens: 0.0000004
price E-01 OpenRouter openai/gpt-4.1-mini output_tokens: 0.0000016
price E-02 OpenAI openai/text-embedding-3-small tokens: 0.00000002
price E-03 DeepInfra BAAI/bge-m3 tokens: 0.00000001
price E-03 DeepInfra Qwen/Qwen3-Embedding-8B tokens: 0.00000001
price E-04 Voyage voyage-law-2 tokens: 0.00000012
price E-04 Voyage voyage-4-large tokens: 0.00000012

## Estimates

### Step OS-03-1 (provider check and question generation)

- `estimate OS-03-1 OpenRouter openai/gpt-4.1-mini input_tokens: 225000` (150 questions x 1500 tokens, limits set in exp1.py: the prompt is cut to under 1500 tokens per call)
- `estimate OS-03-1 OpenRouter openai/gpt-4.1-mini output_tokens: 33000` (150 questions x 220 tokens, limits set in exp1.py: `max_tokens` 220)
- `estimate OS-03-1 OpenRouter openai/gpt-4.1-mini input_tokens: 20` (provider check: one request, input reserved at 20 tokens in exp1.py)
- `estimate OS-03-1 OpenRouter openai/gpt-4.1-mini output_tokens: 1` (provider check: `max_tokens` 1)
- `estimate OS-03-1 OpenAI openai/text-embedding-3-small tokens: 10` (provider check: one one-token request, reserved at 10 tokens)
- `estimate OS-03-1 DeepInfra BAAI/bge-m3 tokens: 10` (provider check, reserved at 10 tokens)
- `estimate OS-03-1 DeepInfra Qwen/Qwen3-Embedding-8B tokens: 10` (provider check, reserved at 10 tokens)
- `estimate OS-03-1 Voyage voyage-law-2 tokens: 10` (provider check, reserved at 10 tokens)
- `estimate OS-03-1 Voyage voyage-4-large tokens: 10` (provider check, reserved at 10 tokens)
- `estimate total OS-03-1: $0.14`

### Step OS-03-2 (the arms)

Counts from `python3 -I exp1.py count` (local tokenizers, no call: `cl100k_base` for `text-embedding-3-small`, the models' own Hugging Face tokenizers for the others; Qwen counts include its query instruction):

- `estimate OS-03-2 OpenAI openai/text-embedding-3-small tokens: 1927975` (subset 1923769 + questions 4206)
- `estimate OS-03-2 DeepInfra BAAI/bge-m3 tokens: 1508489` (subset 1505118 + questions 3371)
- `estimate OS-03-2 DeepInfra Qwen/Qwen3-Embedding-8B tokens: 2015399` (subset 2008254 + questions 7145)
- `estimate OS-03-2 Voyage voyage-law-2 tokens: 2066892` (subset 2062412 + questions 4480)
- `estimate OS-03-2 Voyage voyage-4-large tokens: 2006605` (subset 2002304 + questions 4301)
- `estimate total OS-03-2: $0.56`

Before each call the script reserves the batch's local count x 1.02 + 8 tokens against the $1.00 cap, with the question spend already counted.
