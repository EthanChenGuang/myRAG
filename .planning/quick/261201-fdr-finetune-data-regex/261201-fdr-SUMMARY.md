---
status: complete
---
# Quick 261201-fdr: finetune-data extra missing regex

- Cause: `rag_sidecar.ingest.lang` imports `regex`; `rag_eval.finetune.filters` and `mined` import it, but the `finetune-data` extra did not list it. CI uses `--all-extras`.
- Fix (0bb53bc4): `regex==2026.11.19` (the locked version) added to the extra in `eval/pyproject.toml`; `eval/uv.lock` changed only by the extra mapping and the requires-dist line; `uv lock --check` passes.
- Test: `eval/tests/test_finetune_data_extra.py` (static pin check plus a fresh `uv sync --locked --extra finetune-data` and import of both modules). Both tests failed before the fix.
- Run: targeted finetune pytest, 283 passed.
