---
status: resolved
trigger: "plan 11-05 (finance, 2026-12-05): three rag:backfill sample dry-run jobs on the sidecar ingest worker failed worker_error; ModuleNotFoundError docling_core"
created: 2026-12-05
updated: 2026-12-05
branch: fix/sidecar-dryrun-docling-core (from origin/main 8b4f26f3)
---

# Debug: sidecar dry run fails with docling_core missing

## Symptom
With `RAG_INGEST_WORKER=on`, the three sample dry-run jobs of `rag:backfill` failed with `worker_error`. A wrapped worker logged `ModuleNotFoundError: docling_core` (`process_job.py` → `ingest/tiered.py`). Source: `exec/11-05` @ f2504bcb, `11-05-CHECKPOINT.md`.

## Evidence
- `ingest/tiered.py:23` imports `docling_core` at module level. `merge.py`, `quality.py` and `parse/docling_adapter.py`, which tiered needs, also import `docling_core` and `tiktoken`. So tiered routing needs the extra `chunking` (or `docling`); it cannot run without it.
- `docling-core` is only in the extras `chunking` and `docling` (`pyproject.toml`). The default `runtime` target of `rag-sidecar/Dockerfile` installs `--extra hidden-text` only, and `uv sync --locked` with no extra has no `docling_core`.
- A dry run is only allowed under tiered routing (`dry_run_requires_tiered`), so on such an install every dry run, and every tiered ingest, reaches the import.
- `process_job` does not catch the import error. `worker.classify_ingest_error` maps it to `worker_error`, which is **retryable**, so the job is requeued until its attempts run out, and nothing names the cause.
- The fixed path already handles a missing parser: `converter.default_converter()` returns None without Docling and the job ends `no_parser_available`, which is permanent (`PERMANENT_PARSE_ERRORS`, worker `_PERMANENT`, tiered's permanent set).
- CI never saw it: `pr-smoke.yml` syncs the sidecar with `--extra chunking --extra preflight`.
- Repro on base in a no-extra venv: `tests/test_ingest_process_job.py::test_a_tiered_pdf_job_on_a_worker_without_storage_fails_at_once_and_calls_nothing` already fails with `ModuleNotFoundError: docling_core`.

## Root cause
Tiered routing has a hard dependency on the `chunking` extra, but the worker gives no typed answer when the extra is missing. The import error falls through to the generic, retryable `worker_error`. The packaging gap itself (the default `runtime` image cannot run tiered jobs or dry runs) is real, but it is a choice about image contents, not a code defect.

## Options considered
- Lazy import or guard inside tiered: does not help. Tiered parses and chunks with `docling_core`, so the dry run cannot work without it.
- Refuse to start the worker without the extra: too broad. Fixed routing (cloud parse through the app) and `translate` jobs run without `docling_core`.
- Add `--extra chunking` to the `runtime` target: changes the default image's contents and size. That belongs to owner decision 16 of plan 11-05, so it is not done here.
- **Chosen:** guard the import where tiered is dispatched. If the missing module is one of the `chunking` extra's packages (`docling_core`, `tiktoken`, `huggingface_hub`), fail the job `no_parser_available`, not retryable, and log one `[RAG Ingest]` line naming the needed extra (job id and module name only). Any other `ModuleNotFoundError` is re-raised as before.

## Fix
- `rag-sidecar/src/rag_sidecar/ingest/process_job.py`: the guard above, plus `_CHUNKING_EXTRA_MODULES`.
- `rag-sidecar/tests/test_ingest_process_job.py`: new test `test_a_tiered_job_on_a_sidecar_without_the_chunking_extra_fails_permanently_as_no_parser_available[ingest|dry_run]`. It blocks every `docling_core*` key in `sys.modules`, so it runs with or without the extra. Before the fix it failed with ModuleNotFoundError; after the fix it passes. The existing storage-check test exercises tiered itself, so it now skips without `docling_core` (`importorskip`).
- No change for images that have the extra: the import succeeds and `run_tiered` runs unchanged. No dependency or `uv.lock` change.

## Verification
- No extra (`uv sync --locked`): `tests/test_ingest_process_job.py`, `test_ingest_worker.py`, `test_process_job_translate.py`: 53 passed, 1 skipped.
- CI extras (`--extra chunking --extra preflight`): `test_ingest_process_job.py`, `test_ingest_tiered.py`, `test_ingest_worker.py`, `test_ingest_worker_env.py`, `test_process_job_translate.py`, plus the config-copy and image tests `test_image_config.py`, `test_dockerfile_railway.py`, `test_language_registry_equality.py`, `test_parse_routing_file.py`, `test_processing_profiles_file.py`: 210 passed. (A fresh container first needs `python3 scripts/ci/fill-tiktoken-cache.py`, which is a test-environment requirement and unrelated to this change.)
- No TypeScript was touched, so tsc was not run.

## Production / Railway
`rag-sidecar/railway.json` builds `Dockerfile.railway`, which is the `docling` stage (`--extra docling --extra hidden-text`; `docling` includes `docling-core[chunking-openai]`). The Railway service has `docling_core` and is **not affected**. Only installs without the extra are affected: the default `runtime` target (`docker build rag-sidecar`), a plain `uv sync --locked`, and the `hhem`, `bge-m3` and `langid` targets when the worker runs there.

## Open (owner)
Whether the default `runtime` image (or the plan 11-05 install line) should add `--extra chunking`. That is owner decision 16 of plan 11-05. With this fix, such a sidecar fails the job at once as `no_parser_available`, with a log line naming the extra, instead of retrying `worker_error`.
