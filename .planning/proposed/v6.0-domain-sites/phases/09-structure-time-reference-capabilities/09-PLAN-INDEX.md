# Phase 9 Plan Index (PROPOSED, v1)

Written 2026-12-06 on branch `plan/phase-09` (base `main` at `3fa5ed01`), with `09-GATES.md` and `checks/phase9_checks.py`, before any plan file of 09-02 to 09-33 exists. Plan 09-01 (CAP-13) is done and is not listed. Sources: `09-CONTEXT.md` (D-10 to D-48; "Adjustments after research" overrides the rest), `09-RESEARCH.md` (the unified plan list) and its parts B, C and X.

32 plans in nine waves (ids 09-02 to 09-33). Plans of one wave share no owned file; every file touched by two or more plans is ordered by wave (section "Hot files"). Each plan is sized for one executor session: two or three tasks, the first of them the tracer (section "Task outline"). Order of the capabilities: C, then B, then A (D-10); on every shared file a plan of C comes before a plan of B.

Rules that hold for every plan:
- Every new behaviour sits behind a switch that defaults to off, and off equals today byte for byte (D-19, D-28). The gates are those of `09-GATES.md`, registered before any run; no plan edits that file or `checks/` (D-20).
- No plan redefines `hybrid_search_chunks`, `rag_bm25_search_chunks`, a chunk writer or an object of migrations 1031, 1032 or 1033, and none adds a column or an index to `documents` or `document_chunks` (D-35, D-39). The newest bodies of the two search functions are in migration 1026.
- Every new SQL function is service role only, `SECURITY INVOKER` with its own REVOKE and GRANT, `SET search_path = ''`, tenant asserted in SQL; every new read path takes `p_access_keys` and `p_access_all`; every new store is in the purge store inventory (D-26). No plan of this run adds a row to migration 0410.
- Only plan 09-02 edits the config sync set. Only plan 09-03 changes Pydantic contracts and regenerates the Zod schemas. Only plan 09-07 edits `tests/rag-db/access-catalog-sentinel.test.mts`, `rag_access_readiness` and `rag_purge_store_inventory`; the names it registers are fixed in section "Names fixed at planning time".
- No file under `scripts/config-ui/`, `src/components/` or `src/app/` outside `src/app/api/` is edited, so no plan is a UI plan (D-30, D-42).
- No tenant pattern is matched outside the time-boxed worker (D-26, D-39).
- Domain neutrality: plans, code, defaults, tests, fixtures and texts hold no word, name, heading list or pattern of an example domain; fixtures use invented neutral nouns (D-25).
- No plan edits a file of the Phase 10 directory, and no record of this phase is written under `eval/reports/phase-10-live/` (D-16).
- Only plans 09-25 and 09-33 touch a hosted project, and only the legal pre-launch one, after the target check (D-22). No session starts a paid or live step except step S25-1 (D-21).

## Waves

| Wave | Plans | Theme |
|------|-------|-------|
| 1 | 09-02, 09-03, 09-04, 09-05, 09-06, 09-07, 09-08, 09-17, 09-25 | Switches, contracts, the off reference, the fixture tenant; the three schema migrations that need only trunk; the rules core; the real-data readings |
| 2 | 09-09, 09-10, 09-18, 09-19, 09-26, 09-27 | Reference service and routes; reference read functions; import validity through ingestion; the as-of request; gate files and module; fixture corpus |
| 3 | 09-11, 09-12, 09-13, 09-20, 09-21, 09-28 | Reference import and export; key builder and indexer; resolve stage; manifest validity; upload routes; fixture golden items |
| 4 | 09-14, 09-15, 09-29 | Key rebuild; the exact reference leg; fixture seeding in both modes |
| 5 | 09-16, 09-22, 09-23 | One-hop expansion; as-of on every leg; validity for stored versions |
| 6 | 09-24, 09-30 | As-of proposal; isolation, access and purge sweep |
| 7 | 09-31 | Proof run and record |
| 8 | 09-32 | Documentation and hand-off |
| 9 | 09-33 | Live verification on the legal pre-launch project (owner) |

## Plans

"Auto" is `autonomous`. "Migration" names the file by its role (section "Migrations by role"); the number is decided by the executor's scan (D-23). "Owner checkpoint" names the steps of `09-GATES.md`, section "Steps"; their estimates are in section "Owner checkpoints and paid steps".

| Plan | Title | Wave | Depends on | Requirements | Auto | Migration | Owned files | Owner checkpoint |
|------|-------|------|------------|--------------|------|-----------|-------------|------------------|
| 09-02 | Switches of the run, inert (D-42): `RAG_REFERENCE_KEYS`, `RAG_REFERENCE_EXPANSION`, `RAG_AS_OF_FILTER`, `RAG_AS_OF_PROPOSE`, `RAG_IMPORT_VALIDITY`; typed readers, one `[RAG Config]` warning per unmet need, hash keys only at a non-default value, the three stage names, the run-config table, the eval pins | 1 | none | CAP-04, CAP-05, CAP-06, CAP-07, CAP-08, CAP-09, CAP-10 | yes | none | `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, `scripts/rag/env-manifest.json`, `config/rag/settings-classification.json`, `eval/config/rag-eval-env.json`, `src/lib/rag/config-gate/rag-affecting.generated.json`, the generated region of `README_RAG_PIPELINE.md`, `src/lib/rag/config.ts`, `src/lib/rag/deps.ts`, `src/lib/rag/types.ts`, `src/lib/rag/ingest/config.ts`, `src/lib/rag/ingest/deps.ts`, `src/lib/rag/v2/tuning-params.ts`, `src/lib/rag/v2/config-hash.ts`, `eval/harness/run-config.mts`, `tests/rag-e2e/defaults-equal-phase54.test.mts` (the `LATER_PIN_ADDITIONS` map), `tests/rag/query/stage-names.test.ts`, `tests/rag/config.test.ts`, new `tests/ui/config-phase9-switches.test.ts`, `tests/eval-phase9-run-configs.test.ts`, `tests/rag/v2/config-hash-phase9.test.ts` | none |
| 09-03 | Contracts of the run: three optional fields and an order rule on `BackfillManifestEntry`; the validity field of `JobSettingsSnapshot` (omitted at its default); `as_of` on `RetrievalFilters` (refused together with `versions`); the tenant reference file; the optional reference block of the eval trace; regenerated once. Also the unconditional refusal of a manifest row that carries one of the three keys | 1 | none | CAP-04, CAP-05, CAP-06, CAP-08 | yes | none | `rag-sidecar/src/rag_sidecar/contracts/parse_eval.py`, `queue.py`, `retrieval.py`, `eval_run.py`, `samples.py`, one new contract module, `rag-sidecar/schemas/*`, `src/lib/rag-eval/contracts.generated.ts`, `tests/fixtures/contracts/samples.json`, the sidecar contract tests, `src/lib/rag/ingest/backfill/sources.ts`, new `tests/rag/ingest/backfill-validity.test.ts` | none |
| 09-04 | Off reference: the defaults-equal probe, its reference recorded at the base commit in a detached worktree, the test | 1 | none | CAP-10 | yes | none | `tests/rag-e2e/phase9-defaults-probe.mts`, `tests/rag-e2e/defaults-equal-phase9.reference.json`, `tests/rag-e2e/defaults-equal-phase9.test.mts` | none |
| 09-05 | Fixture tenant wiring and tracer: the fifth isolated tenant in both fixture modes with a stub corpus and a one-item golden file; a tracer run with `--golden`; parity of the main set. Stop `plan 09-05 stopped: custom golden does not load the isolated tenant` if the assumption fails | 1 | none | CAP-10 | yes | none | `eval/harness/cap-fixtures.mts`, `eval/harness/run-eval.mts`, stub files under `eval/fixtures/cap-corpus/` and `eval/fixtures/cap/`, `tests/eval-cap-routing.test.ts`, `tests/rag-db/cap-fixture-tenant.test.mts` | none |
| 09-06 | Migration "reference tenant data": `rag_reference_rule_sets`, `rag_reference_aliases`, admin functions with `p_actor`, the pipeline read, the tenant-data delete | 1 | none | CAP-06 | yes | role 1 (candidate 1035) | one migration file, `tests/rag-db/reference-rules.test.mts`, `tests/rag-db/reference-aliases.test.mts` | none (applied live in step S33-1) |
| 09-07 | Migration "reference key store and phase registration": `rag_reference_keys`, `rag_reference_key_state`, `rag_write_reference_keys`, the state read; the inventory rows of all four tables; the three reader names in the readiness function; every function name of the phase in the sentinel | 1 | none | CAP-07, CAP-10 | yes | role 2 (candidate 1036) | one migration file, `tests/rag-db/reference-keys-writer.test.mts`, `tests/rag-db/phase9-purge.test.mts`, `tests/rag-db/access-catalog-sentinel.test.mts`, `tests/rag-db/access-readiness.test.mts`, `tests/rag-db/access-migrations-apply.test.mts`, `scripts/ci/check-rag-boundary.mjs` | none (applied live in step S33-1) |
| 09-08 | Reference rules core: template grammar, marker and document-key normalization, save-time validation on the existing validator and probe, worker matching with named-group captures, a query lane and an abortable queue; the numbers file with N9-1 to N9-5 | 1 | none | CAP-06 | yes | none | `src/lib/rag/references/rules.ts`, `validate.ts`, `match.ts`, `src/lib/rag/identifiers/probe-worker.ts`, `config/rag/reference-keys.json` and its loader, `scripts/ci/identifier-domain-words.json` (scan list), `tests/rag/references/rules.test.ts`, `validate.test.ts`, `worker-captures.test.ts` | none |
| 09-09 | Reference service, rule-set loader, admin routes (`reference-rules`, `reference-rules/test`, `reference-aliases`; 404 while the switch is off), the terminology alias map | 2 | 09-02, 09-03, 09-06, 09-08 | CAP-06 | yes | none | `src/lib/rag/references/service.ts`, `load.ts`, `src/app/api/rag/admin/reference-rules/route.ts`, `src/app/api/rag/admin/reference-rules/test/route.ts`, `src/app/api/rag/admin/reference-aliases/route.ts`, `src/lib/rag/terminology/aliases.ts`, `src/lib/rag/index.ts`, `tests/rag/references/routes.test.ts`, `load.test.ts`, `aliases.test.ts` | none |
| 09-10 | Migration "reference read functions": `rag_reference_lookup`, `rag_reference_cited`, one overload each, the access guard, `p_version_scope`; tests with the current version, a one-day range, an active non-legacy profile, access groups | 2 | 09-06, 09-07 | CAP-08, CAP-09 | yes | role 4 (candidate 1038) | one migration file, `tests/rag-db/reference-lookup.test.mts`, `tests/rag-db/reference-cited.test.mts` | none (applied live in step S33-1) |
| 09-11 | `npm run rag:references -- import` and `export` (report first, the exit codes of `rag:rules`) | 3 | 09-03, 09-09 | CAP-06 | yes | none | `src/lib/rag/references/transfer.ts`, `cli.ts`, `package.json`, `tests/rag/references/transfer.test.ts` | none (its live run is write run W-33-1) |
| 09-12 | Key builder and ingest-time indexer | 3 | 09-02, 09-07, 09-08, 09-09 | CAP-07 | yes | none | `src/lib/rag/references/build.ts`, `src/lib/rag/ingest/write-indexers.ts`, `src/lib/rag/ingest/stages/embed-write.ts`, `src/lib/rag/ingest/writer.ts`, `tests/rag/references/build.test.ts`, `tests/rag-e2e/reference-keys-ingest.test.mts` | none |
| 09-13 | Resolve stage, lookup client, hash block, result summary; the "unresolved changes nothing" proof | 3 | 09-02, 09-08, 09-09, 09-10 | CAP-08 | yes | none | `src/lib/rag/references/resolve.ts`, `lookup.ts`, `src/lib/rag/v2/stages/query.ts`, `src/lib/rag/v2/config-hash.ts`, `src/lib/rag/v2/result.ts`, `src/lib/rag/v2/pipeline.ts`, `tests/rag/references/resolve.test.ts`, `tests/rag/v2/params-hash.test.ts`, `tests/rag-e2e/reference-unresolved.test.mts` | none |
| 09-14 | `npm run rag:reference-keys -- rebuild` (report first, resume, a second run does nothing, no parser or embedding call) | 4 | 09-11, 09-12 | CAP-07 | yes | none | `src/lib/rag/references/rebuild.ts`, `rebuild-cli.ts`, `package.json`, `tests/rag-db/reference-rebuild.test.mts` | none (its live run is write run W-33-2) |
| 09-15 | Exact reference leg: list `ref:0` at weight N9-1, null similarity on leg-only hits, the reserve N9-2, the stand-down rule, backend routing, the eval trace block; chat, embed and eval only (D-41) | 4 | 09-10, 09-13 | CAP-08 | yes | none | `src/lib/rag/v2/stages/search.ts`, `src/lib/rag/v2/pipeline.ts`, `src/lib/rag/backend/registry.ts`, `src/lib/rag/backend/types.ts`, `src/app/api/internal/rag/run/route.ts`, `tests/rag/v2/reference-leg.test.ts`, `tests/rag/backend/registry.test.ts` | none |
| 09-16 | One-hop expansion: `reference_expand`, second budget pass with N9-3 to N9-5, marked blocks, the registry notice, exclusion from `candidates` and from the survivor count. The orchestrator may hold this plan back without touching the others | 5 | 09-02, 09-10, 09-12, 09-15 | CAP-09 | yes | none | `src/lib/rag/references/expand.ts`, `src/lib/rag/v2/stages/context.ts`, `src/lib/rag/context/assemble.ts`, `src/lib/rag/types.ts`, `config/rag/language-packs.json`, `rag-sidecar/config/rag/language-packs.json`, the text reader under `src/lib/rag/lang/`, `tests/rag/v2/reference-expand.test.ts` | none |
| 09-17 | Migration "import origin for effective dates": the origin check accepts `import`; `rag_set_document_effective_dates` and `rag_propose_document_effective_dates` rebuilt on their 0807 bodies | 1 | none | CAP-04 | yes | role 3 (candidate 1037) | one migration file, `tests/rag-db/effective-dates-import.test.mts`, `tests/rag-db/large-version-writer-timeout.test.mts` | none (applied live in step S33-1) |
| 09-18 | Import validity through ingestion: the validation module, the `IngestInput` field, the write when the version row begins (inline and progressive), the queued-input record, the `extract` skip, the application origin type | 2 | 09-02, 09-03, 09-17 | CAP-04 | yes | none | a new module under `src/lib/rag/ingest/versions/`, `src/lib/rag/ingest/versions/effective-dates.ts`, `src/lib/rag/ingest/stages/dedup.ts`, `stages/extract.ts`, `callbacks/advance.ts`, `queued-context.ts`, `enqueue.ts`, `src/lib/rag/ingest/types.ts`, `tests/rag/ingest/import-validity.test.ts`, `tests/rag-e2e/import-validity.test.mts` | none |
| 09-19 | The as-of request: the body key known only while the switch is effective (`asOf` in a request body, `as_of` in the contract, D-36), date rules, refusal together with `versions`, the effective-scope helper, `effectiveOn = D`, the eval run mapping, the chat route condition. It adds no export line to the barrel: it extends the signatures of `parseRetrievalFilters` and `requestsCurrentVersions` | 2 | 09-02, 09-03 | CAP-05 | yes | none | `src/lib/rag/query/filters.ts`, `src/lib/rag/backend/types.ts`, `src/lib/rag/types.ts`, `src/app/api/chat/route.ts`, `src/app/api/embed/chat/route.ts`, `src/app/api/internal/rag/run/route.ts`, `src/lib/rag/v2/pipeline.ts`, `src/lib/rag/v2/stages/query.ts`, `tests/rag/query/filters-as-of.test.ts` | none |
| 09-20 | Backfill manifest validity: the refusal becomes conditional on the switch, per-row snapshot values, dry-run counts (rows with validity, overlapping periods), the ingestion trace field | 3 | 09-03, 09-18 | CAP-04 | yes | none | `src/lib/rag/ingest/backfill/sources.ts`, `backfill/run.ts`, `routing/settings-snapshot.ts`, `wire-defaults.ts`, `tests/rag/ingest/backfill-validity.test.ts` | none |
| 09-21 | Upload routes: the three form fields, off not read, on validated, an admin of the tenant only (D-38), refused on the legacy pipeline | 3 | 09-18 | CAP-04 | yes | none | `src/app/api/upload/route.ts`, `src/app/api/process-document/route.ts`, `src/lib/rag/index.ts` (the export of the validator), `tests/rag/routes/upload-validity.test.ts` | none |
| 09-22 | As-of on every leg: migration "as-of check for candidate chunks" (`rag_as_of_valid_chunks`), the scope on the binding legs, the date on the translation legs, the check in place of the source recheck only under an as-of date, trace codes, the per-leg purity test (it lists `ref:0`) | 5 | 09-15, 09-19 | CAP-05, CAP-10 | yes | role 5 (candidate 1039) | one migration file, `src/lib/rag/v2/stages/search.ts`, `src/lib/rag/v2/stages/binding-legs.ts`, a new client beside `src/lib/rag/retrieval/source-recheck.ts`, `tests/rag-db/as-of-legs.test.mts`, `tests/rag/v2/search-as-of.test.ts`, `tests/rag-db/embed-version-scope.test.mts` | none (applied live in step S33-1) |
| 09-23 | Validity for stored versions (D-38): a report-first command keyed by source key and version, exit 2 without `--apply`; and the carry-forward of import validity to a new version of unchanged bytes (D-48) | 5 | 09-14, 09-17, 09-18 | CAP-04 | yes | none | a new CLI beside `src/lib/rag/ingest/attributes/`, `package.json`, the import-validity module of plan 09-18 (the carry-forward), their tests | none (its live run is write run W-33-3) |
| 09-24 | Proposal of an as-of date from one explicit date in the question (own switch, D-37): the caller's filter wins, one retry without it when the restricted search is empty, trace code, nothing for voice or with the layer off | 6 | 09-22 | CAP-05 | yes | none | `src/lib/rag/query/run-layer.ts`, `src/lib/rag/query/plan.ts`, `src/lib/rag/v2/stages/search.ts`, `tests/rag/query/as-of-proposal.test.ts` | none |
| 09-25 | Real-data readings of A, B and C (D-45): package verification; setup, hash checks and the free readings; the paid simulation of A under one cap, with the closing owner part | 1 | none (precondition: `09-GATES.md` and `checks/` are on the executor's branch and pushed) | CAP-01, CAP-02, CAP-03 (measurement); CAP-05, CAP-08 (evidence) | no | none | `eval/reports/phase-09-live/measurements.md`, `readings.json`, `prices-09-25.md`, `usage-09-25.jsonl`, `operations.md`; scripts on `ops/orchestrator-briefs` under `eval-legal/phase-09/` | task 1: package verification; task 3: step S25-1 (automatic) and step S25-2 (the owner's go for the upload) |
| 09-26 | Gate registration files and gate module: the comparison spec for the main set, the gates file and `rag_eval.phase9_gate` for the fixture set, the eight run configurations, report-only latency budgets for the new stages | 2 | 09-02 | CAP-10 | yes | none | `eval/config/phase9-comparison.json`, `eval/config/phase9-gates.json`, `eval/src/rag_eval/phase9_gate.py`, `eval/tests/test_phase9_gate.py`, `eval/config/runs/cap-*.json`, `eval/config/latency-budgets.json` | none |
| 09-27 | Fixture corpus and tenant data: per language one document in three versions of one lineage and two single-version documents with cross-references; `manifest.json` with validity, the rule set, aliases and the per-version quotes | 2 | 09-03, 09-05 | CAP-10 | yes | none | `eval/fixtures/cap-corpus/en/*.md`, `it/*.md`, `zh/*.md`, `eval/fixtures/cap-corpus/manifest.json` | none |
| 09-28 | Fixture golden items in their own golden file, with manifest and split, in the composition of `09-GATES.md` | 3 | 09-03, 09-27 | CAP-10 | yes | none | `eval/fixtures/cap/golden.jsonl`, `eval/fixtures/cap/golden.manifest.json`, `eval/fixtures/cap/split-manifest.json` | none |
| 09-29 | Fixture seeding in both modes: tenant data through the phase's writers, validity as ingest input, keys through the builder; only in runs whose configuration turns the switch on; the as-of key stripped from items in runs that leave the filter off | 4 | 09-05, 09-09, 09-12, 09-17, 09-18, 09-27, 09-28 | CAP-10 | yes | none | `eval/harness/cap-fixtures.mts`, `eval/harness/run-eval.mts`, `eval/harness/pglite-supabase.mts`, `tests/eval-cap-seeding.test.ts` | none |
| 09-30 | Isolation, access and purge sweep: the two-tenant test in both modes, the canary rows and the two-tenant matrix rows for the leg, the expansion and the as-of path | 6 | 09-15, 09-16, 09-22 | CAP-10 | yes | none | `tests/rag-db/phase9-two-tenant.test.mts`, `tests/rag-db/access-canary-matrix.test.mts`, `tests/rag-db/v2-two-tenant-matrix.test.mts` | none |
| 09-31 | Proof run and record: off identity on the complete tree, the comparison on the main set, the gate runs on the fixture set, both fixture modes; the proof record | 7 | 09-04, 09-14, 09-20, 09-21, 09-23, 09-24, 09-26, 09-28, 09-29, 09-30 | CAP-10 | yes | none | `eval/reports/phase-09/proof.md` and the run reports under `eval/reports/phase-09/` | none |
| 09-32 | Documentation and hand-off (D-33, D-46, D-16): `AGENTS.md` section 6, the prose of `README_RAG_PIPELINE.md`, the hand-off note for the capability arms of Phase 10 | 8 | 09-31 | CAP-04, CAP-05, CAP-06, CAP-07, CAP-08, CAP-09, CAP-10 | yes | none | `AGENTS.md`, `README_RAG_PIPELINE.md`, `tests/rag/agents-guide.test.ts`, `tests/rag/rag-pipeline-doc.test.ts`, `09-HANDOFF-PHASE10.md` in the phase directory | none |
| 09-33 | Live verification on the legal pre-launch project (D-32) | 9 | 09-32 | CAP-04, CAP-05, CAP-06, CAP-07, CAP-08, CAP-09 | no | none (it applies roles 1 to 5) | `eval/reports/phase-09-live/live-verification.md`, `eval/reports/phase-09-live/operations.md` | every task: steps S33-1 to S33-5, write runs W-33-1 to W-33-3 |

**Widest plans.** 09-02 touches about twenty files, most of them one-line edits and two of them generated; D-42 keeps it one plan, the precedent is plan 05.4-05, and because it changes `src/lib/env.ts` it runs the full vitest suite. 09-07 is the heaviest SQL plan (two tables, a writer, two bodies copied from 1021 and 0986, five test files); the registration bodies stay in it whatever its task split. 09-25 holds two checkpoints and one automatic task in three tasks; its second task (setup and the free readings of A, B and C) is the largest task of the phase, and D-45 keeps the readings in one plan because nothing private survives an executor container.

## Task outline

Two or three tasks a plan. Task 1 is the tracer: the thinnest path through every layer the plan touches, with a real end-to-end check. Every task that adds behaviour is written test first (a RED commit that fails on an assertion, then GREEN). The per-plan passes write the tasks from these lines; a pass may move work between the tasks of one plan, not between plans.

| Plan | Task 1 (tracer) | Task 2 | Task 3 |
|------|-----------------|--------|--------|
| 09-02 | One switch, `RAG_REFERENCE_KEYS`, through every config location, the typed reader, the conditional hash key and the generated Config UI row; `check-config` and the three new tests green for it | The other four switches the same way, with their prerequisite warnings and the ingestion-side reader of `RAG_IMPORT_VALIDITY` | Stage names, the run-config table, the `LATER_PIN_ADDITIONS` pins, the regenerated JSON and README region; full vitest run |
| 09-03 | `as_of` on `RetrievalFilters` from the Pydantic model to the generated Zod schema and the samples; `npm run gen:schemas` leaves no diff | The three manifest fields with their order rule, the snapshot field omitted at its default, and the unconditional refusal in `parseManifestLine` with its test | The tenant reference file contract and the optional reference block of the eval trace; one final regeneration |
| 09-04 | The probe and its reference for the eval entry point and the configuration hash, recorded at the base commit in a detached worktree | Chat, embed, voice-rag and an ingest of rows with the validity fields, in both deployment modes; the test | none |
| 09-05 | The fifth isolated tenant with a stub corpus and a one-item golden file, loaded by a `--golden` run in `prechunked` mode; the stop line if it does not load | `ingest` mode, the routing test, and both smoke tiers of the main set with paired differences zero | none |
| 09-06 | Scan and placeholder pushed; `rag_reference_rule_sets` with its save and read functions, tenant asserted, service role only; one test in both modes | `rag_reference_aliases` with the admin functions (`p_actor`), the pipeline read, an alias with two keys reported | The tenant-data delete; grants, search-path and schema-equality files; the file applies twice |
| 09-07 | Scan and placeholder pushed; `rag_reference_keys`, `rag_reference_key_state`, `rag_write_reference_keys` and the state read; the writer test | Cascade on purge and on chunk deletion; the four inventory rows on the 1021 body; the purge tests | The three reader names on the 0986 body of the readiness function; the sentinel lists; `access-migrations-apply`; the boundary list |
| 09-08 | One reference pattern with named groups: validated at save, matched in the worker, giving one normalized key | The template grammar, marker and document-key normalization, the limits, the numbers file and its loader | The query lane, the abortable queue, the static re-check before every run, the domain-words scan list |
| 09-09 | The `reference-rules` route through the service to the functions of plan 09-06; 404 while the switch is off | The `reference-rules/test` and `reference-aliases` routes; no answer echoes a pattern | The rule-set loader with its cache and the terminology alias map read live |
| 09-10 | Scan and placeholder pushed; `rag_reference_lookup` for the current version under tenant, access groups and the effective profile | `p_version_scope` with a one-day range, the nearest stored ancestor, `rag_reference_cited`; every id it returns is kept by the source recheck | none |
| 09-11 | `rag:references -- import` without `--apply`: the report from a tenant file, exit 2 | `--apply`, `export` (an existing path is refused), exit codes and file caps | none |
| 09-12 | The builder gives the keys of one document from its section paths, and the ingest-time indexer writes them for one fixture document end to end | Cited keys with their cap, free-text headings ignored, a reference without a document name; off writes no row | none |
| 09-13 | `reference_resolve` for one question with one reference: worker, `rag_reference_lookup`, the state on the request, before the semantic cache | The hash block from the visible rows only, the result summary, no stage record while the switch is off | An unresolved reference changes nothing (end to end); a resolve timeout is unresolved, recorded, degraded (D-40) |
| 09-14 | `rag:reference-keys -- rebuild` without `--apply`: the report with the stale count, exit 2 | `--apply`, resume, a second run that does nothing, no parser or embedding call | none |
| 09-15 | List `ref:0` built from the rows of the resolve stage and fused at weight N9-1; leg-only hits carry no similarity | The reserve N9-2, the stand-down rule for the filters the leg does not honour, chat, embed and eval only, the refusal decision unchanged | External backends routed to pgvector and degraded, the capability flag, the reference block of the eval trace |
| 09-16 | `reference_expand` after `expand_parents`: one cited unit appended and marked as referenced | The second budget pass with N9-3 to N9-5; retrieved blocks never displaced; appended blocks outside `candidates` and the survivor count, and through the injection check | The registry notice in both language-pack copies; no stage record while the switch is off |
| 09-17 | Scan and placeholder pushed; the constraint accepts `import` and the setter stores it, on the 0807 body with its 60 s timeout | Precedence: `extracted` kept out by `admin` and by `import`, an admin write replaces an import; the propose function; the timeout test list | none |
| 09-18 | The validation module, the `IngestInput` field, the write when the version row begins and the `extract` skip: one inline run stores origin `import` with zero extraction calls | The queued-input record, the job settings snapshot, the progressive path and a resumed run | The application origin type; with the switch off the field is not read |
| 09-19 | The body key parsed only while the switch is effective, turned into the range scope from D to D with its marker, through the pipeline of the eval run route | Date rules, the refusal together with `versions`, `effectiveOn = D`, the chat and embed routes, the embed and voice rules | The cache bypass fact, the trace codes; with the switch off the key is unrecognised as today |
| 09-20 | One manifest row with validity through the backfill dry run to its per-row snapshot | Off: refused with `manifest_schema`; bad rows refused with typed reasons; the dry-run counts; the ingestion trace field | none |
| 09-21 | `/api/upload` with the three form fields by an admin of the tenant, switch on: stored with origin `import` | `/api/process-document`; off not read; a non-admin and the legacy pipeline refused; the barrel export | none |
| 09-22 | Scan and placeholder pushed; `rag_as_of_valid_chunks` and its client in place of the source recheck under an as-of date: one request returns only the valid version on the dense and lexical legs | The scope on the binding legs, the date on the translation legs, the per-leg purity test with every leg and list | Trace codes, the degraded backend route, the embed version-scope test |
| 09-23 | The command without `--apply`: the report keyed by source key and version, exit 2 | `--apply` through the setter; the carry-forward to a new version of unchanged bytes behind the import switch | none |
| 09-24 | One explicit date in a question proposes an as-of date by a rule, no model call, recorded on the trace | The caller's filter wins; one retry without the proposal when the restricted search is empty; nothing for voice or with the layer off | none |
| 09-25 | `checkpoint:human-verify`, blocking, before any install: the three scratch pins. Record line `packages verified: <who>, <UTC time>` | Automatic: scripts copied to the scratch directory and run end to end in fake mode; target check, registration proof, downloads with `export` and `inputs`, the price file pushed, the pattern hashes pushed before any count; the free readings: G9A-1 to G9A-4, R9-B, R9-C, R9-P | `checkpoint:human-action`: the session runs step S25-1 (estimate lines pushed, `preflight`, the simulation, `actual`, G9A-5 to G9A-9 and the outcome line of A), then stops for the owner part, the go for the upload (step S25-2); closing lines and the last verify |
| 09-26 | `cap-reference` and `cap-all-on` and a comparison spec that `rag_eval.phase_compare` loads | The gates file with the numbers N9-6 to N9-8 and `rag_eval.phase9_gate`, which reads run directories; its pytest | The six other run configurations; the report-only latency budgets |
| 09-27 | The `en` documents and the manifest with validity, the rule set, aliases and per-version quotes | The `it` documents | The `zh` documents |
| 09-28 | The point-in-time items, validated by `rag_eval.golden_set verify` against the contract | The reference lookup and unresolved items | The expansion and proposal items; the golden manifest and the split manifest |
| 09-29 | `prechunked` seeding of tenant data, validity and keys under `cap-all-on`: one point-in-time item and one reference item pass | `ingest` mode: validity as ingest input, versions oldest first, keys through the indexer | Seeding only in runs whose configuration turns the switch on; the as-of key stripped under a filter-off configuration, with the count in the run record |
| 09-30 | The two-tenant test for the lookup function in multi-tenant mode | Every object of rule G9-X-2 in both modes; grants; the rebuild for one tenant | The canary rows and the two-tenant matrix rows for the leg, the expansion and the as-of path |
| 09-31 | Off identity on the complete tree: both smoke tiers, the defaults-equal test, the all-off storage test | The main-set comparison and the fixture gate runs in both fixture modes | The proof record, one line per rule, checked by `phase9_checks.py proof` |
| 09-32 | `AGENTS.md` section 6: switches, commands, migration re-run rules, limits, the correction of the newest search bodies (D-46); the guide test | The prose of `README_RAG_PIPELINE.md` | The hand-off note `09-HANDOFF-PHASE10.md` |
| 09-33 | `checkpoint:human-action`: step S33-1, the apply list after the target check and the backup note, one re-apply, the catalog check | `checkpoint:human-action`: write runs W-33-1 (tenant reference file) and W-33-2 (key rebuild); the task stops once per write run | `checkpoint:human-action`: step S33-4 (sidecar image), then write run W-33-3 (validity on stored versions) or the owner's decision recorded in its place |

## Changes against the research list

The list of `09-RESEARCH.md` stands: same ids, same waves 1 to 8, no plan added, removed or renumbered. What differs, each for a locked decision, a rule of this planning run or a file-ownership conflict:

| # | Change | Why |
|---|--------|-----|
| 1 | 09-25 has three tasks instead of four: the package verification is task 1, setup and the free readings are task 2, and the paid step is run by the session inside task 3, a checkpoint whose owner part is the go for the upload | The three-task limit of a plan; D-45 keeps the readings in one plan; D-48 puts the package check before the install; rule V9-4 registers the form (the precedent is rule V-13 of `10-GATES.md`) |
| 2 | 09-25 owns two more files, `readings.json` and `usage-09-25.jsonl`, both committed | The check helper recomputes every outcome line and the spend from them; nothing private survives an executor container, so a verifier in a fresh one needs them in the repository. Both hold numbers only (rule V9-5) |
| 3 | The spend line reads `actual S25-1` and the steps have ids (S25-1, S25-2, S33-1 to S33-5, W-33-1 to W-33-3) | One id form for the checks of rules V9-3 and V9-4 |
| 4 | 09-31 also depends on 09-20, 09-21 and 09-23 | The proof is taken on a tree that holds every code plan of the run; those three were outside its dependency closure |
| 5 | 09-29 also depends on 09-28 | Its tracer runs fixture items |
| 6 | 09-20 names 09-03 beside 09-18 | The file sequence on `backfill/sources.ts` is explicit |
| 7 | `tests/rag/ingest/backfill-validity.test.ts` is created by 09-03 and extended by 09-20 | The refusal of 09-03 needs its test; the research map already assigns it so |
| 8 | `src/lib/rag/index.ts` is a hot file: 09-09 in wave 2, 09-21 in wave 3; 09-19 adds no export line | Routes import only from the barrel (no file under `src/app/api` imports below `@/lib/rag`), so the upload routes need the validator exported; in wave 2 the file belongs to 09-09 |
| 9 | 09-23 owns the carry-forward of import validity | D-48 adopts open question 7 of `09-RESEARCH.md` |
| 10 | 09-33 is wave 9, with three checkpoint tasks for its five owner steps | "After the merge" as a wave number; the three-task limit |
| 11 | The single-switch run configurations are named (`cap-keys`, `cap-expansion`, `cap-as-of`, `cap-validity`) and `cap-layer` is added as the reference of `cap-proposal` | Rules G9-MAIN-2 and G9-B-5 need a named reference run that differs from `cap-proposal` by the proposal switch alone |
| 12 | Two registered not-run readings were added to the measurement of A: `A: not read (simulation not run)` and `lead-in variant L2: not read (no call was made)`; and one to R9-B, `history vectors: not read (superseded vectors missing)` | Without them a plan whose paid step the owner declines could not close (rule V9-6) |

## Migrations by role

Numbers start at 1035 (1034 is taken on `origin/plan/calibrated-similarity-floor`, 1019 stays reserved) and are decided by each executor's scan of every origin branch, with a placeholder pushed at once (D-23). A placeholder is valid SQL, because the test databases apply every file of the directory in name order. Three executors pick numbers in wave 1, so the candidates are only an order; roles 1, 2 and 3 do not depend on one another. Role 4 needs roles 1 and 2 applied first and is numbered after them.

| Role | Candidate | Plan | Contents | Redefines | Re-run rule the file states |
|------|-----------|------|----------|-----------|------------------------------|
| 1, reference tenant data | 1035 | 09-06 | `rag_reference_rule_sets`, `rag_reference_aliases` (RLS on, no policy, service role only, the tenant guard trigger); admin functions with `p_actor`; the pipeline read; the tenant-data delete | nothing | none |
| 2, reference key store and phase registration | 1036 | 09-07 | `rag_reference_keys` (cascading foreign key to `document_chunks`), `rag_reference_key_state` (cascading foreign key to `documents`), `rag_write_reference_keys`, the state read | `rag_purge_store_inventory` from its 1021 body (four rows: the two key tables as `cascade`, the two tenant-data tables as `exempt`); `rag_access_readiness` from its 0986 body (three names added to the optional list) | After re-running 0728, 0747 or 1021, re-run this file. After re-running 0933, 0981 or 0986, re-run this file |
| 3, import origin for effective dates | 1037 | 09-17 | The check `documents_effective_dates_origin_values` accepts `import` | `rag_set_document_effective_dates` and `rag_propose_document_effective_dates` from their 0807 bodies, signatures unchanged; the setter keeps `SET statement_timeout = '60s'` | After re-running 0807, re-run this file. Plan 09-32 adds this file to the list of the 1031 rule |
| 4, reference read functions | 1038 | 09-10 | `rag_reference_lookup`, `rag_reference_cited`: one overload each, `p_version_scope`, `p_access_keys`, `p_access_all`, the access guard, the predicate block of `rag_table_lookup` | nothing | none; it needs roles 1 and 2 applied first |
| 5, as-of check for candidate chunks | 1039 | 09-22 | `rag_as_of_valid_chunks(p_tenant_key, p_chunk_ids, p_as_of, p_access_keys, p_access_all)`, built on `rag_version_history_ok` and `rag_version_period_ok` | nothing | none |

## Names fixed at planning time

Plan 09-07 registers these names in wave 1, before the objects of later plans exist; the sentinel skips a name that is absent, the readiness function skips an absent optional function, and the purge coverage test only requires that found tables are listed. A plan that renames one of them would have to edit a file 09-07 owns; it does not rename.

- Tables: `rag_reference_rule_sets`, `rag_reference_aliases`, `rag_reference_keys`, `rag_reference_key_state`.
- Readers that can return content (FILTERED in the sentinel, optional in the readiness function): `rag_reference_lookup`, `rag_reference_cited`, `rag_as_of_valid_chunks`.
- Functions of role 2 that read a content table and return no content (EXEMPT in the sentinel, each with its reason): `rag_write_reference_keys` (a writer that returns counts) and `rag_reference_key_state_for` (ids and stamps for the rebuild listing).
- Functions of role 1, in the naming of migration 1002: `rag_reference_rule_set_upsert`, `rag_reference_rule_set_delete`, `rag_reference_rule_sets_list`, `rag_reference_alias_upsert`, `rag_reference_alias_delete`, `rag_reference_aliases_list` (admin functions with `p_actor`), `rag_reference_rules_for` (the pipeline read of one tenant's rule set and aliases) and `rag_reference_tenant_data_delete`. None of them reads a content table, so the sentinel does not see them; plan 09-07 lists them as EXEMPT all the same, so that a later body that joins a content table is named by the test. A further function plan 09-06 needs carries the prefix `rag_reference_` and reads no content table; if it must read one, the plan stops that task and reports it.
- Stages: `reference_resolve`, `reference_lookup`, `reference_expand`. List: `ref:0`.
- Commands: `rag:references`, `rag:reference-keys`. Module directory: `src/lib/rag/references/` (never `refs`, which is the mention resolver).
- Switches: the five of `09-GATES.md`, section "Switches of the run". Fixture directories: `eval/fixtures/cap-corpus/`, `eval/fixtures/cap/`.

## Hot files and their sequence

| File | Plans, in order | Rule |
|------|-----------------|------|
| The config sync set (`src/lib/env.ts`, `scripts/init-env.js`, `scripts/config-server.js`, the manifest, the classification, the eval pin, the generated JSON, `src/lib/rag/config.ts`, `deps.ts`, `eval/harness/run-config.mts`, the `LATER_PIN_ADDITIONS` map) | 09-02 only | Every later plan reads a typed config field |
| Generated contracts (`rag-sidecar/schemas/*`, `src/lib/rag-eval/contracts.generated.ts`, `tests/fixtures/contracts/samples.json`) | 09-03 only | Regenerate, never hand-merge. A later contract change, if one is needed, is the only regenerating plan of its wave |
| `tests/rag-db/access-catalog-sentinel.test.mts`, `rag_access_readiness`, `rag_purge_store_inventory` | 09-07 only | Names fixed at planning time |
| `src/lib/rag/index.ts` | 09-09 (wave 2), 09-21 (3) | 09-19 adds no export line |
| `src/lib/rag/v2/pipeline.ts` | 09-19 (2), 09-13 (3), 09-15 (4) | C does not depend on 09-19: if 09-19 slips, 09-13 and 09-15 run without it and 09-19 rebases after 09-15 |
| `src/lib/rag/v2/stages/query.ts` | 09-19 (2), 09-13 (3) | The terminology slot stays |
| `src/lib/rag/v2/stages/search.ts` | 09-15 (4), 09-22 (5), 09-24 (6) | C first |
| `src/lib/rag/v2/config-hash.ts` | 09-02 (1), 09-13 (3) | Switch keys, then the per-request reference block |
| `src/lib/rag/backend/types.ts` | 09-19 (2), 09-15 (4) | |
| `src/lib/rag/types.ts` | 09-02 (1), 09-19 (2), 09-16 (5) | |
| `src/app/api/internal/rag/run/route.ts` | 09-19 (2), 09-15 (4) | |
| `src/lib/rag/ingest/backfill/sources.ts`, `tests/rag/ingest/backfill-validity.test.ts` | 09-03 (1), 09-20 (3) | Unconditional refusal, then conditional on the switch |
| The import-validity module under `src/lib/rag/ingest/versions/` | 09-18 (2), 09-23 (5) | The carry-forward is added last |
| `package.json` | 09-11 (3), 09-14 (4), 09-23 (5) | One script line each, added in the commit that adds its file |
| `eval/harness/run-eval.mts`, `eval/harness/cap-fixtures.mts` | 09-05 (1), 09-29 (4) | B and C pass their harness needs as items of 09-29 |
| `eval/fixtures/cap-corpus/`, `eval/fixtures/cap/` | 09-05 (1, stubs), 09-27 (2), 09-28 (3) | |
| `tests/rag-db/access-canary-matrix.test.mts`, `tests/rag-db/v2-two-tenant-matrix.test.mts` | 09-30 only | The leg, expansion and as-of rows land together |
| `README_RAG_PIPELINE.md` | 09-02 (generated tables), 09-32 (prose) | |
| `AGENTS.md` | 09-32 only | The guide test compares the defaults the guide states with `src/lib/env.ts`, not the reverse, so 09-02 needs no line in the guide |
| `tests/rag/rag-pipeline-doc.test.ts` | 09-02 (1, only for the generated tables), 09-32 (8) | |
| `eval/reports/phase-09-live/operations.md` | 09-25 (1), 09-33 (9) | Rows with the plan id as the start of the purpose |

A plan that finds it must touch a file another plan of its wave owns stops that task and reports it; it does not edit the file.

## Owner checkpoints and paid steps

The rules are V9-3 and V9-4 of `09-GATES.md`. An estimate is an upper bound, in writing at the checkpoint, with its price source. No step of this phase sets a value on a deployed site.

| Where | Step | Who starts it | Written estimate (upper bound) | Price source |
|-------|------|---------------|-------------------------------|--------------|
| 09-25, task 1 | Verification of three pinned scratch packages installed outside the repository (`numpy==2.2.6`, `tiktoken==0.9.0`, `snowballstemmer==2.2.0`; all three flagged by the legitimacy check of `09-RESEARCH.md`) | `checkpoint:human-verify`, blocking; who answered is recorded. Whether it is answered in advance, citing the recorded run of plan 10-07 with the same pins, is the orchestrator's decision | USD 0 | none |
| 09-25, task 3 | S25-1: every paid call of the readings: the lead-in simulation of A and, only if the cached files of plan 10-07 are missing, the arm-0 vectors of superseded chunks and of the questions | the session, automatically (D-21, D-44): it changes no site, database or bucket | One hard cap of USD 2.00 for every paid call of the plan, counted before each call. Bounds inside it: simulation at most USD 1.41 (70.6 million tokens if every exported chunk were a later piece with a full lead-in); fallback vectors at most USD 0.03 (1,257,369 tokens). The estimate line is the exact local token count times the day's price times 1.05; an estimate that reaches USD 2.00 starts nothing and reads `waiting for the owner: A simulation above the cap`. The step is never split | `eval/reports/phase-10-live/prices-10-07.md`, line E-02: USD 0.00000002 a token of `openai/text-embedding-3-small`; read again on the vendor's page on the day and written to `prices-09-25.md` before the first call |
| 09-25, task 3 | The same step when the session's proxy does not hold the embedding key, or the egress decision does not cover the use | the owner (D-45): the record reads `waiting for the owner: embedding access` | as above | as above |
| 09-25, task 3 | S25-2: upload of the result files to the private bucket | the owner's go (D-44); without it the record reads `upload: not made (no owner go)` with the table of container-only files | no metered spend; the file sizes are listed at the checkpoint | D-21 ("any write to a hosted database or bucket") |
| 09-33, task 1 | S33-1: the apply list on the legal pre-launch database, after the target check and a backup note: the trunk migrations it lacks (a free read decides which of 1027 to 1033), then the five migrations of the phase in number order; one re-apply to prove idempotence; then the catalog check of grants and search paths by read queries | the owner | USD 0 metered. New tables take no lock on existing rows beyond the foreign-key reference; the origin constraint validates `documents` (699 version rows) under a short exclusive lock; function definitions are instant. The trunk migrations it lacks carry their own guidance | row counts from `eval/reports/phase-10-live/baseline-eval.md` |
| 09-33, task 2 | S33-2, write run W-33-1: import of the tenant reference file (rule set and aliases): report, `go W-33-1`, write | the owner | USD 0 metered; at most one rule set and the alias rows the dry run counts (the private seed has 677 rows before its joined spellings are split) | `09-CONTEXT.md`, Specifics |
| 09-33, task 2 | S33-3, write run W-33-2: key rebuild with `--apply` after its dry-run report | the owner | USD 0 metered: no parser, no embedding, no chunk row written. Time recomputed from the dry-run report before the owner starts it; about 35 minutes if every one of the 699 versions used the full worker deadline (an assumption of `09-RESEARCH.md`) | `09-RESEARCH.md`, owner checkpoints |
| 09-33, task 3 | S33-4: sidecar image with the new contract, deployed before the import switch is used anywhere | the owner | USD 0 metered; one image build and deploy | `09-RESEARCH-B.md`, pitfall 10 |
| 09-33, task 3 | S33-5, write run W-33-3: validity on the 699 stored versions with the command of plan 09-23 and `--apply`, after its dry-run report; or the owner's decision to ingest afresh instead | the owner | Command: USD 0 paid, about 15 minutes of database time, recomputed from the dry run; the largest version (3,284 chunks) takes about 49 s of the 60 s limit when its rows are not updated in place. A fresh ingest instead is no step of this phase: about USD 0.23 for 11,377,045 current tokens, about USD 0.31 for all 15,682,333 | `supabase/migrations/1033_publish_hot_flip.sql`; `eval/reports/phase-10-live/baseline-eval.md`; `eval/reports/phase-10-live/prices-10-07.md` |

## Requirement coverage

| Requirement | Plans | Note |
|-------------|-------|------|
| CAP-01, CAP-02, CAP-03 | 09-25 | Measurement only (D-14, D-34): the structure counts, the need figure and the paired simulation, read by rules G9A-1 to G9A-9. The build is declared and not planned (next section) |
| CAP-04 | 09-02, 09-03, 09-17, 09-18, 09-20, 09-21, 09-23; 09-32, 09-33 | Switch, contract, origin `import`, ingestion, manifest, uploads, stored versions; documentation and live verification |
| CAP-05 | 09-02, 09-03, 09-19, 09-22, 09-24; 09-25 (evidence, reading R9-B); 09-32, 09-33 | The request field, every leg, the proposal |
| CAP-06 | 09-02, 09-03, 09-06, 09-08, 09-09, 09-11; 09-32, 09-33 | Rule sets, aliases, validation and worker, routes, import and export |
| CAP-07 | 09-02, 09-07, 09-12, 09-14; 09-32, 09-33 | The key store, the builder and indexer, the rebuild. Keys are at section granularity in this run (D-12) |
| CAP-08 | 09-02, 09-03, 09-10, 09-13, 09-15; 09-25 (evidence, reading R9-C); 09-32, 09-33 | Lookup function, resolve stage, the leg |
| CAP-09 | 09-02, 09-10, 09-16; 09-32, 09-33 | The cited function and the expansion; 09-16 may be held back by the orchestrator |
| CAP-10 | 09-02, 09-04, 09-05, 09-07, 09-22, 09-26, 09-27, 09-28, 09-29, 09-30, 09-31; 09-32 | Off identity, the fixture, the registered gates, isolation. Fixture items for unit citation wait for the build of A |
| CAP-11, CAP-12 | none | Not planned (D-18, D-34). The `history vectors` line of reading R9-B is the measured evidence CAP-12 asks for |
| CAP-13 | 09-01 | Done before this run |

Roadmap success criteria of Phase 9: criterion 1 is rules G9-OFF-1 to G9-OFF-6; criterion 3 is rules G9-B-1 to G9-B-5; criterion 4 is rules G9-C-1 to G9-C-5; criterion 5 is rules G9-X-2 to G9-X-4 and the function rules of every SQL plan; criterion 6 is the fixture gates for point-in-time and reference lookup with rule G9-X-1. Criterion 2 (unit locators) and the unit-citation part of criterion 6 are not met by this run: they belong to the build of A (D-14).

## Declared, not planned

| Item | Why it is not planned | What it waits for |
|------|-----------------------|-------------------|
| The build of capability A: CAP-01 (inline units, `RAG_UNIT_LOCATORS`), CAP-02 (units held by a chunk, unit citations), CAP-03 (the repeated lead-in), the fixture items for unit citation (rule G9-X-5) | D-14: no evidence for A exists | The line `A: confirmed` of rule G9A-6 in `eval/reports/phase-09-live/measurements.md` (plan 09-25). A later planning run then writes its plans. On any other outcome line the build stays unplanned; rule G9A-8 names the two questions that may go to the owner. `RAG_UNIT_LOCATORS` is not added by plan 09-02 |
| The capability arms on the legal site (Phase 10 arm 7) and any second scorecard with them | D-16: Phase 10 does not change | A later `/gsd-plan-phase 10` run, under rules G17-1 to G17-6 of `10-GATES.md` (new caps registered there and approved by the owner). Plan 09-32 writes the hand-off note `09-HANDOFF-PHASE10.md`: switches and prerequisites, migrations and re-run rules, commands and exit codes, tenant file formats, the scratch metrics, the readings of plan 09-25 as they stand, and the limits. Rule G17-1 has no arm while `RAG_UNIT_LOCATORS` does not exist |
| CAP-11 (structured markup input) | Deferred by default (D-18) | An owner decision |
| CAP-12 (history vectors for superseded versions) | An owner decision (D-13, D-18) | The `history vectors` line of reading R9-B, then the owner |
| A Config UI panel for patterns, aliases and keys; a rebuild mechanism `reindex_references`; the origin text for `import` in the versions panel | D-30, D-42 | A later UI phase |
| Reference keys and as-of dates on Weaviate and Qdrant | D-29 | Not scheduled |
| The reranker | D-17: already in the v2 site arms | nothing |
| Found outside the phase: with `RAG_SOURCE_RECHECK=true` a non-current `versions` scope drops superseded hits today (D-47); `documents.version_label` has no guard trigger against a client role | Not CAP requirements | Reported to the orchestrator as debug and security items |

## Decision coverage

Every decision D-10 to D-48 of `09-CONTEXT.md` with the plans that carry it. "This run" is the planning run that wrote this index, `09-GATES.md` and the check helper.

| Decision | Carried by |
|----------|------------|
| D-10 order C, B, A | The waves; C before B on every shared file (09-13 and 09-15 before 09-22 and 09-24 on `search.ts`); 09-25 for A |
| D-11 C in full; no gain promised | 09-06 to 09-16; the line `R9-C: report only; no gain is promised (D-11)` in 09-25; 09-32 |
| D-12 C does not wait for A | 09-07 (document key and unit path in separate columns), 09-08, 09-12 (keys from the stored section path) |
| D-13 B in full; the `version@1` reading; CAP-12 not planned | 09-17 to 09-24; reading R9-B in 09-25 |
| D-14 A is a measurement first | 09-25; section "Declared, not planned" |
| D-15 small slices are report only | 09-25 (readings R9); 09-26 and 09-31 gate only the fixture and the off proof |
| D-16 Phase 10 does not change | Every plan; the hand-off note of 09-32 |
| D-17 no plan for the reranker | No plan; the run configurations of 09-26 use no reranker |
| D-18 optional and foreign items stay out | No plan; section "Declared, not planned" |
| D-19 switches default to off; off is proven | 09-02; 09-04; each capability plan's off test; 09-31 |
| D-20 gates before any run | This run (`09-GATES.md`); 09-25, 09-26 and 09-31 run them |
| D-21 paid and live steps | 09-25 (steps S25-1, S25-2); 09-33 |
| D-22 no production writes | 09-25 and 09-33 (`phase9_checks.py target`, the operations record); no other plan touches a hosted project |
| D-23 migration numbers | 09-06, 09-07, 09-10, 09-17, 09-22 |
| D-24 the planning run edits `.planning/` only | This run |
| D-25 domain neutrality | Every plan; 09-08 (the scan list); 09-27 and 09-28 (fixtures) |
| D-26 tenant isolation and function rules | 09-06, 09-07, 09-10, 09-17, 09-22 (functions); 09-08 (worker only); 09-30 (two-tenant tests) |
| D-27 what a leg or an expansion may return | 09-10, 09-15, 09-16 |
| D-28 behaviour that must not move | 09-04; 09-13 (unresolved changes nothing); 09-15; 09-16; 09-19 (no as-of key retrieves as today); 09-31 |
| D-29 external vector backends | 09-15, 09-19, 09-22 |
| D-30 Config UI is switch controls only | 09-02; admin routes in 09-09; report-first commands in 09-11, 09-14, 09-23 |
| D-31 where the measurements run | 09-25 |
| D-32 live verification is an owner checkpoint | 09-33 |
| D-33 documentation | 09-32 |
| D-34 requirement ids | Section "Requirement coverage"; 09-25 carries CAP-01 to CAP-03 |
| D-35 the as-of date rides on the version scope | 09-19, 09-22; 09-10 (`p_version_scope` in the two read functions) |
| D-36 stated limits of the as-of date | 09-19 (refusal with `versions`, the key spelling); 09-32 (the undated rule is documented) |
| D-37 the proposal has its own switch | 09-02, 09-24 |
| D-38 validity fields admin-only; a command for stored versions | 09-21, 09-23 |
| D-39 keys in a store of their own; aliases read live; worker option | 09-07, 09-08, 09-09 |
| D-40 a resolved reference never prevents a refusal; timeout is unresolved; no stage record while off | 09-13, 09-15 |
| D-41 voice gets neither | 09-15, 09-16 |
| D-42 one switches plan in wave 1 | 09-02 |
| D-43 isolated fixture tenant; one proof; one owner of each registration body | 09-05, 09-27, 09-28, 09-29; 09-26, 09-31; 09-07 |
| D-44 the reading of A rests on retrieval; cap 128; USD 2.00; the upload is the owner's | 09-25 |
| D-45 one readings plan, one helper | 09-25; this run (`checks/phase9_checks.py`) |
| D-46 documentation corrects what research found stale | 09-32 |
| D-47 found outside the phase | No plan; 09-22 keeps it outside (the as-of check replaces the source recheck only under an as-of date) |
| D-48 the remaining open questions | This run (numbers N9 in `09-GATES.md`); 09-08, 09-15, 09-16 (weight, reserve, expansion limits); 09-02 (switch names, the `query` classification); 09-15 (the filters the leg honours); 09-23 (carry-forward); 09-16 may be held back; 09-25 (package check) |

## Threat-id ranges

`09-01-PLAN.md` uses T-09-01 to T-09-14. Each new plan numbers its threats inside its own range of eight and leaves the rest unused, so parallel plan passes cannot reuse an id. `T-09-SC` stays reserved; plan 09-25 carries it for its scratch packages.

| Plan | Range | Plan | Range |
|------|-------|------|-------|
| 09-02 | T-09-15 to T-09-22 | 09-03 | T-09-23 to T-09-30 |
| 09-04 | T-09-31 to T-09-38 | 09-05 | T-09-39 to T-09-46 |
| 09-06 | T-09-47 to T-09-54 | 09-07 | T-09-55 to T-09-62 |
| 09-08 | T-09-63 to T-09-70 | 09-09 | T-09-71 to T-09-78 |
| 09-10 | T-09-79 to T-09-86 | 09-11 | T-09-87 to T-09-94 |
| 09-12 | T-09-95 to T-09-102 | 09-13 | T-09-103 to T-09-110 |
| 09-14 | T-09-111 to T-09-118 | 09-15 | T-09-119 to T-09-126 |
| 09-16 | T-09-127 to T-09-134 | 09-17 | T-09-135 to T-09-142 |
| 09-18 | T-09-143 to T-09-150 | 09-19 | T-09-151 to T-09-158 |
| 09-20 | T-09-159 to T-09-166 | 09-21 | T-09-167 to T-09-174 |
| 09-22 | T-09-175 to T-09-182 | 09-23 | T-09-183 to T-09-190 |
| 09-24 | T-09-191 to T-09-198 | 09-25 | T-09-199 to T-09-206 |
| 09-26 | T-09-207 to T-09-214 | 09-27 | T-09-215 to T-09-222 |
| 09-28 | T-09-223 to T-09-230 | 09-29 | T-09-231 to T-09-238 |
| 09-30 | T-09-239 to T-09-246 | 09-31 | T-09-247 to T-09-254 |
| 09-32 | T-09-255 to T-09-262 | 09-33 | T-09-263 to T-09-270 |

## Note for the orchestrator's assignment text

The executor brief (`briefs/executor-brief.md` on `ops/orchestrator-briefs`) names another trunk and another plan path. For every plan of this phase the assignment says:

- Base: `main`, at a commit that holds this planning run (`09-GATES.md`, `checks/`, this index and the plan), plus the plans of the assignment's `depends_on`. The trunk name in the brief (`claude/ecstatic-hamilton-86gtwv`) is stale for this phase. Work on branch `exec/09-NN`.
- Phase directory: `.planning/proposed/v6.0-domain-sites/phases/09-structure-time-reference-capabilities/`. The plan is `09-NN-PLAN.md` there, not under `.planning/phases/`; its SUMMARY and those of its `depends_on` are there too. Read `09-CONTEXT.md` ("Adjustments after research" overrides the rest), `09-RESEARCH.md` and the part it names for the plan (B, C or X), this index and `09-GATES.md`.
- Never edit `09-GATES.md`, `checks/`, a file of the Phase 10 directory, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md` or the files of the proposed milestone outside the phase directory.
- Migration plans (09-06, 09-07, 09-10, 09-17, 09-22): fetch every origin branch, take the next free number above 1033 (1034 is taken, 1019 reserved), commit and push a valid-SQL placeholder at once, and say in the SUMMARY which number was used.
- Plan 09-25: it needs the bucket access route of plan 10-07 (the Management API token through the proxy) and an embedding key through the proxy; its scripts go to `ops/orchestrator-briefs` under `eval-legal/phase-09/`; its branch is pushed before its first run, because rule V9-1 reads `origin/<branch>`; the session stays at its two checkpoints, because nothing private survives the container.
- Plan 09-33: every task is the owner's; no session applies a migration, deploys or writes to the hosted database.
- The frontend gate reads SKIP for every plan (no UI file is touched). A plan that finds it must touch a UI file stops and reports it.
