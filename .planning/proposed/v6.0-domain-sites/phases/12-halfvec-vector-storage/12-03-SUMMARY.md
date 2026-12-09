---
phase: 12-halfvec-vector-storage
plan: 03
status: complete
requirements: [VEC-02]
branch: exec/12-03
base: b7732052 (main) + merge of exec/12-01 tip 7862bf13 (planning only) = 62518b14
files:
  - scripts/init-env.js
  - src/lib/env.ts
  - scripts/config-server.js
  - scripts/rag/env-manifest.json
  - config/rag/settings-classification.json
  - eval/config/rag-eval-env.json
  - src/lib/rag/config-gate/rag-affecting.generated.json
  - README_RAG_PIPELINE.md
  - src/lib/rag/config.ts
  - src/lib/rag/deps.ts
  - src/lib/rag/v2/config-hash.ts
  - src/lib/rag/v2/tuning-params.ts
  - eval/harness/run-config.mts
  - tests/rag/config.test.ts
  - tests/ui/config-phase12-switches.test.ts
  - tests/rag/v2/config-hash-phase12.test.ts
  - tests/rag-db/eval-v2-overlay.test.mts
  - tests/rag-e2e/defaults-equal-phase9.test.mts
  - tests/rag-e2e/defaults-equal-phase54.test.mts
---

# 12-03 Summary: RAG_DENSE_STORAGE read switch, inert

Gate: `12-MEASUREMENT.md` holds `owner decision Q1: Q1-iii` (D-21 lifted).

## What changed

- `RAG_DENSE_STORAGE` (`float4` default, `halfvec`), query side, no rebuild mechanism, in every config location: `src/lib/env.ts`, `scripts/init-env.js` (Retrieval banner, help and label comment lines), the three templates of `scripts/config-server.js`, the managed manifest entry (group `retrieval`, enum, `requires: []`, `ragAffecting: true`, help says it has effect only for tenants whose copy is ready and that `npm run rag:halfvec` prepares them), `config/rag/settings-classification.json`, the eval pin `float4`, the regenerated `rag-affecting.generated.json` and README switch table. The Config UI shows it as a generated row; no file under `scripts/config-ui/` changed.
- Typed reader `RagConfig.denseStorage: 'float4' | 'halfvec'` (top level, every pipeline), mirrored in `readRagEnvInput` and in the config memo key. No call site reads it yet (plan 12-07).
- Hash: tuning key `dense_storage: 'halfvec'`, present only at `halfvec`.
- Run configurations accept only `float4` or `halfvec` (refusal names the variable, never the value).

## Literal hashes (computed on 62518b14 before any source change)

- default environment: `40b3f317edd3805aa344009529b7558d92792da67e286466818009b31f09669a`
- `eval/config/runs/v2-default.json`: `39c77afeca472ea11faa3496ca6e6b9a814d102236e62df35072256375153c20`

Both equal the phase 9 literals, and the phase 12 test pins them; `float4` and invalid values keep them.

## Deviations

1. Invalid values are parsed by a dedicated `parseDenseStorage` (exact, case-sensitive), not `parseNamedChoice`: the plan's behaviour block requires `HALFVEC` to read `float4` with a warning that does not echo the value, and `parseNamedChoice` lowercases and echoes the value. The behaviour block wins.
2. `src/lib/rag/v2/tuning-params.ts` changed (not in files_modified): the hash's tuning block is built there (`tuningHashComponent`), so the key had to go there; `config-hash.ts` gained only the type field.
3. `defaults-equal-phase53.test.mts` is unchanged: it has no later-pin map (it checks only its own six switches against the eval pin) and passes as is.
4. Test values `on` and `half` were replaced by values that are not substrings of the fixed warning or refusal text ("Config", "halfvec"); the no-echo assertion was otherwise unchanged.

## Gates (run on exec/12-03, code tip 635f34b4)

- `npm ci`: ok.
- `node scripts/check-config.mjs` (311 variables), `node scripts/ci/check-settings-classification.mjs` (259), `node scripts/rag/gen-pipeline-doc.mjs --check` (250), `node scripts/ci/check-zod-isolation.mjs`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-language-literals.mjs`: all exit 0.
- Plan tests: `tests/ui/config-phase12-switches.test.ts` + `config-phase9-switches.test.ts` 9/9; `tests/rag/config.test.ts` + `v2/config-hash-phase12` + `v2/config-hash-phase9` + `v2/params-hash` 455/455; `tests/rag-db/eval-v2-overlay.test.mts` 38/38.
- RED first: 14 failing assertions committed in ba927665 before the implementation; defaults-equal phase9 and phase54 failed on the new eval pin before the later-pin entries were added.
- defaults-equal suites (node:test): calibrated-floor 2/2, phase3 19/19, phase53 16/16, phase54 14/14, phase8 2/2, phase9 17/17, section-outlines 4/4.
- Smoke tiers: `npm run test-rag -- --fixture-mode prechunked` and `--fixture-mode ingest` both exit 0, gate PASS, `paired.all_zero: true`.
- Full vitest in 6 shards: 1,254 files, 24,033 passed, 1 file failed: `tests/rag/embeddings/finetune-probe-parity.test.ts` (`ModuleNotFoundError: numpy` in the uv eval environment); it fails identically on base b7732052 (environment, not this plan). `tests/eval-python-transforms.test.ts` passes 15/15 on its own; four timeouts in an earlier unsharded run were CPU contention.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: exit 0.
- ESLint on the touched source and test files: 24 findings, the same set as on base; the two new test files have none.
