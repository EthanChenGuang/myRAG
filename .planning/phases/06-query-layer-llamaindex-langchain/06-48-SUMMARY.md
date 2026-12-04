---
phase: 06-query-layer-llamaindex-langchain
plan: 48
subsystem: testing
tags: [eval-harness, query-layer, query-llm, live-run, statistics, documentation]
gap_closure: true

requires:
  - phase: 06-query-layer-llamaindex-langchain
    provides: "06-47 per-call record query-llm-calls.jsonl; 06-49 stage counts language_dropped, duplicate_dropped, single_not_compound"
provides:
  - "eval/harness/query-llm-stats.mts: percentileNearestRank, summarizeQueryLlmCalls, summarizeDecompose, parseLimits, parseQueryLlmCalls, parseStatsTraces, parseStatsGolden, regionOf, QueryLlmStatsSchema, runQueryLlmStats"
  - "Statistics file schema_version 1 (tool query-llm-stats): inputs sha256 and counts, drop_first, region, limits, by_model.<id>.by_transform.<name>, optional decompose / expand / language blocks with the 06-50 key names"
  - "README_RAG_PIPELINE.md Evaluation workflow bullet 'Live query model runs'; AGENTS.md Phase 6 line and scripts-table row"
affects: [06-50, 06-51, 06-52]

actuals:
  tokens: 13900
  tasks: 2
  commits: 3  # measured before the SUMMARY commit; the docs commit adds one
plan_head_before: a6b0d70f39ab0d8962328c827557c3d9cad69be2
plan_head_after: 7147af9ecc87cbbae225503f3731914e1324f90e

tech-stack:
  added: []
  patterns:
    - "Numbers-only harness statistics: inputs fingerprinted by sha256, output checked by a strict zod/v3 schema whose strings are short tokens"
    - "Invalid JSONL input reported by file kind, line number and a schema key name only, never a value"

key-files:
  created:
    - eval/harness/query-llm-stats.mts
    - tests/rag/query/query-llm-stats.test.ts
  modified:
    - README_RAG_PIPELINE.md
    - AGENTS.md

key-decisions:
  - "share_within denominator is n = ok + timeout + error (sent calls); capped calls are counted but never sent, so they are excluded; a call exactly at the limit counts as within"
  - "--limits accepts transform=ms for one transform and a bare ms for every transform (e.g. 2000 for the 06-46 'within 2000 ms' figure); several limits per transform are allowed"
  - "--drop-first k applies per (model, transform), by ascending seq, before every statistic, capped calls included"
  - "region: one value on every record is kept; absent on every record gives null; different values, or present on some records only, exit 2"
  - "kept_language_mismatch follows the plan: detector confident, confidence >= language_confidence_threshold, language != query_plan.language. The 06-49 guard additionally exempts the input's own confidently detected language, so a mixed-script item kept on purpose by the guard can count here"
  - "One trace line is one item; a trace whose item_id has no golden item is left out of every number and counted in decompose.unmatched_traces"
  - "max_sub_questions and language_confidence_threshold default to the committed eval/config/query-params.json values (effectiveQueryParams('eval')); both are recorded in the decompose block"

patterns-established:
  - "One exported percentile function (nearest rank) and one share-within rule, reused by later plans instead of hand computation"

requirements-completed: [QRY-05, QRY-04]

coverage:
  - id: D1
    description: "Nearest-rank percentile, share within limits, drop-first, per-model blocks"
    requirement: QRY-05
    verification:
      - kind: unit
        ref: "tests/rag/query/query-llm-stats.test.ts#percentileNearestRank, summarizeQueryLlmCalls"
        status: pass
    human_judgment: false
  - id: D2
    description: "CLI: invalid record exit 2 by line number, region rule, numbers-only output and console (marker test), token-only schema"
    requirement: QRY-05
    verification:
      - kind: unit
        ref: "tests/rag/query/query-llm-stats.test.ts#the CLI, numbers only (T-06-96)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Decompose and expand block with the 06-50 key names, registry detector only"
    requirement: QRY-04
    verification:
      - kind: unit
        ref: "tests/rag/query/query-llm-stats.test.ts#summarizeDecompose"
        status: pass
    human_judgment: false
  - id: D4
    description: "Live run and NODE_USE_ENV_PROXY=1 documented; generated tables unchanged"
    requirement: QRY-05
    verification:
      - kind: unit
        ref: "node scripts/rag/gen-pipeline-doc.mjs --check; tests/rag/rag-pipeline-doc.test.ts"
        status: pass
    human_judgment: false

duration: 40min
completed: 2026-12-02
status: complete
---

# Phase 06 Plan 48: query-llm-stats tool and the live-run documentation Summary

**`npx tsx eval/harness/query-llm-stats.mts --calls <dir>/query-llm-calls.jsonl --limits condense=600,... --out <file>` turns a live query-LLM run's per-call record into a numbers-only JSON file (nearest-rank p50/p95, max, mean, outcome counts, token sums, share within each limit per model and transform, plus the 06-50 decompose and expand block), and the README and AGENTS.md now document the live run, its cap and exit codes, and `NODE_USE_ENV_PROXY=1`.**

## Performance

- **Duration:** about 40 min
- **Tasks:** 2 of 2
- **Files:** 2 created, 2 modified

## Accomplishments

- `eval/harness/query-llm-stats.mts` (A-14):
  - `percentileNearestRank(values, q)`: sorted ascending, index `ceil(q * n / 100) - 1`, null for an empty list.
  - `summarizeQueryLlmCalls(records, { limits, dropFirst })`: one block per model, per transform `n` (sent calls), `ok`, `timeout`, `error`, `capped`, `p50_ms`, `p95_ms`, `max_ms`, `mean_ms` over `ok` calls, `input_tokens`, `output_tokens`, `share_within` keyed by limit ms.
  - `summarizeDecompose(traces, golden, { compound, excluded, maxSubQuestions, confidenceThreshold })`: `decompose.groups.<compound|non_compound|excluded>` with `n`, `split_share`, `at_cap_share`, `mean_fanout` over decompose-ok items; `decompose.kept_language_mismatch`, `decompose.protected_token_lost_items` (items, decompose or expand); `expand.items_ok`, `expand.kept_language_mismatch`, `expand.language_dropped_items`; `language.<code>.{n, language_dropped_share}`. A missing count key reads as 0. The language is judged by `detectLanguageWithConfidence` only, so the tool holds no language literal.
  - CLI with `--calls`, `--out`, `--limits`, `--drop-first`, `--traces`, `--golden`, `--compound-categories`, `--excluded-categories`, `--max-sub-questions`; exit 0 written, 2 invalid input or arguments (nothing written). Category names come only from the command line and never reach the output.
  - Output: `schema_version: 1`, `tool: "query-llm-stats"`, `inputs` (sha256 and line count of the calls, traces and golden files), `drop_first`, `region`, `limits`, `by_model`, optional blocks; validated by the exported strict `QueryLlmStatsSchema` (zod/v3) before writing. A one-table summary with the same numbers is printed to stdout.
- `README_RAG_PIPELINE.md`, "Evaluation workflow": bullet "Live query model runs" after "Tiers" (command form, only the query LLM real, synthetic questions only, cap 1 to 5000, exit 20 `cap_reached`, exit 21 `unreachable`, the two files, never gated and never a baseline, the refusals, the stats command, `NODE_USE_ENV_PROXY=1` and the `--use-env-proxy` Node check, owner's start words for a paid run). Outside the generated tables.
- `AGENTS.md`: one line at the end of "Query layer and semantic cache (Phase 6)" and one row in the section 16 table.

## Task Commits

1. **Task 1 RED:** `d4237384` test(06-48): failing tests for the query-llm-stats tool (A-14)
2. **Task 1 GREEN:** `ffc7413a` feat(06-48): query-llm-stats tool, numbers-only statistics of a live query-LLM run (A-14)
3. **Task 2:** `7147af9e` docs(06-48): document the live query model run and NODE_USE_ENV_PROXY=1 (A-14)

Plus the SUMMARY commit (docs).

## TDD Gate Compliance

- RED `d4237384`: the test file with a stub module exporting the signatures; `npx vitest run tests/rag/query/query-llm-stats.test.ts` gave 12 failed of 12, every one an `AssertionError` (for example `expected +0 to be 1000`, `expected -1 to be 2`), no module-not-found.
- GREEN `ffc7413a`: 12 passed of 12. No refactor commit.

## Verification (offline, synthetic records only; no network call)

| Command | Result |
|---------|--------|
| `npx vitest run tests/rag/query/query-llm-stats.test.ts tests/rag/rag-pipeline-doc.test.ts tests/rag/query/live-query-llm.test.ts` | 3 files, 81 passed, 0 failed |
| `npm run typecheck:new` | no Phase 1 type errors |
| `npx tsc --noEmit -p tsconfig.json` | 0 errors (base 0) |
| `npx eslint eval/harness/query-llm-stats.mts tests/rag/query/query-llm-stats.test.ts` | clean |
| `node scripts/ci/check-language-literals.mjs` | ok, 1656 files |
| `node scripts/ci/check-rag-boundary.mjs` | ok, no violations |
| `node scripts/ci/check-zod-isolation.mjs` | exit 0 |
| `node scripts/check-config.mjs` | exit 0 |
| `node scripts/rag/gen-pipeline-doc.mjs --check` | ok, 231 managed variables, tables up to date |
| `git diff --exit-code $(git merge-base HEAD origin/main) -- scripts/rag/env-manifest.json scripts/init-env.js src/lib/env.ts scripts/config-server.js scripts/config-ui` | exit 0 |
| grep counts | README `NODE_USE_ENV_PROXY=1` 1, `live-query-llm` 2 lines, `live-query-llm-cap` 1; AGENTS.md `live-query-llm` 1, `query-llm-stats` 2 |
| CLI smoke on 8 synthetic records under `npx tsx` | exit 0, table printed; a missing file and an invalid golden line exit 2 |

No product source under `src/` changed; no env var and no UI file changed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] Validation error messages carry only the top-level schema key**
- **Found during:** Task 1 GREEN
- **Issue:** a zod issue path for `stage_status` or `stage_counts` would include a key taken from the trace data, which could carry text into the console (T-06-117).
- **Fix:** trace, golden and output-schema errors name the file kind, the line number and only the first path element (a schema key).
- **Files modified:** eval/harness/query-llm-stats.mts
- **Commit:** ffc7413a

**2. [Rule 3 - Blocking] README bullet kept on two source lines**
- **Found during:** Task 2
- **Issue:** the acceptance criterion `grep -c "live-query-llm" README_RAG_PIPELINE.md >= 2` counts lines; the single bullet was one line.
- **Fix:** the bullet continues on an indented second line (still one Markdown bullet) that names `--live-query-llm-cap`.
- **Files modified:** README_RAG_PIPELINE.md
- **Commit:** 7147af9e

### Documented interpretations

- `kept_language_mismatch` is defined against the plan's language, as the plan says. The 06-49 guard drops an item only when it is confidently in a language that is neither `gate.lang` nor the input's own confidently detected language, so for mixed-script items (for example `zh-scoped-compound-004..006`, where the gate says one language and the detector the other) this metric can count kept sub-questions that the guard kept on purpose. Plan 06-50 should read it with that in mind.
- The README also names the `--phase52` refusal and the "query layer off" refusal, which `run-smoke.mts` and `run-eval.mts` enforce (the plan's list named four).
- 06-46 numbers: the tool computes exactly the quantities 06-46 counted by hand (per-transform p50/p95 over ok calls, ok calls within today's limits over sent calls, within 2000 ms with a bare `2000` limit, mean fan-out and at-cap share). The uncommitted 06-46 log is not in the repository, so no re-run of those numbers was possible here.

## Known Stubs

None.

## Threat Flags

None. The tool reads local files and writes one local file; no endpoint, auth path or schema change.

## Self-Check: PASSED

- FOUND: eval/harness/query-llm-stats.mts
- FOUND: tests/rag/query/query-llm-stats.test.ts
- FOUND: d4237384, ffc7413a, 7147af9e (ancestors of HEAD)
