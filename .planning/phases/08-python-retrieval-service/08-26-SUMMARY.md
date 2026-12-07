---
phase: 08-python-retrieval-service
plan: 26
subsystem: python-retrieval-service
tags: [pyr-04, stage-4, parity, ci, d-05]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-24 capability file (version 1), 08-25 production hand-off and fallback marker"
provides:
  - "eval/config/phase8-stage4-comparison.json: the standing parity spec (11 pairs and the forced-failure fallback, prechunked, 21 runs)"
  - "phase_compare: EqualRetrievalSpec.require_stage_status (ok|skipped), relabel_fields (dup_cluster_id), --fixture-mode, select_fixture_mode"
  - "harness: --python-retrieval-fail (retrieve answers 500; the eval seam falls back as production does); fallback accounting"
  - "src/lib/rag/v2/python-core.ts: runPythonCoreOrFallback (shared by runPythonRuntime and the forced-failure arm), PythonRuntimeHopError exported"
  - "RagDeps.retrievalCoreFallback (eval harness only)"
  - "tests/rag/v2/python-capabilities-coverage.test.ts: a supported capability without a parity pair fails"
  - "CI job python-parity in pr-smoke.yml (the spec on every PR); check-workflows enforces it"
  - "AGENTS.md: 'Python retrieval runtime (Phase 8)' block and the section 16 command"
affects: [08-27, 08-28, 08-29]

key-files:
  created:
    - eval/config/phase8-stage4-comparison.json
    - tests/rag/v2/python-capabilities-coverage.test.ts
  modified:
    - eval/src/rag_eval/phase_compare.py
    - eval/tests/test_phase_compare.py
    - eval/harness/python-retrieval.mts
    - eval/harness/run-eval.mts
    - eval/harness/run-smoke.mts
    - src/lib/rag/v2/python-core.ts
    - src/lib/rag/v2/pipeline.ts
    - src/lib/rag/deps.ts
    - tests/eval-python-arm.test.ts
    - tests/rag/v2/python-core-seam.test.ts
    - tests/rag/v2/python-capabilities.test.ts
    - .github/workflows/pr-smoke.yml
    - scripts/ci/check-workflows.py
    - scripts/tests/test_check_workflows.py
    - AGENTS.md
    - tests/rag/agents-guide.test.ts
    - config/rag/vendor-data-flow.json
    - docs/vendor-data-flow.md
    - rag-sidecar/pyproject.toml
    - rag-sidecar/uv.lock
    - eval/uv.lock

completed: 2026-12-07
---

# 08-26 Summary: standing parity (stage 4)

Run inline on Opus (Fable at limit; no sub-agents). The plan was an outlined plan. It was detailed against capability file version 1 during execution, as recorded below. 0 USD: fixtures, the fake edge and the fake rerank endpoint only.

Commits on `exec/08-26` from `2ac93890` (08-25 on 08-24 on main 789f50a2):
- `fb8ab9ab0` fix: declare `regex` as a sidecar dependency (carry-in, see below).
- `15bb05fc3` Task 2: the `python-parity` CI job and its checker.
- `d3dcd7794` Task 3: AGENTS.md, the vendor record and the agents-guide test.
- `18f7a2a0d` fix: a sub-question variant scoped to `current` is served by Python. This commit also carries the `runPythonCoreOrFallback` extraction of Task 1.
- `bab9fddc3` Task 1: the spec, the fallback flag, the phase_compare options and the coverage test.
- `6c3b6e561` fix: the spec is prechunked only (decision 4).

## The spec (Task 1)
Each `python-*` run uses the same base run config and env overlay as its TS reference, adds `--python-retrieval`, and carries three checks:
- `equal_runs`;
- `equal_retrieval` (whole trace and exact scores; `python_runtime` ignored and required; `min_items` 50);
- `latency_budget` against the reference (`allow_extra_stages` `python_runtime`, absolute budgets report-only).

| Capability / configuration | Reference run (base + overlay) | Python run |
|---|---|---|
| dense_search | `v2-all-off` | `python-dense` |
| degraded path | `v2-all-off` | `python-fallback` (`--python-retrieval-fail`, `require_stage_status: skipped`) |
| lexical_search (`ts_rank_cd`) | `v2-lexical` = v2-all-off + `RAG_LEXICAL_SEARCH=true` | `python-lexical` |
| lexical_bm25 | `v2-lexical-bm25-on` | `python-lexical-bm25` |
| lexical_df_cluster | `v2-lexical-bm25-cluster-df-on` | `python-lexical-bm25-cluster-df` (`relabel_fields: dup_cluster_id`) |
| rerank_hosted | `v2-default-hosted-fake` (fake Cohere) | `python-rerank-hosted` |
| refusal threshold | `v2-refusal-threshold` = v2-all-off + `RAG_REFUSAL_THRESHOLD=true` | `python-refusal-threshold` |
| query_variants | `query-layer-llamaindex` | `python-query-variants` (`require_when: search`) |
| variant_filters | `q62-subq-filters` | `python-variant-filters` (`require_when: search`) |
| refusal_floor_translated | `q62-floor-translated` | `python-floor-translated` (`require_when: search`) |
| access groups on | `v2-access-groups-on` = access-groups-on + `RAG_PIPELINE=v2` | `python-access-groups` |

- **Fallback pair.** `--python-retrieval-fail` starts the worker as usual, but hands `callPythonRetrieve` a fetch that answers HTTP 500 and counts each call. The harness also sets `RagDeps.retrievalCoreFallback`. With it, the eval seam uses `runPythonCoreOrFallback`, the same code as the production hand-off: Python's records are dropped, `python_runtime` is `skipped` with detail `http_500`, and the TS search runs. The accounting (`python-retrieval.json`, `mode: forced_failure`) fails the run unless all of these hold: `worker_calls == 0`, `python_traces == 0`, `forced_failures > 0`, `skipped_traces == forced_failures`, and `search_without_python == 0`.
- **Cluster ids.** `relabel_fields` replaces `dup_cluster_id` values within each trace by their order of first appearance, so the check compares cluster membership. This closes the item 08-21 deferred: each fixture session assigns random cluster uuids, so TS against TS differed on 46 items.
- **`--fixture-mode prechunked|ingest`** (schema 2 only) keeps the runs of one mode, the verdict rows whose runs survive and that mode's baseline; CI passes `prechunked`.
- **Coverage test.** The test maps each supported code to its run and checks each pair. A pair needs:
  - the flag;
  - one `equal_runs`, one `equal_retrieval` and one latency check, all against the same earlier TS reference;
  - a reference on the same base, overlay and mode;
  - `python_runtime` required `ok` (`skipped` for the fallback).

  An unmapped supported code fails. This was shown once: a temporary `temp_probe` entry failed the test with `temp_probe: no parity run mapped`, then the edit was reverted. The test also checks that the refusal-threshold, access-groups and fallback pairs exist, and that no run reaches a live URL or a real key.

## Results
- Full prechunked run (first attempt, `eval/out/p8-26/pre`, 23 min): the first 16 runs were served as expected. Accounting:
  - every `python-*` run: worker calls = Python traces (571, or 565 with the query layer, where 6 items run no search);
  - fallback: 571 forced failures, 571 skipped, 0 served.

  The run stopped at `python-variant-filters` with `unsupported: version_scope` (next section).
- After the fix, scratch spec `eval/out/p8-26/rest`: `q62-subq-filters`, `q62-floor-translated` and access-groups pairs **PASS**. Each pair reads 571 compared and 0 differing on `equal_runs` and `equal_retrieval`. All 13 items with an applied sub-question filter were served by Python.
- Final prechunked run on the committed spec (`eval/out/p8-26/final`, 25.5 min): **PASS**. Every `python-*` run reads 571 compared and 0 differing on both `equal_runs` and `equal_retrieval`, and its latency check against its reference passed. The fallback reads 571/0 with `python_runtime` `skipped` on every trace.
- Ingest run (first attempt, before the ingest pairs were dropped): `python-dense-ingest` failed on its first item with `unsupported: exact_id_lookup`. See decision 4.

## Deviations and decisions (decisions under standing authority, owner may overturn)
1. **`version_scope` refused a `current` variant scope; now served.** The capability file declares `version_scope` unsupported as "a version scope that reads superseded versions". `stage1UnsupportedCode` nevertheless refused a variant whose scope is `current`, which reads exactly what no scope reads: `runSearchStages`'s `scopeForVariant` maps it to none, and the payload's `version_scope` is null either way. Every applied sub-question filter on the fixtures carries `current`, so without the fix `variant_filters` could not be proven and production declined those requests. Two tests pinned the old refusal: one case in `python-core-seam` and one in `python-capabilities`. They now assert support, and the capabilities test's `version_scope` refusal case uses an honoured `all` scope. The parity pair is the proof: 0 differing, 13 filtered items on Python.
2. **The fallback is simulated in-process.** The 500 comes from a fetch handed to the client, not from the worker, so the sidecar has no test-only failure switch. The fallback path, the reason code and the marker are the production ones (`runPythonCoreOrFallback`).
3. **Overlays for three references.** `v2-lexical` and `v2-refusal-threshold` are v2-all-off plus one switch, so rank is served by Python (`v2-default` uses `legacy_rule`, which Python does not serve). `access-groups-on` alone does not set `RAG_PIPELINE`, so its pair adds `RAG_PIPELINE=v2`. No committed run config was edited. Hosted rerank uses the committed `v2-default-hosted-fake` (fake Cohere); Voyage needs a non-`RAG_*` key that a spec env cannot set, as in 08-22c.
4. **No ingest pair (plan asked for one on manual dispatch).**
   - Ingest mode turns `RAG_EXACT_ID_LOOKUP=true` on at retrieval (`ingestModeRetrievalEnv`, applied again when the route is prepared, so a spec overlay cannot turn it off), and `exact_id_lookup` is declared unsupported.
   - So no ingest-mode item can be served by Python; the eval seam refuses the first item.
   - The spec is prechunked only, and pr-smoke gains no `workflow_dispatch` trigger. `--fixture-mode` stays for later.
   - Deferred: an ingest pair once `exact_id_lookup` is supported, or an ingest harness option that leaves it off on both arms.
5. **CI trigger.** pr-smoke keeps its `pull_request` and `push` triggers; `python-parity` runs on both.
6. **Pre-existing CI checker failure fixed.** check-workflows failed on the base: 08-24 added the sidecar copy of `python-runtime-capabilities.json`, but docker-build's comparison loop did not include it. The file is now in the loop. The two copies are byte-equal (`cmp`).
7. **README tables.** Not changed: `gen-pipeline-doc` already lists `RAG_RETRIEVAL_RUNTIME` and `RAG_RETRIEVE_TOKEN_SECRET` (08-23), and regenerating produced no diff.
8. **Vendor record.** The schema has no origin field and limits names to 128 characters. The Cohere and Voyage rerank entries now name "from the app or the sidecar (RAG_RETRIEVAL_RUNTIME=python)", and `docs/vendor-data-flow.md` was regenerated; `--check` reports it up to date.

## Carry-ins from 08-25
- **CI for the hand-off test, the route canaries and defaults-equal-phase8.** Already collected by existing jobs; no workflow change was needed:
  - `tests/rag/v2/python-runtime-handoff.test.ts` and `tests/rag/canary/python-runtime-routes.test.ts` match vitest's `tests/**/*.test.ts`. `npx vitest list --shard` puts them in the ts-vitest shards, which sync the sidecar venv (`--extra chunking --extra preflight`).
  - `tests/rag-e2e/defaults-equal-phase8.test.mts` is in ts-tsx shard 1/3 (`test-shards.mjs`).
  - The new coverage test runs in ts-vitest and in `python-parity`.
- **`tests/eval-python-transforms.test.ts` (6 failures): neither pre-existing-in-CI nor a download failure.** With the proxy CA set it still failed 6 of 15.
  - Root cause: quick 261206-dpp (`44866bb36`) made `rag_sidecar.retrieval.transform.finish.is_other_language` import `rag_sidecar.ingest.lang`, which imports `regex`. The sidecar never declared `regex`; it came only transitively through `tiktoken` in the `chunking` extra.
  - A plain `uv sync --directory rag-sidecar --locked`, which is how the harness worker runs, has no `regex`. Every decompose call failed (`ModuleNotFoundError`), and 44 of 109 sidecar transform tests failed too.
  - CI passes only because its jobs sync `--extra chunking`. 08-25 saw the failure locally on `1bf0f357`; 09-02 blamed it on downloads.
  - Fix: `regex>=2026.11.15,<2027` is now a base dependency. A range is used because eval's `finetune-data` extra pins 2026.11.19 and an exact sidecar pin conflicts. Both lockfiles keep their versions; the lock diff is the dependency entries only.
  - After the fix: eval-python-transforms 15/15; sidecar transform tests 141 passed; `uv lock --check` passes in both projects.

## Gates
| Gate | Result |
|---|---|
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exit 0 |
| `npm run typecheck:new` | clean |
| check-rag-boundary / zod-isolation / settings-classification / language-literals / check-config | ok (3416 files) / exit 0 / ok (252) / ok / ok (304) |
| `uv run --directory eval pytest -q tests/test_phase_compare.py` | 177 passed |
| `check-workflows.py` + `test_check_workflows.py` | OK; 308 tests OK; YAML parses |
| vitest: coverage (7), capabilities + seam + hand-off (322), python-core-rank + client + coverage + hand-off + capabilities (140), route canaries (7), agents-guide (352), eval-python-arm `plan 08-26` (3), eval-python-transforms (15) | all passed |
| `node --test scripts/tests/gen-vendor-doc.node-test.mjs`; `gen-vendor-doc --check` | 14 pass; up to date |
| sidecar pytest: transform group/rewrites/condense (141), dependency boundary, dockerfile, bge-m3, hidden-text docx, ray runner (87 + 3 skipped) | passed |
| ruff on touched Python files | the same 19 findings as the base; none new |
| eslint on touched TS files | 2 errors, both on base lines (`pipeline.ts:15` `assertTenantScope`, `python-core.ts:166` `_ignored`); warnings only otherwise |
| Stage-4 spec, prechunked (the CI command) | **PASS**: 11 pairs and the fallback at 571 compared, 0 differing |

## Deferred / owner items
- None owner-only, 0 USD. No deployment, production variable or SQL.
- The CI duration is estimated from the local run (25.5 min for 21 runs on 4 CPUs); `timeout-minutes: 45`. The first CI run on a train should confirm it.
- Ingest parity pair: needs `exact_id_lookup` support in the Python core, or a harness change (decision 4).
- 08-27 (gate): the spec is its input; `select_fixture_mode` lets it run one mode at a time.
