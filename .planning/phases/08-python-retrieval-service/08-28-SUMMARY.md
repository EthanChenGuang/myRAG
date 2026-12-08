---
phase: 08-python-retrieval-service
plan: 28
subsystem: python-retrieval-service
tags: [pyr-05, d-26, d-06, retrieval-log, latency]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-25 python_runtime marker vocabulary (ok / skipped <reason> / disabled runtime_unsupported:<code>); 08-27 stage-4 gate passed"
provides:
  - "python -m rag_eval.runtime_latency (--rows, --budgets, --profile, --out, --since, --until, --marker-scheme)"
  - "Retrieval log derived keys python_runtime_fallback_<reason> / python_runtime_unsupported (no migration)"
  - "Answer to assumption A12 (the log row stores no per-stage status)"
affects: [08-30]

actuals:
  tokens: 33000
  tasks: 2
  commits: 4

key-files:
  created:
    - eval/src/rag_eval/runtime_latency.py
    - eval/tests/test_runtime_latency.py
    - eval/tests/fixtures/runtime-latency-rows.jsonl
    - tests/rag/feedback-loop/python-runtime-log-key.test.ts
  modified:
    - src/lib/rag/feedback-loop/retrieval-log.ts
    - src/lib/rag/trace/finish.ts
    - .planning/phases/08-python-retrieval-service/08-28-PLAN.md

key-decisions:
  - "A12: rag_retrieval_log stores stage_latency (name -> ms) and the overall status only; no per-stage status or detail. The python_runtime key cannot tell served from fallback."
  - "Discriminator (dispatcher, 2026-12-08): the log writer adds python_runtime_fallback_<reason> (skipped) or python_runtime_unsupported (disabled) beside python_runtime; served adds nothing. Reasons only from PythonRetrieveFailure plus failed; any other detail gives the bare python_runtime_fallback. No migration (D-06)."
  - "Rows written before this change are read with --marker-scheme none: python_runtime alone is python_unresolved, never guessed."
  - "Groups: ts_only, python_served, python_fallback, plus python_unsupported (no hop, outside the fallback-rate denominator) and python_unresolved (reporting only); both extra groups accepted by the dispatcher."

requirements-completed: [PYR-05]

coverage:
  - id: D1
    description: "Retrieval log derived python_runtime keys; default row byte-identical"
    requirement: PYR-05
    verification:
      - kind: unit
        ref: "tests/rag/feedback-loop/python-runtime-log-key.test.ts"
        status: pass
      - kind: e2e
        ref: "tests/rag-e2e/defaults-equal-phase8.test.mts"
        status: pass
  - id: D2
    description: "Runtime latency report: row model, classifier, percentiles against budgets, fallback rate, CLI"
    requirement: PYR-05
    verification:
      - kind: unit
        ref: "eval/tests/test_runtime_latency.py"
        status: pass
      - kind: other
        ref: "uv run --directory eval python -m rag_eval.runtime_latency --rows eval/tests/fixtures/runtime-latency-rows.jsonl --budgets eval/config/latency-budgets.json --profile chat --out eval/out/p8-runtime-latency && jq -e '.groups | length >= 2'"
        status: pass

completed: 2026-12-08
---

# 08-28 Summary: runtime latency report (PYR-05)

Run on Opus at 0 USD, with fixtures only. No database contact, no deploy, no migration.

## Commits
- `a5866d515` Task 1: row model and classifier, plus the A12 finding written back into 08-28-PLAN.md. Execution stopped at the plan's stop rule here.
- `223225277` Scope extension (dispatcher decision): the retrieval log now carries the derived `python_runtime` key.
- `dab8f60f5` Task 2: aggregation, budgets, fallback rate, writers, CLI. The PLAN records the settled decision.
- This SUMMARY.

## A12: the log row's shape
`rag_retrieval_log` (0531) stores `stage_latency jsonb` (stage name → latency_ms, from `collector.toStageLatency()`), the overall `status`, and `channel`. `toStageStatus()` never reaches the writer, so the row has no per-stage status and no detail.

`python_runtime` is in the row whether Python served the request (`ok`), fell back (`skipped <reason>`) or was refused (`disabled`, 0 ms). In both the served and fallback cases the row also has `search`, `fuse` and `dedupe`. The key alone therefore cannot tell served from fallback, and the reason code is not stored.

## Behaviour change (only while the Python runtime is effective)
`buildRetrievalLogRow` takes an optional `pythonRuntime` marker, which `finishTrace` reads from the collector's `python_runtime` record. Only that record produces a key:
- `skipped` adds `python_runtime_fallback_<reason>`. The reason must be one of the fixed `PythonRetrieveFailure` codes, `http_[1-5]xx`, or `failed`. Any other detail gives the bare `python_runtime_fallback`, so no free text reaches the row.
- `disabled` adds `python_runtime_unsupported`.
- `ok` adds nothing.

The value is the record's latency. Both key kinds match the writer's `STAGE_KEY`, so the schema is unchanged. Without a `python_runtime` record (`RAG_RETRIEVAL_RUNTIME` unset or `ts`) the row is byte-identical to before. A test proves this, and `defaults-equal-phase8` still passes against its reference recorded before 08-25.

`finish.ts` repeats the marker name as a local constant so that the trace path does not load `v2/python-core`.

## The tool
- Rows are Pydantic v2 with `extra="forbid"`. A text field (`query`, `query_masked`, `masked_query`, `answer`, `content`, …) or any other field (ids, tenant key, candidates) is refused. The error names the line and the field, never the value. The marker detail must be a code, and stage names must be stage keys.
- Classification reads, in order: an explicit `python_runtime {status, detail}` block in the export, then (`--marker-scheme derived`, the default) the derived keys. With `--marker-scheme none`, a row with only `python_runtime` is `python_unresolved`.
- Per profile (`chat`, `embed`) and runtime group the report gives nearest-rank p50 and p95. The percentile function is `rag_eval.report.nearest_rank`, and the stage exclusion is `NON_RETRIEVAL_STAGES`.
  - The p50 and p95 are per stage and for the retrieval total.
  - `python_runtime` gets its own row, with no budget.
  - Derived keys are never stages and are never summed.
  - Each stage p95 is marked within/over against `profiles.<p>.stages`, and the total against `total_p50_ms` and `total_p95_ms`.
  - A group under 30 rows reports `insufficient_data`.
  - A missing, null, negative or non-finite latency is counted in `skipped` and left out, never counted as zero.
- The fallback rate is fallback / (served + fallback), and `not_applicable` when nothing was attempted. The report gives a count per reason code, plus the unsupported and unresolved counts.
- The CLI writes `latency.json` (model dump) and `latency.md` to `--out` and prints counts only. An empty file or a refused row exits 2. Paths resolve from the repository root (`resolve_cli_path`). The window is `--since` inclusive and `--until` exclusive.

## Tests that failed before the fix
`tests/rag/feedback-loop/python-runtime-log-key.test.ts`: on the old `retrieval-log.ts` and `finish.ts`, 15 of 17 failed on assertions. The 2 that passed are the byte-identical default and the served hop, which are unchanged by design.

## Gates run (all with the `env -u …` prefix)
- `npm ci --ignore-scripts`: ok. `uv sync --locked --all-extras` (eval) and `uv sync --locked --extra chunking --extra preflight` (rag-sidecar): ok.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors. `npm run typecheck:new`: 0.
- vitest on 43 files (direct importers of `retrieval-log`/`finish`, `tests/rag/feedback-loop/*`, `tests/rag/trace/*`, `tests/rag/v2/python-runtime*`, the new file): 564 passed, 10 skipped.
  - `tests/rag/canary/python-runtime-routes.test.ts` failed at first because rag-sidecar dependencies were not installed. After `uv sync` it passed (7/7).
- `node --import tsx --test tests/rag-e2e/defaults-equal-phase8.test.mts`: 2/2.
- `uv run --directory eval pytest -q tests/test_runtime_latency.py tests/test_latency_report.py`: 51 passed. `ruff check` and `ruff format --check`: clean.
- The plan's CLI verify plus `jq -e '.groups | length >= 2'`: true.
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`, `check-zod-isolation`: 0.
- mypy on the new module reports only `import-not-found` for `rag_sidecar.contracts.latency`. The same error appears on trunk for `report.py` and 16 other modules (environment, pre-existing).

## Deviations
1. Scope widened to `src/lib/rag/feedback-loop/retrieval-log.ts` and `src/lib/rag/trace/finish.ts`, by dispatcher decision, for the two key kinds only.
2. Two extra groups, `python_unsupported` and `python_unresolved` (accepted), and the `--marker-scheme` option.
3. The fixture follows the writer's real output (derived keys) rather than an export-side status block. The block is still accepted and wins when present.

## Operator actions / for 08-30
- Deploy the app with this change before the measurement window starts. Use `--since <deploy time>`, or `--marker-scheme none` for older rows.
- The export must hold only `created_at`, `channel` and `stage_latency`. Keep it under `eval/golden/private/` and never commit it.

## Threat model
T-08-60 is mitigated: the row model refuses text and id fields, and the report holds counts, percentiles, stage names and codes only. No package was added (T-08-SC).
