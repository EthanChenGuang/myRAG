# Quick 261216-t2b: train 102b price-table invariant test

- Failure: CI job `python` on PR #254, `eval/tests/test_release_costs.py::test_the_committed_price_table_loads_and_copies_only_in_repo_prices`: `generation:anthropic/claude-sonnet-4.5:input ... must stay null`.
- Cause: plan 06-59 (amendment 2, registered in its PLAN) added six generation and judge price lines to `config/rag/price-table.json`, each with a dated public source (OpenRouter public model list, read 2026-12-14). The test allowed non-null prices only for embedding and parse entries.
- Fix: the test now accepts a non-null price for another kind only when its entry records an https source and a `read YYYY-MM-DD` date; every other entry must stay null. New test `test_a_price_without_a_recorded_public_source_must_stay_null` pins the rule. No price or table text changed (the table sha cited by decision records is unchanged).
- Gate: `uv run --directory eval python -m pytest -q tests/test_release_costs.py tests/test_regression.py` 43 passed.

## Follow-up fixes (same train, all from plan 06-59's new `RAG_QUERY_LLM_PROVIDER_ORDER`)

- `ts-vitest (1/3)`, `tests/eval-env-pin.test.ts`: `eval/config/rag-eval-env.json` lacked the new variable; regenerated with `npx tsx eval/harness/eval-env.mts --write` (adds `"RAG_QUERY_LLM_PROVIDER_ORDER": ""`).
- `ts-tsx (3/3)`, `tests/rag-e2e/defaults-equal-phase54.test.mts` and `defaults-equal-phase9.test.mts`: the variable is registered in each file's `LATER_PIN_ADDITIONS` at its default `''` (plan 06-59), the mechanism the files use for every later pin; no assertion loosened.
- `ts-vitest (3/3)`, `tests/rag/env-template-groups.test.ts`: the `scripts/init-env.js` comment above the variable is now exactly its manifest label `# Query model provider order`; the explanation stays in `scripts/rag/env-manifest.json` (`description`) and the Config UI placeholder.
- Gates: vitest on `tests/eval-env-pin.test.ts`, `tests/rag/env-template-groups.test.ts` and every test file reading `init-env` (434 passed); `eval-env.mts --check`; `node scripts/check-config.mjs`; `tsc --noEmit` 0 errors; Phase 9 pin subtest passes locally (the Phase 5.4 subtest needs the reference commit, absent from this shallow clone; CI runs it).
