---
phase: 06-query-layer-llamaindex-langchain
plan: 53
status: complete
requirements: [QRY-05, QRY-07, QRY-01, XLG-01]
base: 2a31f3ac6521c82205f7980b79f7777a7ec63229
---

# 06-53 SUMMARY

The chat and embed query-layer numbers now come from `eval/reports/phase-06-live/query-timeout-decision.json` (status `decided_by_owner`, option `one_step`, plan 06-55). They are applied in the code, in the contract defaults, in `eval/config/query-params.json` and in the Python mirror of the group cap. Voice, HyDE, the semantic cache, the gate stages and eval keep their numbers. Every switch stays off by default.

## Applied numbers (all from `apply` in the decision file)

| Where | Before | After |
|---|---|---|
| `QUERY_STANDARD.condense` / `.expand` / `.decompose` (chat, embed, media) | 600 / 700 / 800 | 2250 / 2000 / 1950 |
| `QUERY_LAYER_TRANSLATE` chat, embed, media | 600 | 1750 |
| `GROUP_DEADLINE_CAP_MS` (TS) and `QueryParams.group_deadline_ms` | 900 | 2000 |
| `QUERY_BUDGET_MS` and `QueryBudgetMs` chat / embed | 1200 / 1200 | 2400 / 2400 |
| `KB_SHARES_TIMEOUT_CAP_MS` (new), `kbSharesTimeoutMs` (new) | translate timeout | min(translate timeout, 600); eval unchanged |

Unchanged: HyDE 900, `semantic_cache` 150, `query_gate` and `normalize_dates` 50, `QUERY_VOICE` (condense 300), the voice translate entry (250), `query_budget_ms.voice` 300, `QUERY_EVAL`, `eval/config/latency-budgets.json` (plan 06-56) and `RAG_STAGE_TIMEOUTS` (still the per-deployment override).

## Commits

- Task 1 RED `0820450eb`: `tests/rag/config.test.ts`, `tests/rag/query/deadline.test.ts`, `tests/rag/query/delays.test.ts`, new `tests/rag/query/timeout-decision.test.ts`.
- Task 1 GREEN `e0e14110a`: `src/lib/rag/config.ts`, `src/lib/rag/query/deadline.ts` (`KB_SHARES_TIMEOUT_CAP_MS`, `kbSharesTimeoutMs`), `src/lib/rag/query/run-layer.ts` (the language-share read now uses `kbSharesTimeoutMs(profile, translateSpec.timeoutMs)`).
- Task 2 RED `3f6871fea`: deadline, query-params and decision tests, and the two sidecar contract tests.
- Task 2 GREEN `aa7b7372d`: `deadline.ts` constants, `rag-sidecar/src/rag_sidecar/contracts/query.py` defaults, regenerated `rag-sidecar/schemas/QueryParams.schema.json`, `src/lib/rag-eval/contracts.generated.ts` and `tests/fixtures/contracts/samples.json` (all from `npm run gen:schemas`), `eval/config/query-params.json`, and the group-deadline arithmetic in `delays.test.ts`.
- Deviation fix `91223aaf3`: Python mirror cap, re-recorded parity vectors and five tests outside the plan's list (see Deviations).

## How query-params.json was written

`python -m rag_eval.config_files init` was **not** run. Before any default changed, `write_config_atomically(<tmp>, finalize_config(QueryParams()))` reproduced the committed file byte for byte, so the file was at its defaults (no `query_params_not_at_defaults` blocker). After the contract change, the file was written from `eval/` with `uv run --frozen python -c` calling `write_config_atomically(REPO_ROOT/'eval/config/query-params.json', finalize_config(QueryParams()))`. The diff changes only `group_deadline_ms`, `query_budget_ms.chat`, `query_budget_ms.embed` and `config_hash`; `provenance.source` stays `defaults` and voice stays 300.

## Proofs added (fake LLM, fake timers, chat profile)

- condense delayed to its limit minus 1 ms is `ok`; plus 1 ms is skipped with `timeout`; the original is retrieved in both cases.
- translate (through `runQueryStages` with delayed language shares and a delayed fake translate): limit minus 1 ms is `ok`; plus 1 ms is skipped with `timeout`, and the plan records `translate: timeout` with only the original variant.
- At the dub1 p95 (condense 2016 ms, translate 1579 ms), the call is `ok` exactly when that p95 is within the effective limit. Both are `ok` under the applied numbers.
- A language-share read of 700 ms is abandoned at 600 ms (no translate call, plan `translate: error`, the request completes). At 599 ms, translate still runs.
- Adjacency: an expand timeout equal to the group deadline (set through `RAG_STAGE_TIMEOUTS`) gives one record, skipped with `timeout`.
- Empty route: a query that the gate routes to no LLM transform makes no call, and the layer span is 0.
- Concurrency: a finished expand keeps `ok` while decompose is cut at min(own limit, cap, budget minus elapsed). The existing request-abort case still records `aborted`.
- `timeout-decision.test.ts` compares the loaded timeouts (chat, embed, media), HyDE, the cache, the language-share cap, the group cap, the budgets, `effectiveQueryParams` and the committed params file with the decision file.

06-53 proof: option=one_step; frameworks=pass; legacy=all_zero; legacy_ingest=all_zero; voice=all_zero

## Deviations

1. **Python mirror of the group cap (both-sides rule, AGENTS.md Phase 8).** `rag-sidecar/src/rag_sidecar/retrieval/transform/group.py` held its own `GROUP_DEADLINE_CAP_MS = 900`, which was not in the plan's file list. It is now 2000. The shared parity vectors `tests/fixtures/python-parity/transform-rewrites.json` were re-recorded from TS with `UPDATE_PARITY_VECTORS=1`. Only the budget numbers changed (condense, expand, decompose, query budget, group deadline), plus one order swap in the slow-group case: HyDE's own 900 ms now ends before the 2000 ms group deadline. The Python transform group is used only by the sidecar's eval app (`eval_app.py`), not by `/v1/retrieve`, so the capability version was not bumped. Sidecar transform, parity and wire tests: 325 + 53 passed.
2. **Tests outside the plan's list that pinned the old numbers:**
   - `tests/rag/query/condense.test.ts` and `tests/rag/query/history-fallback.test.ts`: the condense delay is now derived from `PROFILE_STAGE_DEFAULTS.chat.condense`.
   - `tests/rag/query/eval-deadline-profile.test.ts` (plan 06-59): the eval-bypass cases use 2500/3000, above the new cap. The shipped-cap pin is now 2000, and the chat-ignores-override translate case uses an override of 1200.
   - `eval/tests/test_config_files.py`: the init payload's budget is now 2400.
3. `tests/eval-route-query-layer.test.ts` needed no edit: it pins only request overrides, not defaults. It passes unedited.
4. A full `npx vitest run` exceeded the 10-minute foreground limit and was stopped, so it gives no result. Instead, 152 files were run: everything under `tests/rag/query` and `tests/rag/v2`, plus every test file that imports or pins the changed modules. Before the fix in item 2 they gave 4 failed files; after it, all pass. The merge train runs the full suite.

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors (after each task).
- vitest, targeted set: 152 files, 3545 tests, all pass after the deviation fix. The Task 1, 2 and 3 verify lists all pass (Task 3 list: 9 files, 340 passed, 5 skipped).
- `rag-sidecar` pytest: `test_query_contracts.py`, `test_query_additions_contracts.py`, `test_query_contract_export.py` 84 passed; transform, parity, deadline and contract files 325 passed; `test_retrieval_wire.py` 53 passed.
- `eval` pytest: `test_committed_contract_files.py` 67 passed; `test_latency_report.py`, `test_report_query.py` and `test_committed_contract_files.py` 96 passed (the two report tests unedited); `test_config_files.py` 23 passed.
- `npm run gen:schemas` leaves no diff after the commit. `check-zod-isolation`, `check-rag-boundary`, `check-config` (317), `check-language-literals`, `check-settings-classification`, `gen-pipeline-doc --check` and `eval-env --check` all ok.
- `node --import tsx --test` defaults-equal-phase3 and defaults-equal-phase53: 36 pass, 0 fail.
- `rag_eval.compare frameworks --fixtures --out eval/out/06-53-frameworks`: exit 0, ALL ZERO.
- Legacy prechunked, legacy ingest and voice (`q62-voice-no-translate`) runs: `paired.all_zero == true` in all three. The voice run's absolute-ceiling lines are pre-existing (plan 06.2-30) and its exit code is not read.
- These have no diff against the base: the tool-written config files, `eval/baselines`, `eval/config/latency-budgets.json`, UI, env, `voice-agent/` and `06-CONTEXT.md`.

## Deferred

- None found.

## Operator / owner

- Nothing. $0 spent, no paid call, no deploy, no database. Merge note: plans that also regenerate `contracts.generated.ts` (05.3-60, 05.4-01/02/04/16) need `npm run gen:schemas` again if they land after this one.
