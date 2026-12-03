---
quick_id: 261201-rmo
status: complete
branch: quick/finetune-denoise
fix_commit: d7cdaacda0602dcee1f055824e0d522c676f0137
pick_check: 4093cabc0d087b032cf6d2f7872e085581c8fd2f (scratch cherry-pick onto origin/exec/08.1-15-v2 89af6361, not pushed)
---

# Quick 261201-rmo: finetune `denoise` command

Implements section 3 of 08.1-15-P27-DRAFT (commit 9ffd10830): `python -m rag_eval.finetune denoise`.

## Files (commit d7cdaacd)
- new `eval/src/rag_eval/finetune/denoise.py`
- new `eval/tests/test_finetune_denoise.py` (18 tests, fake judge, fixture bundle from `test_finetune_miner.py`)
- `eval/src/rag_eval/finetune/cli.py`: one line, `"denoise": "rag_eval.finetune.denoise:main"`
- `eval/tests/test_finetune_export.py`: one line (see deviations)

## Tests
- Red first: the new test file failed on import before the module existed.
- main (8adae018 + fix): `uv run --directory eval --frozen --extra finetune-data --with regex==2026.11.19 pytest -q tests/test_finetune_*.py` → 341 passed, 7 skipped.
- exec/08.1-15-v2 + pick: denoise tests 18 passed; finetune subset `tests/test_finetune_*.py` → 294 passed, 7 skipped.
- ruff/mypy: CI runs neither for eval (`pr-smoke.yml` runs `pytest -q` only); not run.

## Deviations and choices where the spec is silent
1. `eval/tests/test_finetune_export.py` gets one line: `test_cli_table_names_every_d03_python_command` asserts the
   exact `COMMANDS` dict, so the existing fine-tune tests (spec test 11) cannot pass without it. The region is identical
   on both trees; the pick applies cleanly.
2. The audit's budget-stop exception is `BudgetStop` on main and `_BudgetStop` on the branch. The module resolves it
   from `miner` at import time (`getattr`), so it imports no name that exists on only one side. An audit stopped by its
   budget exits 5, cache kept, nothing else written (spec silent; the reserve makes it unlikely).
3. No bundle lock and no spend ledger: `bundle_lock` and `SpendLedger` exist on main only. `Budget(limit, price)` is
   used without a ledger, so `--budget-usd` caps this run only; a re-run lowers it by hand (stop rule 3 of P27).
4. `--dry-run` does not need `--budget-usd` (it makes no call), but still needs the judge prices for the estimate.
5. `--budget-usd` below `--audit-reserve-usd` is refused: `budget_below_reserve`, exit 2.
6. Mining uses `config.mining` with `round_trip_k` forced to None ("no round trip"); `MiningReport.round_trip_miss` 0.
7. Counts: `judged` = items answered by a call in this run, `cached` = items answered from the cache; `answerable`
   and `low_confidence` count every verdict used (cached or fresh); `invalid_items` = items whose batch was invalid
   again on the second attempt; `negatives_after` = mined negatives left; `spent_usd` = judge plus audit spend.
8. A second run writes byte-identical pair files and `mining-report.json`; `denoise-report.json` and the manifest
   differ in `judged`, `cached` and `spent_usd` by design.
9. Exit 7: `fn_audit` is recorded as `FnAudit(sampled=0, answerable=0, passed=False, skipped=True)` and the last line
   reads `fn_audit=not_made sampled=0 answerable=0 upper_95=n/a max=…`.
10. The cache entry is `{answerable, confidence}` only (the key, file name, carries query hash, content hash, prompt
    version and model).
11. Executed inline by the orchestrating session (planner and executor not spawned) to save time on the 2026-12-02
    deadline; plan, atomic code commit, summary and STATE row as the quick workflow requires.
