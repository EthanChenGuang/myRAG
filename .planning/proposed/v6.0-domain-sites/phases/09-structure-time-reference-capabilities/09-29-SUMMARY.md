---
phase: 09-structure-time-reference-capabilities
plan: 29
subsystem: eval-harness
tags: [eval, fixture, cap, seeding, phase9, as-of]
status: complete
requirements: [CAP-10]
requirements-completed: [CAP-10]
branch: exec/09-29
base: 3a73eab10 (origin/exec/09-14 @6475669 + --no-ff merge of origin/exec/09-28 @17e3b69)
requires:
  - phase: 09-05
    provides: cap tenant (descriptor, routing, prechunked and ingest loaders)
  - phase: 09-06
    provides: rag_reference_rule_set_upsert, rag_reference_alias_upsert, rag_reference_rules_for, list functions
  - phase: 09-07
    provides: rag_write_reference_keys, rag_reference_keys, rag_reference_key_state
  - phase: 09-12
    provides: indexDocumentForLookup (references), readReferenceDocumentKeys, ingest-time indexer
  - phase: 09-14
    provides: planReferenceRebuild, runReferenceRebuild
  - phase: 09-17
    provides: origin import on rag_set_document_effective_dates
  - phase: 09-18
    provides: writeImportValidity, IngestInput.importValidity
  - phase: 09-19
    provides: as_of on eval run requests (only while RAG_AS_OF_FILTER is effective)
  - phase: 09-26
    provides: eight cap run configurations
  - phase: 09-27
    provides: cap corpus manifest (validity, reference_file, document_keys, terminology, units)
  - phase: 09-28
    provides: cap golden file (111 items + stub)
provides:
  - capSeedingPlan, stripAsOfFilters, seedCapTenantData, CAP_SEEDING_FILE (eval/harness/cap-fixtures.mts)
  - seedChunkSectionPaths (eval/harness/pglite-supabase.mts)
  - cap-seeding.json in every cap fixture run directory
affects: [09-31, 09-33]
tech-stack:
  added: []
  patterns: [run-config-driven fixture seeding, as-of strip for control runs]
key-files:
  created:
    - tests/eval-cap-seeding.test.ts
  modified:
    - eval/harness/cap-fixtures.mts
    - eval/harness/pglite-supabase.mts
    - eval/harness/run-eval.mts
key-decisions:
  - "Section paths are written with each prechunked version, before the load's relex, so one relex covers current and superseded chunks (rag_relex_candidates returns nothing after the load's relex)."
  - "rebuild_without_document_key counts the 15 versions the manifest keys; the 09-05 stub (no manifest key, no units) is recorded as unkeyed_documents 1."
  - "The as-of strip applies to in-process runs only; the item, its scoring and the report keep the as-of key, only the request drops it."
  - "Rule data written through the SQL functions invalidates the per-tenant reference-rule and terminology caches of the cap tenant key."
metrics:
  started: 2026-12-08T11:26:20Z
  completed: 2026-12-08T14:55:29Z
  duration: 3h29m (about 2h of it the importer test shards)
estimate:
  tokens: 120000
  tasks: 3
actuals:
  tokens: 17100
  tasks: 3
  commits: 5
plan_head_before: 3a73eab108346809032afaabf4f6ca6abec32f25
plan_head_after: bab218b7f1ddd97a1cf69f93822e2f6281ce5c9e
---

# Phase 9 Plan 29: cap tenant seeding, as-of strip and cap-seeding.json Summary

The cap fixture tenant now gets its document-key attribute, rule set, aliases, terminology rows, import validity and reference keys through
the phase's own writers in both fixture modes, exactly when the run configuration turns `RAG_REFERENCE_KEYS` / `RAG_IMPORT_VALIDITY` on;
runs that leave `RAG_AS_OF_FILTER` off send the dated items without their as-of key and count them in `cap-seeding.json`.

Executed on Opus. No migration, no SQL file, no hosted project, no paid or network model call, no deploy, no PR. Only PGlite and the fake
edge. No run configuration, fixture file, gates file, `run-config.mts` or `templated-seed.mts` changed.

## Commits

| Commit | Task | Kind |
|--------|------|------|
| 78c124367 | 1 and 3 | RED: `capSeedingPlan` table over the eight run configurations, `stripAsOfFilters` cases (6 of 8 failed on assertions against stubs) |
| f40c01afa | 1 | GREEN: prechunked seeding, section paths, `cap-seeding.json`, `seedChunkSectionPaths`; PGlite tests both deployment modes |
| 53938c137 | 2 | RED: ingest-mode tests (7 failed on assertions against stubs: rules order, rebuild stop, `RAG_DOC_ATTRIBUTES` derivation) |
| e7b53e826 | 2 | GREEN: ingest seeding through uploads, cap build env, rebuild check |
| bab218b7f | 3 | as-of strip wired into the request, `as_of_stripped` recorded, request tests |

Effective diff (`git diff --name-only 6475669...HEAD`): this plan's four files plus the 09-28 merge files (`09-28-SUMMARY.md`,
`eval/fixtures/cap/golden.jsonl`, `golden.manifest.json`, `split-manifest.json`, `tests/eval-cap-routing.test.ts`), as expected.

## Functions of other plans called (names as their SUMMARYs give them)

- 09-05: `loadIsolatedPrechunkedTenant`, `loadIsolatedIngestTenant`, `withIsolatedTenant`, `isolatedCorpus`, `CAP_TENANT`, `CAP_USER_ID`.
- 09-06: `rag_reference_rule_set_upsert(p_actor, p_tenant_key, p_rules)`, `rag_reference_alias_upsert(p_actor, p_tenant_key, p_rows, p_dry_run)`
  (rows `{ alias, doc_key }` normalized with `normalizeDocumentKey`, as `importReferenceAliases` does), `rag_reference_rules_for(p_tenant_key, false)`
  for the counts, `rag_reference_rule_sets_list` / `rag_reference_aliases_list` in the tests. Actor: the cap fixture user, made admin with an
  `admin_users` row as `seedTemplatedTenant` does.
- 09-07: `rag_write_reference_keys` (through `createIngestWriter(...).writeReferenceKeys`), tables `rag_reference_keys`, `rag_reference_key_state` (read only).
- 09-09: `loadReferenceRules(scope, { withAliases: true, client })`, `invalidateReferenceRules`, `getTerminologyAliasMap(scope, { client })`.
- 09-12: `indexDocumentForLookup({ references: true, tables: false, identifiers: false, ... })` with its seams, `readReferenceDocumentKeys`; the ingest-time indexer in ingest mode.
- 09-14: `planReferenceRebuild({ db, scope })`, `runReferenceRebuild({ db, scope, plan, io, tenantHash })`.
- 09-17/09-18: `writeImportValidity(db, tenantKey, documentId, validity, signal)` (origin `import`), `IngestInput.importValidity`.
- Phase 3.3: `upsertAttributeDefinition`, `rag_set_document_attributes(p_tenant_key, p_document_id, p_attributes)`, `readDocumentAttributes`, `IngestInput.attributes`.
- Terminology: `seedTerminology` (manifest rows, layer `__CAP_TENANT_KEY__` replaced by the cap tenant key), `invalidateTerminologyCache`.

Document-key attribute: **`reference_document_key`** (the rule set's `document_key_attribute`), type **`code`**.

## Seeding order (C-2)

Prechunked: attribute definition, document-key value of every version (current and superseded, through `rag_set_document_attributes`),
rule set, aliases, terminology rows, keys (09-12 builder from the stored section paths), validity. Ingest: attribute definition, rule set,
aliases, terminology rows before the first upload; versions oldest first, each upload carrying `attributes: { reference_document_key }`
and `importValidity`; keys from the ingest-time indexer; then the 09-14 rebuild check. The reversed order (rule set first) stops with
`[Cap Fixtures] reference_file: unknown_attribute` (tested in both deployment modes).

## cap-seeding.json counts from the verifies

| Run | rule_sets | aliases | terminology_rows | document_key_values | validity_versions | key_rows_holds | key_rows_cites | key_units | key_units_missing | unkeyed_documents | as_of_stripped | rebuild_stale | rebuild_without_document_key | rebuild_written |
|-----|----|----|----|----|----|----|----|----|----|----|----|----|----|----|
| cap-all-on prechunked (`eval/out/09-29`) | 1 | 18 | 3 | 15 | 15 | 108 | 51 | 60 | 0 | 1 | 0 | - | - | - |
| cap-all-on ingest (`eval/out/09-29-ingest`) | 1 | 18 | 3 | 15 | 15 | 108 | 51 | 60 | 0 | 1 | 0 | 0 | 0 | 0 |
| cap-reference prechunked (`eval/out/09-29-ref`) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 54 | 1 | 30 | - | - | - |
| cap-reference ingest (`eval/out/09-29-ref-ingest`) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 54 | 1 | 30 | 0 | 0 | 0 |

All single-tenant (the harness default). `key_units` 60 covers the 54 manifest units plus holds pairs of units the manifest does not list;
the ingest and prechunked unit-key sets are equal (verify: `ok ingest seeding 60`; the PGlite test compares the sets in both deployment
modes). Every fixture run exit 0.

## As found on the base

- 09-26 run configurations: `cap-reference` (v2, lexical, version scope, reranker none, query layer off, the five phase switches at
  defaults), `cap-all-on` (keys, expansion on, as-of filter, import validity), `cap-keys`, `cap-expansion`, `cap-as-of`, `cap-validity`,
  `cap-layer` and `cap-proposal` (query layer with date normalize only). None carries `RAG_DOC_ATTRIBUTES`. Plans: all-on/layer/proposal
  `{reference, validity}`; keys/expansion `{reference}`; validity `{validity}`; reference/as-of nothing.
- 09-19 as-of request: `retrieval_filters.as_of` on the eval run request parses to `versionScope { from: D, to: D }` plus the `asOf`
  marker only while `RAG_AS_OF_FILTER` is effective (`config.v2.asOfFilter`, needs `RAG_VERSION_SCOPE`); otherwise the unrecognised-key 400
  (G9-OFF-3). `src/lib/rag/query/filters.ts` holds `asOf` (precheck). 30 cap items carry `as_of`; the main set none.

## Tracer items (Task 1, cap-all-on prechunked)

- Point in time inside the second period: **`cap-en-pit-003`** (as-of 2024-06-15, first hit rank 5).
- Reference lookup: **`cap-en-ref-001`** ("Orrin-Handbook Tessel 3.1", first hit rank 3).
- Verify: `ok tracer 17 24` (17 point-in-time and 24 reference-lookup items at rank 10 or better).

## Gates run

| Gate | Result |
|------|--------|
| `npx next typegen && npx tsc --noEmit -p tsconfig.json` | 0 errors |
| `npm run typecheck:new` | no Phase 1 type errors |
| `npx vitest run tests/eval-cap-seeding.test.ts tests/eval-cap-routing.test.ts` | 33 passed (25 + 8) |
| vitest, every `.test.ts` importing a changed harness module (30 files) | 30 files, 614 passed, 2 skipped |
| node `--test`, the 59 `.test.mts` importing `run-eval` / `cap-fixtures` (directly or through a helper), in 12 shards | 613 tests, 609 pass, 3 skipped, **2 fail pre-existing** (below) |
| node `--test`, the 267 `.test.mts` importing only `pglite-supabase` (one added export), in 20 shards | all pass except **2 pre-existing** (below); `schema-migrations.test.mts` ran in two parts (the whole file exceeds the 10-minute foreground limit; all 23 subtests ok) |
| Fixture: cap-all-on prechunked (`--citations`) + tracer check | exit 0, `ok tracer 17 24` |
| Fixture: cap-all-on ingest (`--citations`) + seeding check | exit 0, `ok ingest seeding 60` |
| Fixture: cap-reference prechunked (`--citations`) + strip check | exit 0, `ok stripped 30` |
| Fixture: cap-reference ingest (`--citations`) | exit 0, as_of_stripped 30, nothing seeded |
| Main smoke prechunked (`--out eval/out/09-29-main --gates-report-only false_refusal_rate`) | gate PASS, `paired.all_zero == true`, no cap-seeding.json |
| Main smoke ingest (`--fixture-mode ingest --out eval/out/09-29-main-ingest`) | gate PASS, `paired.all_zero == true`, no cap-seeding.json |
| `npm run gen:schemas` | no diff |
| check-rag-boundary, check-config, check-language-literals, check-settings-classification | all exit 0 |
| eslint on the four files | 0 errors (warnings only: pre-existing unused names, one test-fake parameter) |
| Acceptance greps | `capSeedingPlan` 1, `seedChunkSectionPaths` 1, `INSERT INTO public.rag_reference` 0/0/0, `stripAsOfFilters` 1; `INGEST_TIME_SWITCHES` removal 0; `git diff --quiet 6475669 -- eval/config/runs eval/harness/templated-seed.mts` exit 0 |

### Pre-existing failures (reproduced on the base 3a73eab in a temporary detached worktree)

- `tests/rag-e2e/defaults-equal-phase54.test.mts`: 2 of 14 fail. `the eval pin of the recorded commit is not readable (128 !== 0)` and
  `{ code: 'commit_not_ancestor', detail: '7417cc15f6ce76e95f9047c972b75ded3710d393' }`: the clone is shallow
  (`git rev-parse --is-shallow-repository` true) and the recorded commit object is absent. Same 2 failures on the base.
- `tests/rag-db/phase54-migrations.test.mts`: 2 of 12 fail (`a database built without the file accepts it applied last ...`, both
  modes) with `1040: apply the reference tenant data and key store migrations first` (the 1040 precheck needs 1037/1038 in that test's
  partial apply order). Same 2 failures on the base. No SQL file changed in this plan.

## Deviations from Plan

1. **[Rule 1 - Bug avoided] Section paths before the load's relex.** The plan writes section paths after supersede and relexes them with
   `relexFixtureChunks`. `rag_relex_candidates` returns only current chunks whose lexical version differs, so after the load's own relex
   it returns nothing and lexical text would not carry the paths. `loadCapPrechunkedTenant` instead wraps the prechunked writer: each
   version's chunk paths are written right after its insert, and the load's single `runFixtureRelex` covers current and (later)
   superseded chunks. Section paths are written in every run (cap-reference included), as planned.
2. **`seedCapTenantData` signature.** `seedCapTenantData(ctx, tenant, manifest, plan, mode)` takes a context (PGlite db for the SQL
   service path, an RPC client of the fake edge, the scope and tenant key) because the builder, `readDocumentAttributes` and
   `writeImportValidity` need an RPC client. It seeds prechunked mode; the ingest seeding is inside `loadCapIngestTenant`. Extra exports:
   `loadCapManifest`, `capChunkSectionPaths`, `readCapKeyUnits`, `readCapSeedingCounts`, `seedCapPrechunkedTenant`, `capIngestBuildEnv`,
   `writeCapSeedingRecord`, `CapSeedingError`, `CAP_TENANT_KEY_PLACEHOLDER`.
3. **Fixture runs with `--citations`** (09-28 decision); the plan's inline Python checks were run unchanged except `uv run --project eval`
   instead of `--directory eval` (relative paths, 09-28 deviation 3).
4. **The 09-05 stub document.** It has no `document_keys` entry and no units, so `planReferenceRebuild` reads `without document key` 1
   for it. `rebuild_without_document_key` is counted over the 15 versions the manifest keys (C-1's "every cap-tenant version has its
   document key" read as every keyed version); the stub is recorded as `unkeyed_documents` 1. Its rebuild state is up to date (stale 0).
5. **Ingest loader.** The shared `loadIsolatedIngestTenant` is kept: the rule data is saved on the first wrapped `ingest` call (the
   edge already serves the new database and the owner exists), each upload's attributes and validity are looked up by its text. The
   rebuild check runs after the shared loader has pointed the edge home, by serving the cap database again with `withIsolatedTenant`
   while the fakes and the cap build env are still installed.
6. **Process switches for the cap build.** `RAG_REFERENCE_KEYS` and `RAG_PIPELINE` are read by the indexer from the process env, not
   from `IngestEnvInput`; `capIngestBuildEnv` returns them as `processEnv` (set and restored around the cap load; in run-eval they already
   equal the run configuration). `RAG_DOC_ATTRIBUTES` and `RAG_IMPORT_VALIDITY` go into the cap tenant's `IngestEnvInput` only.
7. **Cache invalidation.** Because the rule data is written with the SQL functions (not the services), `invalidateReferenceRules` and
   `invalidateTerminologyCache` run for the cap tenant key after seeding.
8. **G9-B-1 extraction counter.** No fake counts date-extraction calls; zero extraction is asserted by counting the extract stage's
   `[Ingest] effective dates from import; extraction skipped` line (15, one per validity version) in both deployment modes.
9. **Validity check scope.** The PGlite test checks all 15 manifest validity entries (handbook, sheet and guide), not only handbook and sheet.
10. **As-of strip scope.** Applied to in-process runs only (`--base-url` runs send items as written; cap items are refused there anyway).
    The strip changes only the request: the item, scoring and report keep the as-of key.
11. **TDD order.** `stripAsOfFilters` GREEN landed in the Task 1 commit (written with the seeding module); the Task 3 commit wires it and
    adds request-level tests, which passed on first run. The ingest code was held out of the Task 1 commit so Task 2 had a real RED.
12. **PGlite tests in vitest.** Both deployment modes run in one vitest file with `vi.resetModules()` and `applyFixtureProcessEnv` per
    mode (one fake edge per mode).

## Known gap (deferred, not in this plan's files)

- At run time the edge switch to and from the cap tenant drops the KB-language and tenant-vocabulary caches only
  (`resetCompareTenantCaches`, 09-05 wiring kept as is). In single-tenant mode a run that mixes main and cap items could reuse the
  `s:default` reference-rule or terminology cache of the other database for up to 60 s. The registered fixture runs load the cap golden
  file only, so they are not affected; plan 09-15/09-31 may add the two invalidations to the switch.

## Threat surface

No new endpoint, auth path or schema. Writes go to in-process PGlite databases only; `cap-seeding.json` holds counts and the fixture mode;
error messages carry a relpath or label and a code word (T-09-235).

## Self-Check: PASSED

- Files: `eval/harness/cap-fixtures.mts`, `eval/harness/pglite-supabase.mts`, `eval/harness/run-eval.mts`, `tests/eval-cap-seeding.test.ts` exist.
- Commits 78c124367, f40c01afa, 53938c137, e7b53e826, bab218b7f are ancestors of HEAD.
