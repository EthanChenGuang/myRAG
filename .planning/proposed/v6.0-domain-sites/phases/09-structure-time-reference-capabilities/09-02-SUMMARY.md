---
phase: 09-structure-time-reference-capabilities
plan: 02
status: complete
requirements: [CAP-04, CAP-05, CAP-06, CAP-07, CAP-08, CAP-09, CAP-10]
branch: exec/09-02
base: 8609f6dc (plan/phase-09, contains main 789f50a2)
---

# 09-02 SUMMARY: the five Phase 9 switches, inert

Executed on Opus (Fable at limit, per the owner's model rule). No migration, SQL, hosted project, paid call, deploy or PR.

## Commits (RED before GREEN per task)

| Task | RED | GREEN |
|------|-----|-------|
| 1 RAG_REFERENCE_KEYS | 41bc56bcc | b9139e07e |
| 2 the four prerequisite switches | 9ff31db0d | 6fadbeb9e |
| 3 stages, timeouts, run configs | b89c25674 | 81afea125 |

Every RED run failed on assertions of the new switches (missing fields read `undefined`, missing manifest rows, the run-config refusal); the two pinned-literal hash tests passed in the RED run of Task 1.

## Switches and defaults

| Name | Default | Manifest group | Requires | Classification |
|------|---------|----------------|----------|----------------|
| `RAG_REFERENCE_KEYS` | `false` | retrieval | `RAG_PIPELINE=v2` | query, no mechanism |
| `RAG_REFERENCE_EXPANSION` | `off` (`off \| on`) | retrieval | `RAG_REFERENCE_KEYS=true` | query |
| `RAG_AS_OF_FILTER` | `false` | retrieval | `RAG_VERSION_SCOPE=true` | query |
| `RAG_AS_OF_PROPOSE` | `false` | retrieval | `RAG_AS_OF_FILTER=true`, `RAG_QUERY_LAYER=true`, `RAG_QUERY_DATE_NORMALIZE=true` | query |
| `RAG_IMPORT_VALIDITY` | `false` | data | `RAG_INGEST_PIPELINE=unified` | query |

Each is in `scripts/init-env.js` (under its banner, help and label lines), `src/lib/env.ts`, the three `scripts/config-server.js` templates, `scripts/rag/env-manifest.json` (managed, ragAffecting, one-line neutral help), `config/rag/settings-classification.json`, `eval/config/rag-eval-env.json`, the regenerated `rag-affecting.generated.json` and README switch tables, and `LATER_PIN_ADDITIONS` of `tests/rag-e2e/defaults-equal-phase54.test.mts` (sorted). `RAG_UNIT_LOCATORS` is not added (D-14). No file under `scripts/config-ui/` or `src/components/` changed: the Config UI rows are generated.

Typed effective fields: `V2Config.referenceKeys`, `referenceExpansion`, `asOfFilter`, `asOfPropose` (resolved by `parsePhase9Switches` after the v2 literal, so the existing warning order is kept); `RagConfig.importValidity` (requested flag, hash only); `IngestConfig.importValidity` (effective under the unified pipeline only). Warning codes: `reference-keys-needs-v2`, `reference-expansion-needs-keys`, `as-of-filter-needs-version-scope`, `as-of-propose-needs-as-of-filter`, `as-of-propose-needs-query-layer` (also covers date normalisation off), `RAG_IMPORT_VALIDITY:needs-unified`.

## Hash keys

`RetrievalConfigHashTuning` gains `as_of_filter: true`, `as_of_propose: true`, `reference_expansion: 'on'`, `import_validity: true`, each only at an effective non-default value; `tuningHashComponent` takes `Pick<RagConfig, 'v2' | 'importValidity'>`. `RAG_REFERENCE_KEYS` has no static key (rule G9-C-3): its key is the per-request reference block of plan 09-13, so an unresolved reference keeps the keys-off hash. The clarification was already in `09-GATES.md` (not edited, D-20).

Pinned literals, recorded on 8609f6dc before any source change and still equal: default environment `40b3f317…f09669a`, `eval/config/runs/v2-default.json` `39c77afe…75153c20` (`tests/rag/v2/config-hash-phase9.test.ts`).

## Stages and timeouts

`reference_resolve`, `reference_lookup`, `reference_expand` appended to `OPTIONAL_STAGES` (v2-internal; the `RagRunRequest` contract is unchanged). `REFERENCE_STAGE_TIMEOUTS`: chat, embed, media 1000 ms each; eval 60000 ms; voice none (D-41). `applyV2DisabledStages` disables resolve and lookup while `referenceKeys` is false and expand while `referenceExpansion` is `off`. No call site (D-40).

## Run configurations

`PHASE9_SWITCH_VALUES` in `eval/harness/run-config.mts`, spread into `RUN_CONFIG_ENV_ALLOWLIST` and the value check; `RUN_CONFIG_REJECT_MESSAGE` unchanged. Refused values are never echoed. `tests/rag-db/eval-v2-overlay.test.mts`: the five names added to the exact sorted allow-list and to the test title.

## Files edited beyond the plan list (with reason)

- `src/lib/rag/config-gate/secret-name.cjs`: the shared secret-name rule matched `KEY` in `RAG_REFERENCE_KEYS`, so `check-config` demanded type `secret`. Added `^RAG_REFERENCE_KEYS$` to `BENIGN_NAME_SOURCE` (precedent `KEY_TERMS`), with a one-line comment. The name is fixed by D-48.
- `tests/lib/rag-settings-hash.test.ts`: one vector row `['RAG_REFERENCE_KEYS', false]`.
- `tests/rag/ingest/config.test.ts`: `importValidity: false` in its `DEFAULTS` literal.
- `src/lib/rag/types.ts`: not changed. `tests/rag-e2e/defaults-equal-phase53.test.mts`: not changed (it passes as is).

## Gates

| Gate | Result |
|------|--------|
| `check-config`, `check-settings-classification`, `gen-pipeline-doc --check`, `check-release-defaults`, `check-rag-boundary`, `check-language-literals` | all ok |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no errors |
| vitest, plan files (phase9 UI, hash, run configs; config, ingest config, params-hash, config-hash-layer2, eval-env-pin, env-template-groups, rag-pipeline-doc, stage-names, query-additions-config, eval-route-stage-overrides, eval-phase54-run-configs) | all pass |
| vitest, 114 importer files (secret-name, config server, tuning params, run-config, manifest, init-env, classification) | 112 pass; 2 fail for the environment only (below) |
| `node --test scripts/tests/rag-settings-hash.node-test.mjs` | 7/7 |
| `node --import tsx --test` eval-v2-overlay, defaults-equal-phase54, defaults-equal-phase53 | 67/67 |
| smoke tier prechunked (`eval/out/09-02`) | gate PASS, `paired.all_zero == true` |
| smoke tier ingest (`eval/out/09-02-ingest`) | gate PASS, `paired.all_zero == true` |
| `scripts/config-ui`, `src/components` diff against base | empty |

Not run: the full `npx vitest run` (executor brief: no full suite; targeted gates only). No DB test touched a table of this plan.

## Deferred

- `tests/eval-python-arm.test.ts` and `tests/eval-python-transforms.test.ts` fail in this container because the Python worker's `uv` cannot download `pydantic-core`/`httpx` (connect error to the package host). Environmental; unrelated to this plan. Re-run them on CI or in an environment with PyPI access.
- The full vitest suite runs on the merge train.

## Owner items

None.
