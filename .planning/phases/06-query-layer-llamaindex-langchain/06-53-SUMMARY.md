---
phase: 06-query-layer-llamaindex-langchain
plan: 53
status: complete
requirements: [QRY-05, QRY-07, QRY-01, XLG-01]
base: 2a31f3ac6521c82205f7980b79f7777a7ec63229
branch: exec/06-53-k2000
---

# 06-53 SUMMARY (keep_2000)

The chat and embed query-layer numbers now come from `eval/reports/phase-06-live/query-timeout-decision.json`, with option `keep_2000`, selected by the owner. They are applied in the code, the contract defaults, `eval/config/query-params.json` and the Python mirror of the group cap. Voice, HyDE, the semantic cache, the gate stages and eval keep their numbers, and every switch stays off by default.

## Decision source

- The owner wrote "06-59 选 keep_2000" in the dispatcher session at about 2026-12-15T12:10Z (relay rule, ledger 8bfe75f0). It is recorded as `06-59 owner reading: keep_2000` in `06-59-SUMMARY.md`. The orchestrator (session_01Jf64a4whAqBZZohmEdvkMm) relayed it to this session on 2026-12-16. It was accepted under the relay rule because it causes repository writes only.
- `npx tsx eval/harness/query-timeout-rule.mts decide --proposal eval/reports/phase-06-live/query-timeout-proposal.json --option keep_2000 --selected-by owner --out eval/reports/phase-06-live/query-timeout-decision.json` exited 0. The proposal is unchanged (sha256 d249d0e8...). No number was written by hand.
- `eval/decisions/06-query-timeouts.md`: the status stays `decided_by_owner`. The "Owner choice:" line now names keep_2000 with that source and says it replaces the earlier one_step choice of 2026-12-14. The owner's signature line is left for the owner.
- The earlier one_step application stays untouched on `exec/06-53` @ a1569caa and `exec/06-56` @ 0891c606.

## Applied numbers

| Where | Base | keep_2000 |
|---|---|---|
| `QUERY_STANDARD.condense` / `.expand` / `.decompose` (chat, embed, media) | 600 / 700 / 800 | 1050 / 1050 / 1050 |
| `QUERY_LAYER_TRANSLATE` chat, embed, media | 600 | 1050 |
| `GROUP_DEADLINE_CAP_MS` (TS and Python) and `QueryParams.group_deadline_ms` | 900 | 1050 |
| `QUERY_BUDGET_MS` and `QueryBudgetMs` chat / embed | 1200 | 1200 (unchanged) |
| `KB_SHARES_TIMEOUT_CAP_MS` (new), `kbSharesTimeoutMs` (new) | translate timeout | min(translate timeout, 600); eval unchanged |

Unchanged: HyDE 900 ms, `semantic_cache` 150 ms, `query_gate` and `normalize_dates` 50 ms, `QUERY_VOICE` (condense 300 ms), the voice translate entry (250 ms), `query_budget_ms.voice` 300 ms, `QUERY_EVAL`, and `eval/config/latency-budgets.json` (plan 06-56). `RAG_STAGE_TIMEOUTS` is still the per-deployment override.

## Commits (exec/06-53-k2000)

- `186224c40`: the decision file rewritten to keep_2000 by the tool, and the record's "Owner choice:" line.
- `a228af9e8`, `fa72e15fe`, `1751dfe36`, `e20f82d71`, `a26f359df`: cherry-picks of the one_step work from `exec/06-53` (RED tests, `kbSharesTimeoutMs`, injected-delay proofs, decision-consistency test, contract and params wiring, Python mirror and the re-pinned tests). Their commit titles still say "A-12" without the option.
- `0d62cbf0b`: every applied number, the contract defaults, `query-params.json`, the Python group cap and the parity vectors moved to keep_2000.

## How query-params.json was written

`python -m rag_eval.config_files init` was **not** run. At the base, the committed file equalled `finalize_config(QueryParams())`. It was then written from `eval/` with `uv run --frozen python -c` calling `write_config_atomically(REPO_ROOT/'eval/config/query-params.json', finalize_config(QueryParams()))`. Against the base, only `group_deadline_ms` (900→1050) and `config_hash` change; the budgets stay 1200/1200/300 and `provenance.source` stays `defaults`.

## Proofs (fake LLM, fake timers, chat profile; every expected value derived from the constants or the decision file)

- **condense:** a call 1 ms under its 1050 ms limit is `ok`; 1 ms over is skipped with `timeout`. The original query is retrieved in both cases.
- **translate:** the same pair at its effective limit, min(1050, group 1050) = 1050 ms.
- **dub1 p95 (condense 2016 ms, translate 1579 ms):** both are above 1050 ms, so both are skipped with `timeout` and the request still completes on the original query. This is the expected keep_2000 behaviour: the test asserts `ok` exactly when the p95 is within the limit.
- **Language-share read:** at 700 ms it is abandoned at 600 ms; at 599 ms translate still runs.
- **Adjacency:** a transform timeout equal to the group deadline gives one record, skipped with `timeout`.
- **Empty route:** no call and no wait.
- **Concurrency:** a finished sibling keeps its result while the unfinished one is cut at the group deadline, and a request abort is still recorded `aborted`.
- **Decision check:** `timeout-decision.test.ts` compares the loaded timeouts, the cap, the budgets, `effectiveQueryParams` and the committed params file with the decision file.

06-53 proof: option=keep_2000; frameworks=pass; legacy=all_zero; legacy_ingest=all_zero; voice=all_zero

## Deviations (same as the one_step run)

1. **Python mirror (both-sides rule, AGENTS.md Phase 8).** `rag-sidecar/src/rag_sidecar/retrieval/transform/group.py` `GROUP_DEADLINE_CAP_MS` 900→1050.
   - The parity vectors in `tests/fixtures/python-parity/transform-rewrites.json` were re-recorded from TS with `UPDATE_PARITY_VECTORS=1`. Only the condense, expand and decompose budgets and the group deadline change.
   - The group is used only by the sidecar's eval app, so there is no capability-version bump.
2. **Tests outside the plan's list that pinned the old numbers or their arithmetic:**
   - `tests/rag/query/condense.test.ts` and `tests/rag/query/history-fallback.test.ts`: the delay is now derived from the chat condense limit.
   - `tests/rag/query/eval-deadline-profile.test.ts`: the eval-bypass cases now use 2500/3000, and the shipped cap is pinned at 1050.
   - `eval/tests/test_config_files.py`: net unchanged from the base, because the budget is back at 1200.
3. A full `npx vitest run` does not fit the 10-minute foreground limit here. The targeted set below was run instead; the merge train runs the full suite.

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors.
- vitest, targeted: 152 files, 3545 tests, all pass. This covers `tests/rag/query`, `tests/rag/v2` and every test file that imports or pins the changed modules.
- `rag-sidecar` pytest: query contracts, export, transform condense/group/rewrites, deadline-profile contract and retrieval wire tests, 285 passed.
- `eval` pytest: `test_committed_contract_files`, `test_config_files`, `test_latency_report` and `test_report_query`, 119 passed.
- `npm run gen:schemas` leaves no diff after the commit.
- `check-rag-boundary`, `check-config`, `check-zod-isolation`, `check-language-literals`, `check-settings-classification`, `gen-pipeline-doc --check` and `eval-env --check` all ok.
- `node --import tsx --test` defaults-equal-phase3 and defaults-equal-phase53: 36 pass.
- `rag_eval.compare frameworks --fixtures`: ALL ZERO.
- Legacy prechunked, legacy ingest and voice (`q62-voice-no-translate`) runs: `paired.all_zero == true` in all three.
- These have no diff against the base: baselines, the budgets file, the tool-written config files, UI, env, `voice-agent/` and `06-CONTEXT.md`.

## Deferred

- None.

## Operator / owner

- No action needed: $0 spent, no paid call, no deploy, no database.
- The record's owner signature line is left for the owner.
- Merge note: plans 05.3-60 and 05.4-01/02/04/16 also regenerate `contracts.generated.ts`; whichever lands second reruns `npm run gen:schemas`.
