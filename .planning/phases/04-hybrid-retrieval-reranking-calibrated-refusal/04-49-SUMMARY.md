---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 49
subsystem: config
tags: [gap-closure, config-sync, refusal-floor, config-ui, d-34]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: "04-47 (depends_on); D-34 and plan 04-48 context merged from plan/calibrated-similarity-floor"
  - phase: 04.1-hybrid-retrieval-and-rerank-on-by-default-proven-by-eval
    provides: "04.1-01 RAG_REFUSAL_FLOOR"
  - phase: 06.2-query-layer-additions
    provides: "06.2-44 RAG_REFUSAL_FLOOR_TRANSLATED (the pattern mirrored here)"
provides:
  - "RAG_REFUSAL_FLOOR_CALIBRATED (default false) in every configuration location"
  - "RagConfig.v2.refusalFloorCalibrated and parseRefusalFloorCalibrated with the D-34 effective rule and its single warning"
  - "Config UI checkbox RAG_REFUSAL_FLOOR_CALIBRATED (help id rag-refusal-floor-calibrated-help), directly after the translated-floor row, not nested under translate"
  - "Eval pin false and run-config boolean key"
affects: [04-51, 04-52]
tech-stack:
  added: []
  patterns:
    - "Declare-only switch plan: the field exists and parses; no retrieval, rank, refusal, hash or cache code reads it"
key-files:
  created:
    - tests/rag/refusal-floor-calibrated-config.test.ts
    - .planning/phases/04-hybrid-retrieval-reranking-calibrated-refusal/04-49-SUMMARY.md
  modified:
    - src/lib/env.ts
    - src/lib/rag/config.ts
    - src/lib/rag/deps.ts
    - scripts/init-env.js
    - scripts/config-server.js
    - scripts/config-ui/index.html
    - scripts/rag/env-manifest.json
    - config/rag/settings-classification.json
    - src/lib/rag/config-gate/rag-affecting.generated.json
    - eval/config/rag-eval-env.json
    - eval/harness/run-config.mts
    - README_RAG_PIPELINE.md
    - tests/rag/config.test.ts
    - tests/rag/query/deps-env-input.test.ts
    - tests/eval-env-pin.test.ts
    - tests/ui/config-query-additions-card.test.ts
    - tests/ui/config-query-additions-script.test.ts
key-decisions:
  - "The effective rule reads the already-parsed RAG_REFUSAL_FLOOR value (hoisted into a local in loadRagConfig), so an invalid floor value that falls back to similarity leaves the calibrated switch effective"
  - "Warning keys refusal-floor-calibrated:pipeline and refusal-floor-calibrated:similarity_floor; message fixed, data { need } only"
requirements-completed: [RNK-05]
duration: ~1.5h
completed: 2026-12-06
---

# Phase 04 Plan 49: Calibrated refusal floor switch (declare and sync) Summary

**`RAG_REFUSAL_FLOOR_CALIBRATED` (default `false`) is declared, parsed into `RagConfig.v2.refusalFloorCalibrated` with the D-34 effective rule, synced to every configuration location and settable from one Config UI checkbox; nothing reads it yet.**

## Performance

- Tasks: 4 of 4
- Files: 18 (17 in the plan plus `tests/rag/config.test.ts`)

## Accomplishments

- `parseRefusalFloorCalibrated` in `src/lib/rag/config.ts`: `true` only when the flag is true, the effective pipeline is `v2` and the parsed floor is `similarity`; otherwise `false` with exactly one `[RAG Config]` warning `RAG_REFUSAL_FLOOR_CALIBRATED needs RAG_PIPELINE=v2 and RAG_REFUSAL_FLOOR=similarity, using false`. An invalid value gets the `parseNamedFlag` warning. The memo key includes the variable.
- Sync: `src/lib/env.ts`, `readRagEnvInput`, `scripts/init-env.js`, the three `scripts/config-server.js` templates, the manifest (managed, group `ranking`, requires v2 and the similarity floor), the settings classification (`query`), eval pin `false`, run-config boolean key.
- Generated files written only by their generators: `node scripts/check-config.mjs --write-rag-affecting` (rag-affecting.generated.json) and `node scripts/rag/gen-pipeline-doc.mjs` (README switch table row).
- Config UI: one unchecked checkbox after the translated-floor row, same markup; `scripts/config-ui/rag-panels/query-additions.js` untouched, so the box stays enabled and undimmed while translate is off.

## Task Commits

1. Task 1: RED `2363839e`, GREEN `f8066d30`
2. Task 2: `af5d6235`
3. Task 3: `6682cea7`
4. Task 4: RED `4ea03b6a`, GREEN `012e0b02`
5. Fix after the full suite: `2f7c796b` (init-env label comment, see Deviations)

## Tests that failed before the change

- `tests/rag/refusal-floor-calibrated-config.test.ts` (10 cases) and the new row of `tests/rag/query/deps-env-input.test.ts`: failed on assertions (`expected undefined to be false`).
- The four new cases in `tests/ui/config-query-additions-card.test.ts` and `tests/ui/config-query-additions-script.test.ts`: failed on assertions (`expected null not to be null`, `expected -1 to be greater than -1`).

## Deviations from Plan

1. **[Rule 3, blocking] `tests/rag/config.test.ts` updated.** Two snapshot tests list every v2 field; they gained `refusalFloorCalibrated: false` (as 06.2-44 did for its neighbour). Not in the plan's file list.
2. **[Rule 1, bug] init-env label comment.** `tests/rag/env-template-groups.test.ts` requires each managed variable to have its manifest label as the comment line above it. Task 2 had put the line directly after `RAG_REFUSAL_FLOOR_TRANSLATED=false`; the fix adds a description comment and `# Calibrated refusal floor` between them. The plan's "consecutive line numbers" acceptance item in init-env therefore holds for the block (comment, label, variable), not the bare line. The config-server templates keep consecutive lines.
3. **Sorted files.** `config/rag/settings-classification.json` and `eval/config/rag-eval-env.json` are alphabetically sorted, so the new entry sits just before `RAG_REFUSAL_FLOOR_TRANSLATED` there; the unsorted manifest and the run-config allowlist have it after, as the plan says.

## Design skills

| Skill | Outcome |
|-------|---------|
| frontend-design | n/a: one checkbox row copied from the existing translated-floor row inside an existing card, no new interface |
| Impeccable | n/a: same reason, no new layout, colour or component |
| web-design-guidelines | pass, findings: none on the added hunk of `scripts/config-ui/index.html` (wrapping label, `autocomplete="off"`, meaningful `name`, `translate="no"` on the variable name, `aria-describedby` to the help id, no ellipsis or placeholder) |

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: no errors
- `node scripts/check-config.mjs` ok (302 variables); `node --test scripts/check-config.test.mjs` 93 pass
- `node scripts/ci/check-settings-classification.mjs` ok (250); `node scripts/ci/check-rag-boundary.mjs` ok; `node scripts/ci/check-language-literals.mjs` ok; `node scripts/rag/gen-pipeline-doc.mjs --check` ok
- Targeted vitest: the plan's named files (config, deps-env-input, translated-floor, eval-env-pin, eval-q62-arms, the three UI files) plus every test importing `scripts/init-env.js`: all pass
- Full `npx vitest run` (env.ts changed), in four foreground shards: shards 1, 2 and 4 pass; shard 3 had two failures: `env-template-groups` (fixed in `2f7c796b`, 244/244 pass afterwards) and `tests/rag/embeddings/finetune-probe-parity.test.ts` (`ModuleNotFoundError: numpy`, eval Python packages not yet installed; passes after `uv sync --locked --all-extras` in eval/; environment, not this change)
- `npm run test-rag -- --out eval/out/04-49`: PASS, `paired.all_zero` true
- `npm run test-rag -- --fixture-mode ingest --out eval/out/04-49-ingest`: PASS, `paired.all_zero` true
- `node scripts/ci/check-frontend-design-summary.mjs .planning/phases/04-hybrid-retrieval-reranking-calibrated-refusal`: PASS
- Not run: rag-db (no SQL), Python pytest (no Python changes), workflow check (no workflow changes)

## Behaviour changes

None in any state. With the variable set to `true` under an unmet need, one new `[RAG Config]` warning is logged. The retrieval config hash, the cache key and all retrieval code are unchanged; `git grep refusalFloorCalibrated -- src ':!src/lib/rag/config.ts'` is empty.

## Threat model

- T-04-104: the value comes only from the server environment through `readRagEnvInput`.
- T-04-105: every location in one plan; check-config, classification, gen-pipeline-doc --check and the eval pin test pass.
- T-04-106: warning text fixed, names the variable and the need only; asserted in the test.

## Operator actions

None.

## Deferred

None.

## Self-Check: PASSED
