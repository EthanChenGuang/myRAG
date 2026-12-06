---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 48
subsystem: database
tags: [gap-closure, calibrated-refusal, similarity-floor, security-definer, contracts, cli]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: "04-47 (0425 empty search path and the 0410 grant entries this plan extends)"
provides:
  - "Migration 1034 (common file): embedding_profiles.floor_calibration and floor_calibration_previous; rag_record_similarity_floor, rag_rollback_similarity_floor, rag_similarity_floor_status (SECURITY DEFINER, SET search_path = '', service role only)"
  - "SimilarityFloorEvidence and SimilarityFloorStatus (Pydantic, generated JSON Schema and Zod, contract samples)"
  - "npm run rag:embedding -- record-floor <evidence.json> --profile <id>, rollback-floor --profile <id>, floor-status [--json]"
  - "recordSimilarityFloor, rollbackSimilarityFloor, getSimilarityFloorStatus, chunkingChangedFor in profile-ops.ts"
affects: [04-49, 04-50, 04-51, 04-52]
tech-stack:
  added: []
  patterns:
    - "Floor refusals use the prefix floor_refused, added to the REFUSAL pattern of profile-ops.ts"
    - "The evidence model walks every string value and map key of its dump against a short-token pattern, so free text cannot be stored"
key-files:
  created:
    - rag-sidecar/src/rag_sidecar/contracts/floor_evidence.py
    - rag-sidecar/schemas/SimilarityFloorEvidence.schema.json
    - rag-sidecar/schemas/SimilarityFloorStatus.schema.json
    - rag-sidecar/tests/test_floor_evidence_contract.py
    - tests/rag-db/similarity-floor-calibration.test.mts
    - tests/rag-db/similarity-floor-cli.test.mts
    - tests/rag/embeddings/floor-cli-args.test.ts
    - tests/helpers/floor-evidence.mts
  modified:
    - supabase/migrations/1034_similarity_floor_calibration.sql
    - supabase/migrations/0410_security_definer_rpc_grants.sql
    - rag-sidecar/src/rag_sidecar/contracts/__init__.py
    - rag-sidecar/src/rag_sidecar/contracts/samples.py
    - rag-sidecar/src/rag_sidecar/export_schemas.py
    - src/lib/rag-eval/contracts.generated.ts
    - tests/fixtures/contracts/samples.json
    - src/lib/rag/embeddings/profile-ops.ts
    - src/lib/rag/embeddings/cli.ts
requirements-completed: []
requirements-advanced: [RNK-05]
duration: one session
completed: 2026-12-06
---

# Phase 4 Plan 48: calibrated similarity floor, record path (D-34)

A calibrated floor fitted on real items can now be written to the serving embedding profile row through a gate enforced in SQL, kept with its evidence, inspected and rolled back from `npm run rag:embedding`. Nothing reads the two new `score_calibration` keys yet (plan 04-51 does, behind its switch); both smoke tiers show zero paired differences.

## Commits

| Task | RED | GREEN |
|------|-----|-------|
| 1 Contract, writer, value visible in the registry list | `2881b9c9a` | `30e5e23ad` |
| 2 SQL gate, rollback, status, grants, idempotency | `f62b115a5` | `b6bfe224e` |
| 3 `record-floor`, `rollback-floor`, `floor-status` | `576a7642d` | `3cd0b1eb4` |

Setup: branch `exec/04-48` from main `0c33d0a05`, one merge of `plan/calibrated-similarity-floor` (`7a85460ca`, merge commit `22fbd141a`).

Every RED commit failed on assertions, not on a missing module: the Python test imports the new module through `importlib` and asserts it exists (23 failed); the rag-db tests assert the functions with `to_regprocedure` (2 failed, then 32 of 38); the CLI tests fail on parser and output assertions (2 vitest, 14 node).

## What was built

- **Migration 1034** (common file, the placeholder number claimed for this plan; no renumbering). `ADD COLUMN IF NOT EXISTS floor_calibration jsonb` and `floor_calibration_previous jsonb`. Three new functions, created with `CREATE OR REPLACE` (none existed before), `SECURITY DEFINER` (the table has row level security without policies), `SET search_path = ''`, schema-qualified, revoked from PUBLIC, anon and authenticated, granted to service_role, ending with `NOTIFY pgrst, 'reload schema'`:
  - `rag_record_similarity_floor(p_profile_id text, p_evidence jsonb, p_actor text)` returns `(profile_id, context_threshold_calibrated, context_threshold_translated_calibrated, calibration_id, recorded_at)`. Checks in order: `actor_required` (22023), `unknown_profile` (22023), `invalid_evidence` (not an object, `kind` not `similarity_floor`, `schema_version` not 1; 22023), `fixture_evidence` (`source` not `live` or `population` not `real`; 55000), `not_calibrated` (55000), `gate_not_passed` (`gate.passed` not JSON `true`; 55000), `profile_mismatch` (`profile.id`, `model` or `dims` differ from the row; 55000), `threshold_out_of_range` (a value that is not a JSON number strictly between 0 and 1, the translated one null or in range; 22023), `profile_not_serving` (neither `status = 'active'` nor `storage = 'legacy_column'`; 55000). On success: the row is locked FOR UPDATE; `score_calibration` minus the two calibrated keys, plus `context_threshold_calibrated` and, only when present, `context_threshold_translated_calibrated`; the old `floor_calibration` moves to `floor_calibration_previous`; `floor_calibration` = `{calibration_id, recorded_at, recorded_by, values, evidence}`, where the calibration id is the hex sha256 of the evidence's jsonb text.
  - `rag_rollback_similarity_floor(p_profile_id text, p_actor text)` returns `(profile_id, restored_calibration_id)`: restores the previous record and its two values (or removes both keys and sets `floor_calibration` to null when there is no previous record) and clears `floor_calibration_previous`; refuses `actor_required`, `unknown_profile`, `nothing_to_roll_back` (55000).
  - `rag_similarity_floor_status(p_profile_id text DEFAULT NULL)` (`LANGUAGE sql STABLE`): one row per profile (or the named one), columns `id, model, dims, status, storage, context_threshold, context_threshold_translated, context_threshold_calibrated, context_threshold_translated_calibrated, calibration_id, recorded_at, recorded_by, has_previous, fitted_on, gate_spec_sha256`.
  - `rag_list_embedding_profiles` and `rag_record_eval_evidence` are not redefined (a test compares their `pg_get_functiondef` before and after 1034). No setup file was touched; 1034 is not in `FOLDED_MIGRATION`.
- **0410**: three guarded entries (record next to `rag_record_parse_attempt`, rollback next to `rag_rollback_embedding_profile`, status next to `rag_settle_parse_budget`), nine lines naming `similarity_floor`.
- **Contracts** (`rag-sidecar/src/rag_sidecar/contracts/floor_evidence.py`): `FloorProfileRef`, `FloorRates`, `FloorBasisBlock`, `FloorServedRates`, `FloorCell`, `FloorGateBlock`, `FloorFittedOn`, `FloorRunRef`, `FloorTestSplitUse`, `FloorValues`, `SimilarityFloorEvidence`, plus `FloorServingRef`, `SimilarityFloorStatusProfile`, `SimilarityFloorStatus`. All `extra="forbid"`, frozen. Validators: a passed gate has no false validity or expression entry; `live` goes with `real` and `fixture` with `fixture`; `values` present exactly when `status` is `calibrated` and equal to `text.threshold`; a translated value only with `translated_status` `recorded` (then equal to `translated.threshold`), and `recorded` needs both; multi-tenant needs `owner_accepted_deployment_wide`; every string value and map key matches `^[A-Za-z0-9_.:/=+ -]{0,128}$`. Both top-level models are exported, registered for export with mode `serialization`, and have samples in `contracts/samples.py` (the export test requires one sample per model); `npm run gen:schemas` wrote the two schema files, `samples.json` and `contracts.generated.ts`.
- **CLI** (`src/lib/rag/embeddings/cli.ts`, `profile-ops.ts`): `floor` added to the `REFUSAL` prefixes. `record-floor` reads the file (unreadable or not JSON: exit 2), refuses `source` or `population` `fixture` with `floor_refused: fixture_evidence`, a file failing `SimilarityFloorEvidenceSchema` with `floor_refused: invalid_evidence` (the Zod issues are not printed, since they can echo input values), and `--profile` different from `profile.id` with `floor_refused: profile_mismatch`, all exit 1 before any database call; then calls the writer with `cliActor()`. `rollback-floor` prints the restored id or `none`. `floor-status` reads `rag_similarity_floor_status`, the switch from `isEmbeddingProfilesEnabled`, the serving row (active row when on, `LEGACY_PROFILE.id` when off) and the active chunking profiles, and validates the result with the generated `SimilarityFloorStatusSchema` (lazy import). The switch-off warning is printed for `record-floor` only when the profile is not the legacy row, and for `floor-status` only when a non-legacy profile carries a record.

## Command lines and exit codes

| Command | Exit |
|---------|------|
| `npm run rag:embedding -- record-floor <evidence.json> --profile <profileId>` | 0 recorded; 1 refused (local `fixture_evidence`, `invalid_evidence`, `profile_mismatch`, or any SQL `floor_refused: <code>`) or registry unreachable; 2 wrong arguments or the file cannot be read as JSON |
| `npm run rag:embedding -- rollback-floor --profile <profileId>` | 0 rolled back (`restored=<id>` or `restored=none`); 1 refused (`nothing_to_roll_back`, `unknown_profile`, `actor_required`) or registry unreachable; 2 wrong arguments |
| `npm run rag:embedding -- floor-status [--json]` | 0 printed; 1 registry unreachable; 2 wrong arguments |

Output lines (all `[Embedding]`-prefixed, ids, numbers, hashes, statuses and codes only):

```
[Embedding] recorded floor on <id> context_threshold_calibrated=<n> context_threshold_translated_calibrated=<n|none> calibration_id=<sha256>
[Embedding] rolled back floor on <id> restored=<sha256|none>
[Embedding] floor switch: on|off
[Embedding] floor serving: <id> model=<model> dims=<n> status=<status>     (or: floor serving: none)
[Embedding] floor chunking_changed: yes|no|unknown
[Embedding] floor profile <id> status= storage= context_threshold= context_threshold_translated= context_threshold_calibrated= context_threshold_translated_calibrated= calibration_id= recorded_by= recorded_at= previous=yes|no gate_spec_sha256= tenant_key_sha256= golden_manifest_sha256= effective_config_sha256= chunking_changed=
```

### `floor-status --json` shape (plan 04-50 reads it)

One line, one `SimilarityFloorStatus` object:

```json
{
  "schema_version": 1,
  "switch": "on" | "off",
  "serving": { "id": "...", "model": "...", "dims": 1536, "status": "active" } | null,
  "profiles": [
    {
      "id": "...", "model": "...", "dims": 1536, "status": "...", "storage": "legacy_column" | "halfvec",
      "context_threshold": 0.65 | null, "context_threshold_translated": null,
      "context_threshold_calibrated": 0.42 | null, "context_threshold_translated_calibrated": null,
      "calibration_id": "<sha256>" | null, "recorded_at": "<ISO>" | null, "recorded_by": "cli:<user>" | null,
      "has_previous": false, "fitted_on": { FloorFittedOn } | null, "gate_spec_sha256": "<sha256>" | null
    }
  ],
  "chunking_profiles": { "<doc type>": "<chunking profile id>" } | null,
  "chunking_changed": "yes" | "no" | "unknown"
}
```

`switch` is `RAG_EMBEDDING_PROFILES`; `chunking_changed` compares the serving row's recorded `fitted_on.chunking_profiles` with the active chunking profiles (`unknown` when either side is missing).

## Behaviour changes

None on any request path. Recording writes only the two new keys; `context_threshold` and `context_threshold_translated` are never written; no module under `src` outside `src/lib/rag/embeddings` and the generated contracts names a calibrated key (guard gate passes). Both smoke tiers: PASS with `paired.all_zero == true`.

## Gates run

- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors
- `npm run typecheck:new`: no errors
- `node scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-settings-classification.mjs`: ok
- `uv run --directory rag-sidecar --extra chunking pytest -q tests/test_floor_evidence_contract.py tests/test_contract_export.py`: 29 passed
- `npm run gen:schemas`: no diff after the commits
- rag-db, foreground, both deployment modes: `tests/rag-db/similarity-floor-calibration.test.mts` (38 passed: 19 per mode, including one case per refusal code, `other score_calibration keys never change`, `records a calibrated floor and lists it`, `1034 leaves every earlier function body unchanged`, idempotency, grants, definer and search path); `tests/rag-db/similarity-floor-cli.test.mts` (14 passed, including `fixture evidence is refused before any call` and `floor-status --json parses with the generated schema`); `search-path-empty`, `definer-search-path-pglite`, `search-rpc-grants-pglite`, `base-invoker-grants`, `schema-equality` (together with the calibration file: 131 passed); `embedding-cli` and `activation-evidence` (14 passed)
- vitest: `tests/rag/security-definer-search-path.test.ts`, `tests/rag/search-rpc-grants.test.ts` (44 passed); `tests/rag/embeddings/floor-cli-args.test.ts`, `profile-ops-external.test.ts` (17 passed); every test file importing `cli.ts` or `profile-ops.ts` plus the contract-sample tests (`tests/rag/embeddings/`, `admin/rollouts-route`, `canary/lifecycle`, `sync/kick-call-sites`, `finetune/contracts`, `golden-review-contracts`, `query-additions-contracts`, `withdrawn-citation-contract`; 25 files, 381 passed, 8 skipped); `tests/eval-harness.test.ts` (15 passed)
- `npm run test-rag -- --out eval/out/04-48`: PASS, `paired.all_zero` true
- `npm run test-rag -- --fixture-mode ingest --out eval/out/04-48-ingest`: PASS, `paired.all_zero` true
- Not run (out of scope): full vitest (no shared core type, env.ts or test setup changed), full rag-db suite (merge-train CI), workflow check (no workflow changed), UI gates (no UI)

## Deviations

1. **Contract samples** (`rag-sidecar/src/rag_sidecar/contracts/samples.py`, `tests/fixtures/contracts/samples.json`): not in the plan's file list, but `test_contract_export.py` requires one sample per exported model, so both models got a sample and `gen:schemas` rewrote `samples.json`.
2. **Shared test helper** `tests/helpers/floor-evidence.mts`: the synthetic evidence builder used by both rag-db test files (not in the file list).
3. **`FloorServingRef`**: the plan describes `serving` as "`FloorProfileRef` plus `status`"; it is its own model with those four fields, since the models are frozen and `extra="forbid"`.
4. **CLI test harness**: `similarity-floor-cli.test.mts` uses one fake edge for both modes and swaps the database with `useDatabase`, because the app modules keep the edge URL they saw at import time.
5. **`invalid_evidence` from the CLI** prints only the code, not the Zod issues (issues can echo input values; the plan forbids free text in output).

## For plan 04-52 (AGENTS.md wording)

> Migration 1034 (`1034_similarity_floor_calibration.sql`, common file) adds `embedding_profiles.floor_calibration` and `floor_calibration_previous` and the functions `rag_record_similarity_floor`, `rag_rollback_similarity_floor` and `rag_similarity_floor_status`; service role only, not folded into the setup files, redefines nothing and has no re-run rule. `npm run rag:embedding -- record-floor <evidence.json> --profile <id>` records a calibrated floor (live run, real items, passed gate, serving profile) under `score_calibration.context_threshold_calibrated` and `context_threshold_translated_calibrated` only; `rollback-floor --profile <id>` restores the previous record; `floor-status [--json]` shows both values, the calibration id and what the record was fitted on.

## Decisions for STATE

- D-34 record path implemented as planned; refusal prefix `floor_refused`; calibration id = sha256 of the stored evidence's jsonb text.
- The legacy-column row is accepted whatever its status (it serves while `RAG_EMBEDDING_PROFILES` is off); any other row only while `active`.

## Operator actions

- None in this plan. Applying 1034 to a hosted project and running `record-floor` against it are owner steps of plan 04-52. No hosted database was touched; 1034 was applied only to local PGlite databases.

## Deferred

- `recorded_by` is taken from `p_actor` unchecked in SQL; the CLI supplies a sanitized `cli:<user>`, and `floor-status` rejects (registry unavailable) a stored actor outside the token pattern. A SQL-side actor pattern could be added later (low).

## Self-Check: PASSED

- Files exist: `floor_evidence.py`, both schema files, migration 1034 with three functions, both rag-db test files, the parser test.
- Commits `2881b9c9a`, `30e5e23ad`, `f62b115a5`, `b6bfe224e`, `576a7642d`, `3cd0b1eb4` are on `exec/04-48`.
