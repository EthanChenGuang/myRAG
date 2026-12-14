# 06-59 rewrite A/B: pre-registration

registered before run

Status: registered. Written and pushed before any service is touched and before any paid call. The arm files, the live runner files and the rule tool named below are not edited after the first paid call; an edit before then is a new commit of this file with new hashes. The subset is drawn in Task 3 by the rule in section 4, and its sha256 is written into the open line of section 4 in a commit older than the first run line.

## 1. Fixed files

files commit: ef896e4991d01908d633bff11f03c6fbd6a098ca (branch `exec/06-59`, base `plan/06-rewrite-ab` @ 342d13dd)

| File | sha256 |
| --- | --- |
| `eval/config/rewrite-ab/arms.json` | dcd2162d100303c2849bd4db10c43cdfd126c45c99b222c2dcdc6566dc938008 |
| `eval/config/rewrite-ab/harness/off.json` | d8e60878c56ff3566422a803f7b538d24e76be98033bd62f6e109cee05618f09 |
| `eval/config/rewrite-ab/harness/k.json` | 4a03716852db6b0aac136eb8e0e1ba664bcf0a2ff6dbebcdca35dee7ba916c6e |
| `eval/config/rewrite-ab/harness/o.json` | 80f1fabd029d78b797be0a2c8134e47adfadfc2d105f08d22a0755a75fdaa131 |
| `eval/config/rewrite-ab/harness/p.json` | 19a41af811e43e87766d7d6109c127a064b615c7275b1f67fdeae09c447664b2 |
| `eval/config/rewrite-ab/harness/m.json` | f7542709cf3a45bfacf5b7a6496df3e4399e6650554d44ee3cdc6f950ed63df0 |
| `eval/harness/rewrite-ab-rule.mts` (rule tool) | 45b75eee9383d301f1c514b5b1747a3fbd2f2e23aed5349ad5f38818556cbc46 |
| `tests/eval/rewrite-ab-rule.test.ts` | b23add9385d673c56fd9343cc28ddba34c5845394269341dfb5848b8699d4ec1 |
| `eval/reports/phase-06-live/query-timeout-proposal.json` (source of K and O) | d249d0e8705c9e1dee2ee61954bcb351cee16b8fd136f34d2d83a98a889f0418 |
| `eval/config/latency-budgets.json` (as committed at registration) | 61542fb00d23f031c7c14c746fe862dd5de4ed50a939aa0e582c2b0cba23547c |
| `eval/config/noise.json` | d3d6534ac383888f369829ff0a88c3d115f334fc90310e9dc07feb2cd1bc57b7 |

Before the first run and again before the readings: `git diff --exit-code ef896e4991d01908d633bff11f03c6fbd6a098ca -- eval/config/rewrite-ab eval/harness/rewrite-ab-rule.mts` is empty, and the sha256 of the rule tool equals the line above.

## 2. Site and states

- Site: medical, Vercel project `rag-med`, Preview only; Supabase `fsgaeysipkukqoocgzbx` read-only. Production is read, never changed.
- Known limits, registered as such: the deployment is monolingual (`it`), so translate stands down (`config.monolingual`) and is read `translate: not exercised`; condense runs only on items that carry a conversation (`needsRewrite` asks `hasHistory`), so it is read `condense: not exercised (no history items)` when the subset holds no `multi_turn` item.
- States (Preview values, set and restored by the owner's run sheet): S1 `RAG_PIPELINE=v2`, `RAG_QUERY_LAYER=true`, `RAG_SPECULATIVE_RETRIEVAL` and `RAG_QUERY_LLM_PROVIDER_ORDER` unset (arms OFF, K, O); S2 is S1 plus `RAG_SPECULATIVE_RETRIEVAL=true` (arm P); S3 is S1 plus the model arm's value (arm M).

## 3. Arms

Every K and O number is copied by script from `options.keep_2000` and `options.one_step` of the proposal file; `tests/eval/rewrite-ab-rule.test.ts` compares them.

| Arm | State | Query layer | Per-transform timeouts (ms) condense / translate / decompose / expand | Group deadline (ms) | Query budget chat (ms) | Answers |
| --- | --- | --- | --- | --- | --- | --- |
| OFF | S1 | off (`query_layer: false`) | n/a | n/a | n/a | judged |
| K (`keep_2000`) | S1 | on: condense, translate, decompose, expand; HyDE off; `query_deadline_profile: chat` | 1050 / 1050 / 1050 / 1050 | 1050 | 1200 | judged |
| O (`one_step`) | S1 | as K | 2250 / 1750 / 1950 / 2000 | 2000 | 2400 | judged |
| P | S2 | as K | as K | as K | as K | timing only |
| M | S3 | as K | as K | as K | as K | timing only |

Each runner file under `eval/config/rewrite-ab/harness/` carries request options only (`request_options`, `include_answer`) and no `env` block.

Group deadline under `query_deadline_profile: chat` (Task 2 seam): `min(group_deadline_ms, query_budget_ms.chat - semantic-cache timeout - elapsed since the gate)`, floored at 0, without the code cap `GROUP_DEADLINE_CAP_MS` (900, unchanged). The semantic-cache timeout is the chat profile's (150 ms), as in chat, so K reproduces chat's 1200 - 150 = 1050 and O reaches 2400 - 150 = 2250 >= 2000.

Model arm rule (no call now): candidates are read at run time from OpenRouter's public model list and endpoint list (free reads). A candidate must accept structured output with `require_parameters`, allow `data_collection: deny`, cost at most twice the input and the output price of `openai/gpt-4.1-nano`, and report a lower latency than nano's. M1 is nano pinned to its lowest-latency endpoint through `RAG_QUERY_LLM_PROVIDER_ORDER`; M2 is the lowest-latency other model that passes, set through `RAG_QUERY_LLM_MODEL`. At most one runs: M1 when a faster endpoint exists, else M2, else `M: not run (no candidate)`.

## 4. Subset

Golden v1 of the medical site (476 items, sha256 a98e513b62c0d389f9f50ad3768f40753d5fab9df6a809160ce2535df080f30f, private bucket). The freeze hash is checked first; then 25 items whose evidence lies in no `TEST` group are drawn with seed 20261214: every `multi_turn` item up to 8, then 5 no-answer items and the rest answerable items by seeded choice. No line is added to `eval/decisions/test-split-ledger.jsonl`. No item text is committed.

subset sha256: (open; written in Task 3 before any run)

## 5. Metrics

- Recall@10 and answer correctness, each as a paired difference with its 95% interval. Recall@10: `python -m rag_eval.paired` (seed 20261123, 10,000 resamples). Answer correctness: the D-18 primary `judge_answer_correctness`, which is the per-item mean of `faithfulness` and `answer_relevance` from `python -m rag_eval.judge.run --traces <run>/traces --golden <subset> --manifest <run>/run.json --out <dir>` (`rag_eval.regression._judge_scores`); its paired difference O minus K is computed with the same bootstrap (`rag_eval.paired._stat`).
- Pre-generation latency p50 and p95, nearest rank over the 25 items (`report.pre_generation.chat`), against `pre_generation.chat.p95_ms` (2000) and `profiles.chat.groups.query` (p50 600, p95 1200) of the budgets file as committed at registration. With 25 items the p95 is the 24th value and is read as a coarse bound.
- Per transform the share that completed (`ok` over the items where the transform was routed), from the traces' query-transform records.
- Noise band: `floor` of `eval/config/noise.json` (0.02); each arm runs once, so there is no spread term.

## 6. Ship rule

The rule is the code in `eval/harness/rewrite-ab-rule.mts` (`propose`, rule version 1); where this text and the code differ, the code is the rule.

The proposal is `one_step_eligible` only when O against K is shown better on Recall@10 (interval above zero and mean above the noise band), answer correctness was measured and is not shown worse, no paired slice is shown worse, and O's measured pre-generation p95 is at most the budget file's `pre_generation.chat.p95_ms` (2000 ms today). In every other case, an unmeasured metric included, the proposal is `keep_2000`.

For the cuts P and M the tool writes, against K: `completes_more` (the sum of completion shares over the transforms exercised in both arms is strictly greater), `latency_not_worse` (arm pre-generation p95 at most K's) and `recall_not_worse` (Recall@10 not shown worse). The cuts do not change the proposal.

## 7. Answers, generator, judge

Answers are asked for OFF, K and O and judged. P and M ask for answers for timing only and are not judged (see note N3). The generator is the site's when the committed price table puts the whole estimate at or under USD 0.90, else the cheapest listed generator, recorded as `generator: substitute`. Without a price line the reading is `answer correctness: not_measured (price_not_provided)`.

## 8. Drop order under the cap, validity

- Spend cap USD 1.00, the owner's typed cap line; usage is checked before each paid run and an arm that would cross the cap is not started and reads `<ARM>: not run (cap)`.
- Drop order: answers of OFF, then arm M, then arm P, then all answers. K and O retrieval runs are dropped last; without both the proposal is `keep_2000`.
- Validity of a run: 25 traces, the registered options echoed in the effective config, the search stage served, and for K, O, P and M a query-layer record on every item. One repeat for an invalid run, then `valid=no` and no reading.

## 9. Power, latency rule reading, cost

- Power: with 25 paired items a Recall@10 difference below about 0.15 will usually read `no difference shown`. That reading means `keep_2000`, not that rewrites are useless.
- "Latency within budget" is today's 2000 ms pre-generation p95 (dispatcher decision 1). `one_step` was built for 3200 ms, so it passes only if its measured latency is far below its design.
- Cost estimate: about USD 0.55 in total, at or under USD 1.00 (uncertain). Basis: rerank USD 0.81 per 476 items measured by the tracer (`eval/reports/phase-08.1-live/07-tracer.md`, an upper bound), so about USD 0.04 per 25-item run and about USD 0.22 for five runs; answers and judge about USD 0.30 (no price line in `config/rag/price-table.json`, figure from the plan); query model and embeddings about USD 0.03.

## 10. Notes from source (Task 1, before registration)

- N1, harness gap: a run-config could not carry `query_layer`, `query_transforms`, `query_params`, `stage_timeouts_ms` or `query_deadline_profile`, and could not ask a `--base-url` run for answers (`run-config.mts` top-level keys; `run-eval.mts` sets these only from in-process options). Task 2 closes it in `eval/harness/run-config.mts` with the keys `request_options` and `include_answer`; the arm files do not change.
- N2, contract gap: `StageTimeoutsMs` had no `translate`; Task 2 adds it. The eval route already forwards every `stage_timeouts_ms` key to `stageSpec`.
- N3, latency needs answers: the eval route records `pre_generation_ms` only on a turn that generates (D-25), so an arm run without answers has no pre-generation latency. P and M therefore ask for answers for timing only. When the drop order removes all answers, every latency condition reads `not_measured` and the proposal is `keep_2000`.
- N4, no generation price: `config/rag/price-table.json` has `generation:input` and `generation:output` with `usd: null`. As registered, unless a price line is committed before Task 3, answer correctness reads `not_measured (price_not_provided)` and the proposal is `keep_2000` by construction; the run then yields the latency, completion and cut readings only.
- N5, routes confirmed from source: the live runner request options reach the eval route through `run-smoke.mts --run-config` once N1 is closed; the D-18 judge route is `rag_eval.judge.run` on a run's traces (section 5). No fallback was needed.

## 11. Dispatcher decisions (session_01X342shLsAZx6PYph2vA7hc, 2026-12-14; owner may overturn)

1. "Latency within budget" is today's 2000 ms pre-generation p95. Kept as written.
2. 25 items accepted; the expected reading "no difference shown" leads to `keep_2000`.
3. Medical Preview site accepted; translate is not exercised, and condense only if `multi_turn` items exist.
4. Split: Tasks 1 and 2 now; Tasks 3 to 5 later, after the Vercel Git link of `rag-med` is reconnected.
5. The live-runner request-option route and the D-18 judge route were confirmed from source (N1, N5).
