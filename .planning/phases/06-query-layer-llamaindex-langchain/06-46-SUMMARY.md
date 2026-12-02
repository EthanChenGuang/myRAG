---
phase: 06-query-layer-llamaindex-langchain
plan: 46
subsystem: eval, query-layer
tags: [live-verification, query-llm, latency, rewrite-quality, partial]

requires:
  - phase: 06-query-layer-llamaindex-langchain
    provides: "06-45 phase close-out; 06-46-CHECKPOINT.md (exec/06-46)"
provides:
  - "Real-model per-transform latency (p50/p95) and rewrite-quality findings for the v2 query layer, three models, chat and voice profiles"
  - "Finding: production chat and voice transform timeouts are below every measured real-model latency"
affects: [06.2, 07]

requirements-completed: []

actuals:
  tasks: 1 of 4 (Task 2, measured by the method below); Tasks 1, 3, 4 not run
  commits: 2
  api_cost_usd: "0.048 billed responses (+ at most ~0.02 for voice calls aborted at the deadline, + one 0.00003 probe)"
---

# 06-46 Summary: live query-model latency and rewrite quality (partial)

**Status: partial.** The owner approved (2026-12-02, start words typed in the executing session) a real-model measurement of the query layer's latency and rewrite quality at small API cost, with no production setting changes. That is the plan's Task 2. Tasks 1 (live Supabase migrations and grants), 3 (LlamaIndex vs LangChain on a real golden set, which does not exist yet) and 4 (real Redis) were not run and remain owner items in `06-46-CHECKPOINT.md`.

No file under `src/`, no switch default, no default model, no Vercel or Supabase setting and no `eval/config/*` file changed. `eval/config/latency-budgets.json` was deliberately **not** rewritten; see "Budgets" below.

## Method (deviation from the plan text)

The plan's Task 2 targets a live app via `--base-url`. Instead, this run used the in-process eval harness on the fixture tenant (PGlite, synthetic `eval/fixtures/golden.jsonl`, 571 items: zh 154, en 217, it 200). The orchestrator allowed that target. Only the query LLM was real: a scratchpad Node import hook (not committed) replaced `eval/harness/fake-query-llm.mts` with the app's own `createQueryLlm` (`src/lib/rag/query/llm.ts`, OpenRouter, `temperature: 0`, `data_collection: deny`), and logged per-call wall time and token usage. No customer data and no Supabase project were involved. Only synthetic fixture questions were sent to OpenRouter.

Runs (llamaindex framework, HyDE off, semantic cache off):

| Run | Sub-switches | Models |
|---|---|---|
| chat full | condense, expand, decompose, translate, normalize_dates | nano x2, 4o-mini, mistral-small-3.2 |
| chat PROD candidate | condense, translate, normalize_dates | nano x2 |
| chat medical candidate | condense only | nano x2 |
| voice | `condense_history,normalize_dates,translate` | nano x2, 4o-mini, mistral-small-3.2 |

Caveats: the `eval` profile has no transform timeouts (D-27), so chat numbers are raw model latency. Latency was measured from a cloud container, not Vercel dub1. A trivial authenticated OpenRouter GET took about 0.1 s to first byte from there, so the numbers are dominated by model time. Retrieval metrics are not meaningful here (fixture embedder) and are not reported.

## Per-call latency (ms, successful calls, all chat runs pooled per model)

| Model | condense p50/p95 | translate p50/p95 | decompose p50/p95 | expand p50/p95 (n≤8) |
|---|---|---|---|---|
| openai/gpt-4.1-nano | ~950 / ~1750 | ~900 / ~1650 | ~1250 / ~1990 | ~1100 / ~1370 |
| openai/gpt-4o-mini | 997 / 1377 | 1140 / 1500 | 1260 / 2000 | 1040 / 1422 |
| mistralai/mistral-small-3.2-24b-instruct | 1140 / 1779 | 1454 / 2686 (max 10 s) | 2069 / 4672 (max 14.7 s) | 1177 / 1198 (1 timeout) |

Nano was stable across the two repeats (per-transform p95 within about 15%).

Query group (whole pre-retrieval query stage, report `query_layer.query_latency`, against `query_budget` p95 1200 ms):

| Run (nano) | query group p95 | pre_generation chat p95 (budget 2000) | protected-token losses |
|---|---|---|---|
| chat full | 1615 / 1588 | 1690 / 1643 | 3 / 3 |
| chat PROD candidate | 1131 / 985 | 785 / 789 | 0 / 0 |
| chat medical candidate (condense only, 23 items) | 2 / 1 (548 items skip the LLM) | 258 / 227 | 0 / 0 |

4o-mini chat full: group p95 1642, 4 losses. mistral chat full: group p95 2964, 2 losses.

## Timeouts versus measured latency (the main finding)

Production chat timeouts are condense 600, translate 600 (layer on), expand 700, decompose 800, a group cap of 900 and a query budget of 1200 (`src/lib/rag/config.ts`, `src/lib/rag/query/deadline.ts`). Share of real nano calls that finished within them: condense 1/138, translate 0/304, decompose 19/218, expand 1/8. 4o-mini and mistral: 0 to 5%. Within 2000 ms: 95 to 97% for nano.

Voice (timeouts condense 300, translate 250): **every** LLM call in every voice run (4 runs x 99 calls) was aborted at the deadline and skipped as `timeout`. The voice query stage then ran on the original query (group p95 252 ms). That is safe, but the voice rewrite never takes effect.

Consequence: turning `RAG_QUERY_LAYER=true` on with today's timeouts would skip almost every LLM transform as `timeout` (results marked `degraded`, original query still retrieved). It would add up to the group deadline of latency for no rewrite.

## Rewrite quality (verdicts only; no query or rewrite text recorded)

Read about 10+ outputs per language per transform for nano, plus automatic language-drift and fan-out counts for all three models.

- **condense:** nano good in en and zh (pronoun and ellipsis resolution correct, identifiers kept). Acceptable in it: some elliptical follow-ups were returned unchanged, and one Italian follow-up was rewritten in English. No language drift detected by the automatic check in any model. "unchanged" share: nano 7/23, 4o-mini 13/23 (under-rewrites), mistral 5/23.
- **translate:** nano good to acceptable. Most outputs are correct; a few have shifted meaning or awkward wording. The fixture tenant's shares only trigger zh targets.
- **decompose:** poor for all models. Simple questions are padded to 3-4 generic sub-questions (nano mean fan-out 2.56, 27% at the cap of 4; 4o-mini 3.04, 48% at 4). Output switches to English for about 20-25% of it and zh inputs. One domain term was mistranslated. All 2-4 protected-token losses per full run came from expand or decompose; candidates without them had 0.
- **expand:** too few items (4) for a verdict; one Italian expansion came back in English.

Per-model verdict: nano acceptable (best balance). 4o-mini about the same latency at 1.5x the cost, with more over-decomposition and more under-rewriting. mistral-small-3.2 rejected for latency (long tails up to 10-15 s). No model change is proposed; `openai/gpt-4.1-nano` stays the default.

## Budgets

`eval/config/latency-budgets.json` was not changed. Replacing its query-stage numbers with measured p95s (condense ~1750, translate ~1650, decompose ~2000) would only make the report agree with a configuration whose code timeouts (600/600/800, group 900, budget 1200) would cut the same calls off in production. Timeouts and budgets need one decision together (gap below), on dub1 measurements.

## Evidence for a later pre-registered flip test

- **PROD candidate (condense + translate + date):** quality supports it (condense good, translate acceptable, 0 protected-token losses, group p95 ~1.0-1.1 s, pre-generation p95 ~0.8 s). Latency does **not** support it under the current code: condense and translate would time out on almost every call. Prerequisite: raise the chat condense and translate timeouts (about 2000 ms at nano's p95) and the query budget and group deadline to match, behind the same switch, then pre-register the flip.
- **Medical candidate (condense only):** quality supports it, and only follow-up turns pay the cost (about 1-1.9 s on those turns, nothing on others). The same timeout prerequisite applies: condense at 600 ms would skip.
- **Voice:** no LLM transform is feasible within a 250-300 ms budget with these models (minimum observed ~590 ms). Keep voice at rules only (`normalize_dates`) or the agent's own rewrite. Do not include voice condense or translate in a flip.
- **expand / decompose:** do not include them in any flip. Decompose is the weakest transform and the source of protected-token losses.

## Gaps for follow-up (not done here)

1. Gap-closure plan: production query-layer timeouts are below real model latency (chat condense/translate/decompose, group cap, query budget). This needs a measured redesign on dub1 before any flip test.
2. Gap-closure plan: decompose over-splits and drifts language (prompt or fan-out cap).
3. Harness: a supported `--live-query-llm` option for in-process runs (this run used an uncommitted import hook). Also note that Node's fetch needs `NODE_USE_ENV_PROXY=1` in the cloud container to reach credential-injected hosts: without it the first wiring attempt got 401s (not billed).
4. Plan text fixes carried over from the checkpoint (Task 2 run config with `--base-url`, Task 3 `--base-url`). The checkpoint was also corrected to target a named non-production project, not the medical one.

## Commits

| Commit | Message |
|---|---|
| `fc3a2099` | docs(06-46): checkpoint targets a named non-production project, not the medical one |
| (this) | docs(06-46): partial SUMMARY, live query-model latency and quality |
