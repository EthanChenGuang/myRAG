# Quick 261216-t2b: train 102b price-table invariant test

- Failure: CI job `python` on PR #254, `eval/tests/test_release_costs.py::test_the_committed_price_table_loads_and_copies_only_in_repo_prices`: `generation:anthropic/claude-sonnet-4.5:input ... must stay null`.
- Cause: plan 06-59 (amendment 2, registered in its PLAN) added six generation and judge price lines to `config/rag/price-table.json`, each with a dated public source (OpenRouter public model list, read 2026-12-14). The test allowed non-null prices only for embedding and parse entries.
- Fix: the test now accepts a non-null price for another kind only when its entry records an https source and a `read YYYY-MM-DD` date; every other entry must stay null. New test `test_a_price_without_a_recorded_public_source_must_stay_null` pins the rule. No price or table text changed (the table sha cited by decision records is unchanged).
- Gate: `uv run --directory eval python -m pytest -q tests/test_release_costs.py tests/test_regression.py` 43 passed.
