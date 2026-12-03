---
quick_id: 261201-uid
status: complete
commit: 60fbc76d1900e24e8dd24fbfc4909e6509c99714
---

# 261201-uid: `mine --pairs-only`

Commit `60fbc76d` (2 files, +202): `eval/src/rag_eval/finetune/miner.py`, `eval/tests/test_finetune_miner.py`.
Implements section 2 of the 08.1-15 P28 draft. No contract change, no schema regeneration, `configs/` untouched.

- `--pairs-only`: `_load_bundle` (same hash checks), no vector, no encoder, no LLM, no judge price; pairs written as loaded
  through `_write_outputs`; report per spec item 4; stdout line per item 6; docstring paragraph.
- Refuses exit 2 `pairs_only_exclusive` next to --budget-usd, --skip-audit, --fixture, --round-trip-k, --model, --profile,
  --seed, --miner st, before the config is loaded (writes nothing).
- Tests first: 13 new tests red, then green.

## Verification
- origin/main + commit: `pytest -q tests/test_finetune_*.py` 354 passed, 7 skipped.
- origin/exec/08.1-15-v2 + cherry-pick (clean, `0e0c28f6` in a scratch worktree): 307 passed, 7 skipped.

## Choices where the spec is silent
- No bundle lock under `--pairs-only`: trunk's `bundle_lock` does not exist on exec/08.1-15-v2, and using it would break
  the clean pick. The new function is separate from `run_mine`.
- Refusal happens in `main` (CLI); `run_mine_pairs_only(run_dir, config=...)` is the function entry.
- The real bundle run (expected pairs=15588) was not run here: no private data in this session.
