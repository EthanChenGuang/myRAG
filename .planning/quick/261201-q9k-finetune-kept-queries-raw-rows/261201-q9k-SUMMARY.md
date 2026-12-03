---
quick_id: 261201-q9k
status: complete
commit: a3575323
---

# Summary

- Fix commit `a3575323` on `quick/finetune-kept-queries-raw` (from origin/main a942f0c4).
- Red first: the new tests failed with the reported `rows_invalid: queries.kept.jsonl:1 anchor`.
- vitest tests/rag/finetune: 3 files, 45 passed. tsc (next typegen + tsc --noEmit): 0 errors.
- gen:schemas: no diff after the commit (also no diff after cherry-picking onto exec/08.1-15-v2).
- eval finetune pytest (finetune-data extra, `-m "not finetune_train"`): 323 passed, 7 deselected, including the cross-language read.
- rag-sidecar contract/finetune/sample tests: 1528 passed (6 collection errors from missing optional deps, same on main).
- Cherry-pick onto origin/exec/08.1-15-v2: clean; its RawSyntheticQuery and `_row_id` are identical to main's. No eval Python source touched.
