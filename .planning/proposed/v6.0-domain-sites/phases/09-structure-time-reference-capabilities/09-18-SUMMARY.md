---
phase: 09-structure-time-reference-capabilities
plan: 18
status: complete
requirements: [CAP-04]
branch: exec/09-18
base: 942065c7 (09-02) + merge e668b32f (09-03) + merge 06f698d5 (09-17)
migration: none
---

# 09-18 SUMMARY: import validity through ingestion (application half of CAP-04)

Executed on Opus (Fable at limit), per the owner's model rule.

## Names used from the dependencies

- Plan 09-02: `IngestConfig.importValidity` (effective: `RAG_IMPORT_VALIDITY=true` under `RAG_INGEST_PIPELINE=unified`), `IngestEnvInput.RAG_IMPORT_VALIDITY`, read through `getIngestDeps().ingestEnv()`. Same spelling as the planning name.
- Plan 09-03: `JobSettingsSnapshot.import_validity` (`{ effective_from?, effective_to?, version_label? }`, optional, no default) in `src/lib/rag-eval/contracts.generated.ts`. Same spelling as the planning name; `SnapshotImportValidity` is `NonNullable<JobSettingsSnapshot['import_validity']>`.
- Plan 09-17: origin `import` on `rag_set_document_effective_dates` (service path, NULL confidence, NULL actor) and the outcome `kept_import` of the setter and of `rag_propose_document_effective_dates` (migration 1039).

## What changed

- `src/lib/rag/ingest/versions/import-validity.ts` (new): `ImportValidity`, `ImportValidityRefusal`, `SnapshotImportValidity`, `IMPORT_VALIDITY_FORM_FIELDS`, `validateImportValidity` (reuses `isIsoDate`, `isValidWindow`, `normalizeVersionLabel`), `importValidityEffective`, `importValidityRequested`, `importValidityApplies`, `writeImportValidity`, `applyImportValidity`, `importValidityFromSnapshot`, `importValidityToSnapshot`, `uploadValidityOutsideIngest`, `checkUploadValidity`.
- `types.ts`: `IngestInputBase.importValidity?: ImportValidity`; `IngestTraceFacts.validity?: 'import'`.
- `stages/dedup.ts`: `applyImportValidity(ctx)` after `applyDocumentAttributes(ctx)`, before any chunk.
- `stages/extract.ts`: `recordEffectiveDates` returns before the extraction when `importValidityApplies(ctx)`, setting the trace fact `validity: 'import'` and logging `[Ingest] effective dates from import; extraction skipped` with the document id.
- `queued-context.ts`: record field `importValidity` (shape-bounded: dates by regex, label at most 40, strict object), round trip, put on the rebuilt input. `enqueue.ts`: `queuedInputRecordOf` writes it only when present.
- `callbacks/advance.ts`: `beginBackfillDocument` reads `job.settings.import_validity` through `importValidityFromSnapshot`; the progressive final begin, after the attribute block, refuses with `validity_not_enabled` while the switch is off, validates the record value again and calls `writeImportValidity` for the new document id before the record is saved again.
- `versions/effective-dates.ts`: origin `import`, decision `keep_import` (after `keep_admin`), outcome `kept_import` mapped from both SQL calls; `originOf` reads `import`; module comment names the third origin.

No migration, table, switch, route, command or CLI flag. The barrel export stays plan 09-21's.

## Commits

| Task | RED | GREEN |
|------|-----|-------|
| 1 inline write, extraction skip | f527158b6 | 0a5c774f7 |
| 2 queued, backfill, progressive, resumed | 07fb87192 | 85e71c556 |
| 3 origin import, switch off, upload checker | 45e763c1a | f6afeca45 |

The e2e file's nested-run fix (child env without `NODE_TEST_CONTEXT`) is 1090d1187; the final gate lines of this SUMMARY are the docs commit after it.

## Decisions under standing authority (owner may overturn)

1. The label setter's answer is read in the shapes `writer.isTenantAdmin` accepts (boolean, `[boolean]`, `[{ fn: boolean }]`): the PGlite fixture edge wraps the scalar, so a strict `=== true` failed every e2e run. Same helper for `rag_is_tenant_admin` in `checkUploadValidity`.
2. `writeImportValidity` always throws `validity_write_failed` on a refusal or an unknown outcome; no SQL code word is passed through (the plan allowed either). The database message never leaves.
3. The progressive final begin validates the record value again (`validateImportValidity`) before writing, so a tampered stored record is refused there too (T-09-143), not only in `file_hash_dedup`.
4. Coverage split: the backfill begin is proven end to end (a staged backfill job whose snapshot carries `import_validity`, claimed and begun through the advance callback, both modes) plus a source-order unit check; the resumed run is proven in the unit file (the fake begin answers `resumed`, the setter call repeats with the same arguments). The plan listed the backfill begin as a unit case and the resumed case as end to end.
5. The e2e file spawns one child process per deployment mode (the Supabase admin client is a process singleton bound to one edge); each child runs inline, queued, backfill-begin and progressive cases on its own PGlite database. Single-tenant runs remove the earlier mixed-fixture rows between cases so the next upload is not a file-hash skip.
6. TDD: the Task 1 RED commit carries the stub module with the exported names, as the plan says; the Task 2 RED tests for the tampered value and the resumed run passed at RED because Task 1 already validated at begin.

## Gates

- `npx vitest run tests/rag/ingest/import-validity.test.ts` (28 tests) plus every vitest file importing a touched module and the plan's list: 21 files, 417 passed, 1 skipped (pre-existing skip).
- `node --import tsx --test tests/rag-e2e/import-validity.test.mts`: both modes, 4 cases each (inline, queued, backfill begin, progressive), all pass. The parent run (`node --import tsx --test tests/rag-e2e/import-validity.test.mts`, one child per mode): pass 2, fail 0.
- `node --import tsx --test tests/rag-e2e/queued-fixed-tracer.test.mts`: pass 8, fail 0.
- `node --import tsx --test tests/rag-e2e/phase32-all-off.test.mts`: pass 14, fail 0.
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors; `npm run typecheck:new`: no errors.
- `check-rag-boundary`, `check-language-literals`, `check-config`, `check-settings-classification`: ok.
- Smoke tiers (rule G9-OFF-1): `npm run test-rag -- --out eval/out/09-18` and `--fixture-mode ingest --out eval/out/09-18-ingest`: both exit 0, `paired.all_zero == true` in both `gate.json` files.
- Acceptance greps: all at or above their expected counts (`decideEffectiveDateProposal` in import-validity.ts: 0).
- Local setup: `uv sync --directory rag-sidecar --locked --extra chunking --extra preflight` (as pr-smoke does) for the tiered worker; tiktoken cache filled first.

## Deferred / owner items

- None owner-only. No paid step, no live database write.
- Plan 09-20 writes `import_validity` into backfill snapshots (via `importValidityToSnapshot`) and shows the `validity` trace fact; plan 09-21 calls `checkUploadValidity` and `uploadValidityOutsideIngest` from the upload routes and exports them from the barrel.
