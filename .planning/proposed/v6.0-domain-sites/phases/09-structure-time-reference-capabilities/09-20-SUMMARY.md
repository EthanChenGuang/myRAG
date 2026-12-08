---
phase: 09-structure-time-reference-capabilities
plan: 20
status: complete
requirements: [CAP-04]
branch: exec/09-20
base: 90393042 (origin/ci/merge-train-100d as dispatched; the remote tip had moved on to 202d0622, 90393042 is its ancestor)
migration: none
---

# 09-20 SUMMARY: import validity on backfill manifest rows (CAP-04, manifest path)

Executed inline by one session on Opus, from the dispatcher's brief. No paid call, no database, no migration, no deploy.

## Names used from the dependencies

- Plan 09-02: `IngestConfig.importValidity` (effective only under `RAG_INGEST_PIPELINE=unified`), read through `importValidityEffective(loadIngestConfig(getIngestDeps().ingestEnv()))`.
- Plan 09-03: snapshot field `JobSettingsSnapshot.import_validity` (`{ effective_from?, effective_to?, version_label? }`): same spelling as the planning name. Manifest keys `effective_from`, `effective_to`, `version_label`.
- Plan 09-18: `validateImportValidity`, `importValidityEffective`, `importValidityToSnapshot`, `ImportValidity`, fact `IngestTraceFacts.validity: 'import'`; `beginBackfillDocument` reads the field through `importValidityFromSnapshot` (unchanged).

## What changed

- `backfill/sources.ts`: `SourceItem.importValidity?`; test seam `BackfillSourceDeps.importValidity?: boolean` (else the ingest config, read once per listing). `parseManifestLine(line, validityEnabled)`: off keeps the 09-03 refusal (`manifest_schema` for any own validity key); on validates the three raw keys with `validateImportValidity` and returns its refusal word (`validity_date_invalid`, `validity_window_invalid`, `validity_label_invalid`), then removes the three keys and parses the rest of the row with the generated schema as before. The keys are validated before the schema so a non-calendar date or a 41-character label gets its typed reason, not `manifest_schema`; a null or blank value counts as absent. The value goes on the yielded item.
- `backfill/run.ts`: `RunEntry` picks `importValidity`; for `kind === 'ingest'` an entry with values gets `withImportValidity(settingsFor(docType), value)`, every other job keeps the cached per-doc-type snapshot (sample jobs never carry it). New `validityOverlaps(row, stored, today)` (registered period rule, out-of-order rows count) and `countValidityOverlaps(scope, rows, { signal, now?, client? })`: reads `documents` on the admin client (`source_key, effective_from, effective_to, created_at`), filtered by `tenant_key = scopeKey(scope)` lower-cased, `source = 'config_upload'`, `is_current = true`, `source_key in` pages of at most 100; a failed or unavailable read returns `overlapping: null` and logs a reason word only.
- `routing/settings-snapshot.ts`: `withImportValidity(settings, value)`; no values returns the snapshot object unchanged.
- `wire-defaults.ts`: `import_validity: null` in `JOB_SETTINGS_PHASE32_DEFAULTS`.
- `backfill/orchestrate.ts` (lines changed): the `validityByKey` map beside `attributesByKey` (line 708), its fill in `remembered()` (line 729), the run-entry spread (lines 735-742), the `countValidityOverlaps` import (line 33) and, right after the inventory line, the report line `[Backfill] validity: <n> rows with validity, <m> overlapping periods` (or `overlapping periods: not read`), printed only when a run entry carries validity (lines 747-754).
- `trace.ts` (lines changed): `IngestSpanDetail.validity?` (lines 34-35), `'validity'` in `DETAIL_KEYS` (line 86), `case 'extract'` in `phaseSpanDetail` (lines 125-126). `cleanDetail` unchanged; queued jobs get it through `queue-trace.ts` unchanged.

No migration, table, switch, route, command or CLI flag. No purge hook or inventory row needed (no new store).

## Commits

| Task | RED | GREEN |
|------|-----|-------|
| 1 per-row snapshot | 1ddba29aa | 9cd0858fd |
| 2 refusals, overlap count, report line, trace field | cd8b07af7 | 3d0f295fc |

Follow-up: 750160dac (test lint: unused destructured names).

## Deviations

1. Base sha: the dispatcher named 90393042; `origin/ci/merge-train-100d` had moved to 202d0622 (90393042 is an ancestor). Branched from 90393042 exactly as named.
2. Executed inline from the executor brief instead of spawning `/gsd-execute-phase` subagents (one plan, brief says the brief is the GSD context).
3. The Task 2 typed-refusal and off-identity cases passed at RED: Task 1's GREEN already implemented them (the plan expected `sources.ts` to need nothing new in Task 2). The RED commit still failed on assertions for the overlap, report and trace cases.
4. The RED report-line case was corrected in the GREEN commit: it asserted a tenant filter on every admin read, but the resumed run also reads other tables through the admin client (tier bounds); it now asserts exactly one `documents` read carrying the batch tenant key.
5. `countValidityOverlaps` takes an optional `client` seam (default `getRagDeps().adminClient()`), used by the unit test; the orchestrate test injects the admin client through `setRagDepsForTests`.
6. The orchestrator case is driven as a resumed `running` batch whose `startRunner` throws right after the enqueue, which reaches inventory, the report line and `enqueueRun` without the sample loop.

## Gates (2026-12-08, local only)

| Gate | Result |
|------|--------|
| `npx vitest run tests/rag/ingest/backfill-validity.test.ts` | 24 passed |
| plan list + `ingest-trace` (5 files) | 149 passed |
| every vitest file importing a changed module (29 files) | 581 passed, 1 skipped (pre-existing) |
| `node --import tsx --test tests/rag-e2e/backfill-dry-run.test.mts` / `backfill-run.test.mts` / `phase32-all-off.test.mts` | 26/0, 13/0, 14/0 (pass/fail). A first run before `uv sync` of rag-sidecar failed on the missing sidecar venv; rerun after the sync passed |
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no errors |
| check-rag-boundary, check-config, check-language-literals, check-settings-classification | all exit 0 |
| smoke `npm run test-rag -- --out eval/out/09-20` | exit 0, `paired.all_zero == true` |
| smoke `--fixture-mode ingest --out eval/out/09-20-ingest` | exit 0, `paired.all_zero == true` |
| `npm run gen:schemas` | no diff |
| eslint on the seven touched files | 0 errors (warnings pre-existing style) |

Not run: tests/rag-db (no SQL touched).

## Owner / operator items

None. Hand-off for 09-32/09-33 unchanged: the sidecar image goes first (S33-4) before any manifest with validity is enqueued while the switch is on.
