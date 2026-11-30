# 05-26 CHECKPOINT: Claude-citations Faithfulness leg (Task 4 step 2)

Status: **stopped before any paid call**, 2026-11-30. Nothing was run. $0 spent on Anthropic, OpenRouter or anything else.

## Why it stopped

1. **No Anthropic key in this session.** `ANTHROPIC_API_KEY` is not set. It was checked for presence only and never printed. `api.anthropic.com` is not one of the session's proxy-injected hosts. `ANTHROPIC_BASE_URL` is set, but only as the default endpoint `https://api.anthropic.com`.
2. **The harness cannot run the Claude leg as written.** The operator command in 05-26-SUMMARY (`RAG_CLAUDE_CITATIONS=true npx tsx eval/harness/run-nightly.mts ...`) would quietly run chunk-alias:
   - `applyFixtureProcessEnv` (`eval/harness/process-env.mts`) deletes every `RAG_*` variable from the process env. It then loads `eval/config/rag-eval-env.json`, which pins `RAG_CLAUDE_CITATIONS=false`.
   - `--env-overlay` does not apply it either. `notEvaluatedReason` (`eval/harness/env-overlay.mts`, `NO_CREDENTIALS_RE`) puts `RAG_CLAUDE_CITATIONS` and `ANTHROPIC_BASE_URL` under `no_credentials`, which is not applied.
   - So `selectCitationStrategy` would return `switch_off`, and the leg would be a second chunk-alias leg under a Claude label.
3. **The cost estimate is uncertain** (see below). Under the brief, an uncertain estimate means a checkpoint.

## Local-only check (done)

`run-nightly.mts` without `--base-url` runs in-process: PGlite, the fake edge for Supabase and OpenAI, and no deployment or eval route. The env changes act on the local process only. Only the generator (Anthropic direct, or OpenRouter) and the judge (OpenRouter) go outside. **No remote deployment is touched.**

## Prerequisite (eval harness only, no product code)

Add a small, tested eval-only change so a live run can set the direct Claude path. Recommended: in `env-overlay.mts`, apply `RAG_CLAUDE_CITATIONS` (and leave `ANTHROPIC_BASE_URL` unset, so the default is used) only when `--generator live` is used and a real `ANTHROPIC_API_KEY` is present. Fixture runs keep `no_credentials`. Keep the fixture-layer tests (`eval/tests/test_phase_compare.py`, env-overlay tests) green. Each trace must record `citation_strategy`, and the run must fail if no item took `claude-citations`, so that a silent chunk-alias leg cannot happen again. This is a /gsd-quick item.

## Run sheet (after the prerequisite, with `ANTHROPIC_API_KEY` in the environment)

Run both legs in the same session, so the comparison is paired on the same judge run. The 2026-11-27 outputs were under the gitignored `eval/out/` and are gone.

```bash
# 1. chunk-alias leg (OpenRouter generator, same as 2026-11-27)
npx tsx eval/harness/run-nightly.mts --generator live --generator-model anthropic/claude-haiku-5.5 --citations --out eval/out/05-26-live/chunk-alias
# 2. Claude-citations leg (direct Anthropic, anthropicId claude-haiku-5-5)
npx tsx eval/harness/run-nightly.mts --generator live --generator-model anthropic/claude-haiku-5.5 --citations --env-overlay <overlay with RAG_CLAUDE_CITATIONS=true> --out eval/out/05-26-live/claude
# 3. judge + score each leg (registered judge openai/gpt-5-mini via OpenRouter; OPENAI_BASE_URL=https://openrouter.ai/api/v1 for Ragas embeddings)
uv run --directory eval python -m rag_eval.judge.run <traces of each leg>
uv run --directory eval python -m rag_eval.runner score --judge <each leg>
```

Report: DeepEval and Ragas Faithfulness per strategy, paired with a 95% bootstrap CI, broken down by language; `invalid_citation_rate`; `citation_coverage`; the count of `citation_strategy_fallback` per reason; and Anthropic input and output token totals from the response `usage`.

## Cost estimate (prices read 2026-11-30)

- Anthropic, from platform.claude.com/docs/en/about-claude/pricing, read 2026-11-30: Claude Haiku 5.5 costs $0.10 per MTok input and $0.50 per MTok output, for prompts up to 100k tokens.
  - 308 items at about 3–7k input tokens each (context budget 6000) is about 1–2.2 MTok, so $0.10–0.22.
  - Output is about 300 tokens × 308, about 0.1 MTok, so $0.05.
  - **Anthropic part: about $0.15–0.30.** It is paid from the promotional credit and must still be recorded.
- OpenRouter generator for the chunk-alias leg: the same Haiku 5.5 price ($0.10 / $0.50). **About $0.15–0.30.**
- Judge (`openai/gpt-5-mini` on OpenRouter): $0.25 per MTok input and $2 per MTok output, from the OpenRouter `/api/v1/models` listing read 2026-11-30.
  - In 2026-11-27 each leg's judge ran about 1 h 15 min at concurrency 4. Its spend was not recorded. Reasoning tokens drive the output cost, and Ragas hit its output cap (`IncompleteOutputException`).
  - A rough bound is about 3,000–5,000 judge calls per leg at about 3k tokens in and 0.5–1.5k tokens out, so **about $1.5–8 per leg, or $3–16 for two legs.**
- **Total: about $3.5–17, uncertain.** That is at or above the $3 line, so this run waits for the owner.
- To firm up the estimate, read the OpenRouter activity for 2026-11-27 01:50–05:00Z (the judge spend of the earlier run).
- Do not split the run into parts to stay under $3.

## Owner decision needed

Start the run once (a) the harness prerequisite has landed and (b) `ANTHROPIC_API_KEY` is set in the run's environment, with the judge budget above accepted. The promotional credit expires 2026-12-03.
