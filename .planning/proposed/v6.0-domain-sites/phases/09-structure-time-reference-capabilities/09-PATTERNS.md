# Phase 9: Structure, Time & Reference Capabilities - Pattern Map (plans 09-02 to 09-33)

**Mapped:** 2026-12-06
**Checkout read:** branch `plan/phase-09` (trunk `main` plus planning records; trunk migrations end at 1033). Line numbers are of this checkout.
**Plans covered:** 09-02 to 09-33 (plan 09-01 is done; its map is `09-01-PATTERNS.md`).
**Files analyzed:** about 150 new or modified files, grouped into 118 rows below.
**Analogs found:** 113 / 118 rows (5 rows have no analog; see "No Analog Found").
**Tracked-source gate:** every analog path named here was checked with `git ls-files --error-unmatch` in this session. No mirror path is used.

How to read the evidence tags:

- **(V)** the lines were opened in this session and the excerpt or statement is taken from them.
- **(C)** the analog and its lines are taken from a research part (`09-RESEARCH-C.md`, `-B.md`, `-X.md`), which verified them; the file is tracked, but the lines were not opened again here. Open them before copying.

Where this map found the code to differ from what a research part says, the difference is listed in "Corrections to the research parts" at the end. Read that section before planning 09-15, 09-17 and 09-22.

Names of new objects (tables, functions, files) are the proposals of `09-RESEARCH.md`; the planner fixes them.

---

## File Classification

### Wave 1: shared scaffolding

| Plan | New/Modified file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|---|
| 09-02 | `src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js` (mod) | config | transform | the `RAG_INJECTION_RULE_SET` and `RAG_VERSION_SCOPE` lines in the same files | exact |
| 09-02 | `scripts/rag/env-manifest.json` (mod) | config | transform | entry `RAG_INJECTION_RULE_SET`, lines 1664-1678 | exact |
| 09-02 | `config/rag/settings-classification.json`, `eval/config/rag-eval-env.json` (mod) | config | transform | entries `RAG_VERSION_SCOPE` (1030, 236), `RAG_DOC_ATTRIBUTES` (140-141) | exact |
| 09-02 | `src/lib/rag/config.ts`, `src/lib/rag/deps.ts`, `src/lib/rag/types.ts` (mod) | config | transform | `parseTuningSwitches`, `config.ts:1279-1312` | exact |
| 09-02 | `src/lib/rag/ingest/config.ts`, `src/lib/rag/ingest/deps.ts` (mod) | config | transform | `RAG_INJECTION_RULE_SET` in `ingest/config.ts:29, 70, 131, 314` | exact |
| 09-02 | `src/lib/rag/v2/tuning-params.ts`, `src/lib/rag/v2/config-hash.ts` (mod) | utility | transform | `tuning-params.ts:112-124` (conditional spread) | exact |
| 09-02 | `eval/harness/run-config.mts` (mod) | config | transform | `PHASE54_SWITCH_VALUES`, lines 164-173 | exact |
| 09-02 | `tests/rag-e2e/defaults-equal-phase54.test.mts` (mod, one map) | test | - | itself, `LATER_PIN_ADDITIONS`, lines 54-61 | exact |
| 09-02 | `tests/ui/config-phase9-switches.test.ts` (new) | test | request-response | `tests/ui/config-phase54-switches.test.ts` | exact |
| 09-02 | `tests/eval-phase9-run-configs.test.ts` (new) | test | transform | `tests/eval-phase54-run-configs.test.ts` | exact |
| 09-02 | `tests/rag/v2/config-hash-phase9.test.ts` (new) | test | transform | `tests/rag/v2/config-hash-layer2.test.ts`, `config-hash-attribute-filter.test.ts` | exact |
| 09-02 | `tests/rag/query/stage-names.test.ts`, `tests/rag/config.test.ts` (mod) | test | - | themselves | exact |
| 09-02 | `src/lib/rag/config-gate/rag-affecting.generated.json`, generated region of `README_RAG_PIPELINE.md` (generated) | config | - | regenerate: `node scripts/check-config.mjs --write-rag-affecting`, `node scripts/rag/gen-pipeline-doc.mjs` (C) | exact |
| 09-03 | `rag-sidecar/src/rag_sidecar/contracts/parse_eval.py` (mod) | model | transform | `BackfillManifestEntry.attributes`, lines 15-34 | exact |
| 09-03 | `rag-sidecar/src/rag_sidecar/contracts/queue.py`, `retrieval.py`, `eval_run.py`, `samples.py` (mod) | model | transform | `queue.py:65-70`, `retrieval.py:292-320` (C) | exact |
| 09-03 | new contract module for the tenant reference file | model | file-I/O | `rag-sidecar/src/rag_sidecar/contracts/templated.py` (`TenantRulesFile`) | exact |
| 09-03 | `rag-sidecar/schemas/*`, `src/lib/rag-eval/contracts.generated.ts`, `tests/fixtures/contracts/samples.json` (generated) | model | - | regenerate: `npm run gen:schemas` | exact |
| 09-03 | `src/lib/rag/ingest/backfill/sources.ts` (mod) | utility | file-I/O | `parseManifestLine`, lines 426-436; off guard after `filters.ts:257-259` | exact |
| 09-04 | `tests/rag-e2e/phase9-defaults-probe.mts` (new) | test | request-response | `tests/rag-e2e/phase54-defaults-probe.mts` (1,058 lines) | exact |
| 09-04 | `tests/rag-e2e/defaults-equal-phase9.test.mts`, `.reference.json` (new) | test | request-response | `tests/rag-e2e/defaults-equal-phase54.test.mts`, `.reference.json` | exact |
| 09-05 | `eval/harness/cap-fixtures.mts` (new) | utility | file-I/O | `eval/harness/q62-fixtures.mts` | exact |
| 09-05 | `eval/harness/run-eval.mts` (mod) | utility | request-response | itself, the fourth isolated tenant (lines 165, 599-912, 1553-1561) (C) | exact |
| 09-05 | `tests/eval-cap-routing.test.ts` (new) | test | transform | `tests/eval-q62-compare-routing.test.ts` | exact |
| 09-05 | `tests/rag-db/cap-fixture-tenant.test.mts` (new) | test | CRUD | `tests/rag-db/q62-compare-tenant.test.mts`, `q62-fixture-isolation.test.mts` | exact |
| 09-05 | stub files under `eval/fixtures/cap-corpus/`, `eval/fixtures/cap/` (new) | fixture | file-I/O | `eval/fixtures/q62-compare-corpus/` (manifest and one document) | exact |
| 09-06 | migration "reference tenant data" (new) | migration | CRUD | `supabase/migrations/1001_phase33_schema.sql` (tables), `1002_tenant_rule_functions.sql` (functions, grants), `0854_identifier_index.sql:28-52` (pattern table checks, guard trigger) | exact (composed) |
| 09-06 | `tests/rag-db/reference-rules.test.mts`, `reference-aliases.test.mts` (new) | test | CRUD | `tests/rag-db/phase33-schema.test.mts`, `tests/rag-db/identifier-patterns.test.mts` | role-match |
| 09-07 | migration "reference key store and phase registration" (new) | migration | CRUD, batch | `0860_write_indexers.sql:60-155` (writer), `1021_injection_verdicts.sql:198-270` (inventory body), `0986_tenant_doc_types_access.sql:92-177` (readiness body) | exact (composed) |
| 09-07 | `tests/rag-db/reference-keys-writer.test.mts` (new) | test | CRUD | `tests/rag-db/identifier-index.test.mts` | role-match |
| 09-07 | `tests/rag-db/phase9-purge.test.mts` (new) | test | batch | `tests/rag-db/phase33-purge.test.mts` | exact |
| 09-07 | `tests/rag-db/access-catalog-sentinel.test.mts`, `access-readiness.test.mts`, `access-migrations-apply.test.mts` (mod) | test | - | themselves (lists at sentinel lines 34-40, 43-63, 86-233) | exact |
| 09-07 | `scripts/ci/check-rag-boundary.mjs` (mod) | config | - | `TABLE_LOOKUP_RPCS`, lines 175-181 | exact |
| 09-08 | `src/lib/rag/references/rules.ts` (new) | utility | transform | `src/lib/rag/ids/normalize.ts` (shape only; its rules must not be copied), `src/lib/rag/ingest/rules/` grammar helpers | role-match |
| 09-08 | `src/lib/rag/references/validate.ts` (new) | utility | transform | `src/lib/rag/identifiers/validate.ts`, `src/lib/rag/identifiers/patterns.ts:205-233` (probe) | exact |
| 09-08 | `src/lib/rag/references/match.ts` (new) | service | event-driven (worker) | `src/lib/rag/patterns/tenant-line-pattern.ts:197-243` | exact |
| 09-08 | `src/lib/rag/identifiers/probe-worker.ts` (mod) | utility | event-driven (worker) | itself, lines 25-53, 93-125 | exact |
| 09-08 | `config/rag/reference-keys.json` and its loader (new) | config | file-I/O | `config/rag/attribute-filter.json`, `config/rag/boilerplate-rules.json` (numbers-only files) and their loaders (C) | role-match |
| 09-08 | `scripts/ci/identifier-domain-words.json` (mod, scan list) | config | - | itself | exact |
| 09-08 | `tests/rag/references/{rules,validate,worker-captures}.test.ts` (new) | test | transform | `tests/rag/patterns/tenant-line-pattern.test.ts`, `tests/rag/identifiers/{validate,patterns}.test.ts` | exact |
| 09-17 | migration "import origin for effective dates" (new) | migration | CRUD | `supabase/migrations/0807_effective_dates.sql:44-198` (both bodies), `1031_large_version_writer_timeouts.sql:54` | exact |
| 09-17 | `tests/rag-db/effective-dates-import.test.mts` (new) | test | CRUD | `tests/rag-db/effective-dates.test.mts` | exact |
| 09-17 | `tests/rag-db/large-version-writer-timeout.test.mts` (mod) | test | - | itself, with `tests/helpers/large-version-writers.ts` | exact |
| 09-25 | `eval/reports/phase-09-live/{measurements,prices-09-25,operations}.md` (new) | record | batch | `eval/reports/phase-10-live/{baseline-eval,prices-10-07,operations}.md` | exact |
| 09-25 | scripts under `eval-legal/phase-09/scripts/` on `ops/orchestrator-briefs` (new, other branch) | script | batch | `origin/ops/orchestrator-briefs:eval-legal/phase-10/scripts/{common,bm25,providers,exp2}.py` (C; not in this checkout) | exact |

### Waves 2 to 6: capability C

| Plan | New/Modified file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|---|
| 09-09 | `src/lib/rag/references/service.ts` (new) | service | CRUD | `src/lib/rag/ingest/rules/service.ts` | exact |
| 09-09 | `src/lib/rag/references/load.ts` (new) | service | CRUD (cached read) | `src/lib/rag/ingest/rules/load.ts`; cache shape of `src/lib/rag/identifiers/patterns.ts:278-316` (C) | exact |
| 09-09 | `src/app/api/rag/admin/reference-rules/route.ts`, `reference-aliases/route.ts` (new) | route | request-response | `src/app/api/rag/admin/section-rules/route.ts` with `_tenant-data/lib.ts` | exact |
| 09-09 | `src/app/api/rag/admin/reference-rules/test/route.ts` (new) | route | request-response | `src/app/api/rag/admin/identifier-patterns/test/route.ts` | exact |
| 09-09 | `src/lib/rag/terminology/aliases.ts` (new) | service | transform | `src/lib/rag/terminology/lexicon.ts:115-127, 183-187` | role-match |
| 09-09 | `src/lib/rag/index.ts` (mod, exports) | config | - | itself, line 150 (`getTerminologyLexicon`) (C) | exact |
| 09-09 | `tests/rag/references/{routes,load,aliases}.test.ts` (new) | test | request-response | `tests/api/identifier-patterns.test.ts`, `tests/rag/terminology/lexicon.test.ts` | role-match |
| 09-10 | migration "reference read functions" (new) | migration | request-response | `rag_table_lookup` in `0936_identifier_document_filter.sql:950-1113` | exact |
| 09-10 | `tests/rag-db/reference-lookup.test.mts`, `reference-cited.test.mts` (new) | test | request-response | `tests/rag-db/table-lookup.test.mts`, `exact-id-lookup.test.mts`, `source-recheck.test.mts` | exact |
| 09-11 | `src/lib/rag/references/transfer.ts`, `cli.ts` (new) | CLI | file-I/O | `src/lib/rag/ingest/rules/transfer.ts`, `cli.ts` | exact |
| 09-11 | `package.json` (mod, one script) | config | - | line 17, `"rag:rules": "tsx src/lib/rag/ingest/rules/cli.ts"` | exact |
| 09-11 | `tests/rag/references/transfer.test.ts` (new) | test | file-I/O | `tests/rag/ingest/rules-cli.test.ts` | exact |
| 09-12 | `src/lib/rag/references/build.ts` (new) | utility | transform | `indexIdentifiers` / `indexTables` in `src/lib/rag/ingest/write-indexers.ts:68-100` | role-match |
| 09-12 | `src/lib/rag/ingest/write-indexers.ts`, `stages/embed-write.ts`, `writer.ts` (mod) | service | CRUD | themselves: `write-indexers.ts:60-67` (warn, never fail), `embed-write.ts:646` | exact |
| 09-12 | `tests/rag/references/build.test.ts` (new) | test | transform | `tests/rag/ingest/attribute-identifier-feed.test.ts` | role-match |
| 09-12 | `tests/rag-e2e/reference-keys-ingest.test.mts` (new) | test | CRUD | `tests/rag-db/section-rules-ingest.test.mts` | role-match |
| 09-13 | `src/lib/rag/references/resolve.ts` (new) | service | request-response | `runAttributeResolveStage` (called at `v2/stages/query.ts:344-353`); tests `tests/rag/v2/attribute-resolve-stage.test.ts` | exact |
| 09-13 | `src/lib/rag/references/lookup.ts` (new) | service | request-response | `src/lib/rag/retrieval/table-lookup.ts`, `src/lib/rag/retrieval/source-recheck.ts:40-51` | exact |
| 09-13 | `src/lib/rag/v2/stages/query.ts`, `pipeline.ts`, `config-hash.ts`, `result.ts` (mod) | service | request-response | themselves: `query.ts:323-361`, `pipeline.ts:176-178, 317-319`, `config-hash.ts:269-283` | exact |
| 09-13 | `tests/rag/references/resolve.test.ts`, `tests/rag/v2/params-hash.test.ts` (mod), `tests/rag-e2e/reference-unresolved.test.mts` (new) | test | request-response | `tests/rag/v2/attribute-resolve-stage.test.ts`, `config-hash-attribute-filter.test.ts` | exact |
| 09-14 | `src/lib/rag/references/rebuild.ts`, `rebuild-cli.ts` (new) | CLI | batch | `src/lib/rag/ingest/lookup-backfill.ts` (keyset runner), `src/lib/rag/ingest/attributes/cli.ts` (report first, `--apply`) | exact (composed) |
| 09-14 | `tests/rag-db/reference-rebuild.test.mts` (new) | test | batch | `tests/rag-db/attributes-import.test.mts`, `tests/rag-db/chunking-retire-cli.test.mts` (C, from plan 09-01) | role-match |
| 09-15 | `src/lib/rag/v2/stages/search.ts` (mod) | service | request-response | itself: `exact_id_lookup` at 1137-1163, `hitFromLookupRow` 473-500, `otherLists` 1231-1237, reserve 1279-1300 (C) | exact |
| 09-15 | `src/lib/rag/backend/registry.ts`, `backend/types.ts` (mod) | utility | request-response | `registry.ts:31-52` | exact |
| 09-15 | `src/app/api/internal/rag/run/route.ts` (mod) | route | request-response | itself (trace block of `identifierFilter`) (C) | exact |
| 09-15 | `tests/rag/v2/reference-leg.test.ts` (new), `tests/rag/backend/registry.test.ts` (mod) | test | request-response | `tests/rag/v2/exact-id-rrf.test.ts`, `search-terminology-reserve.test.ts`, `search-backend.test.ts` | exact |
| 09-16 | `src/lib/rag/references/expand.ts` (new) | service | request-response | `expandParents` as called at `v2/stages/context.ts:435-457`; `selectWithinBudget` in `context/budget.ts:51-110` | role-match |
| 09-16 | `src/lib/rag/v2/stages/context.ts`, `src/lib/rag/context/assemble.ts`, `src/lib/rag/types.ts` (mod) | service | request-response | themselves: `context.ts:435-462, 463-519, 550-681` | exact |
| 09-16 | `config/rag/language-packs.json`, `rag-sidecar/config/rag/language-packs.json`, `src/lib/rag/lang/texts.ts` (mod) | config | - | the `notices.*` entries and `fixedText(key, language)` (C) | exact |
| 09-16 | `tests/rag/v2/reference-expand.test.ts` (new) | test | request-response | `tests/rag/v2/context-stages.test.ts`, `document-budget.test.ts` | exact |

### Waves 2 to 6: capability B

| Plan | New/Modified file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|---|
| 09-18 | new validation module under `src/lib/rag/ingest/versions/` | utility | transform | `src/lib/rag/ingest/versions/effective-dates.ts` (`isIsoDate`, `isValidWindow`, `normalizeVersionLabel`, lines 90-117, 246-251) (C) | exact |
| 09-18 | `src/lib/rag/ingest/stages/dedup.ts`, `callbacks/advance.ts` (mod) | service | CRUD | `applyUploadScopes` in `src/lib/rag/ingest/scopes/upload.ts:150-160`; call site `dedup.ts:50-54` | exact |
| 09-18 | `src/lib/rag/ingest/stages/extract.ts` (mod) | service | CRUD | itself, `recordEffectiveDates`, lines 21-55, 140 | exact |
| 09-18 | `src/lib/rag/ingest/queued-context.ts`, `enqueue.ts`, `types.ts` (mod) | model | CRUD | the `scopes` / `accessKeys` fields: `queued-context.ts:42-45, 64-70, 194-197` | exact |
| 09-18 | `tests/rag/ingest/import-validity.test.ts`, `tests/rag-e2e/import-validity.test.mts` (new) | test | CRUD | `tests/rag/effective-dates.test.ts`, `tests/rag-db/upload-scopes.test.mts` | role-match |
| 09-19 | `src/lib/rag/query/filters.ts` (mod) | utility | request-response | itself: `parseRetrievalFilters` 251-262, `effectiveVersionScope` 393-403 | exact |
| 09-19 | `src/lib/rag/backend/types.ts`, `src/lib/rag/types.ts` (mod) | model | - | `RetrievalFilterInput`, `backend/types.ts:34-38` (C) | exact |
| 09-19 | `src/app/api/chat/route.ts`, `embed/chat/route.ts`, `internal/rag/run/route.ts` (mod) | route | request-response | `chat/route.ts:2604`, `run/route.ts:150-170` (`toFilterBody`) (C) | exact |
| 09-19 | `src/lib/rag/v2/pipeline.ts`, `v2/stages/query.ts` (mod) | service | request-response | `effectiveOnFor` call sites, `query.ts:423-431` (C) | exact |
| 09-19 | `tests/rag/query/filters-as-of.test.ts` (new) | test | transform | `tests/rag/query/filters-attributes.test.ts` | exact |
| 09-20 | `src/lib/rag/ingest/backfill/sources.ts`, `backfill/run.ts` (mod) | service | batch | `checkAttributes` in `run.ts:294-300` and its use at 309-316 | exact |
| 09-20 | `src/lib/rag/ingest/routing/settings-snapshot.ts`, `wire-defaults.ts` (mod) | utility | transform | `settings-snapshot.ts:91-94` (`access_keys`, `omitDefaultFields`) | exact |
| 09-20 | `tests/rag/ingest/backfill-validity.test.ts` (new) | test | batch | `tests/rag/ingest/settings-snapshot.test.ts`, `backfill-inventory.test.ts` | role-match |
| 09-21 | `src/app/api/upload/route.ts`, `src/app/api/process-document/route.ts` (mod) | route | request-response | the `attributes` form field: `upload/route.ts:231-239, 267-271` | exact |
| 09-21 | `tests/rag/routes/upload-validity.test.ts` (new) | test | request-response | `tests/rag/upload-attributes.test.ts`, `tests/rag/upload-scopes.test.ts` | exact |
| 09-22 | migration "as-of check for candidate chunks" (new) | migration | request-response | `rag_source_recheck` in `1023_source_recheck_access_groups.sql:30-72` | exact |
| 09-22 | new client beside `src/lib/rag/retrieval/source-recheck.ts` | service | request-response | `source-recheck.ts:40-99` | exact |
| 09-22 | `src/lib/rag/v2/stages/search.ts`, `binding-legs.ts` (mod) | service | request-response | `versionScopeArg` spread at `search.ts:1150`; `backend/pgvector.ts:68-72` | exact |
| 09-22 | `tests/rag-db/as-of-legs.test.mts` (new) | test | request-response | `tests/rag-db/version-scope.test.mts`, `version-scope-e2e.test.mts` | exact |
| 09-22 | `tests/rag/v2/search-as-of.test.ts` (new), `tests/rag-db/embed-version-scope.test.mts` (mod) | test | request-response | `tests/rag/v2/search-backend.test.ts`, `binding-legs.test.ts` | exact |
| 09-23 | new CLI beside `src/lib/rag/ingest/attributes/` | CLI | batch | `src/lib/rag/ingest/attributes/cli.ts` and `import.ts` | exact |
| 09-23 | its tests | test | batch | `tests/rag/ingest/attributes-cli.test.ts`, `tests/rag-db/attributes-import.test.mts` | exact |
| 09-24 | `src/lib/rag/query/run-layer.ts`, `query/plan.ts` (mod) | service | request-response | `normalizeRelativeDates` (`query/dates.ts:208-242`), `findDateSpans` (`ingest/extractors/dates.ts:34-76`), `mergeLayerDateRange` (`query/layer-filters.ts:29-39`) (C) | role-match |
| 09-24 | `src/lib/rag/v2/stages/search.ts` (mod, retry) | service | request-response | the identifier filter fallback, `search.ts:1214-1219` | exact |
| 09-24 | `tests/rag/query/as-of-proposal.test.ts` (new) | test | transform | `tests/rag/query/run-layer.test.ts`, `subq-filters-versions.test.ts` | role-match |

### Waves 2 to 8 and after: the proof, documentation, live verification

| Plan | New/Modified file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|---|
| 09-26 | `eval/config/phase9-comparison.json` (new) | config | - | `eval/config/phase54-comparison.json` (schema version 2) | exact |
| 09-26 | `eval/config/phase9-gates.json` (new) | config | - | `eval/config/phase33-gates.json` | exact |
| 09-26 | `eval/src/rag_eval/phase9_gate.py`, `eval/tests/test_phase9_gate.py` (new) | utility | batch | `eval/src/rag_eval/phase33_gate.py` (749 lines), `eval/tests/test_phase33_gate.py` | exact |
| 09-26 | `eval/config/runs/cap-*.json` (new) | config | - | `eval/config/runs/q62-*.json`, `access-groups-on.json` | exact |
| 09-26 | `eval/config/latency-budgets.json` (mod) | config | - | itself (report-only stage rows) | exact |
| 09-27 | `eval/fixtures/cap-corpus/{en,it,zh}/*.md`, `manifest.json` (new) | fixture | file-I/O | `eval/fixtures/q62-compare-corpus/` (`manifest.json:31-37`, `en/q62c-rules-tarn.v1.en.md`), `eval/fixtures/corpus/en/versioned-note.v1.en.md` (C) | role-match |
| 09-28 | `eval/fixtures/cap/golden.jsonl`, `golden.manifest.json`, `split-manifest.json` (new) | fixture | file-I/O | `eval/fixtures/golden.jsonl` (item `en-version-compare-001`), `golden.manifest.json` (C) | role-match |
| 09-29 | `eval/harness/cap-fixtures.mts`, `run-eval.mts`, `pglite-supabase.mts` (mod) | utility | CRUD | `writeEffectiveDates` in `q62-fixtures.mts:244-258`; loaders at 266-275, 308, 356 (C) | exact |
| 09-29 | `tests/eval-cap-seeding.test.ts` (new) | test | CRUD | `tests/eval-q62-arms.test.ts`, `tests/rag-db/q62-compare-tenant.test.mts` | role-match |
| 09-30 | `tests/rag-db/phase9-two-tenant.test.mts` (new) | test | CRUD | `tests/rag-db/phase33-two-tenant.test.mts` | exact |
| 09-30 | `tests/rag-db/access-canary-matrix.test.mts`, `v2-two-tenant-matrix.test.mts` (mod) | test | - | themselves (`PATH_ENV`; `Path` list at `v2-two-tenant-matrix.test.mts:65-89, 168-213`) (C) | exact |
| 09-31 | `eval/reports/phase-09/` (new, run output) | record | batch | `eval/reports/phase-05.4/`, `eval/reports/phase-04.2/gates.json` (C) | exact |
| 09-32 | `AGENTS.md`, `README_RAG_PIPELINE.md`, `tests/rag/agents-guide.test.ts` (mod) | docs | - | `AGENTS.md` section 6 blocks "Retrieval tuning (Phase 4.2)" and "Templated collections (Phase 3.3)"; `agents-guide.test.ts:140-214` (C) | exact |
| 09-32 | hand-off note in the phase directory (new) | docs | - | none in the product; outline in `09-RESEARCH-X.md`, "C-4", second list | none |
| 09-33 | `eval/reports/phase-09-live/live-verification.md`, `operations.md` (new) | record | - | `09-01-CHECKPOINT.md` (owner steps, answer phrases), `eval/reports/phase-10-live/site.md`, `operations.md` (C) | exact |

---

## Pattern Assignments

Excerpts that several plans share are in "Shared Patterns" (S-1 to S-9). Each plan section names the shared patterns it uses and then gives its own.

### Plan 09-02: switches of the run, inert

**Uses:** S-8 (off equals today), S-9 (logs).

**Analog for all fourteen places:** follow `RAG_INJECTION_RULE_SET` (plan 05.4-05, generated Config UI rows) and `RAG_VERSION_SCOPE` (prerequisite warning). Places found in this session (V):

| Place | Line to copy |
|---|---|
| `src/lib/env.ts:205, 271` | `RAG_VERSION_SCOPE: process.env.RAG_VERSION_SCOPE || 'false',` |
| `scripts/init-env.js:644-645, 899` | a line under its `# RAG: <group>` banner, with a one-line comment for a prerequisite |
| `src/lib/rag/deps.ts:156` | `RAG_VERSION_SCOPE: process.env.RAG_VERSION_SCOPE ?? env.RAG_VERSION_SCOPE,` |
| `eval/config/rag-eval-env.json:100, 236` | `"RAG_VERSION_SCOPE": "false",` |
| `config/rag/settings-classification.json:439, 1030` | `{ name, side }`; all five are `query`, no mechanism (conflict 3a of `09-RESEARCH.md`) |
| `src/lib/rag/ingest/config.ts:29, 70, 131, 314` | type field, doc comment, name list, `parseChoice(...)` (only for the import-validity switch, which ingestion reads) |
| `scripts/config-server.js:683, 761, 1765, 1840, 2335, 2410` (C) | three templates, each with the default |

**Manifest entry** (`scripts/rag/env-manifest.json:1664-1678`) (V):
```json
{
  "name": "RAG_INJECTION_RULE_SET",
  "status": "managed",
  "knownGaps": [],
  "ragAffecting": true,
  "group": "security",
  "label": "Injection rule set",
  "type": "enum",
  "options": ["base", "layer2"],
  "requires": [],
  "default": "base",
  "help": "layer2 adds normalized views, carrier scanning and the layer-2 rule ids at ingestion and at retrieval. Existing documents are re-checked only by an admin-started rescan."
}
```
A switch with a prerequisite lists it in `requires` in the form `"RAG_INJECTION_SEMANTIC=true"` (see `tests/ui/config-phase54-switches.test.ts:29`).

**Prerequisite check with one warning** (`src/lib/rag/config.ts:1282, 1296-1309`) (V):
```typescript
const versionRequested = parseBooleanSwitch(env.RAG_VERSION_SCOPE, false, 'version-scope', warnings);
...
if (versionRequested && !lexicalSearch) {
  problem(warnings, 'version-scope-needs-lexical', 'RAG_VERSION_SCOPE needs RAG_LEXICAL_SEARCH=true; retrieval scopes to current versions only', {
    RAG_LEXICAL_SEARCH: (env.RAG_LEXICAL_SEARCH ?? '').trim() || 'false',
  });
}
const versionScope = versionRequested && lexicalSearch;
if (embedRequested && !versionScope) {
  problem(warnings, 'embed-version-scope-needs-version-scope',
    'RAG_EMBED_VERSION_SCOPE needs an effective RAG_VERSION_SCOPE=true; embedded chat scopes to current versions only',
    { RAG_VERSION_SCOPE: (env.RAG_VERSION_SCOPE ?? '').trim() || 'false', RAG_LEXICAL_SEARCH: (env.RAG_LEXICAL_SEARCH ?? '').trim() || 'false' });
}
```
Copy for: `asOfFilter = requested && versionScope`; `referenceExpansion` needs an effective `referenceKeys`; the as-of proposal needs `asOfFilter`, the query layer and date normalisation. An enum switch uses `parseNamedChoice('RAG_RESULT_DIVERSITY', env.RAG_RESULT_DIVERSITY, RESULT_DIVERSITY_MODES, 'off', warnings)` (line 1286).

**Hash key only at a non-default value** (`src/lib/rag/v2/tuning-params.ts:119-122`) (V):
```typescript
...(v2.versionScope ? { version_scope: true as const } : {}),
...(v2.identifierFilter ? { identifier_filter: true as const } : {}),
```
The typed side is in `config-hash.ts` (optional blocks documented "Present only when ... is not at its default", lines 296-300).

**Run-config table** (`eval/harness/run-config.mts:168-174`) (V):
```typescript
const PHASE54_SWITCH_VALUES: Readonly<Record<string, readonly string[]>> = {
  RAG_INJECTION_SCAN: ['off', 'quarantine'],
  ...
  RAG_INJECTION_RULE_SET: ['base', 'layer2'],
  RAG_INJECTION_SEMANTIC: BOOLEAN_VALUES,
};
```
Add `PHASE9_SWITCH_VALUES` the same way and spread it into `RUN_CONFIG_ENV_ALLOWLIST` (line 196) and into the value check (lines 224-234, 296-312) (C).

**Older defaults-equal test** (`tests/rag-e2e/defaults-equal-phase54.test.mts:54-61`) (V): add one line per new eval-pin variable to `LATER_PIN_ADDITIONS`, each with a trailing comment naming the plan, as the existing five entries do. A missing entry fails that test.

**Generated-rows test** (`tests/ui/config-phase54-switches.test.ts:20-30, 43-50`) (V):
```typescript
const MANIFEST_VARS = (JSON.parse(fs.readFileSync('scripts/rag/env-manifest.json', 'utf8')) as { vars: ManifestVar[] }).vars;
const MANAGED = MANIFEST_VARS.filter((v) => v.status === 'managed');
const REAL_ENTRIES = MANAGED.map((v) => (v.type === 'secret' ? { ...v, default: '', secret: { state: 'unset' } } : { ...v, value: null }));
const BODY = indexHtml.slice(indexHtml.indexOf('<body'), indexHtml.lastIndexOf('</body>'));

const NAMES = ['RAG_INJECTION_RULE_SET', 'RAG_INJECTION_SEMANTIC', 'RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK'] as const;
const EXPECTED: Record<(typeof NAMES)[number], Partial<ManifestVar>> = {
  RAG_INJECTION_RULE_SET: { type: 'enum', options: ['base', 'layer2'], default: 'base', requires: [] },
  ...
};
```
It imports `flush`, `indexHtml`, `loadPipelinePage` from `tests/ui/helpers/rag-pipeline-harness`. No file under `scripts/config-ui/` is edited (D-42).

**Stage names:** the three names (`reference_resolve`, `reference_lookup`, `reference_expand`) go into `OPTIONAL_STAGES` and `applyV2DisabledStages` (`09-RESEARCH-C.md`, pattern 6) (C); `tests/rag/query/stage-names.test.ts` is the test to extend.

---

### Plan 09-03: contracts of the run

**Optional field that leaves today's wire unchanged** (`rag-sidecar/src/rag_sidecar/contracts/parse_eval.py:15-34`) (V):
```python
class BackfillManifestEntry(_Contract):
    source_key: str = Field(min_length=1)
    path: str | None = None
    url: str | None = None
    doc_type: DocType | None = None
    attributes: AttributeValues | None = Field(
        default=None, exclude_if=lambda value: value is None, json_schema_extra=omit_none_schema
    )

    @model_validator(mode="after")
    def _exactly_one_location(self) -> BackfillManifestEntry:
        ...
        if has_path == has_url:
            raise ValueError("exactly one of path or url is required")
```
Copy the `attributes` declaration for `effective_from`, `effective_to`, `version_label`; add the order rule as a second `model_validator(mode="after")`. The same `exclude_if` form is used for `as_of` on `RetrievalFilters` (`retrieval.py:292-320`, C), with a validator that refuses `as_of` together with `versions` (D-36), and for the snapshot field on `JobSettingsSnapshot` (`queue.py:65-70`, C; that model keeps `extra="forbid"`).

**Tenant file contract:** copy the `TenantRulesFile` model of `rag-sidecar/src/rag_sidecar/contracts/templated.py` (275 lines) for the tenant reference file (rule set plus aliases); it is exported to `rag-sidecar/schemas/<Name>.schema.json` and generated into `src/lib/rag-eval/contracts.generated.ts`, with a sample in `tests/fixtures/contracts/samples.json` (C).

**Unconditional refusal in the manifest parser** (conflict 5a). The site (`src/lib/rag/ingest/backfill/sources.ts:426-436`) (V):
```typescript
function parseManifestLine(line: string): { ok: true; entry: BackfillManifestEntry } | { ok: false; reason: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch {
    return { ok: false, reason: 'manifest_json' };
  }
  const parsed = BackfillManifestEntrySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: 'manifest_schema' };
  const entry = parsed.data;
```
The guard to add follows the off rule of `parseRetrievalFilters` (excerpt in plan 09-19): when any of the three keys is present in `raw`, return `{ ok: false, reason: 'manifest_schema' }`. In 09-03 the guard is unconditional; 09-20 makes it conditional on the switch.

**Regeneration:** `npm run gen:schemas` (`package.json:49`: `uv run --project rag-sidecar python -m rag_sidecar.export_schemas && node scripts/gen-zod.mjs`) (C), then `git diff --exit-code` on the three generated paths. Never hand-merge.

---

### Plan 09-04: off reference

**Analog:** `tests/rag-e2e/defaults-equal-phase54.test.mts` with its probe `phase54-defaults-probe.mts` and `defaults-equal-phase54.reference.json`.

**Header contract to restate in the new test** (lines 22-30) (V):
```typescript
// The reference, tests/rag-e2e/defaults-equal-phase54.reference.json, holds what the eval, chat, embed and voice-rag entry points, the
// security block of the retrieval config hash and the ingestion scan returned before this phase, under the default environment and
// under eval/config/runs/sec-recommended.json, in both deployment modes. It was recorded by tests/rag-e2e/phase54-defaults-probe.mts
// in a detached worktree of a commit without this phase whose fixture inputs equal HEAD's, and it names that commit ...
// It is never recorded at HEAD: PHASE54_RECORD_REFERENCE=1 makes this test call the probe's record command, which
// refuses with tree_has_phase_changes in any tree of this phase.
```
Copy: the switch map with defaults (lines 44-52), `for (const name of SWITCH_NAMES) delete process.env[name];` (line 64), the record command that refuses in a tree of the phase, and the comparison of each entry's `stages` list. Add to the probe an ingest of manifest rows that carry the three validity keys (G9-OFF-3) and the retrieval config hash under `eval/config/runs/v2-default.json` (G9-OFF-5).

**Storage side (no new file):** `tests/rag-e2e/phase32-all-off.test.mts` already asserts that no table created after Phase 3.2 holds a row and no later column holds a non-default value; exception lists `ADDITIVE_COLUMNS`, `ADDITIVE_JSON_KEYS`, `MIGRATION_SEEDED_TABLES`, `MIGRATION_SEEDED_NEW_TABLES` at lines 31-44 (C). The phase adds no entry to them (G9-OFF-4).

---

### Plan 09-05: fixture tenant wiring and tracer

**Analog:** `eval/harness/q62-fixtures.mts` (430 lines).

**Descriptor** (lines 45-60) (V):
```typescript
/** What sets an isolated fixture tenant apart: its corpus (with a manifest.json beside it) and the reserved fixture user that owns it. */
export interface IsolatedTenantDescriptor {
  name: string;
  corpusDir: string;
  userId: string;
  email: string;
  recordDocumentLanguage?: boolean;
}

export const Q62_TENANT: IsolatedTenantDescriptor = {
  name: 'q62',
  corpusDir: Q62_CORPUS_DIR,
```
`cap-fixtures.mts` exports one more descriptor and a routing predicate on a tag; reuse `loadIsolatedPrechunkedTenant` and `loadIsolatedIngestTenant` (lines 266-275, 308, 356) (C) rather than writing loaders. The language list must come from the registry, as `corpus.mts` does with `CORPUS_LANGUAGES`: `eval/harness/` is scanned by `check-language-literals.mjs` (C).

**Harness wiring:** the fourth tenant was added to `eval/harness/run-eval.mts` at about ten call sites (lines 165, 599-912, 1553-1561) (C); add the fifth at the same sites.

**Tests:** `tests/eval-q62-compare-routing.test.ts` (229 lines) for the routing predicate; `tests/rag-db/q62-compare-tenant.test.mts` (330 lines) and `q62-fixture-isolation.test.mts` for "the tenant loads in both modes and the main tenant is unchanged".

**Tracer run:** `npm run test-rag -- --golden eval/fixtures/cap/golden.jsonl --run-config <file> --out eval/out/<plan>` in both fixture modes; flags `--golden`, `--corpus`, `--baseline`, `--golden-manifest`, `--fixture-mode` are in `eval/harness/run-smoke.mts:47-78` (C). Stop phrase on failure: `plan 09-05 stopped: custom golden does not load the isolated tenant`.

---

### Plan 09-06: migration "reference tenant data"

**Uses:** S-1 (migration skeleton), S-2 (function rules and grants).

**Rule-set table shape** (`supabase/migrations/1001_phase33_schema.sql:32-58`) (V):
```sql
CREATE TABLE IF NOT EXISTS public.rag_section_rule_sets (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  tenant_key text NOT NULL,
  name text NOT NULL,
  ...
  rules jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT rag_section_rule_sets_name_check CHECK (pg_catalog.length(pg_catalog.btrim(name)) >= 1 AND pg_catalog.length(name) <= 80),
  CONSTRAINT rag_section_rule_sets_rules_check CHECK (
    CASE
      WHEN pg_catalog.jsonb_typeof(rules) = 'object' AND pg_catalog.jsonb_typeof(rules -> 'headings') = 'array'
        THEN pg_catalog.jsonb_array_length(rules -> 'headings') BETWEEN 1 AND 60
      ELSE false
    END
  ),
  CONSTRAINT rag_section_rule_sets_version_check CHECK (version >= 1),
  CONSTRAINT rag_section_rule_sets_tenant_name_ux UNIQUE (tenant_key, name)
);
```
Copy for `rag_reference_rule_sets` (one row per tenant: the unique constraint is on `tenant_key` alone) and for `rag_reference_aliases (tenant_key, alias_norm, doc_key)`. Pattern-length and flag checks follow `rag_boilerplate_rules_shape_check` (1001:83-89: `pg_catalog.length(pattern) BETWEEN 1 AND 200`, `flags IN ('u', 'iu')`) (V). RLS on with no policy and the row guard trigger `rag_row_tenant_key_guard`: `0854_identifier_index.sql:28-52` (C).

**Admin read with `p_actor`** (`supabase/migrations/1002_tenant_rule_functions.sql:33-52`) (V):
```sql
CREATE OR REPLACE FUNCTION public.rag_section_rule_sets_list(p_actor uuid, p_tenant_key text)
RETURNS TABLE (...)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $fn$
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_actor IS NULL OR NOT (p_tenant_key = ANY (public.rag_upload_approval_keys(p_actor))) THEN
    RETURN;
  END IF;
  RETURN QUERY
  SELECT ... FROM public.rag_section_rule_sets s
  WHERE s.tenant_key = p_tenant_key
  ORDER BY s.created_at, s.id;
END
```
A list answers no rows to a non-admin; a writer raises `not_admin`. Upsert (`1002:55-258`), delete (`260-288`) and the pipeline read without an actor (`rag_tenant_rules_for`, `505-559`) are the three other shapes to copy. Limits are counted under one per-tenant advisory lock per table; refusals put a fixed code word first (`limit_reached`, `name_exists`, `not_found`, `not_admin`); malformed arguments raise 22023 (header, lines 11-14) (V). The header also states the rule this migration repeats: "Tenant patterns are data here: SQL checks their length and stores and returns their text; no statement matches anything against a pattern."

**Tenant-data delete:** `rag_tenant_rule_data_delete` in migration 1009 (C).

**Tests:** `tests/rag-db/phase33-schema.test.mts` (catalog, RLS, constraints) and `tests/rag-db/identifier-patterns.test.mts` (pattern table functions, both modes). Note: there is no `tests/rag-db/tenant-rules.test.mts` in the repository.

---

### Plan 09-07: migration "reference key store and phase registration"

**Uses:** S-1, S-2.

**Writer of derived rows for one document** (`supabase/migrations/0860_write_indexers.sql:60-98`) (V):
```sql
CREATE OR REPLACE FUNCTION public.rag_write_chunk_identifiers(p_tenant_key text, p_document_id uuid, p_rows jsonb)
RETURNS TABLE (chunks_written integer, document_changed boolean)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $fn$
#variable_conflict use_column
...
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_rows IS NULL OR pg_catalog.jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'rows must be a JSON array' USING ERRCODE = '22023';
  END IF;
  IF pg_catalog.jsonb_array_length(p_rows) > 1000 THEN
    RAISE EXCEPTION 'at most 1000 rows per call' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.jsonb_array_elements(p_rows) r
    WHERE pg_catalog.jsonb_typeof(r) <> 'object'
       OR COALESCE(r ->> 'chunk_id', '') !~ '^[0-9a-fA-F]{8}-...-[0-9a-fA-F]{12}$'
       ...
  ) THEN
    RAISE EXCEPTION 'each row needs a chunk id and ...' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.documents d WHERE d.id = p_document_id AND d.tenant_key = p_tenant_key) THEN
    RAISE EXCEPTION 'tenant_mismatch: document not found in tenant' USING ERRCODE = '42501';
  END IF;
```
Copy for `rag_write_reference_keys(p_tenant_key, p_document_id, p_stamp, p_rows jsonb)`: tenant guard first, shape check of every row in one `EXISTS`, the 1,000-row cap, `tenant_mismatch` (42501) for a document or chunk outside the tenant. Unlike the analog it updates no chunk row: it deletes and inserts key rows of the listed chunks and upserts the state row. The paged chunk read the builder uses already exists: `rag_index_document_chunks` (`0860:31-58`) (C).

**Purge inventory, copied whole from its newest body** (`supabase/migrations/1021_injection_verdicts.sql:198-212, 221, 260, 264`) (V):
```sql
-- The three purge functions below are copied whole from their newest bodies (0747) with only these additions: ...
CREATE OR REPLACE FUNCTION public.rag_purge_store_inventory()
RETURNS TABLE (relation text, store_id text, handling text, reason text)
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT v.relation, v.store_id, v.handling, v.reason
    FROM (VALUES
      ('documents', 'documents', 'purge_step', 'every version of the lineage is deleted by rag_purge_lineage (0727)'),
      ...
      ('rag_identifier_patterns', '', 'exempt', 'tenant settings, not per-document data'),
      ('rag_section_rule_sets', '', 'exempt', 'tenant rule data (Phase 3.3), not per-document data; removed with the tenant by rag_tenant_rule_data_delete (1009)'),
```
Copy the whole 1021 body of `rag_purge_store_inventory` only (not the other two purge functions: with cascading foreign keys they stay as they are) and add four rows: the two key tables with handling `cascade`, the two tenant-data tables with `exempt` and a reason in the style of line 264. State the re-run rule: after re-running 0728, 0747 or 1021, re-run this file.

**Readiness, copied whole from its newest body** (`supabase/migrations/0986_tenant_doc_types_access.sql:92-177`; optional list ends at lines 104-105, the skip of an absent name at 137-143) (V):
```sql
    'rag_identifier_candidates', 'rag_dup_cluster_sources', 'rag_bm25_search_chunks',
    'rag_attribute_filter_values', 'rag_attribute_documents', 'rag_tenant_doc_types'
  ];
  ...
    IF v_overloads = 0 THEN
      IF v_name = ANY (v_required) THEN
        v_reasons := v_reasons || 'function_missing'::text;
        v_objects := v_objects || v_name;
      END IF;
      CONTINUE;
    END IF;
```
Add `rag_reference_lookup`, `rag_reference_cited`, `rag_as_of_valid_chunks` to the optional list; an absent name is skipped, which is what lets this wave-1 plan register functions that later plans create. Re-run rule: after re-running 0933, 0981 or 0986, re-run this file.

**Sentinel** (`tests/rag-db/access-catalog-sentinel.test.mts`) (V for the line numbers): `DERIVED_TABLES` at 34-40 (add `rag_reference_keys`, and its row in the self-check map at 544-547); `FILTERED_COMMON` at 43-63 (`'rag_table_lookup'` is at line 51; add the three reader names); `EXEMPT` at 86 onward, group "Writer or ingestion step" (`'rag_write_chunk_identifiers'` at line 94, `'rag_index_backfill_documents'` at 130; add the writer, the state read and any admin function that names a content table, each group with a reason). A name that is absent in a mode is skipped (lines 18-19, 480, 513) (C).

**Boundary check** (`scripts/ci/check-rag-boundary.mjs:175-181`) (V):
```javascript
export const TABLE_LOOKUP_RPCS = [
  'rag_table_lookup',
  'rag_identifier_resolve',
  'rag_identifier_candidates',
  'rag_document_versions',
  'rag_dup_cluster_sources',
];
```
Add the two reference readers and the as-of check.

**Tests:** `tests/rag-db/phase33-purge.test.mts` (415 lines) for `phase9-purge.test.mts`; `tests/rag-db/identifier-index.test.mts` (437 lines) for the writer; `tests/rag-db/access-migrations-apply.test.mts:22-46` is an ordered list of the access block's files (C), to which this file is appended.

---

### Plan 09-08: reference rules core and the worker option

**Worker request and result, where the additive option goes** (`src/lib/rag/identifiers/probe-worker.ts:25-44`) (V):
```typescript
export interface RunPatternRequest {
  patterns: readonly WorkerPattern[];
  inputs: readonly string[];
  /** Spans kept per pattern and input (default 5000); counting continues past it. */
  maxSpans?: number;
}

export type RunPatternResult =
  | {
      kind: 'ok';
      elapsedMs: number;
      spans: WorkerSpan[];
      counts: Record<string, number>;
      alphanumeric: Record<string, boolean>;
    }
  | { kind: 'timeout' }
  | { kind: 'error'; error: 'invalid_regex' | 'worker_failed' | 'aborted' };
```
Add an optional request field (for example `captureGroups?: boolean`) and an optional per-span field; without the option the `workerData` object built at lines 119-123 must be byte-identical to today's (`{ patterns, inputs, maxSpans }`).

**The queue that is not abortable today** (lines 93-108) (V):
```typescript
let active = 0;
const waiting: Array<() => void> = [];

async function acquire(): Promise<void> {
  if (active < MAX_CONCURRENT_WORKERS) {
    active += 1;
    return;
  }
  await new Promise<void>((resolve) => waiting.push(resolve));
  active += 1;
}

function release(): void {
  active -= 1;
  waiting.shift()?.();
}
```
`MAX_CONCURRENT_WORKERS = 4` (line 53) is shared by every caller, and `runPatternInWorker` checks `options.signal?.aborted` only before `acquire()` (line 113). The plan adds a second lane for query-time calls and an `acquire` that leaves the queue when the caller's signal aborts.

**Worker-only matching with a static re-check before every run** (`src/lib/rag/patterns/tenant-line-pattern.ts:197-226`) (V):
```typescript
export async function matchTenantLinePatterns(
  request: { patterns: readonly TenantLinePatternEntry[]; lines: readonly string[] },
  options: TenantLineMatchOptions = {},
): Promise<TenantLineMatchVerdict> {
  options.signal?.throwIfAborted();
  ...
  if (patterns.length > MAX_PATTERNS_PER_CALL) return { kind: 'error', error: 'too_many_patterns' };
  if (lines.length > MAX_LINES_PER_CALL) return { kind: 'error', error: 'too_many_lines' };
  ...
  for (const entry of patterns) {
    const validation = validateTenantLinePattern(entry.kind, entry.pattern, entry.flags);
    if (validation.ok) sent.push({ id: entry.id, source: entry.pattern, flags: validation.compiledFlags });
    else skipped.push(entry.id);
  }
  if (sent.length === 0 || lines.length === 0) return { kind: 'ok', hits: [], skipped };

  const inputs = lines.map(cutToWindow);
  const result = await runPatternInWorker({ patterns: sent, inputs, maxSpans: 1 }, { deadlineMs: clampDeadline(options.deadlineMs), signal: options.signal });
  if (result.kind === 'timeout') return { kind: 'timeout' };
```
Copy for `references/match.ts`: input caps first, static validation of every pattern before it is sent, no worker when nothing is left to match, `{ kind: 'timeout' }` as a value (never a throw), span sanity checks (lines 230-241). The header rule of that file applies: "A tenant pattern is never matched on the calling thread" (lines 11-15, C).

**Save-time validation:** `validateIdentifierPattern` and the finding codes in `src/lib/rag/identifiers/validate.ts:6-24, 86-98` (C); the probe `checkIdentifierPattern` with `PROBE_LIMIT_MS = 50`, `PROBE_DEADLINE_MS = 1_000` in `src/lib/rag/identifiers/patterns.ts:125-128, 205-233` (C); the anchoring rule `validateTenantLinePattern('heading', ...)`. Named groups are already accepted by the static parser (`validate.ts:243-245`, C).

**Do not copy:** `normalizeIdentifier` (`src/lib/rag/ids/normalize.ts:6, 17-19`) removes `. / - _` and whitespace, so markers `1.2` and `12` would collapse (C). The marker normalization of `references/rules.ts` is its own (see `09-RESEARCH-C.md`, pattern 1).

**Tests:** `tests/rag/patterns/tenant-line-pattern.test.ts`, `tests/rag/identifiers/validate.test.ts`, `tests/rag/identifiers/patterns.test.ts`.

---

### Plan 09-09: reference service, loader, admin routes, alias map

**Uses:** S-6 (admin route shape), S-9.

**Route shape** (`src/app/api/rag/admin/section-rules/route.ts:1-12, 33-60`): see S-6. The three new routes import `admit`, `invalidRequest`, `issues`, `jsonBody`, `jsonNoStore`, `notFoundUnless`, `tenantDataFailure` from `../_tenant-data/lib`; the body schema is `z.object({ ... }).strict()` over a generated contract schema from `@/lib/rag-eval/contracts.generated`; the response goes through an explicit projection function ("An explicit allow-list: the tenant key, the actor and any later column stay out of the answer", line 14).

**Test route:** `src/app/api/rag/admin/identifier-patterns/test/route.ts` (107 lines): a sample of at most 10,000 characters and an optional draft; the answer is matches with offsets; "The sample is neither stored nor logged" (lines 11-24, C).

**Service and loader:** `src/lib/rag/ingest/rules/service.ts` (279 lines; exports the `...Enabled()` switch readers the routes call, e.g. `sectionRulesEnabled`) and `src/lib/rag/ingest/rules/load.ts` (312 lines). Per-tenant cache: 60 s, 256 tenants, a generation counter (`identifiers/patterns.ts:278-316`, C).

**Alias map from the terminology dictionary:** `src/lib/rag/terminology/lexicon.ts:115-127, 183-187` (C) is the read that "Reads no switch"; its projection is flat, so the new `aliases.ts` reads the cached effective dictionary (`loadEffectiveDictionary`, `terminology/load.ts:64-80`, C) and returns normalized variant to normalized canonical for kinds `alias` and `abbreviation`. It must live under `src/lib/rag/terminology/`: the boundary check allows `rag_term_*` calls only there (`scripts/ci/check-rag-boundary.mjs:167-171`, C). Tests: `tests/rag/terminology/lexicon.test.ts`, `tests/rag-db/terminology-lexicon-two-tenant.test.mts`.

---

### Plan 09-10: migration "reference read functions"

**Uses:** S-1, S-2, S-3 (the FILTERED reader block, in full).

**Signature precedent** (`supabase/migrations/0936_identifier_document_filter.sql:950-959`) (V):
```sql
CREATE OR REPLACE FUNCTION public.rag_table_lookup(
  p_tenant_key text,
  p_tokens text[],
  p_min_cells integer,
  p_limit integer,
  p_version_scope jsonb DEFAULT NULL,
  p_identifiers_norm text[] DEFAULT NULL,
  p_access_keys text[] DEFAULT NULL,
  p_access_all boolean DEFAULT false
)
```
Both new functions take `p_version_scope jsonb DEFAULT NULL` (conflict 2: no `p_as_of`), `p_access_keys`, `p_access_all`; exactly one overload each (the sentinel requires it). The limit check follows line 1004 (`IF p_limit IS NULL OR p_limit < 1 OR p_limit > 50 THEN ...`).

**Predicate block:** S-3. The lines that parse `p_version_scope` into `v_widen`, `v_range`, `v_range_from`, `v_range_to` sit between lines 1004 and 1088 of the same file (not opened here; `09-RESEARCH-B.md` cites `0936:217, 221` for the accepted keys `mode`, `from`, `to`). Copy them from `rag_table_lookup`, not from another function.

**Tests:** `tests/rag-db/table-lookup.test.mts` (531 lines; a FILTERED lookup under access groups and a version scope), `tests/rag-db/exact-id-lookup.test.mts`, and for "every id `rag_reference_cited` returns is kept by the source recheck" `tests/rag-db/source-recheck.test.mts`.

---

### Plan 09-11: `npm run rag:references -- import|export`

**Uses:** S-5 (report-first CLI).

**Analog:** `src/lib/rag/ingest/rules/cli.ts` (180 lines) and `transfer.ts` (404 lines). Usage, exit codes, switch-off line and lazy imports: S-5. `package.json:17` is the script line to copy. Test: `tests/rag/ingest/rules-cli.test.ts`.

---

### Plan 09-12: key builder and ingest-time indexer

**Hook point** (`src/lib/rag/ingest/stages/embed-write.ts:646`) (V):
```typescript
const report = await indexDocumentForLookup({ writer: ctx.writer, scope: ctx.input.scope, documentId, ...switches, signal: ctx.signal });
```

**A failed index never fails the write** (`src/lib/rag/ingest/write-indexers.ts:60-67`) (V):
```typescript
function warn(code: IndexWarningCode, documentId: string, error: unknown): void {
  console.warn('[Ingest] lookup indexing failed; the document is published without it', {
    code,
    documentId,
    error: error instanceof Error ? error.name : 'unknown',
    ...(error instanceof IngestWriterError ? { rpc: error.rpc, sqlState: error.code } : {}),
  });
}
```

**One indexer function per store, driven by the paged chunk read** (`write-indexers.ts:69-93`) (V):
```typescript
async function indexTables(input: IndexDocumentInput, chunks: readonly IndexChunkRow[]): Promise<NonNullable<IndexDocumentReport['tables']>> {
  const write = input.writer.writeTableRows;
  if (!write) throw new IndexerUnavailable();
  const parsed = parseTableRows(chunks.map((chunk) => ({ ...chunk, documentId: input.documentId })));
  // Every profile the document has chunks in is rewritten, so a re-index (backfill) also clears rows a table no longer has.
  const profileIds = [...new Set(chunks.map((chunk) => chunk.chunkingProfileId))].sort();
  ...
  for (const profileId of profileIds) {
    input.signal.throwIfAborted();
    ...
    const result = await write.call(input.writer, input.documentId, profileId, rows);
```
Add `indexReferences` beside `indexTables` and `indexIdentifiers` (line 95): the pure builder of `references/build.ts` turns `(document key, chunks[{id, section_path, content}], rule set, alias resolver)` into key rows; `writer.ts` gains an optional `writeReferenceKeys` method (the `if (!write) throw new IndexerUnavailable()` guard is the pattern for an optional writer method). A worker timeout writes no keys for the document and is counted (`tenant_pattern_timeout` precedent, `src/lib/rag/ingest/prepare/index.ts:54, 327`, C).

**Tests:** `tests/rag/ingest/attribute-identifier-feed.test.ts` (a pure feed into the indexer), `tests/rag-db/section-rules-ingest.test.mts` (an ingest run on PGlite with tenant rule data).

---

### Plan 09-13: resolve stage, lookup client, hash block

**Uses:** S-4 (stage that feeds the hash, written out in full), S-8.

**Stage body analog:** `runAttributeResolveStage`, called at `src/lib/rag/v2/stages/query.ts:344-353` (V); its unit test is `tests/rag/v2/attribute-resolve-stage.test.ts`.

**Lookup client** (`src/lib/rag/retrieval/source-recheck.ts:40-51`) (V):
```typescript
const response = await client
  .rpc(RPC_NAME, { p_tenant_key: tenantKey, p_chunk_ids: unique.slice(start, start + SOURCE_RECHECK_MAX_IDS), ...access })
  .abortSignal(signal);
signal.throwIfAborted();
if (response.error) throw new RetrievalBackendError(RPC_NAME, response.error.code ?? null);
for (const row of rpcRows(response.data)) {
  const id = typeof row === 'object' && row !== null ? (row as { chunk_id?: unknown }).chunk_id : undefined;
  if (typeof id === 'string') kept.add(id);
}
```
Also `src/lib/rag/retrieval/table-lookup.ts` (125 lines) for a client that returns typed rows. `access` is `accessRpcArgs(access)` from `src/lib/rag/tenant/access-filter.ts:27-32` (C); errors are `RetrievalBackendError(rpcName, sqlState)`.

**Hash block and state words** (`src/lib/rag/v2/config-hash.ts:269-283`) (V):
```typescript
export interface RetrievalConfigHashAttributeFilter {
  mode: Exclude<AttributeFilterMode, 'off'>;
  rules_version: number;
  ...
  /** The resolver's digest; ATTRIBUTE_STATE_NONE when nothing resolved; ATTRIBUTE_STATE_SKIPPED when the stage was skipped or not reached. */
  state: string;
}
export type AttributeFilterHashStage = { enabled: false } | { enabled: true; state: string };
export const ATTRIBUTE_STATE_NONE = 'attribute:none';
export const ATTRIBUTE_STATE_SKIPPED = 'attribute:skipped';
```
Copy for the reference block: one fixed word for "no reference" and "nothing resolved" (G9-C-3 needs the hash of an unresolved request to equal that of a request without a reference), a digest of the resolved keys otherwise. The digest is computed from the rows `rag_reference_lookup` returned to this caller, never from the alias table (conflict 9).

**Tests:** `tests/rag/v2/config-hash-attribute-filter.test.ts`, `tests/rag/v2/params-hash.test.ts` (extend).

---

### Plan 09-14: `npm run rag:reference-keys -- rebuild`

**Uses:** S-5.

**Two analogs, composed.** The keyset runner and its interrupt behaviour come from `src/lib/rag/ingest/lookup-backfill.ts` (288 lines) and `lookup-backfill-cli.ts:24-32` (V):
```typescript
/**
 * Shared entry of the two lookup backfill commands. Exit code 0 when done, 1 on a database failure or a document that failed to index,
 * 2 on bad arguments or a tenant key that does not resolve, 130 when interrupted (the last finished batch is printed as a cursor).
 * Requires SUPABASE_SERVICE_ROLE_KEY and a configured admin client. Prints counts and ids only.
 */
export async function runLookupBackfillCli(spec: LookupBackfillCliSpec, argv: string[], io: CliIo, signal?: AbortSignal): Promise<number> {
```
That command writes unless `--dry-run` is given, which is **not** the contract CAP-07 asks for. The report-first contract (`--dry-run | --apply`, exit 2 after the report, 64 for usage) comes from `src/lib/rag/ingest/attributes/cli.ts` (S-5). Take the document listing from `rag_index_backfill_documents` (`0860`, C), the exit-code table from S-5, and add 130 for an interrupt with the cursor printed.

**Tests:** `tests/rag-db/attributes-import.test.mts` (report first on PGlite), `tests/rag/ingest/attributes-cli.test.ts` (argument parsing).

---

### Plan 09-15: exact reference leg

**Uses:** S-8. Read "Corrections to the research parts", items 1 and 2, first.

**A lookup leg inside its switch, with the version scope spread in** (`src/lib/rag/v2/stages/search.ts:1137-1163`) (V):
```typescript
let exactList: RankedList | null = null;
if (config.exactIdLookup) {
  // rag_exact_id_documents takes no filter arguments, so while a request narrows the search the leg stands down rather than widen it.
  const exactSpec = spec('exact_id_lookup', 'skip');
  const exact = await runStage(
    hasNarrowingFilters(appliedFilters) ? { ...exactSpec, enabled: false } : exactSpec,
    signal,
    (stageSignal) =>
      exactIdStage(input.query, scope, {
        client: requireAdminSearchClient(getRagDeps()),
        signal: stageSignal,
        access,
        limit: pool,
        ...versionScopeArg,
        ...identifierArg,
      }),
    collector,
    {
      candidatesIn: searchValue.reduce((total, legs) => total + legs.dense.length + legs.lexical.length, 0),
      candidatesOut: (value) => value.rows.length,
      detail: (value) => `tokens=${value.tokenCount}`,
    },
  );
  if (!exact.skipped && exact.value.rows.length > 0) {
    exactList = await lookupRankedList('exact_id', params.leg_weights?.exact_id ?? 1, exact.value.rows, searchValue, signal, access);
  }
}
```
The `if (config.exactIdLookup)` wrapper is what keeps the stage record absent while the switch is off (D-40); wrap the reference stage the same way. The reference stage makes no second SQL call: it builds list `ref:0` from the rows `reference_resolve` already holds (conflict 9). The weight comes from `config/rag/reference-keys.json`, not from `params.leg_weights`.

**Where the list joins the fusion** (`search.ts:1231-1237`) (V):
```typescript
const otherLists = [
  ...(exactList ? [exactList] : []),
  ...(tableList ? [tableList] : []),
  ...domainLists,
  ...translationLists,
  ...(termList ? [termList] : []),
];
```
List ids in use: `'exact_id'`, `'table:0'`, `'term:0'`, `'attr:0'` (lines 234, 237, 351, 1161, C). Fusion is `rrf(lists, params.rrf_k)` (`src/lib/rag/fusion/rrf.ts:24-58`, C).

**Reserve of rerank-input places:** `reserveTerminologyHits` in `src/lib/rag/terminology/reserve.ts:12-52` and its use at `search.ts:1279-1300` (C); tests `tests/rag/terminology/reserve.test.ts`, `tests/rag/v2/search-terminology-reserve.test.ts`.

**Backend routing** (`src/lib/rag/backend/registry.ts:31-52`) (V):
```typescript
function requiredCapabilities(request: Pick<BackendSearchRequest, 'versionScope' | 'identifiersNorm'>): (keyof BackendCapabilities)[] {
  const needed: (keyof BackendCapabilities)[] = [];
  if (request.versionScope !== undefined && request.versionScope !== 'current') needed.push('versionScope');
  if (request.identifiersNorm !== undefined) needed.push('identifierFilter');
  return needed;
}

export function backendForRequest(
  request: Pick<BackendSearchRequest, 'versionScope' | 'identifiersNorm'>,
  selected: RetrievalBackend = getRetrievalBackend(),
): BackendRoute {
  const needed = requiredCapabilities(request);
  if (needed.every((field) => selected.capabilities?.[field] === true)) return { backend: selected };
  defaultBackend ??= buildDefaultBackend();
  return { backend: defaultBackend, reason: 'backend_field_unsupported' };
}
```
Add one capability that only pgvector declares and one more `needed.push(...)` line; the search stage's routing and its `degraded` record are at `search.ts:713-730, 1105-1112` (C).

**Tests:** `tests/rag/v2/exact-id-rrf.test.ts`, `tests/rag/v2/search-backend.test.ts`, `tests/rag/v2/refusal-routing.test.ts` (the refusal must read what it reads today).

---

### Plan 09-16: one-hop expansion

**Uses:** S-8. This plan may be held back by the orchestrator.

**A post-rerank fetch stage with counts** (`src/lib/rag/v2/stages/context.ts:435-459`) (V):
```typescript
const expansion = await runStage(
  spec('expand_parents', 'skip'),
  signal,
  async (stageSignal): Promise<ExpandStageValue> => {
    if (!input.scope) throw new Error('[RAG Context] expand_parents needs a tenant scope');
    const expanded = await expandParents({
      survivors: budgetInput,
      scope: input.scope,
      admin: getRagDeps().adminClient() as RpcClient | null,
      signal: stageSignal,
      access: ctx.access,
      eligible: (child) => !isImageFilename(child.document_filename),
    });
    const selection =
      expanded.fetched > 0 ? selectWithParents(expanded.candidates, tokenBudget, estimateRender, budgetOptions) : null;
    return { selection, fetched: expanded.fetched, expanded: expanded.candidates };
  },
  collector,
  {
    candidatesIn: candidates.length,
    candidatesOut: (value) => value.selection?.selected.length ?? candidates.length,
    counts: (value) => ({ parents_fetched: value.fetched, parents_used: value.selection?.parentIds.size ?? 0 }),
  },
);
let parentSelection = expansion.skipped || !expansion.value.selection?.parentIds.size ? null : expansion.value.selection;
```
`reference_expand` goes after this stage and before `injection_check` (the comment at line 463 gives the reason the injection check sits there; its `spec` is at line 478). Unlike the analog, the call site is wrapped in `if (config.v2.referenceExpansion !== 'off')` so no record is written while off.

**Budget:** `selectWithinBudget` (`src/lib/rag/context/budget.ts:51-62`, signature (V)): candidates sorted by rank, one that does not fit is skipped and later ones continue (lines 51-110, C). The retrieved selection is at `context.ts:554`; the document-budget refit is `fitRendered(documentBudget, assembleWithin, ...)` at line 654 (V for the line numbers). The appended units are a second pass after each `assembleWithin` attempt and never enter `candidates`.

**Registry notice text:** the `texts` block of `config/rag/language-packs.json` (kept equal with `rag-sidecar/config/rag/language-packs.json`; a test fails when they differ) read through `fixedText(key, language)` in `src/lib/rag/lang/texts.ts` (52 lines); existing notice keys are `notices.link_removed`, `notices.calc_corrected` (C).

**Tests:** `tests/rag/v2/context-stages.test.ts`, `document-budget.test.ts`, `injection-check-v2.test.ts`, `block-provenance.test.ts`.

---

### Plan 09-17: migration "import origin for effective dates"

**Uses:** S-1. Read "Corrections", item 3.

**The two lines of the setter that change, and the precedence rule** (`supabase/migrations/0807_effective_dates.sql:81-106`) (V):
```sql
IF p_actor IS NOT NULL THEN
  IF p_origin IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'invalid_origin';
  END IF;
  IF NOT (p_tenant_key = ANY (public.rag_upload_approval_keys(p_actor))) THEN
    RAISE EXCEPTION 'not_found';
  END IF;
ELSE
  IF p_origin IS DISTINCT FROM 'extracted' THEN
    RAISE EXCEPTION 'invalid_origin';
  END IF;
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
END IF;

SELECT * INTO doc FROM public.documents d
WHERE d.id = p_document_id AND d.tenant_key = p_tenant_key AND d.status IS DISTINCT FROM 'deleted'
FOR UPDATE;
...
IF p_actor IS NULL AND doc.effective_dates_origin = 'admin' THEN
  RETURN QUERY SELECT 'kept_admin'::text, doc.id, doc.effective_from, doc.effective_to, doc.effective_dates_origin,
                      doc.effective_dates_confidence, 0;
  RETURN;
END IF;
```
Copy the whole body from 0807 (signature at lines 44-52, unchanged: `(p_document_id uuid, p_tenant_key text, p_from date, p_to date, p_origin text, p_confidence real DEFAULT NULL, p_actor uuid DEFAULT NULL)`); the service branch accepts `'extracted'` and `'import'`; an `extracted` write is kept out by `admin` and by `import`. `rag_propose_document_effective_dates` (0807:133-198, C) gets the same protection at its lines 177-180.

**The timeout must be in the new definition** (`supabase/migrations/1031_large_version_writer_timeouts.sql:54`) (V):
```sql
ALTER FUNCTION public.rag_set_document_effective_dates(uuid, text, date, date, text, real, uuid) SET statement_timeout = '60s';
```
`CREATE OR REPLACE` drops a setting that only an `ALTER` put there, so the new body carries `SET statement_timeout = '60s'` in its own definition; `tests/rag-db/large-version-writer-timeout.test.mts` with `tests/helpers/large-version-writers.ts` is the test that checks it.

**Check constraint:** `documents_effective_dates_origin_values` in `0801_phase32_columns_checks.sql:96-98` (C): drop and re-add by name with `import` in the list, idempotently (a `DO` block that tests `pg_get_constraintdef`).

**Test:** `tests/rag-db/effective-dates.test.mts` (454 lines).

---

### Plan 09-18: import validity through ingestion

**A per-upload value written when the version row begins** (`src/lib/rag/ingest/stages/dedup.ts:49-55`) (V):
```typescript
// D-16: the chosen access label goes on before any chunk and long before publish, so the version is never retrievable as everyone.
await applyUploadAccess(ctx);
// D-40: the uploader's tags go on the document before any chunk is written, so the chunk writers copy them to every chunk.
await applyUploadScopes(ctx);
// D-23: the version's attributes (explicit, staged or inherited) also go on before any chunk; applyDocumentAttributes is a no-op while off.
await applyDocumentAttributes(ctx);
return { kind: 'next' };
```
Add `await applyImportValidity(ctx);` here; the function follows `applyUploadScopes` (`src/lib/rag/ingest/scopes/upload.ts:150-160`; excerpt in `09-RESEARCH-B.md`, pattern 3, C): return when the input carries nothing or the switch is off, `IngestStageError('file_hash_dedup', 'db_unavailable')` without a client, then one writer call. The progressive final begin repeats these writes at `src/lib/rag/ingest/callbacks/advance.ts:370-384` (C) and must repeat the new one.

**The extraction to skip** (`src/lib/rag/ingest/stages/extract.ts:26-30`) (V):
```typescript
async function recordEffectiveDates(ctx: StageContext, documentId: string, tenantKey: string, filename: string): Promise<void> {
  const text = documentText(ctx);
  if (text.trim() === '') return;
  const language = ctx.work.documentLanguage ?? detectLanguage(text.slice(0, LANGUAGE_SAMPLE_CHARS));
  const { result, warnings } = await extractEffectiveDates(text, {
```
Return before `extractEffectiveDates` when the run carries import validity and the switch is on; the call site is line 140 (C).

**Carriers:** `IngestInput` fields next to `scopes`, `attributes`, `replacesDocumentId`, `accessKeys` (`src/lib/rag/ingest/types.ts:68-98`, C); `submitIngest` copies them (`enqueue.ts:54-57`, C); the queued-input record (`src/lib/rag/ingest/queued-context.ts:42-45, 64-70, 194-197`) (V for the lines):
```typescript
scopes: z.array(z.string().max(80)).max(20).optional(),
...
...(record.scopes && record.scopes.length > 0 ? { scopes: record.scopes } : {}),
...(record.accessKeys ? { accessKeys: record.accessKeys } : {}),
```

**Validators and the origin type:** `isIsoDate`, `isValidWindow`, `normalizeVersionLabel`, `MAX_VERSION_LABEL_LENGTH = 40` and `export type EffectiveDatesOrigin = 'extracted' | 'admin'` with `originOf` in `src/lib/rag/ingest/versions/effective-dates.ts:16, 90, 105-117, 227-229, 246-251` (C). The label is written through `rag_set_document_version_label` (`0941_documents_version_label.sql:26-56`, C).

**Tests:** `tests/rag/effective-dates.test.ts`, `tests/rag-db/upload-scopes.test.mts`, `tests/rag-db/effective-dates.test.mts`.

---

### Plan 09-19: the `as_of` request

**A request key that exists only while its switch is on** (`src/lib/rag/query/filters.ts:247-262`) (V):
```typescript
/**
 * D-12, D-30: `attributes` is a recognized key only while RAG_ATTRIBUTE_FILTER is effectively on (`options.attributeFilter`, else the
 * effective switch); while it is off a body carrying it gets today's unrecognized-key answer.
 */
export function parseRetrievalFilters(
  body: unknown,
  options: { attributeFilter?: AttributeFilterMode } = {},
): { ok: true; filters?: RetrievalFilterInput } | { ok: false; details: { path: string; message: string }[] } {
  if (body === undefined) return { ok: true };

  const attributesOn =
    typeof body === 'object' && body !== null && 'attributes' in body && (options.attributeFilter ?? effectiveAttributeFilter()) !== 'off';
  const parsed = (attributesOn ? retrievalFilterBodyWithAttributesSchema : retrievalFilterBodySchema).safeParse(body);
```
Copy for `asOf`: a second extended strict schema chosen only when the key is present and the switch is effective. Dates use `z.string().date()` (lines 38-39, C); body keys are camelCase (lines 34-71, C).

**The effective scope and the channel rules** (`filters.ts:393-403`) (V):
```typescript
export function effectiveVersionScope(
  config: { v2: { versionScope: boolean; embedVersionScope: boolean } },
  profile: Profile,
  requested: VersionScope | undefined,
  channel?: RunRetrievalInput['channel'],
): { scope: VersionScope; ignored: boolean } {
  if (requested === undefined || requested === 'current') return { scope: 'current', ignored: false };
  const embed = profile === 'embed' || channel === 'embed';
  const allowed = config.v2.versionScope && profile !== 'voice' && (!embed || config.v2.embedVersionScope);
  return allowed ? { scope: requested, ignored: false } : { scope: 'current', ignored: true };
}
```
`as_of = D` becomes the requested scope `{ from: D, to: D }` plus a marker (D-35), so this function already gives the embed and voice rules of G9-B-4; the new helper adds only the `asOfFilter` test and the marker. Other exports of the file the plan touches: `buildRetrievalFilters` (337), `effectiveOnFor` (383), `isCurrentVersionScope` (405), `requestsCurrentVersions` (330) (V for the lines).

**How the scope reaches SQL** (`src/lib/rag/backend/pgvector.ts:68-72`, C; excerpt in `09-RESEARCH-B.md`, pattern 5): `{ mode: 'range', from: D, to: D }`.

**Tests:** `tests/rag/query/filters-attributes.test.ts`, `tests/rag/query/filters.test.ts`, `tests/rag/v2/route-filters.test.ts`.

---

### Plan 09-20: backfill manifest validity

**A per-row value that needs a switch** (`src/lib/rag/ingest/backfill/run.ts:294-300`) (V):
```typescript
const checkAttributes = async (raw: unknown): Promise<{ ok: true; values: IngestAttributeValues } | { ok: false; reason: string }> => {
  if (!ingestConfig.docAttributes) return { ok: false, reason: 'attributes_not_enabled' };
  schema ??= await loadAttributeSchema(batch.scope, { signal, fresh: true });
  if (!schema.ok) return { ok: false, reason: 'attributes_unavailable' };
  const checked = validateAttributes(schema.definitions, raw);
  return checked.ok ? { ok: true, values: checked.values } : { ok: false, reason: 'attributes_invalid' };
};
```
Copy the shape (typed reason words, counted in the dry run) for the validity check; but with the switch off the row must be refused as `manifest_schema` in `parseManifestLine` (plan 09-03), not with a new reason word, so that off equals today.

**The snapshot carrier** (`src/lib/rag/ingest/routing/settings-snapshot.ts:91-94`) (V):
```typescript
  access_keys: accessKeys && accessKeys.length > 0 ? [...accessKeys] : null,
};

return omitDefaultFields(JobSettingsSnapshotSchema.parse(snapshot), JOB_SETTINGS_PHASE32_DEFAULTS);
```
The new field is `null` at its default and listed in `JOB_SETTINGS_PHASE32_DEFAULTS` (`wire-defaults.ts:29-36`, C) so a default job is byte-identical. Settings are cached per doc type (`run.ts:260-280, 343`, C); the per-row value is laid over the cached snapshot. The callback rebuilds the ingest input from the job at `callbacks/advance.ts:494-504` (C). Existing source keys are skipped at `run.ts:304-307` (C), which is why plan 09-23 exists.

**Tests:** `tests/rag/ingest/settings-snapshot.test.ts`, `tests/rag/ingest/backfill-inventory.test.ts`.

---

### Plan 09-21: upload routes

**A form field validated before any file is stored** (`src/app/api/upload/route.ts:231-239`) (V):
```typescript
// D-22, D-23: attribute values go on every file of the request, checked before any file is stored.
const { attributesFormField, uploadAttributesRefusal, validateUploadAttributes } = await import('@/lib/rag');
const attributeCheck = await validateUploadAttributes(ingestScope, attributesFormField(formData.get('attributes')), { signal: request.signal });
if (!attributeCheck.ok) {
  console.warn('[Ingest] upload attributes refused', { reason: attributeCheck.reason });
  const refusal = uploadAttributesRefusal(attributeCheck);
  return NextResponse.json(refusal.body, { status: refusal.status });
}
uploadAttributes = attributeCheck.attributes;
```

**Refused, never dropped, outside the unified pipeline** (`upload/route.ts:267-271`) (V):
```typescript
if (pipeline !== 'unified' && formData.get('attributes') !== null) {
  // D-22a: attributes count only where the unified pipeline ingests; elsewhere they are refused, never dropped.
  console.warn('[Ingest] upload attributes refused', { reason: 'attributes_not_enabled' });
  return NextResponse.json({ success: false, error: 'attributes_not_enabled' }, { status: 400 });
}
```
With the switch off the three fields are not read at all (G9-OFF-3), so both blocks sit inside the switch test. The same sites in `src/app/api/process-document/route.ts` are lines 741-769 and 1010-1013 (C). Admin-only (D-38): the effective-dates admin route `src/app/api/rag/admin/effective-dates/[documentId]/route.ts:20-55` shows the admin test and the shared validators of `_lib.ts` (C).

**Tests:** `tests/rag/upload-attributes.test.ts`, `tests/rag/upload-scopes.test.ts`, `tests/rag/effective-dates-routes.test.ts`.

---

### Plan 09-22: `as_of` on every leg

**Uses:** S-1, S-2. Read "Corrections", item 4.

**The function the as-of check mirrors** (`supabase/migrations/1023_source_recheck_access_groups.sql:36-72`) (V):
```sql
DECLARE
  v_restrict boolean;
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);

  IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
    RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
  END IF;
  IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
    RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
  END IF;

  IF COALESCE(pg_catalog.cardinality(p_chunk_ids), 0) > 500 THEN
    RAISE EXCEPTION 'invalid_argument: rag_source_recheck takes at most 500 ids' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(pg_catalog.cardinality(p_chunk_ids), 0) = 0 THEN
    RETURN;
  END IF;

  v_restrict := p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false);

  RETURN QUERY
  SELECT c.id
    FROM public.document_chunks c
    JOIN public.documents d ON d.id = c.document_id
   WHERE c.id = ANY(p_chunk_ids)
     AND c.tenant_key = p_tenant_key
     AND d.tenant_key = p_tenant_key
     AND c.is_current
     AND c.status IN ('ready', 'variant')
     AND d.is_current
     AND d.status = 'ready'
     AND (NOT v_restrict OR (c.access_groups OPERATOR(pg_catalog.&&) p_access_keys AND d.access_groups OPERATOR(pg_catalog.&&) p_access_keys))
   ORDER BY c.id;
```
`rag_as_of_valid_chunks(p_tenant_key, p_chunk_ids, p_as_of, p_access_keys, p_access_all)` copies this body and replaces the two `is_current` lines with the history-or-current and period lines of S-3 (`rag_version_history_ok`, `rag_version_period_ok` with `p_as_of` as both ends).

**Client and stage wrapper** (`src/lib/rag/retrieval/source-recheck.ts:79-99`) (V):
```typescript
export async function runSourceRecheckStage<T>(input: SourceRecheckStageInput<T>): Promise<SourceRecheckStageOutput<T>> {
  const { spec, signal, collector, scope, items, chunkIdOf } = input;
  const outcome = await runStage(
    spec,
    signal,
    (stageSignal) => sourceRecheck(scope, items.map(chunkIdOf), { client: input.client(), signal: stageSignal }),
    collector,
    {
      candidatesIn: items.length,
      candidatesOut: (value) => items.filter((item) => value.kept.has(chunkIdOf(item))).length,
      counts: (value) => ({ stale_index_drop: value.dropped, checked: value.checked }),
      failureDetail: failureDetail(items.length),
    },
  );
  if (outcome.skipped) return { items: [...items], marker: null };
  const { kept, checked, dropped } = outcome.value;
  if (dropped > 0) console.info('[Document Search] Source recheck dropped stale candidates', { dropped, checked });
  return { items: items.filter((item) => kept.has(chunkIdOf(item))), marker: { checked, dropped } };
}
```
The new client sits beside this file and is used in its place only under an effective `as_of`; the id batching is at lines 40-51 (plan 09-13 excerpt). The call site of the source recheck in the search group is `search.ts:1302-1322` (C).

**Scope to every leg:** the `...versionScopeArg` spread at `search.ts:1150` (V) is the form; `src/lib/rag/v2/stages/binding-legs.ts` (320 lines) has no `versionScope` or `effectiveOn` reference today (grep in this session found none), which is the gap the plan closes.

**Tests:** `tests/rag-db/version-scope.test.mts`, `version-scope-e2e.test.mts`, `embed-version-scope.test.mts` (extend), `tests/rag/v2/binding-legs.test.ts`, `search-backend.test.ts`.

---

### Plan 09-23: validity for stored versions

**Uses:** S-5.

**Analog:** `src/lib/rag/ingest/attributes/cli.ts` (144 lines) with `import.ts` (a JSON Lines file keyed by `source_key`, report first, `--apply`); excerpt in S-5. The write goes through the setter of plan 09-17 with origin `import`, one document per call (the 60 s limit bounds one version). `package.json:16` is the script line to copy. Tests: `tests/rag/ingest/attributes-cli.test.ts`, `tests/rag-db/attributes-import.test.mts`.

---

### Plan 09-24: proposal of `as_of` from the question

**Retry once without the restriction** (`src/lib/rag/v2/stages/search.ts:1214-1219`) (V):
```typescript
let legs = await runLegs(filterIdentifiers, []);
let fallback = false;
if (filterIdentifiers && legs.found === 0) {
  fallback = true;
  legs = await runLegs(undefined, [IDENTIFIER_FILTER_FALLBACK]);
}
```
Copy for a proposed `as_of` whose restricted search finds nothing: one retry without it and a fixed detail code. A caller's own `as_of` is never retried.

**The date rule:** `findDateSpans` in `src/lib/rag/ingest/extractors/dates.ts:34-76` (C) parses a matched date to `YYYY-MM-DD` and refuses an ambiguous slash date; the layer's existing date transform is `normalizeRelativeDates` in `src/lib/rag/query/dates.ts:208-242` and `mergeLayerDateRange` in `src/lib/rag/query/layer-filters.ts:29-39` (C); the caller-wins test is `callerVersionsCurrent` (`src/lib/rag/types.ts:325-326`, C); the trace line with a date is at `run-layer.ts:894` (C). No per-language literal is added.

**Tests:** `tests/rag/query/run-layer.test.ts`, `subq-filters-versions.test.ts`, `layer-filters.test.ts`.

---

### Plan 09-25: real-data readings of A, B and C

No product file. The conventions and the reusable script pieces are in `09-RESEARCH-X.md`, "M-5" (a table of fifteen conventions with their sources). The analogs are on another branch and were not read here: `git show origin/ops/orchestrator-briefs:eval-legal/phase-10/scripts/{common.py,bm25.py,providers.py,exp2.py}`. Record shape: `eval/reports/phase-10-live/baseline-eval.md` (264 lines, tracked), `prices-10-07.md`, `operations.md`. The Phase 10 helper commands `preflight`, `auto-step`, `owner-started`, `spend` cannot be used (M-5, last paragraphs); the plan uses `checks/phase9_checks.py`, which this planning run writes.

---

### Plan 09-26: gate registration files and gate module

**Gates file header** (`eval/config/phase33-gates.json:1-26`) (V):
```json
{
  "schema_version": 1,
  "phase": "03.3",
  "description": "Phase 3.3 eval gates (D-36, TPL-09), registered in plan 03.3-22 before any tpl-recommended run existed. This file is committed once and never edited: a later failing gate is a result, never a reason to ...",
  "comparison_spec": "eval/config/phase33-comparison.json",
  "noise": "eval/config/noise.json",
  "no_slice_drop_rule": { "version": 2, "min_gate_n": 10 },
  "gate_split": "dev",
  "min_dev_items": 10,
  "gates": [
    { "id": "off_identity", "kind": "off_identity", "runs": ["tpl-all-off-prechunked", "tpl-all-off-ingest"], "decisions": ["D-36"], "requirements": ["TPL-09"] },
    { "id": "boilerplate_share", "kind": "boilerplate_share", "run": "tpl-recommended-ingest", "control": "tpl-all-off-ingest", ... }
```

**Gate module structure** (`eval/src/rag_eval/phase33_gate.py`, 749 lines; class and function lines (V)): Pydantic models `_Model` (71), `_Gate` (82), one class per gate kind (`OffIdentityGate` 95, `_TagGate` 118, `NamedDocumentGate` 129, `NoOtherSliceDropGate` 159), `RunPair` (148), `ReportOnlySpec` (179), the spec model (192), `GateOutcome` (223), the result model (245); `InputError` (259); `load_spec` (270), `spec_problems` (274), `read_run(reports_dir, name)` (296), `_tag_items(output, tag, gate_split)` (346), `_outcome` / `_missing` (359, 370); CLI `evaluate --spec ... --reports <dir>`. `phase9_gate.py` keeps this shape and adds the point-in-time check (gold span hit, and no kept chunk of the lineage holds another version's quote, read from the run's `traces.jsonl` and the fixture `manifest.json`). Test: `eval/tests/test_phase33_gate.py` (558 lines).

**Comparison spec for the main set:** `eval/config/phase54-comparison.json` (109 lines, schema version 2): `all-off` with `gate` and `paired_all_zero`; switch runs with `retrieval_unchanged`, `refusals_unchanged` and a `baseline_run` (C; check names in `eval/src/rag_eval/phase_compare.py:1443-1451, 1655-1692`).

**Run configs:** `eval/config/runs/q62-*.json` and `access-groups-on.json` (`{ name, env, overrides, chunking_profiles }`; the `env` keys must be in the allowlist plan 09-02 extends). Test of the run-config table: `tests/eval-phase33-run-configs.test.ts`.

---

### Plans 09-27 and 09-28: fixture corpus and golden items

**Manifest with validity per corpus path** (`eval/fixtures/q62-compare-corpus/manifest.json:31-33`) (C):
```json
"effective_dates": { "en/q62c-rules-tarn.v1.en.md": { "from": "2024-01-01", "to": "2024-12-31" }, ... }
```
Versions of one lineage are fixture-meta keys `filename`, `lineage`, `version`, `version_label`, `effective_from` (`eval/harness/corpus.mts:130, 153-172`, C); all versions share one `filename`. A version is named in gold evidence by a quote that occurs only in it: item `en-version-compare-001` of `eval/fixtures/golden.jsonl` (C). Items carry `retrieval_filters` per item and tags; categories reused: `exact_term`, `general`, `no_answer`. Golden manifest and split: `python -m rag_eval.golden_set` (the verify command is in `09-RESEARCH.md`, test map). Style of invented neutral nouns: `eval/fixtures/q62-compare-corpus/en/q62c-rules-tarn.v1.en.md`, `eval/fixtures/corpus/en/versioned-note.v1.en.md` (C). The eval clock is fixed (`eval/config/eval-clock.json`), so items use explicit dates.

---

### Plan 09-29: fixture seeding in both modes

**Writing tenant data through the product's own service-role function** (`eval/harness/q62-fixtures.mts:244-258`) (V):
```typescript
/** Effective dates through the Phase 3.2 writer (rag_set_document_effective_dates, service path), on chunks as well as documents. */
async function writeEffectiveDates(
  db: PGlite,
  descriptor: IsolatedTenantDescriptor,
  tenantKey: string,
  documentIdByRelpath: ReadonlyMap<string, string>,
): Promise<void> {
  for (const [relpath, dates] of Object.entries(loadIsolatedManifest(descriptor).effective_dates ?? {})) {
    const documentId = documentIdByRelpath.get(relpath);
    if (!documentId) throw new Error(`[Q62 Fixtures] ${relpath} has effective dates but was not loaded`);
    const result = await db.query<{ outcome: string }>(
      "SELECT outcome FROM public.rag_set_document_effective_dates($1::uuid, $2, $3::date, $4::date, 'extracted', NULL, NULL)",
      [documentId, tenantKey, dates.from, dates.to],
    );
    if (result.rows[0]?.outcome !== 'set') throw new Error(`[Q62 Fixtures] effective dates of ${relpath} were not set`);
```
In prechunked mode the cap tenant writes its dates the same way with origin `'import'` (after plan 09-17), and its rule set, aliases and keys through the functions of plans 09-06 and 09-07 and the builder of 09-12; in ingest mode the dates ride on the ingest input (plan 09-18). Every write is conditional on the run configuration turning the switch on. Stripping `asOf` from an item's filters in a run that leaves the filter off (conflict 6a) has no analog; it is a small change at the point where `run-eval.mts` builds the request from `retrieval_filters`.

---

### Plan 09-30: isolation, access and purge sweep

**Two-tenant test skeleton** (`tests/rag-db/phase33-two-tenant.test.mts:11-45`) (V):
```typescript
/**
 * TPL-08 ...: no Phase 3.3 store or path crosses tenants, in both deployment modes. The parent
 * process covers the SQL surface of migrations 1001 to 1009 (catalog, key-mode refusal, writers, staging and inheritance, resolver). One
 * child process per mode (the app reads the deployment mode once at import) covers the loader caches, the ingest services and the
 * attribute_resolve stage through the eval route; it prints one JSON report that holds ids and counts only. Test data is invented and
 * neutral: keys like alpha_code, two tenants a and b; value strings are only ever compared, never printed.
 */
const CHILD = process.env.PHASE33_MATRIX_CHILD;
/** The child process registers no test; it only prints its report. */
const suite = CHILD ? describe.skip : describe;
const MODES: DeploymentMode[] = ['multi-tenant', 'single-tenant'];
const PHASE33_TABLES = ['rag_section_rule_sets', 'rag_boilerplate_rules', ...];
const MIGRATION_STEMS = ['1002', '1003', ...];

const ORG_A = '00000000-0000-4000-8000-000000102401';
const ORG_B = '00000000-0000-4000-8000-000000102402';
...
/** Invented values with a fixed structure: tenant letter, a key letter and four digits. */
const VALUE_A = 'qa-k-4170';
```
It imports `FIXTURE_USER_ID`, `createEmptyFixtureDatabase`, `DeploymentMode` from `eval/harness/pglite-supabase.mts` (line 9). Copy: the parent-and-child split, the table and migration lists, fixed UUID constants, invented value strings. `MIGRATION_STEMS` must not hard-code the phase's candidate numbers: the executor's scan decides them (D-23). An assertion about a second tenant runs in multi-tenant mode and has the key-mode refusal as its single-tenant counterpart (`09-VALIDATION.md`, row D-07).

**Matrices to extend:** `tests/rag-db/access-canary-matrix.test.mts` (814 lines; per-path environment map `PATH_ENV`) and `tests/rag-db/v2-two-tenant-matrix.test.mts` (2,108 lines; `Path` list at 65-89, the list of functions called with the other tenant's key at 168-213) (C).

---

### Plans 09-31, 09-32, 09-33

- **09-31 (proof run):** commands in `09-RESEARCH.md`, "Validation Architecture"; record shape `eval/reports/phase-05.4/` and `eval/reports/phase-04.2/gates.json` (C).
- **09-32 (documentation):** in `AGENTS.md` section 6 copy the paragraph shape of "Retrieval tuning (Phase 4.2)" (switches with defaults, invalid combinations, rebuild commands, service-role functions, migration re-run rules, limits). `tests/rag/agents-guide.test.ts:140-214` (C) asserts switch defaults against `src/lib/env.ts`; extend it. `README_RAG_PIPELINE.md`: prose only; its switch tables are generated by 09-02. The correction of D-46: the newest bodies of `hybrid_search_chunks` and `rag_bm25_search_chunks` are in 1026.
- **09-33 (owner checkpoint):** `09-01-CHECKPOINT.md` in this directory (owner steps, backup note forms, answer phrases `owner-applies`, `not-now`, `change: <what>`); the twelve required contents are in `09-RESEARCH-X.md`, "C-4".

---

## Shared Patterns

### S-1. Migration skeleton
**Source:** `09-01-PATTERNS.md`, section "`supabase/migrations/1027_chunking_profile_retire_purge.sql`" (already verified for this phase), with `supabase/migrations/1014_lexstats_compact_tenant_guard.sql:13-25` and `supabase/migrations/1027_chunking_profile_retire_purge.sql` (794 lines, on trunk).
**Apply to:** the five migrations (09-06, 09-07, 09-10, 09-17, 09-22).
- Header comment: what the file adds, security, what it redefines and from which body, both deployment modes, not folded, idempotent, the re-run rule.
- `BEGIN;` then a precheck `DO $<unique tag>$ ... to_regprocedure / to_regclass ... RAISE EXCEPTION '<number>: apply ... first' USING ERRCODE = '55000'`.
- `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION` with fixed signatures; no data change (the schema-equality test applies every migration twice).
- A placeholder pushed at once must be valid SQL: test databases apply every file of the directory in name order (`eval/harness/migrations.mts:10-36`, C).
- No index on `document_chunks` (1033 stops with 55000 when an index names `is_current` or `status`; the run adds none at all).
- Footer: `NOTIFY pgrst, 'reload schema';` then `COMMIT;`.

### S-2. SQL function rules and grants
**Source:** `supabase/migrations/1002_tenant_rule_functions.sql:9-10, 561-574` (V).
**Apply to:** every new function.
```sql
-- Security: SECURITY INVOKER, empty search_path, schema-qualified names, the tenant assertion first and the tenant in every predicate; every
-- function is revoked from PUBLIC, anon and authenticated and granted to service_role on its exact signature.
REVOKE ALL ON FUNCTION public.rag_section_rule_sets_list(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rag_section_rule_sets_list(uuid, text) TO service_role;
```
`PERFORM public.rag_assert_tenant_key(p_tenant_key);` is the first statement. A writer is `VOLATILE` (PostgREST runs STABLE functions read-only). SECURITY INVOKER functions need no row in migration 0410. Catalog tests that then pass without special cases: `tests/rag-db/search-path-empty.test.mts`, `definer-search-path-pglite.test.mts`, `base-invoker-grants.test.mts`, `purge-grants.test.mts`, `schema-equality` (C).

### S-3. The guard and predicate block of a FILTERED reader
**Source:** `rag_table_lookup`, `supabase/migrations/0936_identifier_document_filter.sql:993-1001, 1089-1112` (V).
**Apply to:** `rag_reference_lookup`, `rag_reference_cited` (09-10); the visibility lines of `rag_as_of_valid_chunks` (09-22).
```sql
BEGIN
  PERFORM public.rag_assert_tenant_key(p_tenant_key);
  IF p_access_keys IS NULL AND public.rag_access_enforced() THEN
    RAISE EXCEPTION 'access_scope_required' USING ERRCODE = '42501';
  END IF;
  IF p_access_keys IS NOT NULL AND (pg_catalog.cardinality(p_access_keys) = 0 OR pg_catalog.array_position(p_access_keys, NULL::text) IS NOT NULL) THEN
    RAISE EXCEPTION 'access_keys_empty' USING ERRCODE = '22023';
  END IF;
  v_restrict := p_access_keys IS NOT NULL AND NOT COALESCE(p_access_all, false);
  ...
             WHERE c.id = ANY (m.chunk_ids)
               AND c.document_id = m.document_id
               AND c.tenant_key = p_tenant_key
               AND c.status IN ('ready', 'variant')
               AND d.status = 'ready'
               AND (NOT v_restrict OR (c.access_groups OPERATOR(pg_catalog.&&) p_access_keys AND d.access_groups OPERATOR(pg_catalog.&&) p_access_keys))
               AND (
                 (d.is_current AND c.is_current)
                 OR (v_widen AND NOT c.is_current AND NOT c.provisional AND public.rag_version_history_ok(c.document_id, p_tenant_key))
               )
               AND EXISTS (
                 SELECT 1 FROM eff ep WHERE ep.doc_type = c.doc_type AND (
                   c.chunking_profile_id = ep.profile_id
                   OR (ep.profile_id <> 'legacy' AND c.chunking_profile_id = 'legacy' AND c.chunk_kind IN ('image', 'invoice_header'))
                   OR (ep.profile_id <> 'legacy' AND c.chunking_profile_id = 'legacy'
                       AND NOT EXISTS (
                         SELECT 1 FROM public.document_chunks c2
                         WHERE c2.document_id = c.document_id AND c2.tenant_key = p_tenant_key
                           AND c2.is_current = c.is_current AND c2.chunking_profile_id = ep.profile_id
                       ))
                 )
               )
               AND (p_identifiers_norm IS NULL OR /* identifier-document-filter:begin */ ... /* :end */)
               AND (NOT v_range OR public.rag_version_period_ok(c.document_id, p_tenant_key, v_range_from, v_range_to))
```
The sentinel requires of a FILTERED function: one overload, arguments `p_access_keys` and `p_access_all`, the word `access_groups` in its source, and `access_scope_required` without keys while enforcement is on. The key row adds `k.tenant_key = p_tenant_key`. If the identifier predicate is copied, copy it with its two marker comments unchanged.

### S-4. A stage in the query closure that feeds the retrieval config hash before the semantic cache
**Source:** `src/lib/rag/v2/stages/query.ts:327-361`, `src/lib/rag/v2/pipeline.ts:176-178, 317-319` (V).
**Apply to:** `reference_resolve` (09-13).
```typescript
// D-29: the attribute stage runs right after the terminology stage, in the same closure, so semantic_cache keys on its state.
let attributeOutcome: AttributeStageOutcome | null = null;
const attributeMode = config.v2.attributeFilter;
const terminologyStage = async (standalone: string): Promise<void> => {
  ...
  const attrSpec = spec('attribute_resolve', 'skip');
  if (!attrSpec.enabled || attributeMode === 'off') {
    await runStage({ ...attrSpec, enabled: false }, signal, () => undefined, collector);
    ctx.onAttributeFilter?.({ enabled: false });
    return;
  }
  attributeOutcome = await runAttributeResolveStage({
    standalone, scope, access: ctx.access ?? scopeAccessFilter(scope),
    explicit: input.retrievalFilters?.attributes, mode: attributeMode, spec: attrSpec, signal, collector,
  });
  const state =
    attributeOutcome === null ? ATTRIBUTE_STATE_SKIPPED
      : attributeOutcome.kind === 'rejected' ? ATTRIBUTE_EXPLICIT_REJECTED
        : (attributeOutcome.resolution.stateDigest ?? ATTRIBUTE_STATE_NONE);
  ctx.onAttributeFilter?.({ enabled: true, state });
};
```
```typescript
// pipeline.ts
// D-30: set by the attribute stage before semantic_cache builds its key; enabled but not reached reads as skipped.
let attributeStage: AttributeFilterHashStage =
  config.v2.attributeFilter !== 'off' && spec('attribute_resolve', 'skip').enabled ? { enabled: true, state: ATTRIBUTE_STATE_SKIPPED } : { enabled: false };
...
onAttributeFilter: (stage) => {
  attributeStage = stage;
},
```
**One difference the new stage must have.** The analog runs `runStage({ ...attrSpec, enabled: false }, ...)` while its switch is off, which writes a `disabled` stage record. That record is already in every recorded reference. A new stage must write no record while off (D-40, G9-OFF-5), so its whole block sits inside `if (config.v2.referenceKeys) { ... }`, as the `exact_id_lookup` leg does (plan 09-15 excerpt). The attribute stage returns early at line 342 when it is off, so the new block must be placed where that `return` does not skip it, or the early return must be restructured without changing the attribute stage's records.

### S-5. Report-first command
**Source:** `src/lib/rag/ingest/rules/cli.ts:12-32, 97-102`; `src/lib/rag/ingest/attributes/cli.ts:14-27` (V).
**Apply to:** `rag:references` (09-11), `rag:reference-keys rebuild` (09-14), the validity command (09-23).
```typescript
export const USAGE = [
  'usage: npm run rag:rules -- import --tenant <key> --actor <uuid> --file <path> [--dry-run | --apply]',
  '       npm run rag:rules -- export --tenant <key> --actor <uuid> --out <path>',
  '  The rules file follows the TenantRulesFile contract (section_rule_sets, boilerplate_rules), at most 2 MB, kept outside the repository.',
  '  --actor is an admin of the tenant; the rule functions check it again. Stored rows the file does not name are kept, never deleted.',
  '  The import report always runs first. Without --apply, or with --dry-run, the command stops after the report (exit 2).',
  '  export writes a new file (mode 0600) outside the working directory; an existing path is refused.',
  '  Exit codes: 0 done, 1 failed, 2 report only, 3 file refused, 64 usage.',
].join('\n');

const LOG = '[RAG Rules]';
const WITH_VALUE: Record<'import' | 'export', Set<string>> = { import: new Set(['--tenant', '--actor', '--file']), export: new Set(['--tenant', '--actor', '--out']) };
const FLAGS: Record<'import' | 'export', Set<string>> = { import: new Set(['--dry-run', '--apply']), export: new Set() };

export const SWITCH_OFF_LINE =
  `${LOG} RAG_SECTION_RULES and RAG_PAGE_BOILERPLATE are off: rag:rules needs ...; nothing was read or written`;
```
```typescript
const { pageBoilerplateEnabled, sectionRulesEnabled } = await import('./service');
const switches = (overrides.enabled ?? (() => ({ ... })))();
if (!switches.sectionRules && !switches.pageBoilerplate) {
  io.err(SWITCH_OFF_LINE);
  return 64;
}
const { backfillScope } = await import('@/lib/rag/tenant/backfill-scope');
```
Rules: parse arguments before any import of app code; a usage error prints the error and `USAGE` and returns 64; with the switch off one line and 64; the tenant scope comes from `backfillScope`; the report prints counts and tenant-key hashes only; the functions take an `io` and an `overrides` object so tests run without a database.

### S-6. Admin route for tenant data
**Source:** `src/app/api/rag/admin/_tenant-data/lib.ts:17-30`, `src/app/api/rag/admin/section-rules/route.ts:33-60` (V).
**Apply to:** the three routes of 09-09.
```typescript
/** The guard of every tenant rule-data route: query parse, checkAdminOrOrgAdmin, then the admission (the scope-vocabulary order). */
export async function admit(request: Request): Promise<Admission> {
  const query = QuerySchema.safeParse({ organizationId: new URL(request.url).searchParams.get('organizationId') });
  const admitted = admission(await checkAdminOrOrgAdmin(request, query.success ? query.data.organizationId : null));
  if (!admitted.ok) return admitted;
  if (!query.success) return { ok: false, response: invalidRequest(issues(query.error)) };
  return admitted;
}

/** A switch that is effectively off: the route answers 404 before any lookup, and nothing is read or written. */
export function notFoundUnless(enabled: boolean): NextResponse | null {
  return enabled ? null : jsonNoStore({ success: false, error: 'Not found' }, 404);
}
```
```typescript
export async function POST(request: Request): Promise<Response> {
  const off = notFoundUnless(sectionRulesEnabled());
  if (off) return off;
  const admitted = await admit(request);
  if (!admitted.ok) return admitted.response;
  const read = await jsonBody(request);
  if (!read.ok) return read.response;
  const parsed = CreateSchema.safeParse(read.body);
  if (!parsed.success) return invalidRequest(issues(parsed.error));

  const result = await saveSectionRuleSet(
    { actorUserId: admitted.actorUserId, tenantKey: admitted.tenantKey, signal: request.signal },
    parsed.data.rule_set,
  );
  if (!result.ok) return tenantDataFailure(result, headingPath);
```
Order is fixed: switch (404), admission, body read, schema, service call, failure mapping. `export const runtime = 'nodejs';`, `import { z } from 'zod/v3';`. Failure words map to fixed answers in `tenantDataFailure` (lib.ts:38-62): `invalid_tenant_pattern` gives 400 with the pattern's body path and finding codes and never echoes the pattern; `limit_reached` and `name_exists` 409; `not_found` 404; `not_admin` 403; anything else 503. If the reference services add a failure word, `tenantDataFailure`'s union type (`TenantDataFailure`, line 31) must learn it, or the routes map it locally.

### S-7. Tenant, access and client arguments in app code
**Source:** `src/lib/rag/retrieval/source-recheck.ts:40-44` (V); `src/lib/rag/tenant/access-filter.ts:27-32` (C).
**Apply to:** every new RPC client (09-09, 09-12, 09-13, 09-16, 09-22).
The tenant key comes only from a verified `TenantScope`; the access arguments are `accessRpcArgs(access)` spread into the RPC arguments; the client is the admin client (`requireAdminSearchClient(getRagDeps())` or `getRagDeps().adminClient()`); every call carries `.abortSignal(signal)` and is followed by `signal.throwIfAborted()`; an RPC error becomes `RetrievalBackendError(rpcName, sqlState)`. All of it lives under `src/lib/rag/` and is exported through `src/lib/rag/index.ts` (the boundary check).

### S-8. Off equals today
**Source:** `src/lib/rag/v2/stages/search.ts:1138` (call inside `if (config...)`), `src/lib/rag/v2/tuning-params.ts:119` (conditional hash key), `src/lib/rag/query/filters.ts:257-259` (key unknown while off), `src/lib/rag/ingest/routing/settings-snapshot.ts:94` (default field omitted) (V).
**Apply to:** every plan that reads a switch.
Four mechanisms, each already on trunk: (1) a new stage's call site is inside the switch test, so no stage record exists while off; (2) a hash key is a conditional spread; (3) a request or manifest key is unrecognised while its switch is off and gets today's answer; (4) a wire field at its default is omitted. The proof is plan 09-04's test and `tests/rag-e2e/phase32-all-off.test.mts`.

### S-9. Logs and error answers
**Source:** `src/app/api/rag/admin/section-rules/route.ts:41` (`console.log('[RAG Admin] section rule sets listed', { count: result.items.length })`), `src/lib/rag/ingest/write-indexers.ts:61-66`, `src/lib/rag/retrieval/source-recheck.ts:97` (V).
**Apply to:** all new code.
A bracketed prefix, then a fixed message, then one object of ids, counts and code words. Never a pattern, key, alias, label, date of a tenant document beyond what the trace already records, or question text. Route errors are `{ success: false, error: '<code word>' }` with a status; validation failures carry `details: [{ path, message }]`.

---

## No Analog Found

| File | Role | Data flow | Reason | What to use instead |
|---|---|---|---|---|
| Named-group captures and a second lane in `probe-worker.ts` (09-08) | utility | event-driven | The worker returns spans only and has one shared queue; no caller cancels a queued request today | `09-RESEARCH-C.md`, pattern 2 and finding 11 |
| The second budget pass and marked blocks in `context/assemble.ts` (09-16) | service | request-response | No context block today is appended outside `candidates`; parent expansion replaces candidates instead | `09-RESEARCH-C.md`, finding 6 and pattern 7 |
| Leg-only hits without a similarity (09-15) | service | request-response | `hitFromLookupRow` gives every leg-only hit `similarity: 1` (see Corrections, item 1) | `09-RESEARCH-C.md`, finding 5; the plan must check the type of `RankedHit.similarity` first |
| Stripping `asOf` from an item's filters per run configuration (09-29) | utility | transform | No harness code rewrites an item's filters by run configuration | `09-RESEARCH.md`, conflict 6a and assumption S6 |
| The hand-off note for Phase 10 arm 7 (09-32) | docs | - | No such note exists in a product phase | `09-RESEARCH-X.md`, "C-4", second list |

---

## Corrections to the research parts

Found while opening the cited lines. Each matters to the plan named.

1. **Leg-only hits carry `similarity: 1` today, not null (09-15).** `hitFromLookupRow` at `src/lib/rag/v2/stages/search.ts:473-500` sets `similarity: 1`, `sectionPath: []`, `chunkIndex: null`, `parentId: null`, `docType: null`, `language: null`. Part C states this correctly as today's behaviour and proposes `similarity: null` for the new leg. Whether `RankedHit.similarity` accepts null was not checked here; if it does not, the type change touches every reader of the field, and the plan must list those files. The reference leg also cannot reuse `lookupRankedList` unchanged, because that helper builds leg-only hits through `hitFromLookupRow`.
2. **`backendForRequest` takes a `Pick` of two fields (09-15).** Its parameter type is `Pick<BackendSearchRequest, 'versionScope' | 'identifiersNorm'>` in both `requiredCapabilities` and `backendForRequest` (`registry.ts:31, 44`). Adding a capability means widening both signatures and every call site, not only adding a flag.
3. **`rag_set_document_effective_dates` is SECURITY DEFINER and raises without SQLSTATE (09-17).** `0807:44-106`: the origin and not-found refusals are plain `RAISE EXCEPTION 'invalid_origin'` / `'not_found'` with no `USING ERRCODE`. The rebuilt body keeps the security mode, the signature and these messages (the existing 0410 entry and the app's error mapping depend on them); only the two origin tests and the precedence test change, and `SET statement_timeout = '60s'` joins the definition.
4. **`rag_source_recheck` is SECURITY DEFINER; the as-of check is planned as SECURITY INVOKER (09-22).** `1023:33` reads `SECURITY DEFINER`. Conflict 15 of `09-RESEARCH.md` plans every new function of the run as SECURITY INVOKER with its own grants and no 0410 row. Copy the body of 1023, not its security mode; the service role, the only grantee, reads the tables either way. If the planner keeps DEFINER instead, the function needs a 0410 row and an entry in `tests/helpers/security-definer-allow-list.ts`.
5. **The attribute stage does write a record while off (09-13).** `query.ts:339-343` runs the disabled spec through `runStage`, which records `disabled`. The new stage must not copy that line (see S-4).
6. **`rag:identifiers` is not report-first (09-14).** `lookup-backfill-cli.ts:24-28`: it writes unless `--dry-run` is given and uses exit 2 for bad arguments. The rebuild command takes its contract from `attributes/cli.ts` (exit 2 means report only, 64 means usage). Part C says the same; it is repeated here because the two analogs disagree on what exit 2 means.
7. **No `tests/rag-db/tenant-rules.test.mts` exists (09-06).** The SQL tests of the Phase 3.3 rule tables are `phase33-schema.test.mts`, `section-rules-single-tenant.test.mts` and `phase33-two-tenant.test.mts`.
8. **`binding-legs.ts` names neither `versionScope` nor `effectiveOn` (09-22).** A grep of the file in this session found no match, which confirms part B's finding that the binding legs never get the scope today.

---

## Metadata

**Analog search scope:** `src/lib/rag/` (config, v2 stages, backend, retrieval, ingest, identifiers, patterns, terminology, query), `src/app/api/rag/admin/`, `src/app/api/upload/`, `supabase/migrations/` (0801, 0807, 0854, 0860, 0936, 0986, 1001, 1002, 1021, 1023, 1027, 1031), `tests/rag-db/`, `tests/rag-e2e/`, `tests/rag/`, `tests/ui/`, `eval/harness/`, `eval/config/`, `eval/src/rag_eval/`, `rag-sidecar/src/rag_sidecar/contracts/`, `scripts/rag/`, `scripts/ci/`.
**Files opened in this session:** 42 (targeted line ranges; none read whole). 86 candidate analog paths checked for git tracking; 2 did not exist and are not used (`tests/rag-db/tenant-rules.test.mts`, `src/lib/rag/attributes/resolve.ts`).
**Not read:** `09-RESEARCH-C.md`, `-B.md` and `-X.md` were read in the sections that name analogs, patterns and code examples (C: findings 1 to 11, patterns, code examples; B: sections 1, 2, 5, 6, "Where the pieces live", patterns 1 to 5; X: M-5, P-1 to P-6, C-1 to C-5), not whole. Their pitfall lists, security tables, plan lists and gate wording were taken through `09-RESEARCH.md`, which indexes them. The scripts on `origin/ops/orchestrator-briefs` were not read.
**Pattern extraction date:** 2026-12-06
