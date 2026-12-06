---
phase: 04-hybrid-retrieval-reranking-calibrated-refusal
plan: 50
subsystem: eval
tags: [gap-closure, calibrated-refusal, similarity-floor, pre-registration, eval]
requires:
  - phase: 04-hybrid-retrieval-reranking-calibrated-refusal
    provides: "04-30 (holdout pass rule), 04-48 (SimilarityFloorEvidence, SimilarityFloorStatus, record-floor, floor-status --json)"
provides:
  - "python -m rag_eval.calibrate refusal --floor-only (+ --gate-spec, --registry-status, --tenant-key, --multi-tenant-judgment, --ledger, --attempts-dir)"
  - "run_floor_calibration, ProductionFloorFit, CalibrationResult.production_floor (left out of the JSON when unset)"
  - "python -m rag_eval.floor_gate evaluate | verify-spec | decision (exit 0, 2, 10, 11, 12)"
  - "eval/config/similarity-floor-gate.json (spec_version 1) and eval/decisions/04-similarity-floor-prereg.md, pushed"
  - "eval/decisions/04-similarity-floor.json and .md at pending_owner (tool-written)"
affects: [04-51, 04-52]
requirements-completed: []
requirements-advanced: [RNK-05, XLG-03]
completed: 2026-12-06
---

# Phase 4 Plan 50: production similarity floor fit and its pre-registered gate (D-34)

The floor fit now runs as a mode of the one fitter (`calibrate refusal --floor-only`), needs no reranker, fits the text and translated floors from one run, and is judged by `rag_eval.floor_gate` against a spec and registration committed and pushed before any real-set run. Everything here ran on fixtures or fake runners; a fixture fit proves wiring only and its evidence is `source: fixture`, void.

04-50 registration: commit=e72e007526e624e31d2b7fc20de5df412c91c87e

## Commits

| Task | RED | GREEN |
|------|-----|-------|
| Contract fix A (`target_false_refusal` is a rate) | `5c504ccc` | `05f97751` |
| Contract fix B (multi-tenant judgment needed only on a passed gate) | `90fe0a15` | `890a7ed5` |
| 1 Tracer: floor-only fit to fixture evidence | `a7ee4ec2` | `5ed3e4f1` |
| 2 Full fit and gate | `46c6bb98` | `ae34f543` |
| 3 verify-spec and decision record | `c57edc40` | `4b078c73` |
| 3 Registration, spec freeze, decision record at pending_owner | | `e72e007526e624e31d2b7fc20de5df412c91c87e` |

Setup: `exec/04-50` from main `0c33d0a0`, merges of `plan/calibrated-similarity-floor` (`7a85460c`, merge `29b3f112`) and `exec/04-48` (`4e37ce02`, merge `9b655729`). 04-30 and 04-48 SUMMARYs present; 06.2-47 SUMMARY present.

Every RED commit failed on assertions (or TypeError/AttributeError/SystemExit from missing parameters), never on a missing module: new modules and functions are looked up with `importlib`/`getattr` and asserted present. RED counts: contract A 1 failed, contract B 1 failed, Task 1 7 failed, Task 2 72 failed, Task 3 13 failed.

## What was built

- **`--floor-only`** (`eval/src/rag_eval/calibrate/refusal.py`, `__main__.py`): `run_floor_calibration` runs the harness on dev and test (`_default_runner`), with threshold refusal forced off and the fixture floor off. It never calls `reranker_identity`, `collect_rows`, `calibrate_cells` or a thresholds or floor-file writer. `--write-thresholds`, `--write-floor` and `--floor-basis translated` with `--floor-only` exit 2 naming the conflict; the six live flags without `--floor-only` exit 2. Without `--floor-only` the tool is unchanged (the three existing calibration test files pass unedited, and a normal result has no `production_floor` key).
- **Classes and basis**: a trace is `translated` when a candidate carries `floor_similarity` and its plan holds a `translated` variant; otherwise `text`. Basis `floor_similarity` for every trace when any candidate in the run carries it (a trace without it is excluded and counted in `excluded_no_similarity`), else `similarity`; `basis_verified` is false when `RAG_QUERY_LAYER=true` appears in the traces and no candidate carries `floor_similarity`.
- **Blocks**: `fit_threshold` at `target_false_refusal` on each class's dev items; `insufficient_data` below the dev minimums, `uncalibrated` when not strictly in (0, 1); dev, holdout, incumbent dev and incumbent holdout rates (false refusal, its bound, false answer, correct refusal) and `holdout_pass_limit` by the existing pass rule. Incumbents from the registry status row (`context_threshold`, `context_threshold_translated`) when valid, else 0.65 / the text incumbent.
- **Served and cells**: `served_both` (each class at its own candidate value) and `served_text_only` (both classes at the text value), incumbent rates at today's values; cells per query language and pairing (`same`/`cross`: query language against the best-scored candidate's language) and split, `gated` for dev cells with at least the cell minimum (20) answerable items.
- **Validity inputs from the traces**: pipeline, refusal floor, query layer, translated floor, embedding-profiles switch, deployment mode, embedding model, distinct `config_hash` count, gate-decided count, lexical version and the four lexical switches.
- **Live inputs**: `--base-url` needs `--gate-spec`, `--registry-status` and `--tenant-key` (exit 2 otherwise). The tenant key is hashed (sha256) and appears nowhere else (test greps result, evidence and output). `profile_verified` needs the registry switch to equal the traces' `RAG_EMBEDDING_PROFILES` state and, with it off, the traces' model to equal the serving model. A live run counts only approved items of the spec's provenances whose split agrees with `assign_split`.
- **Ledger and restart rule**: a live run refuses a start after a ledger line for the spec (`floor_fit_refused: holdout_already_used`), a non-empty out directory (`out_dir_not_empty`) and a third start (`restart_already_used`); counts the start in `<attempts-dir>/<spec sha256>.json` before the harness; appends one `LedgerLine` (`run_id` `<sha12>-04-similarity-floor.holdout-1`, `config_name` `04-similarity-floor.holdout`, `golden_set` `private`, `split` `test`, `registered` true, `plan_sha256` the spec sha256) after the harness returns and before any number is computed. A fixture run writes no ledger line and no attempts file.
- **`floor_gate evaluate`**: the 15 validity codes, GT1 to GT4 (under `gate.translated_expressions`; they decide `translated_status` and which served block and cell list the evidence carries), then G1 to G6 (under `gate.expressions`). Each expression is a named Python function whose docstring quotes the spec's jq string, with jq ordering and null semantics; a parity test runs `jq` on four evidence variants and fails when `jq` is missing. Top-level `status` is `calibrated` only when the text block is calibrated and G3 holds; `values` only then. `strict_cap_report` and `xlg03_gap` are reported, never gated.
- **`floor_gate verify-spec`**: canonical sha256 (sorted keys, compact separators), the fixed line `04-50 gate spec: sha256=<hex>`, every expression, `bound_note` and `restart_rule` verbatim; exit 0 or 12.
- **`floor_gate decision`**: status derived: without evidence `pending_owner`/`owner_declined`, or `not_recorded` with reason `fit_incomplete` (gate `void`) when the ledger holds a line for the spec; with evidence `not_recorded` (gate `void` or `failed`, reasons the false codes or expressions), `pending_owner` (gate `passed`, not yet recorded) or `recorded` (the floor-status file shows the evidence's values on the serving profile; calibration id copied). `shipped_defaults_changed` and `deployment_settings_changed` are false; empty owner-signature line.

## Validity codes and exit codes

Validity: `live_run`, `real_population`, `min_items`, `dev_minimums`, `holdout_minimums`, `pipeline_v2`, `similarity_floor`, `rerank_gate_off`, `one_effective_config`, `profile_verified`, `basis_verified`, `completeness`, `single_use`, `multi_tenant_judgment`, `spec_inputs_match`.

`floor_gate`: 0 passed, 10 an expression false, 11 a validity code false (void), 12 the spec or the registration does not verify, 2 usage. `calibrate refusal --floor-only`: 0 written, 2 usage or refusal (`floor_fit_refused: ...`), 3 harness error.

## Fixture wiring runs (wiring proof only)

| Command | Result |
|---|---|
| `calibrate refusal --floor-only --run-config eval/config/runs/v2-all-off.json --out eval/out/04-50-floor`, then `floor_gate evaluate` | text basis `similarity`, calibrated at 0.16227 (dev 284 answerable / 104 no-answer, holdout 137 / 46), served dev false refusal 0.0493, false answer 0.4519; gate exit 11 (void: `live_run`, `real_population`, `one_effective_config`, `profile_verified`, `single_use`, `spec_inputs_match`) |
| `calibrate refusal --floor-only --run-config eval/config/runs/q62-floor-translated.json --out eval/out/04-50-floor-translated`, then `floor_gate evaluate` | text basis `floor_similarity`, calibrated at 0.17616 (dev 279 / 59, holdout 134 / 17); translated calibrated at 0.58003 (dev 5 / 42, holdout 3 / 26; equals the 06.2-47 fixture value), `translated_status` `gate_failed`; G5A and G5B false; gate exit 11 (void, same codes) |

jq and the tool agree on every registered expression for both evidence files; nothing under `eval/out/` is tracked; the test-split ledger is unchanged.

## Gates run

- `uv run --directory eval pytest -q tests/test_calibrate_floor_production.py tests/test_floor_gate.py tests/test_calibrate_floor.py tests/test_calibrate_refusal.py tests/test_calibrate_holdout.py tests/test_gate_population.py`: 238 passed (before Task 3; Task 3 adds 13 tests, floor_gate + production files 98 passed)
- Full eval suite without `tests/test_parse_fixtures.py`: 4191 passed (15 min, foreground in a background job; `tests/test_parse_fixtures.py` excluded so it does not regenerate eval/fixtures/parse)
- `uv run --directory rag-sidecar --extra chunking pytest -q tests/test_floor_evidence_contract.py tests/test_contract_export.py`: 31 passed
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors; `npm run typecheck:new`: no errors
- `node scripts/ci/check-rag-boundary.mjs`, `node scripts/check-config.mjs`, `node scripts/ci/check-language-literals.mjs`, `node scripts/ci/check-settings-classification.mjs`: exit 0
- `npm run gen:schemas`: no diff after the contract commits
- `node --import tsx --test tests/rag-db/similarity-floor-calibration.test.mts tests/rag-db/similarity-floor-cli.test.mts` (use the changed helper `tests/helpers/floor-evidence.mts`): 52 passed
- vitest on the contract-sample consumers (9 files: `tests/rag/embeddings/bindings`, `finetune/bundle-io`, `finetune/contracts`, `finetune/embed-queries-raw`, `golden-review-contracts`, `query-additions-contracts`, `v2/leg-weights-domain`, `withdrawn-citation-contract`, `ui/monitor-rule-labels`): 179 passed
- `python -m rag_eval.floor_gate verify-spec`: exit 0
- Not run: full vitest and full rag-db (no shared core type, env.ts or test setup changed; merge-train CI), test-rag smoke tiers (no retrieval, ingest or generation code changed), workflow check (no workflow), UI gates (no UI)

## Deviations

1. **Contract fix A** (04-48 file `rag-sidecar/src/rag_sidecar/contracts/floor_evidence.py`): `FloorBasisBlock.target_false_refusal` was typed `FloorRates`; registered G2 compares `.text.dev.false_refusal_rate <= .text.target_false_refusal`, and in jq a number is always below an object, so G2 would have been always true. Now `Rate`; schema, Zod, samples and `tests/helpers/floor-evidence.mts` regenerated or updated.
2. **Contract fix B** (same file): `FloorFittedOn` refused any multi-tenant fit without `owner_accepted_deployment_wide`, so void evidence for that case could not be written, against "the evidence validates in every case". The check moved to `SimilarityFloorEvidence` and applies only when `gate.passed` is true; the SQL writer of 04-48 records only passed evidence, so the recorded guarantee is unchanged.
3. **Gate-decided traces**: a live floor-only run counts traces the rerank gate decided (`rerank_gate_off` validity) instead of raising, so a misconfigured live run ends void with a reason after its ledger line rather than `fit_incomplete`; fixture runs still call `_assert_refusal_off`.
4. **`translated_status`** is `recorded` only when GT1 to GT4 hold and the top-level status is `calibrated` (the contract allows a translated value only beside a text value); GTs true with an uncalibrated text value read `gate_failed`.
5. **`decision`** accepts `--status` together with `--evidence` (the status is then ignored, as the plan says), rather than a mutually exclusive group.
6. **Spec pins** also hold `xlg03_gap_max` 0.02 (the XLG-03 rule's 0.02, used by the gate).

## Deferred

- An eval-only request option that makes the trace carry the floor's value in every v2 configuration (ruling 1, option b).
- Invalidating a record automatically when the retrieval configuration or the chunking moves.
- Per-tenant and per-language floors.
- Fixture runs show two distinct `config_hash` values across traces (`one_effective_config` false) under both run configs; harmless for fixtures, but 04-52 should check that the live deployment yields one (low).

## Decisions for STATE

- D-34 production fit is `calibrate refusal --floor-only`; gate spec `eval/config/similarity-floor-gate.json` spec_version 1, sha256 `ccede233c3a253355fdb63ab1482f266d0a7655eb870cf4de98585fc02ad6181`, registered for 04-52.
- G5A/G5B are a planning-session choice (ruling 2), shown to the owner before 04-52's start phrase; strict 0.05 cap report only.
- Decision record `eval/decisions/04-similarity-floor.json` status `pending_owner`.

## Operator actions

- None in this plan. The live fit, `record-floor` and any switch change are owner steps of 04-52. No `--base-url`, no private golden file, no ledger line, no hosted database.

## Self-Check: PASSED
