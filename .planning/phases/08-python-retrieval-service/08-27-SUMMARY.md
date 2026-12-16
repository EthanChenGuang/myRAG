---
phase: 08-python-retrieval-service
plan: 27
subsystem: python-retrieval-service
tags: [pyr-04, stage-4, gate, d-27, d-28]
status: complete

requires:
  - phase: 08-python-retrieval-service
    provides: "08-26 standing parity spec (eval/config/phase8-stage4-comparison.json), 08-25 production hand-off, 08-24 capability file v1"
provides:
  - "eval/reports/phase-08/stage-4/comparison.json, comparison.md (tool-written, PASS)"
  - "eval/reports/phase-08/stage-4/latency.json (latency block per run, plus python_retrieval accounting per python-* run)"
  - "08-STAGE-4-REPORT.md: the owner's stage-4 report in Chinese, with the stage-5 cost and production actions"
  - "Stage-4 gate PASSED: precondition of 08-29"
affects: [08-28, 08-29, 08-30, 08-31]

key-files:
  created:
    - eval/reports/phase-08/stage-4/comparison.json
    - eval/reports/phase-08/stage-4/comparison.md
    - eval/reports/phase-08/stage-4/latency.json
    - .planning/phases/08-python-retrieval-service/08-STAGE-4-REPORT.md
  modified:
    - tests/eval-python-arm.test.ts

completed: 2026-12-08
---

# 08-27 Summary: stage-4 gate and owner report

Run inline on Opus at 0 USD, using fixtures, the fake edge and the fake Cohere endpoint only. Nothing was deployed. No production variable, SQL or switch was changed.

Branch `exec/08-27` was cut from main `d3c920bb6`, then the dispatcher-authorised dependency `exec/08-26` @ `43bc6387d` was merged in (`50eff0f8c`). The merge had no conflicts.

## Commits
- `71d52f108` Task 1: stage-4 evidence (`comparison.json`, `comparison.md`, `latency.json`).
- `1ca038b64` Task 2: `08-STAGE-4-REPORT.md`.
- `97fe6e4c0` fix: rerank-env source check in `tests/eval-python-arm.test.ts` (deviation 1).

## Result
`uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase8-stage4-comparison.json --out eval/reports/phase-08/stage-4` returned **exit 0, PASS** on 21 runs:
- **Pairs:** all 11 `python-*` pairs and the `python-fallback` pair read 571 compared and 0 differing on both `equal_runs` and `equal_retrieval`. Missing traces: 0. Items without `python_runtime`: 0. Reference items carrying it: 0.
- **Latency:** every `latency_budget` check against its reference passed.
- **Accounting:** worker calls equal Python traces in every run: 571, or 565 in the three query-layer pairs, where 6 items run no search. `search_without_python` is 0 throughout. The fallback has 0 worker calls, 571 forced failures and 571 skipped traces.
- **Precision:** score differences are 0 on the BM25, cluster-DF and hosted-rerank pairs, whose candidates carry fused, BM25 and rerank scores. The shared `to_fixed` and boundary vectors pass in both runners: `test_retrieval_rank.py` in the sidecar suite and `python-parity-rank.test.ts` in `npm test`.
- **Hop latency:** the `python_runtime` hop p95 is 8.83 to 12.07 ms across the pairs (fixture, report-only). The per-pair `retrieval_total` p95 values are in the report.

`latency.json` follows the stage-1 shape. It has one key per run, each holding that run's `report.json` `latency` block. It also has `python_retrieval`, which maps each `python-*` run to its `python-retrieval.json`. The `harness/` output is untracked: `git ls-files eval/reports/phase-08/stage-4/harness` prints nothing.

## Protected paths over the whole phase
The phase-8 base is `d89464e48`, the parent of `97c5e839e`, the first phase-8 commit; the clone was deepened to find it. `git diff --stat base..HEAD` is not empty for the chat route, `supabase/`, ingest or citations. Every one of those changes comes from other tracks merged into main during the phase: debug and quick tasks, migrations 1026–1043, and 09-xx. Phase 8 itself touched none of these paths:
- **Commit check:** the 168 non-merge commits whose message names `08-NN` or `(08)` touch none of `src/app/api/chat/route.ts`, `supabase/`, `voice-agent/`, `src/lib/rag/ingest/`, `src/lib/rag/generation/` or `src/lib/rag/security/output-guard.ts`.
- **Merge check:** every phase-8 merge's second-parent range (`git diff ^1...^2`) shows 0 files on those paths.
- `voice-agent/` and `output-guard.ts` are also empty on the raw base..HEAD diff.

## Gates
| Gate | Result |
|---|---|
| Stage-4 spec (above) | exit 0, PASS |
| `npm run test-rag -- --out eval/out/smoke --gates-report-only false_refusal_rate` + `jq -e '.paired.all_zero == true'` | exit 0 (gate PASS, 9 skipped; absolute PASS) / true |
| `npm run test-rag -- --fixture-mode ingest --out eval/out/smoke-ingest` + `jq` all_zero | exit 0 (gate PASS, 10 skipped) / true |
| `node --import tsx --test tests/rag-e2e/defaults-equal-phase8.test.mts` | 2 pass, 0 fail |
| `uv run --directory rag-sidecar --extra chunking --extra preflight --extra hidden-text pytest -q` | 4893 passed, 17 skipped |
| `uv run --directory eval pytest -q` | 4349 passed |
| `npm test` (vitest, includes `eval-env-pin.test.ts`, route canaries, coverage test) | 1177 files passed, 4 skipped. 1 test failed (deviation 1), now fixed: `tests/eval-python-arm.test.ts` re-run in full after the fix, 51/51 passed |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | clean |
| `check-rag-boundary.mjs` + `node --test scripts/tests/check-rag-boundary.node-test.mjs` | ok (3461 files) / 102 pass |
| `check-zod-isolation.mjs`, `check-config.mjs` (309), `check-settings-classification.mjs` (257), `check-language-literals.mjs` | all ok |
| `npm run gen:schemas` + `git diff --exit-code` on schemas, generated contracts, samples | no diff |

Every test, script and eval command ran with `env -u SUPABASE_SERVICE_ROLE_KEY -u NEXT_PUBLIC_SUPABASE_URL -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u FT_ANTHROPIC_API_KEY`.

## Deviations
1. **08-26 bug fixed: `tests/eval-python-arm.test.ts`, "run-eval starts the session worker with the rerank env".**
   - The test checked for `rerankEnv: python.pythonWorkerRerankEnv(process.env)` within 400 characters of `python.startPythonRetrievalWorker(`.
   - 08-26 added the `failRetrieve` spread line to that call, which pushed `rerankEnv` outside the window.
   - It failed on the merged tip, as RED evidence: `AssertionError ... to contain 'rerankEnv: python.pythonWorkerRerankEnv(process.env)'`. main is unaffected because it predates 08-26. The 08-26 summary ran only that file's `plan 08-26` tests.
   - Fix: the check now slices from the call to its closing `});`. No product code changed.
2. **One `latency.json` entry per run.** Stage 1 had one Python run, so `python_retrieval` was a single object. Here it maps each `python-*` run to its accounting, as the plan's "one entry per run" requires.
3. **The eval env pin check** is `tests/eval-env-pin.test.ts`, which runs inside `npm test`; there is no separate script.

## Decisions and items for STATE
- PYR-04 stage-4 gate: passed on all 8 supported capability codes and the fallback (prechunked).
- The owner reads `08-STAGE-4-REPORT.md`. Stage 5 (08-29 onward) is all blocking owner checkpoints:
  - deploy on Lambda eu-west-1, within the ceiling from 08-18;
  - host secrets, including `SUPABASE_SERVICE_ROLE_KEY`;
  - three Vercel variables;
  - the measurement window, reported cold and warm;
  - `ship_check`, expected `not_real_population` or `target_not_improved` (D-36).
- Still deferred from 08-26: an ingest-mode pair, which needs `exact_id_lookup` in Python, and a Voyage pair.

## Cost
Estimated 0 USD before the run; actual 0 USD.
