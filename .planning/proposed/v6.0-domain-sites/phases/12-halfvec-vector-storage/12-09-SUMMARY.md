---
phase: 12-halfvec-vector-storage
plan: 09
subsystem: rag-eval
status: complete
branch: exec/12-08
base: 0f7be7ea43951bcf5ba2be1b79ab5d8400785642 (exec/12-08 tip; main d18eb8fd plus plan 12-08)
requirements: [VEC-06]
tags: [halfvec, eval, dense-leg, pre-registration, comparison-spec]
requires: ["12-06 (rag_halfvec_enable / convert_batch / mark_ready / check)", "12-07 (v2 read switch)", "12-08 (legacy read switch)"]
provides:
  - "eval/harness/dense-leg-run.mts: four-arm dense-leg tool, --fixture or live (owner)"
  - "python -m rag_eval.dense_compare: dense-leg metrics, overlap, delta cos, paired intervals, G12-FIX-2/6 and G12-SITE-0..5, verdict words"
  - "RunConfig.halfvecPrepare (JSON key halfvec_prepare) and the harness preparation seedRunHalfvec / prepareFixtureHalfvec"
  - "eval/config/runs/halfvec-on.json, v2-halfvec-on.json, halfvec-not-ready.json"
  - "eval/config/phase12-comparison.json (schema 2, both fixture modes)"
affects: ["12-11 (runs the spec and the fixture dense-leg reading)", "12-13 (owner site readings S12-3)"]
tech-stack:
  added: []
  patterns: ["leg tool with git-ignored output and manifest (copy of lexical-leg-run)", "spec baseline_run for a v2 run without a committed baseline"]
key-files:
  created:
    - eval/harness/dense-leg-run.mts
    - eval/src/rag_eval/dense_compare.py
    - eval/tests/test_dense_compare.py
    - tests/rag-db/dense-leg-run.test.mts
    - tests/eval-phase12-run-configs.test.ts
    - eval/config/runs/halfvec-on.json
    - eval/config/runs/v2-halfvec-on.json
    - eval/config/runs/halfvec-not-ready.json
    - eval/config/phase12-comparison.json
  modified:
    - eval/harness/pglite-supabase.mts
    - eval/harness/run-config.mts
    - eval/harness/run-eval.mts
    - eval/src/rag_eval/phase_compare.py
    - eval/tests/test_phase_compare.py
decisions:
  - "The exact arms send p_exact_scan_cutoff 100000 (the largest value hybrid_search_chunks accepts), not N12-10's 1,000,000 (refused with 22023), and the tool refuses a run whose exact arm did not report dense_mode exact (exact_not_taken); 12-GATES.md needs a dated amendment of N12-10 before plan 12-11 reads it."
  - "G12-FIX-4 for the v2 runs is encoded in the spec: v2-halfvec-on carries baseline_run v2-halfvec-off and the gate check (the earlier run's report as a one-run baseline), so no separate rag_eval.gate step is needed in 12-11."
  - "The fixture verdict of dense_compare is strict: 'fixture: wiring proven' only when every gating rule of G12-OFF, G12-FIX and G12-X reads PASS, here or in --rule-results; otherwise 'fixture: wiring failed (<failed>; not read: <unread>)'."
  - "The harness key is written halfvec_prepare in the run-config JSON (the repo's snake_case convention for top-level keys) and read as RunConfig.halfvecPrepare."
metrics:
  duration: ~105 min
  completed: 2026-12-12
  tasks: 3
  files: 14
actuals:
  tokens: 30300
  tasks: 3
  commits: 6
plan_head_before: 0f7be7ea43951bcf5ba2be1b79ab5d8400785642
plan_head_after: 420eb9e5a512fb4b7ff439f3bc27bb1d5c77b391
---

# Phase 12 Plan 09: the reading of 12-GATES.md Summary

The four-arm dense-leg tool, the `rag_eval.dense_compare` module with the registered numbers and verdict words, the three run configurations, the not-ready harness key, the fixture preparation and the comparison spec all exist and are committed. No reading of a site was run. The fixture reading ran end to end at $0: `G12-FIX-2: PASS`, max |Δcos| 0.00013 over 28,476 chunk pairs.

## The tool: `eval/harness/dense-leg-run.mts`

```
node --import tsx eval/harness/dense-leg-run.mts --golden <file> --tenant <key> --out <git-ignored dir>
  [--fixture] [--iterative-scan off|relaxed_order|strict_order] [--limit 50] [--access-admin-all]
```

- **Arms.** It calls `hybrid_search_chunks` for each arm:
  - `F-ANN`: today's float4 scan.
  - `H-ANN`: adds `p_dense_storage: 'halfvec'`.
  - `F-EXACT` and `H-EXACT`: the same two calls with `p_exact_scan_cutoff` 100000.
- **Arguments every arm shares.**
  - Profile `openai-3-small-1536`, `p_dense_limit` 50, `p_lexical_limit` 0, empty lexical tokens.
  - No filter other than the tenant.
  - One pinned `p_iterative_scan`, default `off`, recorded in the manifest.
  - With `--access-admin-all`, the tool adds `p_access_keys ['all']` and `p_access_all true`. These are the arguments an admin request sends on a site where access groups are enforced.
- **Embedding.** Each question is embedded once and the vector is reused by all four arms.
  - Under `--fixture`, the fixture embedder.
  - Live, the legacy profile's query embedder (`getRagDeps().embedder`).
- **Copy check before any arm.**
  - `rag_halfvec_status` must read `ready` with a valid index; otherwise the tool exits with `halfvec_not_ready`.
  - `rag_halfvec_check` gives the numbers G12-SITE-0 reads: status, float4 rows, copy rows, missing, orphans, sampled mismatches, index validity. They are recorded in the manifest.
- **Mode check.** An exact arm that does not report `dense_mode = exact` ends the run with `exact_not_taken`.
- **Output.**
  - `dense-legs.jsonl` has one record per item. For each arm it holds the call milliseconds, the `dense_mode` and the ranked hits (chunk id, document id, document name, content, similarity).
  - `manifest.json` holds:
    - the eval-set sha256 and the tenant hash (never the key);
    - the arms, the iterative scan and the exact cutoff;
    - the access mode, whether the run was a fixture run, and the embedder;
    - the item count, the copy check, and nearest-rank p50/p95 per arm.
  - The output directory must be git-ignored (`out_not_ignored` otherwise). Both files are written only after every item has finished.
  - The console gets counts and durations only.
- **`--fixture`.** The tool builds the prechunked PGlite fixture: single-tenant for `s:default`, multi-tenant for `u:<fixture user>`. It prepares the tenant with `prepareFixtureHalfvec(..., 'ready')`, then runs. No hosted project and no paid call.
- **Live.** It needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the environment of the owner's machine. Without them it exits 1 `refused`.

## The module: `python -m rag_eval.dense_compare`

```
uv run --directory eval python -m rag_eval.dense_compare --dense-leg-dir eval/out/<legs> --fixture --out eval/out/<dir>
  [--golden eval/fixtures/golden.jsonl] [--rule-results <json: {"G12-OFF-1": "PASS", ...}>] [--allow-committed-out]
uv run --directory eval python -m rag_eval.dense_compare --dense-leg-dir eval/out/<legs> --golden <private golden> --site <slug>
  --eval-reports <float4 run dir> <halfvec run dir> --out eval/out/<dir>
```

Paths resolve against the repository root, through `rag_eval.paths.resolve_cli_path`, or are absolute. Plan 12-11's text writes `../eval/out/...`, which resolves outside the repository; 12-11 should use `eval/out/...`.

- **Per-item metrics, answerable items only.**
  - `recall@5`, `recall@10` and `recall@20`, each binary.
  - `MRR@10`.
  - `nDCG@10`: units from `rag_eval.ndcg.gold_unit_first_hits`, discount from `ndcg_at_context_k` with k 10.
  - Gold is matched by `chunk_matches_span(document_name, content, span)`.
  - A site reading reads only the dev split, through `golden_for_splits`; the test items are never read.
- **Readings without gold.**
  - Mean `overlap@10` and `overlap@50` of each arm against `F-EXACT`, over every item.
  - The `Δcos` distribution of `H-EXACT` minus `F-EXACT` over the chunks both arms return: n, mean, and p50, p99 and max of the absolute value, by nearest rank.
  - Per-arm p50 and p95 latency.
- **Paired differences.** `H-ANN` minus `F-ANN` per metric, through `rag_eval.paired._bootstrap_interval` with seed 20261128 and 10,000 resamples passed explicitly. Both are recorded in the report (`seed`, `resamples`, `registered`).
- **Rules, each a constant from 12-GATES.md.**

  | Rule | What it checks | Numbers |
  | --- | --- | --- |
  | G12-FIX-2 | max abs(Δcos) | ≤ 0.002 |
  | G12-FIX-6 | overlap | report only |
  | G12-SITE-0 | tenant copy ready, 0 missing, 0 orphans, index valid; answerable items | ≥ 30 items |
  | G12-SITE-1 | lower bound of each metric's interval | ≥ −0.02 |
  | G12-SITE-2 | H-ANN overlap ≥ F-ANN overlap − margin | margin 0.01, at k 10 and 50 |
  | G12-SITE-3 | H-EXACT overlap@10; abs(Δcos) | overlap ≥ 0.99; p99 ≤ 0.0001, max ≤ 0.0005 |
  | G12-SITE-4 | refusal agreement; each flip's top similarity within the window of its floor | agreement ≥ 0.99; window 0.001 |
  | G12-SITE-5 | `rag_eval.gate.evaluate_gate` of the halfvec report, with the float4 report as a one-run baseline (`profile_compare.baseline_from_report`) | noise band of `eval/config/noise.json`, min_gate_n 10 |

  Bound comparisons tolerate 1e-9 for double representation.

  For G12-SITE-4, each flip's top similarity and floor are read from `TraceRefusal.top_score` and `threshold` in each run's `traces.jsonl`. A flip with no recorded floor counts as outside the window.
- **Verdict words.**
  - Site readings:
    - `site <slug>: halfvec equivalent`;
    - `site <slug>: halfvec not equivalent (<ids>)`;
    - `site <slug>: halfvec not read (golden set too small | tenant not ready | eval-route runs missing)`.
  - Fixture reading:
    - `fixture: wiring proven` when every gating rule reads PASS;
    - `fixture: wiring failed (...)` otherwise.

  A fixture leg run is never read as a site, and a live leg run is never read as the fixture.
- **What the report contains.** `dense-compare.json` and `.md` hold numbers, item ids, hashes, rule statuses and verdict words only. A test scans the written report for the synthetic questions, chunk texts and the tenant key. The out directory must be git-ignored unless `--allow-committed-out`.

## How G12-FIX-4 is judged for the v2 runs

`phase_compare` has the means: `SwitchRun.baseline_run` makes an earlier run's report the one-run baseline for that run's `gate` check. In both fixture modes the spec therefore gates `v2-halfvec-on` against the report of `v2-halfvec-off`, with `baseline_run: v2-halfvec-off` and the `gate` check. Plan 12-11 reads G12-FIX-4 straight from the spec's verdict `fix4`; no separate `rag_eval.gate` step is needed.

## Run configurations and spec

| File | Contents |
| --- | --- |
| `eval/config/runs/halfvec-on.json` | `RAG_DENSE_STORAGE=halfvec` |
| `eval/config/runs/v2-halfvec-on.json` | `RAG_PIPELINE=v2`, `RAG_DENSE_STORAGE=halfvec` (v2-all-off plus the switch) |
| `eval/config/runs/halfvec-not-ready.json` | `RAG_DENSE_STORAGE=halfvec`, `halfvec_prepare: "not_ready"` |
| `eval/config/phase12-comparison.json` | schema 2, both fixture modes (below) |

The spec's runs in each fixture mode (the ingest runs carry the suffix `-ingest`):

| Run | Base | Check | Rule |
| --- | --- | --- | --- |
| `halfvec-off` | none | `paired_all_zero` | G12-OFF-1 |
| `halfvec-on` | `halfvec-on.json` | `gate` against the committed baseline | G12-FIX-4 |
| `halfvec-not-ready` | `halfvec-not-ready.json` | `equal_runs` against `halfvec-off` | G12-FIX-3, second half |
| `v2-halfvec-off` | `v2-all-off.json` | `report_only` | reference of the v2 runs |
| `v2-halfvec-default` | `v2-all-off.json`, env `RAG_DENSE_STORAGE=float4` | `equal_runs` against `v2-halfvec-off` | G12-OFF-1 |
| `v2-halfvec-on` | `v2-halfvec-on.json`, `baseline_run: v2-halfvec-off` | `gate` | G12-FIX-4 |

Verdict rows `off1`, `fix3` and `fix4` group these checks. G12-FIX-3's first half reads the stage details in the traces, which the spec cannot check, so plan 12-11 reads it there.

Harness preparation:

- **Parsing.** `RunConfig.halfvecPrepare` takes `ready` or `not_ready` only. Any other value is refused without being echoed, and the key is refused unless `RAG_DENSE_STORAGE=halfvec`.
- **Seeding.** `seedRunHalfvec` runs in `run-eval.mts` right after `seedRunLexicalStats`, in both fixture modes, and only when the run's effective `RAG_DENSE_STORAGE` is `halfvec`.
  - It enables, converts (batches of 500) and marks ready the tenants of every fixture database: main, table_split, q62, dominant-language, compare and cap. Under `not_ready` it stops at `converting`.
  - It records the input `halfvec:<prepare>`. At `float4` nothing is read or written and the inputs are unchanged.
- **`phase_compare`.** `materialise_run_config` now carries `halfvec_prepare` from the base run config. Without that change the spec's `halfvec-not-ready` run would have been prepared as ready.

## Gates

| Gate | Result |
| --- | --- |
| Task 1 verify `node --import tsx --test tests/rag-db/dense-leg-run.test.mts` | RED at fc776fd5 (module missing); GREEN at 372c4261: 5/5 |
| Tracer gate: `dense-leg-run.mts --fixture` on the full fixture golden set (571 items), then `dense_compare --fixture` | exit 0 both. `G12-FIX-2: PASS`: max abs Δcos 0.000130, p99 0.000043, p50 0.000006, n 28,476. Fixture overlap@10 against F-EXACT: F-ANN 0.998, H-ANN 0.990, H-EXACT 0.992 (report only). Wall time 234 s. |
| Task 2 verify `uv run --directory eval pytest -q tests/test_dense_compare.py tests/test_lexical_compare.py` | RED at 0def7bb1 (collection error, names missing); GREEN at 288c18f4: 35 passed (18 + 17) |
| Task 3 verify `npx vitest run tests/eval-phase12-run-configs.test.ts tests/eval-phase9-run-configs.test.ts` | RED at 21bed2ff (4 failed); GREEN at 420eb9e5: 9/9 |
| Task 3 spec validation | `SwitchComparisonSpec.model_validate` passes. The plan's literal `ComparisonSpec.model_validate` fails, as it does for every schema-2 spec, `phase521-comparison.json` included (see Deviations). `eval/tests/test_phase_compare.py`: 178 passed |
| `node --import tsx --test tests/rag-db/dense-leg-run.test.mts tests/rag-db/lexical-leg-run.test.mts` | 11/11 pass |
| Smoke `npm run test-rag -- --fixture-mode prechunked` | exit 0, absolute gate PASS, gate PASS (9 skipped), `paired.all_zero: true` |
| Smoke `npm run test-rag -- --fixture-mode ingest` | exit 0, absolute gate PASS, gate PASS (10 skipped), `paired.all_zero: true` |
| Wiring sanity, fixture, $0 (not a recorded 12-11 reading) | `halfvec-on`: 571/571 traces `dense_storage_halfvec`. `halfvec-not-ready`: 571/571 `dense_storage_unavailable`. The manifest inputs are `halfvec:ready` and `halfvec:not_ready`. |
| `node --import tsx --test` defaults-equal-phase9, -phase53, -phase54, halfvec-v2-retrieval, halfvec-legacy-retrieval | 53/53 pass |
| `npx vitest run tests/eval-` (3 shards, 46 files) | 573 passed |
| `npx vitest run` on the 29 other test files that import run-eval, run-config or pglite-supabase | 562 passed, 2 skipped |
| `uv run --directory eval pytest` (3 shards, 182 files) | 4,191 passed, 58 skipped. Failing: 34 tests, plus 16 files that cannot be imported. Every one is a `ModuleNotFoundError` for an optional extra not installed in this environment (numpy, tiktoken, ragas, anthropic, deepeval, openai). None touches this plan's code. |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `tsc -p tsconfig.typecheck-new.json` (covers `.mts`) | 1 diagnostic on the whole tree, in 12-08's `tests/rag-e2e/halfvec-legacy-retrieval.test.mts`. Out of scope: logged in `deferred-items.md`. None in this plan's files. |
| `npx eslint` on the touched TS files | 0 errors. The warnings are pre-existing lines, plus parameter names in function types (`embed: (question) => ...`, `CliIo`), the same pattern `lexical-leg-run.mts` has. |
| `ruff check` on dense_compare.py and its test | All checks passed |
| `check-rag-boundary` (3,616 files), `check-language-literals`, `check-zod-isolation`, `check-config` (312), `check-settings-classification` (260) | ok |

`uv` worked through the proxy here with the environment's CA settings; no `SSL_CERT_FILE` override was needed.

## Deviations from Plan

1. **[Rule 1 - Bug] N12-10 exact cutoff.** `hybrid_search_chunks` (1048) refuses `p_exact_scan_cutoff` above 100,000: `hybrid_search_chunks: limit out of range`, 22023. The registered 1,000,000 would end every exact arm in an error.
   - The tool sends `EXACT_SCAN_CUTOFF = 100000`, the largest value the function accepts.
   - It refuses a run in which an exact arm did not report `dense_mode = exact` (`exact_not_taken`). That is what N12-10 is for: that the function takes its exact path. A site above 100,000 vectors in the tenant is refused, never silently read as ANN.
   - 12-GATES.md was not edited (prohibition). It needs a dated amendment of N12-10 before plan 12-11 reads anything; see the owner steps.
   - Commit 372c4261.
2. **[Rule 3 - Blocking] Spec model.** The plan's verify command validates with `ComparisonSpec`. That is the schema-1 Phase 4 model, with fixed `rules` such as `legacy_parity` and `recommended`. It rejects every schema-2 spec, including the committed `phase521-comparison.json`.
   - The spec is schema 2 and validates with `SwitchComparisonSpec`, the model `phase_compare` dispatches to for schema 2.
   - `eval/tests/test_phase_compare.py` asserts the validation and `select_fixture_mode` for both modes.
3. **[Rule 3 - Blocking] Files outside the plan's list.**
   - `eval/harness/run-eval.mts` calls `seedRunHalfvec` and passes `halfvecPrepare` from the run config.
   - `eval/src/rag_eval/phase_compare.py`: `materialise_run_config` keeps `halfvec_prepare`. Without it the spec's not-ready run would have been prepared ready and read wrongly.
   - `eval/tests/test_phase_compare.py`: a test for both.
   - Commits 21bed2ff and 420eb9e5.
4. **Key spelling.** The run-config JSON key is `halfvec_prepare`, following the repo's snake_case top-level keys (`generator_model`, `query_llm_scenario`). It is read as `RunConfig.halfvecPrepare`. The plan text writes the JSON key as `halfvecPrepare`.
5. **Additions beyond the plan text.**
   - Where it was refused:
     - `halfvec_prepare` without `RAG_DENSE_STORAGE=halfvec` (it would otherwise be a silent no-op);
     - a fixture leg run read as a site, and the reverse;
     - `--rule-results` with a site rule.
   - What was added:
     - `--rule-results` on the fixture reading, so its verdict can cover the gating rules read elsewhere;
     - the copy check (`rag_halfvec_check`) in the tool's manifest for G12-SITE-0;
     - `--access-admin-all` for sites where access groups are enforced (12-GATES.md, "Arms");
     - nearest-rank latency per arm in the manifest (R12-LAT).
6. **RED commits.** The RED commits fail when their imports do not resolve, before any assertion runs. The plan expected the Task 1 RED to fail on the manifest arm list. In the GREEN test, the arm list is the first assertion.
7. **Test runtime.** `tests/rag-db/dense-leg-run.test.mts` builds the prechunked fixture twice (about 4 minutes).

## Owner steps left for 12-13 (and items for 12-11)

- **Before 12-11 reads anything** (orchestrator or owner): add a dated amendment to 12-GATES.md moving N12-10 from 1,000,000 to the function's maximum, 100,000. The rule must keep reading "the exact arm reports `dense_mode` exact"; the tool enforces this with `exact_not_taken`. No result exists yet, so this is allowed under the file's amendment rule.
- **12-11 (session, $0):**
  - Run `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase12-comparison.json --out eval/reports/phase-12`.
  - Run `node --import tsx eval/harness/dense-leg-run.mts --fixture --golden eval/fixtures/golden.jsonl --tenant s:default --out eval/out/phase-12-dense-leg`.
  - Then run `uv run --directory eval python -m rag_eval.dense_compare --dense-leg-dir eval/out/phase-12-dense-leg --golden eval/fixtures/golden.jsonl --fixture --rule-results <statuses of the other gating rules> --out eval/reports/phase-12 --allow-committed-out`. Use repository-relative paths, not `../eval/...`.
  - Read G12-FIX-3's first half from the traces of the spec's runs.
- **S12-3 (owner, per site, after W12-1 left the tenant `ready`):**
  - **Dense-leg reading.** On the owner's machine with the service-role environment, run `node --import tsx eval/harness/dense-leg-run.mts --golden <private golden> --tenant <key> --out eval/out/phase-12-<slug> --iterative-scan <the site's RAG_HNSW_ITERATIVE_SCAN, relaxed_order when access groups force it>`, adding `--access-admin-all` when the site enforces access groups. Query embeddings cost under USD 0.01.
  - **Eval-route runs.** Two runs on the site deployment: first at `RAG_DENSE_STORAGE=float4`, then at `halfvec`.
  - **Comparison.** Run `uv run --directory eval python -m rag_eval.dense_compare --dense-leg-dir eval/out/phase-12-<slug> --golden <private golden> --site <slug> --eval-reports <float4 run> <halfvec run> --out eval/out/phase-12-<slug>-compare`, and copy its verdict line into `12-LIVE-RECORD.md`.
- **Not run in this session, by the $0 rule:** no hosted Supabase project was reached, no paid embedding or model call was made, nothing was deployed, and no migration was applied anywhere.

## Threat Flags

None. The live tool reaches only the owner's project through the existing service-role pattern (T-12-49: `--tenant` is checked by `isTenantKey`). Outputs go to git-ignored directories (T-12-47). The console carries counts and durations; tenants appear only as hashes (T-12-50).

## Known Stubs

None.

Cost: $0.

## Self-Check: PASSED

- FOUND: eval/harness/dense-leg-run.mts, eval/src/rag_eval/dense_compare.py, eval/tests/test_dense_compare.py, tests/rag-db/dense-leg-run.test.mts, tests/eval-phase12-run-configs.test.ts, eval/config/runs/halfvec-on.json, eval/config/runs/v2-halfvec-on.json, eval/config/runs/halfvec-not-ready.json, eval/config/phase12-comparison.json
- FOUND commits: fc776fd5, 372c4261, 0def7bb1, 288c18f4, 21bed2ff, 420eb9e5
