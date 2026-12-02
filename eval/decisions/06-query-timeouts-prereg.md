# 06 query timeouts and budgets: pre-registered rule (A-12)

Status: pre-registered. Committed and pushed before any latency is measured in region `dub1`. No measurement, proposal or decision file exists when this file is pushed. The rule, its parameters, the tools and the sample plan below are not changed after a `dub1` number exists; a result that the owner does not like is decided by the owner among the options below (or by stopping), never by changing the rule.

## 1. What is decided and why

The chat and embed query-layer limits are redesigned together from real model latency measured in region `dub1`: the per-transform timeouts (`condense`, `translate` under the layer, `decompose`, `expand`), the parallel group cap (900 ms today), the query budget (1200 ms today) and the query numbers in `eval/config/latency-budgets.json`. The mechanisms of D-27, D-29 and A-7 stay: condense runs first, then the parallel group under one deadline anchored at the gate start; a transform that runs out of time is skipped as `timeout` and the original query is always retrieved.

Today's limits are condense 600, translate 600 (layer on), expand 700, decompose 800, HyDE 900 ms, a group cap of 900 ms, a query budget of 1200 ms and a semantic-cache stage of 150 ms. Measured with `openai/gpt-4.1-nano` from a cloud container, not from `dub1`, the per-call p50/p95 in ms were about condense 950/1750, translate 900/1650, decompose 1250/1990, expand 1100/1370 (expand: 8 calls or fewer). Calls that finished within today's limit: condense 1 of 138, translate 0 of 304, decompose 19 of 218, expand 1 of 8; within 2000 ms: 95 to 97%. Source: `06-46-SUMMARY.md` on `exec/06-46` @ d6d7c467. With the layer on, almost every transform would be skipped as `timeout`. Timeouts and budgets are one decision, so `eval/config/latency-budgets.json` was left unchanged by 06-46.

## 2. The rule

The rule is the code in `eval/harness/query-timeout-rule.mts` (`QUERY_TIMEOUT_RULE`, `proposeQueryTimeouts`, `decideQueryTimeouts`), rule version 1, pinned number by number by `tests/rag/query/query-timeout-rule.test.ts`. The text below states the same rule; where they differ, the code is the rule.

Parameters (`QUERY_TIMEOUT_RULE`): margin 1.10; rounding 50 ms; ceiling 2500 ms; floors condense 600, translate 600, decompose 800, expand 700 ms (today's D-27 values); semantic-cache stage 150 ms; non-query allowance 800 ms; today's query budget 1200 ms; today's pre-generation p95 2000 ms; at least 200 `ok` calls; at most 5% failed calls; warm-up drop 3; region `dub1`; HyDE 900 ms; tenant language-share read cap 600 ms. The 800 ms allowance is the committed `pre_generation.chat.p95_ms` (2000) minus the committed `profiles.chat.groups.query.p95_ms` (1200) at this commit; 1050 is 1200 minus 150. The tool refuses a budgets file in which either value no longer holds, for chat or embed (`budgets_moved`, exit 2).

- **R1, per-transform timeout**, for condense, translate, decompose and expand: `T = min(2500, max(floor, up50(1.10 * p95)))`, where `p95` is the nearest-rank p95 of the `ok` calls measured in region `dub1` (after the warm-up drop), `up50` rounds up to the next 50 ms, and the floor is today's D-27 value. It is computed in integer arithmetic on the p95 rounded up to a whole millisecond (times 110, divided by 100, rounded up, then rounded up to 50), so a p95 of exactly 1000 ms gives 1100 ms and 1001 ms gives 1150 ms. When the ceiling binds, the proposal says so (`ceiling_bound`) and gives the share of measured calls within 2500 ms (`share_within_ceiling`). HyDE keeps 900 ms: it is off by default, in no flip and not measured, so the rule gives it no number; the proposal states that HyDE at 900 ms is expected to time out with the default model.
- **R2, group cap**: `G = max(T_translate, T_decompose, T_expand)`, so every group transform can reach its own timeout.
- **R3, three options**, each a complete set of numbers:
  - `keep_2000`: query budget 1200 ms (today), group cap `min(G, 1050)`, every timeout `min(T, 1050)`, pre-generation p95 2000 ms (unchanged).
  - `one_step`: query budget `max(T_condense, G) + 150`, group cap `G`, timeouts `T`, pre-generation p95 `up50(budget + 800)`.
  - `two_step`: query budget `T_condense + G + 150`, group cap `G`, timeouts `T`, pre-generation p95 `up50(budget + 800)`.
- **R4, fit**: when `max(T_condense, G) + 150 <= 1200`, every timeout fits today's budget, `keep_2000` loses nothing and the rule selects it. Otherwise the rule selects nothing (section 4).
- **R5, `latency-budgets.json` numbers of an option**, for the chat and embed profiles: `stages.<transform>` is `min(effective timeout, up50(p95))` for the four measured transforms; `stages.hyde` is unchanged; `groups.query.p95_ms` is the option's query budget; `groups.query.p50_ms` is `min(budget, up50(max(p50_condense, p50_translate)))`; `pre_generation.<profile>.p95_ms` and `total_p95_ms` are the option's pre-generation p95. Every other key, the `scope_gate` keys and every `voice` key included, is unchanged.
- **R6, what the owner is shown per option**, computed from the measured calls: for each transform, the share of sent calls (`ok`, `timeout`, `error`) that end `ok` within the option's effective limit; and for a follow-up that needs condense and then translate, the share of (condense, translate) pairs over the cross product of sent calls with both calls `ok`, the condense call within its limit, the translate call within its own timeout and the group cap, and the sum within the query budget minus 150 ms. The effective limit of condense is its timeout; of a group transform, `min(timeout, group cap, budget - 150)` (a first-turn question, no condense before the group).

Input requirements: per transform at least 200 `ok` calls after the first 3 calls are dropped, at most 5% of the sent calls ending `error` or `timeout`, and every record from region `dub1`. Otherwise the tool exits 3 with `measurement_insufficient` and the transform's name, and writes no proposal. The statistics file must be made by `eval/harness/query-llm-stats.mts` with `--drop-first 3` from the same call record that `propose` reads (its sha256 is checked; the p50, p95, `n` and `ok` of every transform are recomputed from the calls and must match).

The tool is deterministic and writes numbers only:

- `npx tsx eval/harness/query-timeout-rule.mts propose --stats <file> --calls <file> --model <id> --budgets eval/config/latency-budgets.json --out <file>` writes the proposal: the rule parameters, the sha256 of the statistics and call files, `region`, `measured` (per transform `n`, `ok`, `p50_ms`, `p95_ms`), `timeouts_ms` with the `ceiling_bound` flags, `group_cap_ms`, `options` (per option the query budget, group cap, timeouts, effective limits, pre-generation p95, `latency_budgets` and `completion_share`), `fit`, `selected` and the `hyde` note.
- `npx tsx eval/harness/query-timeout-rule.mts decide --proposal <file> --option <keep_2000|one_step|two_step> --selected-by <rule|owner> --out <file>` writes the decision file plans 06-53 and 06-56 apply: `selected_option`, `selected_by`, `proposal_sha256` and `apply` (`timeouts_ms`, `hyde_ms` 900, `semantic_cache_ms` 150, `group_deadline_cap_ms`, `query_budget_ms` for chat and embed, `kb_shares_timeout_cap_ms` 600, `latency_budgets`). `decide --selected-by rule` is refused (exit 2) unless the proposal's `selected` names that option. `decide` re-derives every number of the proposal from its measured p50 and p95 and refuses a proposal that was edited by hand or not written by the tool.
- Exit codes: 0 written, 2 invalid input, arguments, `budgets_moved` or a refused decision, 3 `measurement_insufficient`. Nothing is written unless the exit code is 0.

No site, tenant or per-site constant appears in the rule. Every site shares the numbers and differs only by env settings (`RAG_STAGE_TIMEOUTS`, the per-transform switches).

## 3. The options for a user

- `keep_2000`: retrieval still starts within today's budget, 1200 ms of query work and a 2 s pre-generation p95. Every transform is cut at 1050 ms, so with latencies like the container values the slow half of condense calls and most group calls are skipped as `timeout` and those questions are searched with the original wording only; a follow-up that needs condense and then translate rarely gets both.
- `one_step`: the budget is sized for one LLM step. A first-turn question gets every group transform up to its own timeout; a follow-up may wait up to the budget before retrieval starts, and its group gets only what condense left of it, so translate after a slow condense can still be cut.
- `two_step`: the budget is sized for condense followed by the full group. A follow-up may wait the longest before retrieval starts (condense timeout plus group cap plus 150 ms), and almost no call is cut short.

Each option's `completion_share` gives the measured share of calls (and of follow-up pairs) that finish under it.

## 4. Fit, and the owner's decision

When R4 fits, the rule selects `keep_2000` and `decide --selected-by rule --option keep_2000` records it. When it does not fit, the rule selects nothing: the choice between `keep_2000` (keep the 2 s pre-generation budget and accept skips on the slow tail), `one_step`, `two_step`, or stopping (no change to any timeout or budget) is the owner's, taken in plan 06-55 with `decide --selected-by owner`. Raising `pre_generation.*.p95_ms` loosens a number a CI gate reads, so no executor makes that choice.

## 5. What is not decided here

- Voice is outside the rule: the voice condense timeout (300 ms), the voice translate timeout under the layer (250 ms), `query_budget_ms.voice` (300 ms) and every `profiles.voice` key keep their values. Source: `06-46-SUMMARY.md` on `exec/06-46` @ d6d7c467: every voice LLM call was aborted at the deadline (4 runs with 99 calls each) and the fastest observed call took about 590 ms.
- HyDE: unchanged at 900 ms, not measured.
- The default query model: `openai/gpt-4.1-nano`, unchanged.
- Every switch default: unchanged, off. This rule changes no timeout, budget or config file by itself; plans 06-53 and 06-56 apply a decision file.

## 6. Sample plan for plan 06-52

- Region `dub1`; model `openai/gpt-4.1-nano`; transforms condense, translate, decompose and expand.
- 214 calls per transform; the first 3 are dropped (warm-up), leaving 211 (`ceil(200 / 0.95)`), so up to 10 calls may end `error` or `timeout` (at most 5%) and at least 200 `ok` calls remain. Amended before any measurement; see "Amendment" below.
- Inputs from `eval/fixtures/golden.jsonl` only, items taken in ascending `id` order:
  - translate, decompose and expand: the first 71 `zh`, 71 `en` and 72 `it` items that have no conversation (the file holds 143, 206 and 189 such items);
  - condense: the items of category `multi_turn` (27, each with a conversation) in `id` order, cycled until 214 calls;
  - translate targets: `zh` to `en`, `en` to `zh`, `it` to `zh`.
- At most 3 calls in flight.
- The call record goes through `eval/harness/query-llm-stats.mts --drop-first 3`, then `query-timeout-rule.mts propose` with the committed `eval/config/latency-budgets.json`.

### Amendment (before any measurement), 2026-12-02

No `dub1` number exists when this amendment is committed: plan 06-52 has not measured anything, and no call record, statistics file, proposal or decision file exists.

The sample plan as first registered sent 203 calls per transform and dropped 3, leaving exactly 200. Together with the rule's minimum of 200 `ok` calls, a single `error` or `timeout` (for example an HTTP 429 or 5xx from the host, or an output the schema refuses) would have left 199 `ok` calls and stopped `propose` with `measurement_insufficient <transform> too_few_ok`, so the registered allowance of at most 5% failed calls could never be used (code review 06-GAP46, finding WR-02).

The amendment changes the sample size only: 214 calls per transform (3 warm-up plus 211), 856 calls in all, with the items per language and the condense cycle extended to match. The rule, its parameters (`min_ok_calls` 200, `max_failed_share` 0.05, `warmup_drop` 3) and both tools are unchanged; their sha256 values in section 8 still hold. Plan 06-52 sends the amended number of calls per transform.

### Amendment 2 (before any measurement), 2026-12-02

No `dub1` number exists when this amendment is committed: plan 06-52 has not measured anything, and no call record, statistics file, proposal or decision file exists (no `eval/reports/phase-06-live/dub1-query-llm-latency.json`, no `eval/decisions/06-query-timeouts.md`).

What changed: `eval/harness/query-llm-stats.mts`, in its decompose and expand block only (plan 06-57, code review 06-GAP46, findings CR-01 and WR-01). `kept_language_mismatch` is now judged by the functions the guard itself uses (`rewriteReferenceLanguage` and `isOtherLanguage` from `src/lib/rag/query/rewrite-language.ts`): the reference language of the trace's original text, protected tokens and gate language, with the standalone query as the checked input, so a kept variant equal to the standalone query is not counted. A trace's `query_plan` must carry `original`, `standalone`, `gate.lang` and `gate.protected_tokens`. Each `language.<code>` entry gains two descriptive keys, `reference_other_n` and `same_reference_dropped_share`; every existing key name is unchanged.

What did not change: `eval/harness/query-timeout-rule.mts` and its sha256, the rule R1 to R6 and every parameter, the sample plan of this section as amended above, and every statistic the rule reads. The calls block (`parseQueryLlmCalls`, `percentileNearestRank`, `summarizeQueryLlmCalls`, `--drop-first`, `share_within`, `QueryLlmStatsSchema` on a file made without `--traces`) gives byte-identical output: the tool as registered and the amended tool, run on the same synthetic record of 856 calls with `--drop-first 3` and `--limits condense=600,translate=600,expand=700,decompose=800`, wrote byte-identical statistics files and console output (`cmp`).

sha256 of `eval/harness/query-llm-stats.mts`: before `c5226a0109b81983f2cf9fa1958b487e84d7af25c66fe3514c2c541ab5cc3656`, after `0d869b58af203648cf2ce064c1edf1ffc4b3d1fb36cca6601ac29770a0a8a6db` (section 8).

### Amendment 3 (before any measurement), 2026-12-02

No `dub1` number exists when this amendment is committed: plan 06-52 has not measured anything, and no call record, statistics file, proposal or decision file exists. Neither `eval/reports/phase-06-live/dub1-query-llm-latency.json` nor `eval/decisions/06-query-timeouts.md` exists on any ref (`git log --all --oneline -- <path>` prints nothing for either).

Decision: the orchestrator decided this amendment (option 2) before any measurement. Reason: after the 06-57 review fixes WR-01 (commit 444f335b8: the Han-script reference counts only for an enabled language) and WR-02 (commit 89d845378: on a condensed turn decompose and expand use `gate.lang`), the stats tool still called `rewriteReferenceLanguage` with the trace's original text, protected tokens and gate language only. Its reference therefore equalled the guard's only under the eval pins and on turns that were not condensed. This amendment makes the two agree by construction.

What changed: `eval/harness/query-llm-stats.mts`, in its decompose and expand block only (commit b30dd226e). The reference of `kept_language_mismatch`, `reference_other_n` and `same_reference_dropped_share` is now the language `runQueryLayer` asked decompose and expand for and checked them against:
- on a condensed turn (the plan's `standalone` differs from its `original`, which holds only when condense rewrote the query), it is `gate.lang`;
- otherwise it is the shared `rewriteReferenceLanguage` called with the enabled languages, and `gate.lang` for a non-plan language, as in `run-layer.ts`.

The enabled languages come from each trace's own `effective_config.rag_env` (`RAG_SUPPORTED_LANGUAGES`, `RAG_PRIMARY_LANGUAGE`), read through the shared `normalizeLanguageSettings` and the registry as `getLanguageSettings` reads them. They are none, which excludes nothing, as in the layer, when the variables are blank or invalid, when there is no primary or no plan language, or when the plan carries no `language_detection`. No command-line option was added: the trace schema requires `effective_config`, and the eval pins set both variables. Every output gains one optional descriptive block `reference` (`enabled_languages`, `enabled_items`, `unconfigured_items`, `condensed_items`), written only with `--traces`. Matched traces whose enabled languages differ stop the tool with exit 2. Every key name plan 06-50 registers on is unchanged.

What did not change: `eval/harness/query-timeout-rule.mts` and its sha256 `8d959daa8b3c9b0f2e659626f290f8817861cf73098fe20e0f483085dacc6e3d`, the rule R1 to R6 and every parameter, the sample plan as amended above, and every statistic the rule reads. The calls block is identical over 856 records. The tool at ecc3cfbb5 and the amended tool were run on the same synthetic record of 856 calls (214 per transform × 4 transforms, numbers only) with `--drop-first 3` and `--limits condense=600,translate=600,expand=700,decompose=800`. They wrote byte-identical statistics files and console output (`cmp`). The statistics file's sha256 is still `261773ff185c0df4de118f2f0a5c71351732a41b1ca5c0922470cb494fd06e0a`, the value the calls-block test pins.

sha256 of `eval/harness/query-llm-stats.mts`: before `0d869b58af203648cf2ce064c1edf1ffc4b3d1fb36cca6601ac29770a0a8a6db`, after `7f5af7bf80e89a871c172f591c9be76935a3866f11f4c95e1e8559f3d715f5b9` (section 8).

## 7. Worked example (an illustration on the 06-46 container values, not a prediction of the `dub1` values)

p95 of 1750 (condense), 1650 (translate), 1990 (decompose) and 1370 ms (expand) give timeouts of 1950, 1850, 2200 and 1550 ms and a group cap of 2200 ms. `keep_2000` keeps the 1200 ms budget with every timeout and the group cap cut to 1050 ms and a pre-generation p95 of 2000 ms. `one_step` has a budget of 2350 ms (2200 + 150) and a pre-generation p95 of 3150 ms. `two_step` has a budget of 4300 ms (1950 + 2200 + 150) and a pre-generation p95 of 5100 ms. `max(1950, 2200) + 150 = 2350 > 1200`, so `fit` is false and the owner decides. The test `worked example: timeouts, group cap, the three options and fit` pins these numbers.

## 8. Frozen files

- `eval/harness/query-timeout-rule.mts` sha256 `8d959daa8b3c9b0f2e659626f290f8817861cf73098fe20e0f483085dacc6e3d`
- `eval/harness/query-llm-stats.mts` sha256 `7f5af7bf80e89a871c172f591c9be76935a3866f11f4c95e1e8559f3d715f5b9`

The rule tool is frozen at the commit that adds this file, and the statistics tool as amended before any measurement (section 6, "Amendment 3"); the sample plan is frozen as amended before any measurement (section 6, "Amendment"). Plans 06-52 and 06-55 check that both files still have these hashes before they measure and before they decide.
