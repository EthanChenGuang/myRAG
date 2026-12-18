---
phase: 06-query-layer-llamaindex-langchain
plan: 56
status: complete
requirements: [QRY-05, QRY-07]
base: exec/06-53-k2000 @ 023c1ad5f1299c2ea7aef00ecb77d02865af4bf7
branch: exec/06-56-k2000
---

# 06-56 SUMMARY (keep_2000)

The report-only budgets file now holds the chat and embed query numbers of `apply.latency_budgets` in the keep_2000 decision file. The decision is `selected_by: owner`; its source, the 06-59 owner reading, is set out in `06-53-SUMMARY.md`. A test pins voice out of the query LLM in the shipped configuration. `AGENTS.md` names the decision record and the keep_2000 choice. The shipped paths show zero paired differences.

## Budgets file (`eval/config/latency-budgets.json`, hand-edited, values only)

| Key (chat and embed alike) | Base | keep_2000 |
|---|---|---|
| `stages.condense` / `translate` / `decompose` / `expand` | 600 / 600 / 800 / 700 | 1050 / 1050 / 1050 / 1050 |
| `groups.query` p50 / p95 | 600 / 1200 | 1100 / 1200 |
| `total_p95_ms` | 2000 | 2000 (unchanged; this option does not raise it) |
| `pre_generation.<profile>.p95_ms` | 2000 | 2000 (unchanged) |

Unchanged and checked against the base with jq: `stages.hyde` 900, `total_p50_ms` 1000, the `scope_gate` keys, `ttft`, `answer_checks`, `groundedness`, the whole `voice` profile and `pre_generation.voice`. Every p50 is at most its p95, and the file validates as `LatencyBudgets`.

## Commits (exec/06-56-k2000)

- `63cdbdcbb` and `651b8972a`: cherry-picks of the one_step Task 1 RED and GREEN commits from `exec/06-56`.
- `0d3c96692`: the budgets file and its readers moved to keep_2000.
  - Because the totals and the query p95 equal the base, `tests/rag/monitor-rules.test.ts`, `rag-sidecar/tests/test_answer_contracts.py` and `eval/tests/test_runtime_latency.py` are back to their base content.
- `0690b3c48`: cherry-pick of the voice pin `tests/rag/query/voice-no-llm-default.test.ts` and the `AGENTS.md` sentences.
- `1171a3d94`: `AGENTS.md` names `keep_2000` (the 06-59 reading, which replaced `one_step`) as the owner choice.

## Test edits against the base

- `tests/rag/query/timeout-decision.test.ts`: compares the budgets file with `apply.latency_budgets`, for chat, embed and voice.
- `eval/tests/test_latency_report.py`: `QUERY_CHAT_STAGES` is now 1050 for each of the four stages. The totals test is renamed, with values unchanged.
- `eval/tests/test_report_query.py`: the query budget is now (1100, 1200). Its fixture and the "over" case are as at the base.
- `rag-sidecar/tests/test_latency_contract.py`: the stage numbers are now 1050 and the query group (1100, 1200). The test is renamed `test_committed_config_has_the_a12_query_budgets`.
- `tests/rag/query/query-timeout-rule.test.ts`: reads the frozen pre-A-12 copy `tests/fixtures/query-timeout-rule/latency-budgets-pre-a12.json`, because the tool's `propose` refuses a moved file by design.

## Voice pin and docs

- `voice-no-llm-default.test.ts`, shipped configuration (voice profile, layer on, default `RAG_QUERY_VOICE_TRANSFORMS`, no history):
  - A follow-up question, a compound question, a short keyword query, a relative-date question and a foreign-language question each make zero query-model calls.
  - The voice numbers are unchanged: condense 300 ms, translate 250 ms, budget 300 ms; in the budgets file voice condense 300, query p95 300, total 800.
  - With history sent, condense is called, cut at 300 ms and the request completes. This shows the zero-call cases could fail.
- `AGENTS.md`, Phase 6:
  - The stage-order bullet names `eval/decisions/06-query-timeouts.md` and owner choice `keep_2000`.
  - A new "Voice query limits (A-12)" bullet states the voice position. `grep -c VOICE_SERVER_QUERY_REWRITE AGENTS.md` = 2.

06-56 proof: option=keep_2000; frameworks=pass; legacy=all_zero; legacy_ingest=all_zero; voice=all_zero

## Gates run

- `npx tsc --noEmit -p tsconfig.json`: 0 errors.
- vitest, Task 2 verify list: 351 passed, 5 skipped. Every other TS reader of the budgets file passes (364 in the combined Task 1 set).
- `eval` pytest, all 12 files that read the budgets file: 520 passed.
- `rag-sidecar` pytest, answer, latency, phase42 and phase52 contract tests: 206 passed.
- `node --test`: `ttft-gate` and `eval-sec-overlay` 28 pass; defaults-equal-phase3 and defaults-equal-phase53 36 pass.
- `check-config`, `check-settings-classification`, `check-rag-boundary`, `gen-pipeline-doc --check` and `eval-env --check` all ok.
- Frameworks comparison: ALL ZERO. Legacy prechunked, legacy ingest and voice runs: `paired.all_zero == true` in all three.
- These have no diff against the base: baselines, fixtures, UI, env, `voice-agent/`, `06-CONTEXT.md` and the tool-written config files.
- No commit of this plan touches `query-params.json`, `src/lib/rag/config.ts` or `deadline.ts`.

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

- None.

## Operator / owner

- Nothing. $0 spent, no paid call, no deploy, no database.
