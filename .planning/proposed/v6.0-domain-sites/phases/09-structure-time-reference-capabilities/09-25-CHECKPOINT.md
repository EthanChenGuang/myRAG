# 09-25 checkpoint: stop at G9A-1 (inputs)

Task 1 closed: `packages verified: orchestrator (citing plan 10-07 ...)`; the three pins are installed in scratch.

Task 2 stopped before any count and before the pattern files exist:

    plan 09-25 stopped: inputs (G9A-1: the registered `export` command cannot read the 10-07 manifest form ...)

## Cause

`checks/phase9_checks.py`, `manifest_entries()`, takes a file name from `name`, `path` or `file`. The 10-07 `MANIFEST.json` in `eval-artifacts/legal-eval/10-07/` is a JSON list of entries `{key, sha256, bytes, source[, parts]}` with `key` = `legal-eval/10-07/<dir>/<file>`. The helper finds no entry. Basenames also repeat across `exp2/`, `exp3/` and `preflight/` (for example `run-head.txt.gz`, `results.json.gz`), so a basename fallback alone is ambiguous.

The session checked every downloaded file against the entry with the same full key: all 13 are equal. That is not the registered command (V9-1: the plan never edits `checks/`).

## What answers the stop

A helper fix committed before the run (rule V9-1: "a defect in it is fixed by a new commit before the affected run"), by the orchestrator or a planning session, for example: in `manifest_entries`, also read `key`, and strip the leading `legal-eval/10-07/` (the text up to and including the plan directory), so entries are named `exp2/chunks.jsonl.gz` and so on. Add a self-test case and the commit to `GATE_AMENDMENTS` if that applies. Then merge or cherry-pick it onto `exec/09-25`.

Exact answer words: `plan 09-25 resumed after: inputs (<who>, <UTC time>)`, with the fix commit sha.

Alternatively, if the orchestrator rules that the session's full-key check is enough: say so explicitly. The Task 2 verify still runs `export --dir` and would fail without the fix.

## State

- Pushed: `measurements.md` (branch start, registration, packages verified, target check, downloads, cached vectors present, tenant hashes, `inputs` ok, export FAIL, stop line), `operations.md` (30 rows, 30 logged calls).
- Container only: scratch venv, all downloads under `eval/golden/private/legal/phase9/` (about 470 MB), the call log. A fresh container re-downloads them (free reads).
- Spend: $0.00. No pattern file, count or price file yet.
