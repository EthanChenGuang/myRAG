---
phase: 06-query-layer-llamaindex-langchain
plan: 56
status: complete
requirements: [QRY-05, QRY-07]
base: exec/06-53 @ a1569caaa67433ee9a3ca95098e384ba14823c8c
---

# 06-56 SUMMARY

The report-only budgets file now holds the chat and embed query numbers of `apply.latency_budgets` in `eval/reports/phase-06-live/query-timeout-decision.json` (`decided_by_owner`, option `one_step`). A test pins voice out of the query LLM in the shipped configuration. `AGENTS.md` names the decision record. The shipped paths show zero paired differences.

## Budgets file (`eval/config/latency-budgets.json`, hand-edited, values only)

| Key (chat and embed alike) | Before | After |
|---|---|---|
| `stages.condense` / `translate` / `decompose` / `expand` | 600 / 600 / 800 / 700 | 2050 / 1600 / 1800 / 1800 |
| `groups.query` p50 / p95 | 600 / 1200 | 1100 / 2400 |
| `total_p95_ms` | 2000 | 3200 (the option raises it) |
| `pre_generation.<profile>.p95_ms` | 2000 | 3200 (the option raises it) |

Unchanged and checked against the merge base with jq: `stages.hyde` 900, `total_p50_ms` 1000 (still at most its p95), the `scope_gate` keys, `ttft`, `answer_checks`, `groundedness`, the whole `voice` profile and `pre_generation.voice`. Every p50 is at most its p95, and the file validates as `LatencyBudgets`.

## Commits

- Task 1 RED `14291054d`: the budgets-file comparison in `tests/rag/query/timeout-decision.test.ts` (chat, embed and voice), plus `eval/tests/test_latency_report.py` and `eval/tests/test_report_query.py`.
- Task 1 GREEN `835718e5d`: the budgets file and the readers that pinned the old numbers (see Deviations).
- Task 2 `26f359ad6`: new `tests/rag/query/voice-no-llm-default.test.ts` and the `AGENTS.md` sentences.

## Voice pin (`tests/rag/query/voice-no-llm-default.test.ts`)

- Shipped configuration: voice profile, layer on, default `RAG_QUERY_VOICE_TRANSFORMS`, no history, and a tenant whose documents are all in another language. A follow-up question, a compound question, a short keyword query, a relative-date question and a foreign-language question each leave the fake LLM's `calls` empty, and the request completes on the original query.
- Voice numbers: condense 300 ms, translate under the layer 250 ms, `query_budget_ms.voice` 300 ms. In the budgets file: voice `stages.condense` 300, `groups.query.p95_ms` 300, `total_p95_ms` 800.
- With history sent: condense is called (calls list not empty, which shows the first group can fail), cut at 300 ms and recorded skipped with `timeout`, and the request completes on the original query.

## AGENTS.md

- Phase 6 stage-order bullet: the "report-only until live measurements ratify them" clause is replaced. The new sentence says the chat and embed transform timeouts, the group cap, the query budget and the budget-file numbers come from `eval/decisions/06-query-timeouts.md`, that HyDE stays 900 ms, and that `RAG_STAGE_TIMEOUTS` remains the per-deployment override.
- A new bullet after the Voice bullet, "Voice query limits (A-12)": the voice limits were not raised; the voice profile makes no query-LLM call while `VOICE_SERVER_QUERY_REWRITE` is `false`; with it `true`, the 300 ms condense limit is below every measured call of the default model, so the server-side rewrite is not recommended with that model. It is its own line so that `grep -c VOICE_SERVER_QUERY_REWRITE AGENTS.md` counts 2.
- The lines plan 06-48 added are untouched. The general line 71 ("report-only until live measurements ratify them") covers all latency budgets, not only the query layer, so it is left as it is. A grep for the old numbers over `README_RAG_PIPELINE.md` and `docs/` found no query-layer hit.

06-56 proof: option=one_step; frameworks=pass; legacy=all_zero; legacy_ingest=all_zero; voice=all_zero

## Deviations

1. **Readers of the budgets file outside the plan's list that pinned the old chat numbers**, re-pinned to the decision:
   - `tests/rag/monitor-rules.test.ts`: the `latency_p95` band now has `budget: 3200`. This is the one case in it that pinned an old number. `tests/rag/query-additions-config.test.ts` needed no edit.
   - `rag-sidecar/tests/test_latency_contract.py`: total 3200; query group 1100/2400 and the A-12 stage numbers; the test is renamed `test_committed_config_has_the_a12_query_budgets`.
   - `rag-sidecar/tests/test_answer_contracts.py`: chat total 3200.
   - `eval/tests/test_runtime_latency.py`: retrieval total budget 3200.
2. **`eval/tests/test_report_query.py` fixture latency.** The fixture's slow trace had expand 700 ms, measured at 1201 ms against the old 1200 ms budget. To keep the "over" case meaningful against the new 2400 ms budget, expand is now 1900 ms (2401 ms total). It is an inline test fixture, not a golden item.
3. **The 06-51 rule tool's tests** (`tests/rag/query/query-timeout-rule.test.ts`) read the live budgets file. By design, `propose` refuses a moved file (`budgets_moved`), so after the apply nine cases failed. They now read a frozen copy of the budgets file as it stood at the base (`tests/fixtures/query-timeout-rule/latency-budgets-pre-a12.json`, byte-equal to `2a31f3ac6:eval/config/latency-budgets.json`). The tool itself is unchanged.
4. Behaviour note, not a code change: `src/lib/rag/monitor/daily.ts` reads `total_p95_ms` for the `latency_p95` monitor rule. With `RAG_MONITOR=true`, the chat and embed alert budget is now 3200 ms instead of 2000 ms. `RAG_MONITOR` is off by default.

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- vitest: Task 2 verify list, 10 files, 351 passed, 5 skipped. Every other TS reader of the budgets file (`check-route`, `prompt-budget-routes`, `ttft-overhead`, `query-timeout-rule`, `query-additions-config`) passes.
- `node --import tsx --test`: defaults-equal-phase3 and phase53, 36 pass; `ttft-gate`, 8 pass; `tests/rag-db/eval-sec-overlay.test.mts`, 20 pass.
- `eval` pytest: `test_latency_report.py`, `test_report_query.py` and `test_committed_contract_files.py` 96 passed. The 12 eval files that read the budgets file: 517 passed before the fix and 3 failed (since fixed); `test_runtime_latency.py` and its group 129 passed.
- `rag-sidecar` pytest: answer, latency, phase42 and phase52 contract tests 206 passed.
- `gen-pipeline-doc --check`, `check-config`, `check-settings-classification`, `check-rag-boundary`, `check-language-literals` and `eval-env --check` all ok.
- `rag_eval.compare frameworks --fixtures --out eval/out/06-56-frameworks`: exit 0, ALL ZERO.
- Legacy prechunked, legacy ingest and voice (`q62-voice-no-translate`) runs: `paired.all_zero == true` in all three. The voice run's exit code is not read (plan 06.2-30).
- These have no diff against the base: `eval/baselines`, `eval/fixtures`, UI, env, `voice-agent/`, `06-CONTEXT.md` and the tool-written config files. No commit of this plan touches `eval/config/query-params.json`, `src/lib/rag/config.ts` or `src/lib/rag/query/deadline.ts`.

## Follow-on (A-15, named only; not planned here)

The pre-registered flip test, to be planned by its own `/gsd-plan-phase 06 --gaps` run under the next free plan number (06-57 and 06-58 are taken: the review fix of CR-01 and the resolver fix of A-20):
- **What it compares:** two candidates against the layer-off configuration on the same items. PROD candidate: condense, translate and date normalization. Medical candidate: condense only. The sites share one codebase, so each candidate is a set of env settings (`RAG_QUERY_LAYER` and the per-transform switches), never a code path.
- **What must be closed first:**
  - A-12: plans 06-53 and 06-56 finished on a decision of `decided_by_rule` or `decided_by_owner`. This SUMMARY and 06-53's close it.
  - A-20: plan 06-58 finished (owner decision 2026-12-02: the query-language resolver reads a Chinese question written without spaces around a digit as Chinese). Both candidates run condense, and the PROD candidate runs translate. Both take the language their prompt names, and translate takes its source language, from the resolved `gate.lang`; before plan 06-58 such a question got the fallback language. The flip test's registration is made on a tree that holds plan 06-58 and names its SUMMARY line `06-58 result:`.
  - A-13 (plan 06-50 with `decompose: eligible_for_flip_test`) is needed only for a candidate that includes decompose or expand; neither candidate does. Voice is in neither candidate.
- **Known before it is planned** (plan 06-58, planning-time recount on the fixtures under the eval pins): 8 of the 154 `zh` items and 38 of the 200 `it` items still resolve to the primary language without a hint. This comes from the mixed-script rule and the confidence threshold of Phase 6.2 D-17, which no owner decision has changed. The flip test states how its runs supply or pin the UI and previous-turn hints.
- **What it needs:**
  - its own plan, and its own pre-registration committed and pushed before any run;
  - an owner start phrase for every paid run (`--live-query-llm` for the in-process arm);
  - the ship check (`python -m rag_eval.ship_check`) on the real population before any default or site setting changes;
  - an owner checkpoint for any site setting;
  - no release gate and no nightly run.
- **06-46 evidence it starts from** (source: `06-46-SUMMARY.md` on `exec/06-46` @ d6d7c467): the PROD candidate had 0 protected-token losses and a query group p95 of about 1.0 to 1.1 s with no timeouts applied. The medical candidate calls the model only on follow-up turns (23 of 571 fixture items).

## Deferred

- None found.

## Operator / owner

- Nothing. $0 spent, no paid call, no deploy, no database.
