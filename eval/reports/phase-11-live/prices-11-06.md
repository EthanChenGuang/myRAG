# Phase 11 (Finance): prices of plan 11-06 (step OS-06-1)

Read on Anthropic's pricing page on 2026-12-05 (rule V-5, V-16). Per token, for prompts of 100,000 tokens or fewer (the page lists no separate long-context tier for these two models). Price lines are not edited; the estimate lines are appended below them.

price E-06 Anthropic claude-sonnet-5-5 batch_input_tokens: 0.000001
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Batch processing" ($1 / MTok), read 2026-12-05
price E-06 Anthropic claude-sonnet-5-5 batch_output_tokens: 0.000005
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Batch processing" ($5 / MTok), read 2026-12-05
price E-06 Anthropic claude-sonnet-5-5 input_tokens: 0.000002
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Model pricing", base input ($2 / MTok), read 2026-12-05
price E-06 Anthropic claude-sonnet-5-5 output_tokens: 0.00001
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Model pricing", output ($10 / MTok), read 2026-12-05
price E-06 Anthropic claude-opus-5-5 batch_input_tokens: 0.000002
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Batch processing" ($2 / MTok), read 2026-12-05
price E-06 Anthropic claude-opus-5-5 batch_output_tokens: 0.00001
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Batch processing" ($10 / MTok), read 2026-12-05
price E-06 Anthropic claude-opus-5-5 input_tokens: 0.000004
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Model pricing", base input ($4 / MTok), read 2026-12-05
price E-06 Anthropic claude-opus-5-5 output_tokens: 0.00002
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Model pricing", output ($20 / MTok), read 2026-12-05

The page prices equal the planning prices of rule V-16.

## Estimate of step OS-06-1

Counts by the registered formula (7,200 input tokens and `max_tokens` per request). The draft's own count from `sources` is 956 requests (below 1,152: eight slices have no passage, see `golden.md`), so the lines carry 956; the one redraft is counted as 20% of the draft, 192 requests; 1,148 Sonnet requests in all. Spot check: 185 reads.

estimate OS-06-1 Anthropic claude-sonnet-5-5 batch_input_tokens: 8265600
estimate OS-06-1 Anthropic claude-sonnet-5-5 batch_output_tokens: 2296000
estimate OS-06-1 Anthropic claude-opus-5-5 batch_input_tokens: 1332000
estimate OS-06-1 Anthropic claude-opus-5-5 batch_output_tokens: 277500
estimate OS-06-1 Anthropic claude-sonnet-5-5 input_tokens: 100
estimate OS-06-1 Anthropic claude-sonnet-5-5 output_tokens: 64
estimate OS-06-1 Anthropic claude-opus-5-5 input_tokens: 100
estimate OS-06-1 Anthropic claude-opus-5-5 output_tokens: 64
estimate total OS-06-1: $25.19

Upper bound $25.19 at the page prices, under the cap `golden-draft` of $30.00. The driver's reservation for the draft batch alone, by the local count (twice the `cl100k_base` count of each of the 956 requests plus `max_tokens`), is $11.06; expected actual spend is lower (the reservation counts every reply at its full output bound).

## Step OS-06-2 (machine read, gate amendment 2)

price E-06 Anthropic claude-fable-5-2 batch_input_tokens: 0.000004
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Batch processing" ($4 / MTok), read 2026-12-05
price E-06 Anthropic claude-fable-5-2 batch_output_tokens: 0.00002
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Batch processing" ($20 / MTok), read 2026-12-05
price E-06 Anthropic claude-fable-5-2 input_tokens: 0.000008
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Model pricing", base input ($8 / MTok), read 2026-12-05
price E-06 Anthropic claude-fable-5-2 output_tokens: 0.00004
source: https://platform.claude.com/docs/en/about-claude/pricing, section "Model pricing", output ($40 / MTok), read 2026-12-05

Estimate of step OS-06-2: the first batch (897 requests, one per item of the checked draft; input twice the local `cl100k_base` count of each request, output `max_tokens` 800) and the provider check. The second pass is not estimated; the cap bounds it.

estimate OS-06-2 Anthropic claude-fable-5-2 batch_input_tokens: 3154924
estimate OS-06-2 Anthropic claude-fable-5-2 batch_output_tokens: 717600
estimate OS-06-2 Anthropic claude-fable-5-2 input_tokens: 100
estimate OS-06-2 Anthropic claude-fable-5-2 output_tokens: 64
estimate total OS-06-2: $26.98
