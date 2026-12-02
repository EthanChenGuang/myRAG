---
quick_id: 261201-rmo
mode: quick
description: finetune denoise command (08.1-15 P27 section 3)
branch: quick/finetune-denoise
base: origin/main 8adae018
---

# Quick 261201-rmo: `python -m rag_eval.finetune denoise`

Source spec: section 3 of `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-15-P27-DRAFT.md`
(branch `gates/08.1-15-p27`, commit 9ffd10830).

## Task 1: tests first (red)
- files: `eval/tests/test_finetune_denoise.py`
- action: tests 1–11 of the spec with `FakeQueryLLM` and the fixture bundle of `test_finetune_miner.py`
  (`_write_bundle`, `_priced_config`; helpers identical on main and `exec/08.1-15-v2`).
- verify: `uv run --directory eval --frozen --extra finetune-data pytest -q tests/test_finetune_denoise.py` fails on import.

## Task 2: module and command (green)
- files: `eval/src/rag_eval/finetune/denoise.py`, one line in `eval/src/rag_eval/finetune/cli.py`,
  one line in `eval/tests/test_finetune_export.py` (its exact `COMMANDS` assertion).
- action: section 3 steps 1–11. Import only names identical on both trees: `miner._load_bundle`, `_stored_encoders`,
  `_restrict_to_stored`, `mine_vectors`, `_judge_batches`, `run_fn_audit`, `_write_outputs`, `MineRefused`,
  `JUDGE_*` constants; `budget.Budget(limit, price)` (no ledger), `cost_usd`, `estimate_tokens`, `prices_known`,
  `BudgetUnenforceable`; `concurrency.BudgetedCalls` (`budget_stopped` attribute); `filters.judge_cache_key`;
  `llm.JudgeItem`, `LLMCallFailed`, `LLMOutputInvalid`, `QueryLLM`, `Usage`. The audit's budget-stop class differs
  by name (`BudgetStop` / `_BudgetStop`) and is resolved from `miner` at import.
- verify: the new tests pass; the finetune subset passes on main and after a cherry-pick onto `exec/08.1-15-v2`.
