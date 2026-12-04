---
quick_id: 261204-dl1
slug: jobrunner-owner-required
source: .planning/quick/261203-dsp-docling-sidecar-prod/REVIEW.md, finding L1
branch: exec/quick-dsp-l1-owner
base: dc4947cf (main, contains exec/261203-dsp-01 and its review)
status: complete
---

# Quick 261204-dl1: JobRunner `owner` is required (REVIEW L1)

## What changed
- `rag-sidecar/src/rag_sidecar/parse/jobs.py`: `owner` has no default any more on
  `JobRunner.reserve`, `submit`, `state`, `delete` and `artifact` (keyword-only, required),
  nor on the `JobSlot` and `_Job` records. A call that omits it raises `TypeError`, so a future
  HTTP route cannot silently act as the in-process identity. `LOCAL_OWNER` stays as the
  constant for in-process callers.
- Callers: `src/rag_sidecar/main.py` already passed the caller digest to every method (unchanged).
  The in-process callers in `tests/test_parse_jobs.py` now pass `owner=LOCAL_OWNER` explicitly.
  No TypeScript caller exists (the app reaches the runner only over HTTP).

## Commits
- `04e32c88` test RED: signature checks (keyword-only, no default) for the five methods,
  dataclass field checks for `JobSlot`/`_Job`, and a call without `owner` must raise `TypeError`.
  8 failed on assertions (`b'local' is not empty`, `DID NOT RAISE TypeError`).
- `3d85a6c2` fix GREEN: defaults removed, test callers pass `LOCAL_OWNER`.

## Behaviour
No runtime change for HTTP routes: they already passed the owner from `_caller_owner`
(401 on submit, 404 on job routes when it is `None`).

## Gates run
- `uv sync --locked --extra chunking --extra preflight` (rag-sidecar), no lock change.
- `pytest -q tests/test_parse_jobs.py`: 75 passed.
- `pytest -q` on every test file importing `rag_sidecar.main` or `parse.jobs` (19 files): 438 passed, 4 skipped
  (the 5 `test_preflight_route.py` failures seen before syncing the `preflight` extra were
  `No module named 'docling_core'`; with the extra synced the file passes, 81 passed with test_parse_jobs).
- No TypeScript touched, so no tsc/vitest gate applies.

## Deviations
- The review said the in-process tests already passed `owner=LOCAL_OWNER`; they did not, so 45 test
  call sites were updated.
- Also removed the default from the `JobSlot`/`_Job` dataclass fields (same risk, same fix).

## Deferred
- REVIEW L2 (`/ready` discloses two configuration states) and L3 (Railway `PORT`) are untouched.
