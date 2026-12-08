---
phase: 09-structure-time-reference-capabilities
plan: 23
status: complete
requirements: [CAP-04]
branch: exec/09-23
base: 647566944 (origin/exec/09-14 = ci/merge-train-100d 90393042f + 09-14)
migration: none
---

# 09-23 SUMMARY: rag:validity for stored versions, and the import validity carry-forward (CAP-04; D-38, D-48)

Executed on Opus, per the owner's model rule.

## Names used from the dependencies (read from their SUMMARY files)

- Plan 09-02: `IngestConfig.importValidity` (effective: `RAG_IMPORT_VALIDITY=true` under `RAG_INGEST_PIPELINE=unified`), `IngestEnvInput.RAG_IMPORT_VALIDITY`, read through `getIngestDeps().ingestEnv()` and `loadIngestConfig`.
- Plan 09-17: origin `import` on `rag_set_document_effective_dates` (service path, NULL confidence, NULL actor); setter outcomes `set`, `kept_admin`, `kept_import` (migration 1039).
- Plan 09-18: `ImportValidity`, `validateImportValidity`, `importValidityEffective`, `importValidityApplies`, `applyImportValidity`, `writeImportValidity` (returns `set | kept_admin | label_only`, throws `IngestStageError('file_hash_dedup', 'validity_write_failed')` on any refusal), trace fact `IngestTraceFacts.validity: 'import'`.

## What changed

- `src/lib/rag/ingest/versions/validity-cli.ts` (new): `USAGE`, `SWITCH_OFF_LINE`, `parseValidityArgs`, `validityEnabled`, `main` (switch checked before the file is opened; tenant only from `backfillScope`; file error 64, refused file 3, interrupt 1), direct-run block with `.env.local`, SIGINT, SIGTERM.
- `src/lib/rag/ingest/versions/validity-import.ts` (new): `VALIDITY_MAX_ROWS` (50,000), `readValidityFile` (strict local `zod/v3` row frame, values through `validateImportValidity`), `overlappingLineages` (registered period rule), `ValidityStore` and `adminValidityStore` (documents in batches of at most 200 source keys, paged by 1000, filtered by tenant key and source; chunk head count by tenant key and document id), `runValidityImport` (report, then with apply one `writeImportValidity` per version in lineage and version order, a failed version named by id and code word, `scheduleRedisvlInvalidation` once for the versions written).
- `src/lib/rag/ingest/versions/import-validity.ts`: `carryImportValidity(ctx)`, called by `applyImportValidity` when the run carries no validity; `importValidityApplies` is also true once the carry set the trace fact, so the extract stage skips the extraction of an inline run.
- `package.json`: one line `"rag:validity": "tsx src/lib/rag/ingest/versions/validity-cli.ts"`.
- Tests: `tests/rag/ingest/validity-cli.test.ts` (14), `tests/rag-db/validity-import.test.mts` (13, both modes), `tests/rag-e2e/import-validity-carry.test.mts` (7).

No migration, switch, environment variable, route or Config UI file.

## Usage text

```
usage: npm run rag:validity -- --tenant <key> --file <path> [--dry-run | --apply]
  The file is JSON Lines: one { "source_key", "version", "source"?, "effective_from"?, "effective_to"?, "version_label"? } object per line, at most 50,000 rows.
  The report always runs first. Without --apply, or with --dry-run, the command stops after the report (exit 2).
  Exit codes: 0 done, 1 failed, 2 report only, 3 file refused, 64 usage.
  Each version is written in one call; the 60 s statement limit of the setter bounds one version.
```

Switch off: `[RAG Validity] RAG_IMPORT_VALIDITY is off: it needs RAG_IMPORT_VALIDITY=true and RAG_INGEST_PIPELINE=unified; nothing was read or written` (exit 64).

Row codes (file refused whole, exit 3, line numbers and code words only): `invalid_json`, `invalid_row`, `empty_row`, `duplicate_key` (same source, source key and version), `too_many_rows`, `validity_date_invalid`, `validity_window_invalid`, `validity_label_invalid`.

## Validity file contract (decided)

The file is read by the local strict `zod/v3` row schema in `validity-import.ts`; no Pydantic contract is added, as decided by the orchestrator at the index reconciliation (09-PLAN-INDEX.md, "Changes against the research list", row 29).

## Report lines an owner reads before `--apply` (plan 09-33, write run W-33-3)

```
[RAG Validity] target database host: <host of NEXT_PUBLIC_SUPABASE_URL> mode=<single-tenant|multi-tenant>
[RAG Validity] tenant: <sha256 of the tenant key, 12 hex>
[RAG Validity] rows read: N
[RAG Validity] rows valid: N
[RAG Validity] versions found: N
[RAG Validity] versions not found: N
[RAG Validity] versions not ready: N
[RAG Validity] versions unchanged: N
[RAG Validity] versions to set: N
[RAG Validity] versions to set with a label only: N
[RAG Validity] versions kept by admin: N
[RAG Validity] lineages that would overlap: N
[RAG Validity] chunks to update: N
[RAG Validity] largest version chunks: N
[RAG Validity] report only, nothing written
```

With `--apply` the report is followed by `set`, `kept by admin`, `label only` and `failed` counts, and one `version <document id> failed: validity_write_failed` line per failed version. Chunks to update counts the chunks of versions to set that carry a date (a label-only write touches no chunk); the largest version's count is the input for the 60 s estimate.

## Stated limits of the carry-forward, with the test that pins each

1. The progressive final begin (plan 09-18, `callbacks/advance.ts`) writes only the run's own validity and does not call the carry, so a progressive type change dates its final version only through the SQL precedence of the extraction or through this command. Pinned by `tests/rag/ingest/validity-cli.test.ts`, "stated limit of the carry-forward (D-48)" (source check: `writeImportValidity(` present, no `carryImportValidity` or `applyImportValidity`).
2. A queued run whose later callback does not keep the run state runs the extraction, whose write meets `kept_import`; the dates stay equal. Pinned by `tests/rag-e2e/import-validity-carry.test.mts`, "a later extraction write on the carried version meets kept_import and the dates stay equal".

In both cases `rag:validity` is the repair, as 09-GATES.md says.

## Commits

| Task | RED | GREEN |
|------|-----|-------|
| 1 report (command, reader, lookup, period rule) | d11c347b7 | ca296eebb |
| 2A `--apply` | efc09db29 | e0c54f2f8 |
| 2B carry-forward | 623a3e3fd | 3f76c6407 |
| limit pin | 85202ef9a | (test only) |

Task 1 RED carried the CLI module and a stub of the import module with the exported names, so every RED failure is an assertion. The Task 2B negative cases (switch off, other origins, missing or different file hash) passed at RED: they pin today's behaviour.

## Deviations

1. `eval/harness/fake-edge.mts` (not in the plan's file list): three columns (`effective_to`, `effective_dates_origin`, `file_sha256`) added to the documents read allow-list, so the carry's admin-client read of the replaced version is served in the end-to-end harness. Test harness only.
2. The document lookup is an injectable `ValidityStore` (default over the admin client, unit-tested against a recording fake chain); the PGlite database test injects the same read as SQL, because the fake edge's REST allow-list does not serve the `source_key` in-list.
3. The carry end-to-end file runs the multi-tenant fixture only (the admin client is a per-process singleton; the database test covers both modes for the command). The carry reads by tenant key and lineage id, so mode does not change its query.
4. Overlap rule detail: a successor that starts before its predecessor leaves the predecessor an empty period; that inversion counts as an overlap (unit case).

## Gates (foreground, PGlite only)

- `npx vitest run tests/rag/ingest/validity-cli.test.ts tests/rag/ingest/import-validity.test.ts tests/rag/ingest/runner.test.ts tests/rag/ingest/attributes-cli.test.ts tests/rag/effective-dates.test.ts`: 5 files, 121 passed (before the limit pin; validity-cli 14/14 after it).
- `node --import tsx --test` each: `tests/rag-db/validity-import.test.mts` 13/0, `tests/rag-e2e/import-validity-carry.test.mts` 7/0, `tests/rag-e2e/import-validity.test.mts` 2/0, `tests/rag-db/doc-type-change.test.mts` 10/0, `tests/rag-db/effective-dates.test.mts` 19/0, `tests/rag-db/effective-dates-import.test.mts` 26/0, `tests/rag-db/large-version-writer-timeout.test.mts` 6/0, `tests/rag-e2e/phase32-all-off.test.mts` 14/0. (`import-validity` and `phase32-all-off` first failed for want of the sidecar's Python packages; after `uv sync --locked --extra chunking --extra preflight` in `rag-sidecar/` both pass. Environment only.)
- `npx next typegen && npx tsc --noEmit -p tsconfig.json`: 0 errors; `npm run typecheck:new`: no errors.
- `check-rag-boundary`, `check-config`, `check-language-literals`, `check-settings-classification`, `check-identifier-domain-words`: exit 0.
- Smoke tiers (G9-OFF-1): `npm run test-rag -- --fixture-mode ingest --out eval/out/09-23-ingest` and `npm run test-rag -- --out eval/out/09-23`: both exit 0, `paired.all_zero == true` in both `gate.json` files.
- Acceptance greps: all at their expected counts.

## Operator items

- The live run is the owner's write run W-33-3 of plan 09-33 (report first, target host check, then `--apply`). No session ran the command against a hosted database.
