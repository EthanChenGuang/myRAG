---
phase: 08-python-retrieval-service
plan: 02
subsystem: rag-retrieval
tags: [python, parity, rrf, pgvector, test-vectors, drift-guard]

requires:
  - phase: 08-01
    provides: "rag_sidecar.retrieval models, build_hybrid_args (base keys), fusion mirrors"
provides:
  - "build_hybrid_args: full mirror of buildRpcArgs (all conditional keys, TS spread order); null_if_empty, scope_args, version_scope_arg, version_and_identifier_args, access_rpc_args"
  - "tests/fixtures/python-parity/{rpc-args,rrf,dedupe,legs}.json: shared vectors, expected recorded from TS"
  - "UPDATE_PARITY_VECTORS=1 recorder mode in the two vitest parity runners"
  - "drift guard on p_ argument names (both directions)"
affects: [08-03, 08-06, stage-2, stage-4]

actuals:
  tokens: 52800
  tasks: 2
  commits: 2
plan_head_before: dfc56a662e67f977556fa977e9fdb98ac39df78a
plan_head_after: 4faed4e74fbe59aa732b4d24efb8c68c2c6b4678

tech-stack:
  added: []
  patterns:
    - "Shared vector files { cases: [{ name, input, expected }] }: inputs hand-written, expected written only by the TS runner in recorder mode; both runners compare parsed JSON values exactly"
    - "Module-private TS oracle (sliceCap) run from its own source text through ts.transpileModule, so no production file is touched for testing"

key-files:
  created:
    - tests/fixtures/python-parity/rpc-args.json
    - tests/fixtures/python-parity/rrf.json
    - tests/fixtures/python-parity/dedupe.json
    - tests/fixtures/python-parity/legs.json
    - rag-sidecar/tests/test_retrieval_args.py
    - rag-sidecar/tests/test_retrieval_fusion.py
    - tests/rag/v2/python-parity-args.test.ts
    - tests/rag/v2/python-parity-fusion.test.ts
  modified:
    - rag-sidecar/src/rag_sidecar/retrieval/args.py
    - rag-sidecar/src/rag_sidecar/retrieval/fusion.py

key-decisions:
  - "A keys access filter without keys raises UnsupportedArgumentError('access_keys_missing') before anything is built (TS accessRpcArgs throws); the class stays exported"
  - "The case's scan pair is asserted equal to denseScanArgs(filter, config, null) in the TS runner, so the forwarded pair is always one TS would resolve"
  - "Negative zero is written as -0.0 by the recorder so both runtimes read a negative zero back"

requirements-completed: [PYR-01]

coverage:
  - id: D1
    description: "build_hybrid_args equals the TS argument object (keys, order, parsed values) for 32 vectors; drift guard covers every p_ name of the four TS builders"
    requirement: PYR-01
    verification:
      - kind: unit
        ref: "npx vitest run tests/rag/v2/python-parity-args.test.ts"
        status: pass
      - kind: unit
        ref: "uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_args.py"
        status: pass
    human_judgment: false
  - id: D2
    description: "rrf, lists_from_legs, dedupe_and_cap, slice_cap and split_legs/map_row equal the TS functions with exact scores, ties and empty inputs included"
    requirement: PYR-01
    verification:
      - kind: unit
        ref: "npx vitest run tests/rag/v2/python-parity-fusion.test.ts"
        status: pass
      - kind: unit
        ref: "uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_fusion.py"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-02
status: complete
---

# Phase 8 Plan 02: Argument and Fusion Parity Vectors Summary

**`build_hybrid_args` now builds every argument `buildRpcArgs` sends (scopes, effective date, version scope, identifiers, access) in the TS key order. It and the fusion functions are held to four shared vector files whose `expected` side is recorded only from the TS functions. Both runners compare exactly, and a source-reading drift guard fails when a `p_` argument has no vector.**

## Performance

- **Duration:** about 25 min
- **Started:** 2026-12-02T17:02Z
- **Completed:** 2026-12-02T17:27Z
- **Tasks:** 2 of 2
- **Files modified:** 10 (8 created, 2 edited)

## Accomplishments
- `args.py`: the `UnsupportedArgumentError` refusal of 08-01 is replaced by the full mirror. The conditional keys follow the TS spread order: `p_include_undated` (true only), `p_scopes` and `p_scopes_include_untagged` (non-empty scopes only), `p_effective_on` (truthy only), `p_version_scope` (`{mode:'all'}` or `{mode:'range', from?, to?}`; `current` adds nothing), `p_identifiers_norm` (any non-null list, the empty list included), then `p_access_keys` and `p_access_all` (`admin_all` gives `['all']` and true; `keys` gives the keys and false; `off` adds nothing). The signature is unchanged and the scan pair is still forwarded as received.
- `rpc-args.json`: 32 cases covering all three tenant kinds, all three access modes, every conditional key alone and together, empty lists becoming null, a null or empty vector giving `p_dense_limit` 0, invoice filters (full and partial), a chunking override, lexical languages, date ranges, a custom scan pair, and a number-parity vector (`1e-7`, `-0.0`, `2`, `0.30000000000000004`, `-1e-300`).
- `rrf.json` (15 cases), `dedupe.json` (13), `legs.json` (13): one list; two lists sharing a chunk (the first copy is kept in list-id order even when the input order differs); the rank-4 tie (`two_lists_tie_rank_4`, merged score `0.03125`, and equal-score chunks kept as separate entries ordered by chunk id); a three-list case whose sum in list-id order differs in the last bit from the input order; lists with weight 0, negative weight or no hits skipped; a custom `k`; fractional weights; `lists_from_legs` with ids, the dense factor and empty legs; variants through legs and then RRF; dedupe by chunk and by parent, null parents, cap at N, N-1 and 0, zero hits; `slice_cap` counts; leg mapping for unknown legs, SQL order, empty `parent_id`, null-field defaults, typed and mistyped optional fields, timestamp passthrough, and `dense_mode` set to exact, ann, absent or last-known-wins.
- Runners: the vitest runners call the TS oracle (`createPgvectorBackend(...).search` with a recording client, `rrf`, `listsFromLegs`, `dedupeAndCap`, `sliceCap`) and, with `UPDATE_PARITY_VECTORS=1`, rewrite `expected`. The pytest runners use `assert_same_json`, an exact recursive check in which a bool never equals a number. Neither runner uses a tolerance.

## Task Commits

1. **Task 1: The full argument mirror and its shared vectors** - `b2d8de46` (feat)
2. **Task 2: Fusion, dedupe and leg mapping held to shared vectors** - `64ee2a7e` (test)

`commits: 2` is measured with `git rev-list --count --grep="(08-02)" dfc56a66..HEAD`. The plain range count is 6 because the plans 08-03 and 08-04, running in parallel on the same branch, committed inside the range.

## Verification results (exact counts)

| Command | Result |
|---------|--------|
| `npx vitest run tests/rag/v2/python-parity-args.test.ts tests/rag/v2/python-parity-fusion.test.ts` | 2 files, 80 tests passed (34 + 46) |
| `npx vitest run tests/rag/v2/python-parity-fusion.test.ts tests/rag/fusion/rrf.test.ts tests/rag/fusion/dedupe.test.ts tests/rag/v2/python-parity-args.test.ts` | 4 files, 90 tests passed |
| `uv run --directory rag-sidecar --locked pytest -q tests/test_retrieval_fusion.py tests/test_retrieval_args.py` | 81 passed (46 + 35) |
| `UPDATE_PARITY_VECTORS=1 npx vitest run` (both parity files), then `cmp` against the committed files | all four files reproduced byte for byte; `git status --porcelain tests/fixtures/python-parity` empty after commit |
| `npx vitest run tests/eval-python-arm.test.ts` | 1 file, 3 tests passed (final run) |
| `npx vitest run tests/rag/v2 tests/rag/fusion tests/rag/backend` | 78 files passed and 2 skipped (pre-existing DB-gated files); 1230 tests passed, 42 skipped |
| `uv run --directory rag-sidecar --locked --extra chunking --extra preflight --extra hidden-text pytest -q` | 3141 passed, 13 skipped (pre-existing), 0 failed |
| `npm run typecheck:new` | no Phase 1 type errors |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exit 0, zero errors |
| `node scripts/ci/check-rag-boundary.mjs` | ok, 3026 files, no violations |
| `npx eslint` on the two new TS test files | clean |

Acceptance checks: `jq '.cases | length' rpc-args.json` gives 32. The `jq -e` check that `p_access_keys`, `p_version_scope`, `p_identifiers_norm` and `p_scopes` appear in the expected keys gives `true`. `two_lists_tie_rank_4` is present and its first expected score is `0.03125`. `grep -c toBeCloseTo` on the fusion runner gives 0, and neither pytest runner uses `approx` or `round(`.

RED evidence. Task 1: the 08-01 builder failed 14 of the 32 recorded vectors, exactly the conditional-key cases (include_undated, the two scopes cases, effective_on, the four non-current version scopes, the two identifiers cases, admin_all, the two keys cases and all_conditional_keys); the pytest collection itself failed on the missing `null_if_empty`. Task 2: the 08-01 fusion code passed every vector on the first run. Two mutations prove the runner can fail. Summing the lists in input order fails `two_lists_shared_chunk` and `three_lists_sum_order_last_bit`. Reversing the tie order fails `two_lists_tie_rank_4` and `equal_scores_ordered_by_chunk_id`.

## Files Created/Modified
- `rag-sidecar/src/rag_sidecar/retrieval/args.py`: the full mirror plus the helper functions listed above
- `rag-sidecar/src/rag_sidecar/retrieval/fusion.py`: one-line comment at the sort (ASCII UUID chunk ids, so code-point order equals the TS UTF-16 order); no logic change
- `tests/fixtures/python-parity/{rpc-args,rrf,dedupe,legs}.json`: the shared vectors
- `rag-sidecar/tests/test_retrieval_args.py`, `rag-sidecar/tests/test_retrieval_fusion.py`: the pytest runners
- `tests/rag/v2/python-parity-args.test.ts`, `tests/rag/v2/python-parity-fusion.test.ts`: the vitest runners, recorder and drift guard

## Decisions Made
- The drift guard checks both directions. Every `p_` name read from the source of `buildRpcArgs`, `scopeArgs`, `versionAndIdentifierArgs` and `accessRpcArgs` must appear in some case's expected keys, and every expected key must appear in that source. A key added on either side therefore fails a test.
- For `access` inputs the TS runner checks that `scopeAccessFilter(scope)` produces the case's mode and keys. Keys are stored sorted, as `mintAccessScope` stores them, so Python receives the same filter the backend sees.
- Hits in fusion vectors are given in the Python wire form. The legs `expected` values use the wire form of `RetrievalCoreHit`/`Hit`, so the Python side compares against `model_dump(mode="json")` with no converter. Fusion and dedupe `expected` values are projections: chunk id, rank, content, score and ranks, or parent and counts. The `content` field shows which hit object was kept.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `sliceCap` is module-private in `src/lib/rag/v2/stages/search.ts`**
- **Found during:** Task 2
- **Issue:** the plan asks the vitest runner to run `sliceCap`, but the function is not exported, and `search.ts` is not in this plan's file list.
- **Fix:** the runner reads the function's own source text, transpiles it with `ts.transpileModule` (the repo's TypeScript 5.9.3, so no new package) and runs it. The oracle is still the TS function, and no production file changed. If someone later renames or moves the function, the runner fails at load time.
- **Files modified:** `tests/rag/v2/python-parity-fusion.test.ts`
- **Committed in:** `64ee2a7e`

**2. [Rule 2 - Correctness] Exact JSON comparison in the pytest runners**
- **Found during:** Task 1
- **Issue:** in Python `True == 1`, so a plain `==` would accept `p_access_all: 1` against `true`.
- **Fix:** `assert_same_json`, a recursive check in which bools and numbers are never equal to each other. Numbers are compared by exact `==`, which is still the parsed-value comparison the plan requires.
- **Committed in:** `b2d8de46`, `64ee2a7e`

**3. [Process] Recorder and number forms**
- JSON written by JS loses the difference between `2` and `2.0`. The number-parity vector therefore stores `2`, which Pydantic coerces into the float `2.0` on the Python side. The recorder writes negative zero as `-0.0` so that it survives on both sides. Both TS runners compare the parsed wire form (`JSON.parse(JSON.stringify(...))`), which is what the request body carries.

**4. [Process] TDD commits**
- As in 08-01, each task has a single commit (tests and implementation together). RED was observed before the implementation, as recorded above.

---

**Total deviations:** 2 auto-fixed (Rule 3, Rule 2), 2 process notes.
**Impact on plan:** none on scope. All edits stay inside the plan's files.

## Issues Encountered
- During Task 1, one run of `tests/eval-python-arm.test.ts` failed a new test that plan 08-04 was still writing (its file was in flight). A later run passed 3 of 3. This plan does not cause it.

## Known Stubs
None.

## Threat Flags
None. T-08-05 is mitigated by full-body vectors with key order, the two-way drift guard and a case for each access mode (`off`, `admin_all`, `keys`). T-08-06 is mitigated by exact equality in both runners, `expected` written only by the recorder, and the recorder reproducing the committed files. T-08-SC: no package was added.

## Open items for later plans
- Stage 2 and stage 4 add their vector files (`retrieve-token.json`, BM25, refusal) using the same `UPDATE_PARITY_VECTORS=1` recorder pattern.
- If `sliceCap` is ever exported from `search.ts`, the fusion runner can import it directly and drop the transpile.

## Self-Check: PASSED
- All 8 created files exist; commits `b2d8de46` and `64ee2a7e` are ancestors of HEAD.
