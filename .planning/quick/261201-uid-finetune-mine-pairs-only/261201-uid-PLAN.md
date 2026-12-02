---
quick_id: 261201-uid
slug: finetune-mine-pairs-only
mode: quick
---

# Quick task 261201-uid: `mine --pairs-only`

Source: section 2 of `.planning/proposed/v6.0-domain-sites/phases/08.1-medical-site-tuning/08.1-15-P28-DRAFT.md`
(branch `gates/08.1-15-p28`, commit 505a9b8).

Files: `eval/src/rag_eval/finetune/miner.py`, `eval/tests/test_finetune_miner.py`. No other file.

## Task 1 (tests first)
Add tests to `test_finetune_miner.py`: fixture bundle with no vectors and an LLM fake that fails on any use;
exit 0, empty `train_ntuple.jsonl`, every train pair in `train_pairs.jsonl`, every dev pair in `dev.jsonl`, no test row,
manifest hashes, report fields (spec item 4), stdout line (item 6), expert negatives kept, byte-identical rerun,
an exit-6 report replaced, `build_kit` accepts with `ntuple=0`, each excluded option exits 2 and writes nothing.

## Task 2
`--pairs-only` in the parser, the exclusivity check in `main`, `run_mine_pairs_only` (loads with `_load_bundle`,
writes through `_write_outputs`), one docstring paragraph. Insert only at spots whose context is identical on
origin/main and origin/exec/08.1-15-v2, so the commit cherry-picks cleanly.

## Verify
`cd eval && uv run --frozen --extra finetune-data --with regex==2026.11.19 pytest -q tests/test_finetune_*.py` on main and on a
scratch worktree of exec/08.1-15-v2 with the commit picked.
