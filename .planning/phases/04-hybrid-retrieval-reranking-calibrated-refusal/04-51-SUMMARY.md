---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 51
subsystem: retrieval
tags: [gap-closure, calibrated-refusal, similarity-floor, config-hash, semantic-cache, d-34]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: "04-48 (migration 1034, rag_record_similarity_floor, the two calibrated keys in score_calibration), 04-49 (RAG_REFUSAL_FLOOR_CALIBRATED, config.v2.refusalFloorCalibrated), 04-13 and 04-20 (v2 refusal stage, similarity floor)"
  - phase: 06.2-query-layer-additions
    provides: "06.2-45 translated floor (textFloorKey, floorsFromCalibration options, floor_threshold_key attribute)"
provides:
  - "src/lib/rag/refusal/calibrated-floor.ts: resolveCalibratedFloor, CalibratedFloorState, calibratedFloorCode, CALIBRATED_FLOOR_READ_TIMEOUT_MS (1500), the five detail codes, resetCalibratedFloorForTests"
  - "TextFloorKey values context_threshold_calibrated and context_threshold_translated_calibrated; FloorCalibrationOptions.calibrated"
  - "RankStagesInput.calibratedFloor and RefusalOutcome.floorCalibrated; refusal stage detail ` floor_cal=<code>` and floor_threshold_key while the switch is effective"
  - "calibratedFloorHashBlock and the payload key calibrated_floor; RequestConfigHashInput.calibratedFloor"
affects: [04-52]
actuals:
  tokens: 21000
  tasks: 3
  commits: 7
key-files:
  created:
    - src/lib/rag/refusal/calibrated-floor.ts
    - tests/rag/refusal/calibrated-floor.test.ts
    - tests/rag/v2/floor-calibrated.test.ts
    - tests/rag/v2/config-hash-calibrated-floor.test.ts
    - tests/rag-db/floor-calibrated-two-tenant.test.mts
    - tests/rag-e2e/defaults-equal-calibrated-floor.test.mts
  modified:
    - src/lib/rag/refusal/floor.ts
    - src/lib/rag/v2/stages/rank.ts
    - src/lib/rag/v2/pipeline.ts
    - src/lib/rag/v2/config-hash.ts
    - src/lib/rag/v2/result.ts
    - tests/rag-e2e/defaults-equal-phase54.test.mts
key-decisions:
  - "A served state carries each valid value or null; the detail code is floor_calibrated only when the key the floor compared with is a calibrated key, so a translated-only record on a plain request reads floor_calibration_missing"
  - "The resolution is memoized per request and embedding profile id; the cache seam, the rank stages and the result builder read the same promise, and the result builder resolves it even when rank did not run (identifier refusal), so cache key and result hash always agree"
  - "The registry outcome (rows or a cause) is cached per process for PROFILE_CACHE_TTL_MS with one shared in-flight read; a 1500 ms race against listEmbeddingProfiles, whose own 5 s timer is left to settle unobserved"
  - "Mismatch rule on the legacy row: model (canonicalModelId) or dims differ from LEGACY_PROFILE, or the configured legacy embedder (getEmbeddingProviderFor(LEGACY_PROFILE.provider, LEGACY_PROFILE.model).model) differs from the row, or the provider lookup throws"
  - "A missing resolution while the switch is effective reads as unavailable, in the rank stage and in the hash block"
requirements-completed: [RNK-05, XLG-03]
duration: one session
completed: 2026-12-06
---

# Phase 4 Plan 51: serve the calibrated similarity floor (D-34)

Behind `RAG_REFUSAL_FLOOR_CALIBRATED` (effective only under `RAG_PIPELINE=v2` with `RAG_REFUSAL_FLOOR=similarity`), the v2 similarity floor compares with the value recorded for the profile that embedded the query, falls back to today's value with a fixed code on any doubt, and the retrieval config hash names what was served. With the switch unset or `false` nothing changes, record or no record, and the registry is not read.

## Setup

Branch `exec/04-51` from main `3eb87c20c`, merges `origin/plan/calibrated-similarity-floor` (`7a85460ca`), `origin/exec/04-48` (`4e37ce029`), `origin/exec/04-49` (`f0aedd331`), no conflicts. SUMMARYs of 04-13, 04-20, 04-48, 04-49 and 06.2-45 present; `config.v2.refusalFloorCalibrated` and `rag_record_similarity_floor` (1034) present.

## Commits

| Task | RED | GREEN |
|------|-----|-------|
| 1 Recorded value served end to end (legacy row, runRetrieval, real SQL) | `532243d2` | `2e5ae90f` |
| 2 Every source and fallback, cache, timeout, key order, rank codes | `3f0cbe38` | `8972ce77` |
| 3 Hash block, off-state proof, tenant canary, two-language case | `22a3ca91` | `db25f29e` |
| Deviation: Phase 5.4 defaults proof pin list | | `3ad68873` |

### Tests that failed before the change (all on assertions)

- Task 1 (`532243d2`, a stub module exported the names): `recorded value answers a request the built-in floor refuses` failed in both modes (`floor_calibration_missing` absent from the refusal detail, `expected true, actual false`).
- Task 2 (`3f0cbe38`): 8 cases of `tests/rag/refusal/calibrated-floor.test.ts` (three `profile_mismatch` cases returned `served`; the warning count was 0; the timeout case read `still_pending`; both cache-window cases counted 2 reads; the in-flight case got `unavailable`). The rank-stage cases of `tests/rag/v2/floor-calibrated.test.ts` already passed at RED, because Task 1 built the whole rank-stage path (see Deviations).
- Task 3 (`22a3ca91`, a builder returning `undefined`): 3 cases of `tests/rag/v2/config-hash-calibrated-floor.test.ts` (block `undefined`, 1 distinct hash instead of 7, 1 distinct key instead of 3). The off-state proof, the canary and the two-language case passed at RED: they prove today's behaviour and the Task 1 code.

## What was built

- `resolveCalibratedFloor(embedding)` never throws. Profiles on: keys read from `embedding.profile.scoreCalibration`, no I/O. Profiles off: the row with `LEGACY_PROFILE.id` from `listEmbeddingProfiles` (the existing service-role `rag_list_embedding_profiles`, no argument), cached with its outcome for 30 s of `getRagDeps().now()`, one shared in-flight read, raced against 1500 ms. States: `served` (profile id, text value or null, translated value or null), `missing` (no row or no valid value), `profile_mismatch`, `unavailable` (no admin client, read error, timeout). One `[Document Search] calibrated floor registry unavailable, today's floor kept cause=<code>` warning per process and cause (`no_admin_client`, `read_failed`, `read_timeout`, `malformed_active_profile`).
- `textFloorKey` order with `calibrated` set: a translated request (translated floor effective and a translated variant in the plan) reads `context_threshold_translated_calibrated`, then `context_threshold_calibrated`, then today's choice; every other request `context_threshold_calibrated`, then `context_threshold`. Without the flag the function is unchanged.
- `applyRefusal`, similarity path only, only while `config.v2.refusalFloorCalibrated`: a harness fixture floor wins (`floor_calibration_eval_fixture`); a `served` state is merged into the calibration the floor reads; other states keep today's calibration. The legacy_rule branch, identifier match, image floor and rerank gate are untouched.
- Pipeline: `resolveFloorFor` memoizes one resolution per request and embedding profile id, only while the switch is effective; it feeds the semantic-cache key hash, `runRankStages` and `buildV2Result`.

### Detail codes (refusal stage detail ` floor_cal=<code>`)

`floor_calibrated`, `floor_calibration_missing`, `floor_calibration_profile_mismatch`, `floor_calibration_unavailable`, `floor_calibration_eval_fixture`. The compared key name is in the `floor_threshold_key` attribute (also while the translated floor is off). Stage status, result status and reason are those of the applied threshold; never `degraded` or `error` because of the calibration.

### Hash block (payload key `calibrated_floor`, only while effective)

```
served:            { profile_id, state: 'served', context_threshold_calibrated: number|null, context_threshold_translated_calibrated: number|null }
missing:           { profile_id, state: 'missing' }
profile_mismatch:  { profile_id, state: 'profile_mismatch' }
unavailable:       { profile_id: null, state: 'unavailable' }   (also when no resolution was handed in)
```

Off: no key, and the hash equals the pinned golden value for every state.

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors; `npm run typecheck:new`: no errors.
- `node scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-settings-classification.mjs`: ok.
- vitest, targeted: `tests/rag/refusal/calibrated-floor.test.ts`, `tests/rag/v2/floor-calibrated.test.ts`, `tests/rag/v2/config-hash-calibrated-floor.test.ts`, `config-hash-terminology`, `config-hash-layer2`, `config-hash-query`, `params-hash`, `floor-translated`, `floor-translated-search`, `refusal-routing`, `eval-route-floor-similarity`, `embeddings/active-profile`: all pass.
- vitest, full suite in three shards (core modules changed): shard 1/3 377 files passed (7896 tests, 54 skipped); shard 2/3 376 passed, 1 skipped (7248 tests, 31 skipped); shard 3/3 372 passed, 3 skipped, 1 failed: `tests/rag/embeddings/finetune-probe-parity.test.ts` could not import numpy because `uv sync` had not run in `eval/` (environment). After `uv sync --locked --all-extras` in `eval/` it passes on its own (1/1).
- node, foreground: `tests/rag-db/floor-calibrated-two-tenant.test.mts` and `tests/rag-db/floor-translated-two-tenant.test.mts` (both modes), `tests/rag-e2e/defaults-equal-calibrated-floor.test.mts` (both modes), `defaults-equal-phase3`, `defaults-equal-phase53`, `defaults-equal-phase54`: pass (phase54 after the deviation below).
- `npm run test-rag -- --out eval/out/04-51`: PASS, `paired.all_zero` true; `npm run test-rag -- --fixture-mode ingest --out eval/out/04-51-ingest`: PASS, `paired.all_zero` true.
- No SQL, configuration location or UI file changed (checked before each commit). rag-db grants/search-path/schema-equality not run: no SQL and no new RPC caller beyond the existing `listEmbeddingProfiles`.

## Deviations

1. Task 1 implemented the whole rank-stage path (every state's code, the fixture-floor code, the attribute), not only the served/missing subset, so Task 2's rank-stage cases passed at RED; Task 2's RED covers the resolver (mismatch, unavailable, cache, in-flight, timeout).
2. `tests/rag-e2e/defaults-equal-phase54.test.mts` failed on main + 04-49: 04-49 pinned `RAG_REFUSAL_FLOOR_CALIBRATED=false` in `eval/config/rag-eval-env.json` without adding it to `LATER_PIN_ADDITIONS`. One line added in the existing pattern (`3ad68873`); no comparison loosened.
3. The two node tests run each deployment mode in its own child process (as `tests/rag-db/diversify-e2e.test.mts`), because the Supabase admin client binds the first fixture edge of a process; running both modes in one process made the second mode answer `error`.

## Decisions for STATE

- D-34 serve path shipped behind `RAG_REFUSAL_FLOOR_CALIBRATED` (default `false`, unchanged); turning it on is an owner action after a live record (`npm run rag:embedding -- record-floor`).

## Operator actions

None for this plan. Live: record a floor fitted on real items with `record-floor`, then set the switch; a deploy with the switch on gets one new retrieval config hash (the `calibrated_floor` block) and a cold semantic cache.

## Deferred

- `listEmbeddingProfiles` keeps its own 5 s timer after the 1500 ms race settles; the read cannot be aborted from outside. Low; a signal parameter on `listEmbeddingProfiles` would close it.
- Plan 04-52 documents the codes and the hash block (README_RAG_PIPELINE.md, AGENTS.md).
