---
status: resolved
trigger: "Plan 09-03 executor (exec/09-03 e668b32f): first full rag-sidecar pytest run had 38 failures incl. tests/test_ingest_escalation.py; that file passed alone and a second full run was green."
created: 2026-12-07
updated: 2026-12-07
mode: find_and_fix
bug_class: environment state leaked across runs through an unguarded fixture scope (not a flake)
---

## Root cause
- `rag-sidecar/tests/conftest.py` guarded tiktoken downloads with a **function-scoped** autouse fixture (`_no_tiktoken_download`). Pytest sets up higher-scoped fixtures first, so module- and session-scoped fixtures ran without the guard.
- `tests/test_ingest_fixture_recordings.py` has a module-scoped fixture `fresh` (`_recorder().build_all(...)`) that tokenizes with cl100k_base. With an empty `TIKTOKEN_CACHE_DIR` (fresh clone or worktree, `fill-tiktoken-cache.py` not run yet) and network access, that fixture **downloaded the encoding into the cache** in the middle of the run.
- Effect in one empty-cache run: every tiktoken test collected before that module fails with the guard error (alphabetically: `test_docling_adapter.py` 26 + `test_ingest_escalation.py` 12 = **38**); every later test passes because the cache is now filled. Any later run (single file or full) passes. That is exactly the reported symptom.

## Evidence
- Main 789f50a2, filled cache: 4798 passed, 17 skipped. Orders tried with a local ordering plugin (pytest-randomly is not installed): default, reverse, module shuffle seed 1 and seed 2 (three run concurrently): all green. Order alone does not cause it.
- Empty `TIKTOKEN_CACHE_DIR`: `38 failed` = 26 `test_docling_adapter.py` + 12 `test_ingest_escalation.py`; afterwards the "empty" dir held `9b5ad71b…` (cl100k_base). A per-test watcher plugin showed the dir still empty after collection and filled right after `tests/test_ingest_fixture_recordings.py::test_the_recorder_owns_every_committed_recording_and_the_manifest` (first user of the module fixture `fresh`).
- No subprocess-spawning test fills the cache (each of the 12 checked alone with a fresh dir: 0 files).

## Fix
- `tests/conftest.py`: the guard is now a **session-scoped** autouse fixture (`pytest.MonkeyPatch.context()`), active before any module- or session-scoped fixture. Same error text.
- Regression check `tests/test_tiktoken_offline.py::test_a_module_scoped_fixture_cannot_download_an_encoding_either`: a module-scoped fixture tries to read the cl100k URL and must get the guard's RuntimeError. Fails on the old conftest (1 failed), passes on the new one.
- No test skipped or quarantined; no product code changed.

## Gates (after the fix)
- Full suite, filled cache (`uv run --locked --extra chunking --extra preflight --extra hidden-text pytest -q`, the pr-smoke command): 4799 passed, 17 skipped.
- Full suite, empty cache: every tiktoken-dependent test fails deterministically with "Fill it once with: python3 scripts/ci/fill-tiktoken-cache.py" (111 failed/errors, among them one `pool_crashed` outcome from the same error in a pool worker), and the cache dir stays empty, so a rerun no longer turns green by accident. Executors must run `python3 scripts/ci/fill-tiktoken-cache.py` before the sidecar suite (as pr-smoke does).
