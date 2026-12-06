# Plan 10-06 price file (rules V-11, V-12, V-13)

Prices read on the vendor's own price list on 2026-12-04, in USD per unit: `https://openrouter.ai/api/v1/models` (OpenRouter's public model list; fields `pricing.prompt` and `pricing.completion` of each model id), read 2026-12-04. Both models are called through OpenRouter (row E-01) and pinned to the Anthropic upstream with fallbacks off (row E-06); OpenRouter bills the call, so each price line names row E-01. Price lines are not edited afterwards; estimate lines are appended.

Drafting model `anthropic/claude-sonnet-5.5`; spot-check model (the second model of G3-4) `anthropic/claude-opus-5.5`.

price E-01 OpenRouter anthropic/claude-sonnet-5.5 input_tokens: 0.000002
price E-01 OpenRouter anthropic/claude-sonnet-5.5 output_tokens: 0.00001
price E-01 OpenRouter anthropic/claude-opus-5.5 input_tokens: 0.000004
price E-01 OpenRouter anthropic/claude-opus-5.5 output_tokens: 0.00002

## Estimates

### Step OS-06-1 (draft, spot check, redrafts)

Counts from the driver's own slot builder and prompts, before any call (`cl100k_base` count x 1.3 for Claude's tokenizer on Italian text): 632 drafting calls of 543,845 counted input tokens plus 70 paraphrase calls of about 250 tokens each; output at 400 tokens per call (the cap per call is 700). Spot check: 60 reads of about 3,500 input and 200 output tokens. Redrafts: room for two redrafts of the size of `rule_lookup` (69 + 69 calls).

- `estimate OS-06-1 OpenRouter anthropic/claude-sonnet-5.5 input_tokens: 730000`
- `estimate OS-06-1 OpenRouter anthropic/claude-sonnet-5.5 output_tokens: 281000`
- `estimate OS-06-1 OpenRouter anthropic/claude-opus-5.5 input_tokens: 273000`
- `estimate OS-06-1 OpenRouter anthropic/claude-opus-5.5 output_tokens: 12000`
- `estimate OS-06-1 OpenRouter anthropic/claude-sonnet-5.5 input_tokens: 200000` (redrafts)
- `estimate OS-06-1 OpenRouter anthropic/claude-sonnet-5.5 output_tokens: 110000` (redrafts)
- `estimate total OS-06-1: $7.10`

The driver's hard counter refuses the call that could cross $15.00 (cap of G3-6, D-14), counting every earlier usage line.

## Route B (owner's choice, 2026-12-04 about 13:50Z, relayed by the orchestrator)

The owner chose to call Anthropic directly with the evaluation key `MYRAG_EVAL_ANTHROPIC_KEY` instead of OpenRouter. The OpenRouter lines above are not used by any call of this plan (no call was made through OpenRouter). Prices read on Anthropic's own price page, `https://platform.claude.com/docs/en/about-claude/pricing` (table "Model pricing": base input tokens and output tokens), on 2026-12-04; no caching or batch is used.

price E-06 Anthropic claude-sonnet-5-5 input_tokens: 0.000002
price E-06 Anthropic claude-sonnet-5-5 output_tokens: 0.00001
price E-06 Anthropic claude-opus-5-5 input_tokens: 0.000004
price E-06 Anthropic claude-opus-5-5 output_tokens: 0.00002

### Estimate OS-06-1, route B (same token counts as above; same prices per token)

- `estimate OS-06-1 Anthropic claude-sonnet-5-5 input_tokens: 930000` (730,000 draft + 200,000 redrafts)
- `estimate OS-06-1 Anthropic claude-sonnet-5-5 output_tokens: 391000` (281,000 draft + 110,000 redrafts)
- `estimate OS-06-1 Anthropic claude-opus-5-5 input_tokens: 273000`
- `estimate OS-06-1 Anthropic claude-opus-5-5 output_tokens: 12000`
- `estimate total OS-06-1 (route B): $7.10`

## Step OS-06-2 (Amendment 1: machine read of the checked draft)

Batch prices read on Anthropic's own price page, `https://platform.claude.com/docs/en/about-claude/pricing` (section "Batch processing", row "Claude Fable 5.2": batch input $4 / MTok, batch output $20 / MTok), on 2026-12-05.

price E-06 Anthropic claude-fable-5-2 batch_input_tokens: 0.000004
price E-06 Anthropic claude-fable-5-2 batch_output_tokens: 0.00002

### Estimate OS-06-2 (the plan's counts)

- `estimate OS-06-2 Anthropic claude-fable-5-2 batch_input_tokens: 3385000` (677 reads x about 5,000)
- `estimate OS-06-2 Anthropic claude-fable-5-2 batch_output_tokens: 338500` (677 reads x about 500)
- `estimate total OS-06-2: $20.31`
- `upper bound OS-06-2 round 1: $21.11` (677 requests; 2,568,892 input tokens counted with the free token-counting endpoint on 2026-12-05, x $0.000004 = $10.28; plus 677 x 800 `max_tokens` x $0.00002 = $10.83)
- round 2 reserve: $3.00; round 1 bound plus reserve: $24.11
