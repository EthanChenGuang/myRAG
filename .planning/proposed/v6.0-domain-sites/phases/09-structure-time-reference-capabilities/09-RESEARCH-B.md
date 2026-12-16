# Phase 9, capability B (version awareness: CAP-04, CAP-05) - Research, part B

**Researched:** 2026-12-06, branch `plan/phase-09` (trunk `main` at `3fa5ed01` plus the planning records of plan 10-07)
**Domain:** import-supplied validity dates at ingestion; point-in-time (`as_of`) retrieval on pgvector; the pre-registered `version@1` reading
**Confidence:** HIGH for what the code does today (every claim read in the file named); MEDIUM for the recommended design (it is a design, not a measurement); LOW only where marked `[ASSUMED]`
**Scope of this part:** capability B only. Parts A and C are written by other passes; the shared points are listed in "Seams with C and with the shared plans".

This run wrote this one file. No product file was created or edited, no hosted database or deployment was called, no paid call was made, nothing was committed.

<user_constraints>
## User Constraints (from 09-CONTEXT.md)

The verbatim text of D-10 to D-34 is in `09-CONTEXT.md`; the synthesis pass copies it whole. The decisions that bind B most are copied here word for word.

### Locked Decisions (verbatim, the ones B turns on)

- **D-13: B is planned in full, with a registered `version@1` reading.** CAP-04 (import-supplied validity) and CAP-05 (point-in-time retrieval) each get plans. Because the misses rule G4-7 cannot see a wrong version that sits beside a current-version hit, a `version@1` reading for B is registered in `09-GATES.md` before any run: what is measured, on which items, with which candidate set, and what each outcome is called. CAP-12 (history vectors) stays an owner decision and is not planned (this session's reading); the B reading reports the lexical-only case and the case with dense vectors for superseded versions side by side, which is the measured evidence CAP-12 asks for.
- **D-15: Small slices are report only.** The `point_in_time` and `norm_reference` DEV slices hold fewer than 30 items and are machine-read. No reading on them gates anything in this phase: they are recorded with their interval and their weight. What gates is the synthetic fixture (CAP-10) and the off-equals-today proof.
- **D-19: Every new behaviour sits behind a switch that defaults to off, and off equals today.** The switch names the requirements fix are kept: `RAG_AS_OF_FILTER` (CAP-05; needs an effective `RAG_VERSION_SCOPE`), `RAG_REFERENCE_KEYS` (CAP-06 to CAP-08), `RAG_REFERENCE_EXPANSION` (CAP-09; `off` by default), and `RAG_UNIT_LOCATORS` (CAP-01; not built in this run). CAP-04 names no switch; under this rule import-supplied validity gets one of its own, default off, and with it off a manifest row or upload request is handled exactly as today whether or not it carries the new fields. An unmet need (a switch whose prerequisite is off) logs one `[RAG Config]` warning and turns that feature off. Off is proven, not asserted: a defaults-equal test, both fixture modes equal to the committed baselines with paired differences zero, no new column holding a value, and a retrieval configuration hash that gains a key only for a non-default value.
- **D-20: Gates are registered before any run.** `09-GATES.md` is written by this planning run and pushed with the plans. It holds every reading and gate of the phase: the off-identity proof, the fixture gates of CAP-10, the `version@1` reading of B, the reference reading of C, and the measurement reading of A. A rule may change only before the run it governs, with the reason and the state at that moment written into the file; a rule is never changed after a result exists.
- **D-21: Paid and live steps are owner checkpoints with a written estimate.** A step that spends money, or that changes a deployed site or a hosted database (a migration apply, a deployment, a deployment value, any write to a hosted database or bucket), is started by the owner from a checkpoint that carries the estimate in writing, an upper bound, with the price source. One exception: a paid step that changes nothing on any site and whose estimate is certain and under USD 3.00 for the whole step may run automatically, with an estimate line before it and an actual-cost line after it in the plan's record. A step is never split to get under the limit. Free reads (a read-only query, a download from the private bucket, a dry run that writes nothing) may be started by a session.
- **D-28: Behaviour that must not move.** With every switch of this phase off: strict "information not available", webSearch with Exa, `source_images`, the `{{context}}` placeholder, voice and embedded chat behave exactly as today. With them on, the strict refusal and the "knowledge base temporarily unavailable" message are unchanged, an unresolved reference changes nothing, and a request without `as_of` retrieves as today.
- **D-29: External vector backends.** Weaviate and Qdrant do not serve `as_of` or the reference leg: a request that needs either is answered from pgvector and the trace is marked degraded, as CAP-05 says for `as_of`.
- **D-31: Where the measurements run.** The registered readings of A, B and C on real data are computed in memory from the read-only export of plan 10-07 in the private bucket of the legal pre-launch project (`eval-artifacts/legal-eval/10-07/`), with the Phase 10 conventions: target check first, an operations line per call, counts and metrics only in the committed record, no question, quote or corpus text in any commit. Records go under `eval/reports/phase-09-live/`.

Also binding on B, by id (text in `09-CONTEXT.md`): D-10 (order C, B, A), D-16 (Phase 10 files do not change), D-22 (no production writes; target check), D-23 (migration numbers from 1035, executor scan and placeholder), D-24 (this run edits `.planning/` only), D-25 (domain neutrality), D-26 (function rules, access groups on every new read path, purge hook for every new store), D-27 (what a leg may return: "current and ready (or the `as_of` version)" and the source recheck), D-30 (Config UI is switch controls only; every config location), D-32 (live verification is an owner checkpoint), D-33 (documentation in the last plan of each capability), D-34 (requirement ids).

### Claude's Discretion (the points that concern B)

- The smallest mechanism for each requirement, in particular whether `as_of` is served by the existing version-scope date range of Phase 4.2 or needs a new filter argument on the search functions.
- Names of tables, functions, commands, routes and of the switch for import-supplied validity.
- The number of plans, their waves and their split, within the order of D-10. Plans of B that share no file with plans of C may run in the same wave.
- Whether the measurements of A, B and C are one plan or several, and which of them needs a paid call.
- The layout of the synthetic fixture and of its golden items, and whether a version-aware metric is added to the eval report or the fixture's evidence ids carry the version.

### Deferred Ideas (OUT OF SCOPE)

CAP-12 (history vectors), `as_of` on Weaviate and Qdrant, the capability arms on the legal site (Phase 10 arm 7), any change of a repository default or of a site setting, a Config UI management panel.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (from `.planning/proposed/v6.0-domain-sites/REQUIREMENTS.md`) | Research support |
|----|-----------|------------------|
| CAP-04 | Backfill manifest rows and upload requests may carry `effective_from`, `effective_to` and `version_label`; validated, stored with origin `import`, precedence over rule or LLM extraction, no parser or model call; without the fields behaviour is unchanged | Sections 1 and 2: the origin column exists but its check allows only `extracted` and `admin`; the manifest schema is strict, so today a row with the fields is refused; the extraction runs in the `extract` stage and can be skipped there; the carrier for a queued job is the job settings snapshot |
| CAP-05 | `RAG_AS_OF_FILTER`: `retrievalFilters.as_of` limits every leg, on pgvector, to versions whose period contains the date, before ranking; cache bypass; external backends refused and served by pgvector, degraded; date normalisation may propose it; embedded chat under the same conditions as `versions` | Sections 3 to 7: a range `[D, D]` of the Phase 4.2 version scope already is "the version valid on D" in SQL on the main legs (tested); three legs and one check need a request-side change; no search function is redefined |
| CAP-10 (the parts that prove B) | Off equals the baselines, no new column holds a value; point-in-time fixture items on three versions of one document pass pre-registered gates | Sections 8 and 9, "Proposed wording for 09-GATES.md", "Validation Architecture" |
</phase_requirements>

## Summary

**CAP-05 needs no new argument on any search function.** The Phase 4.2 version scope already carries a date range to SQL as `p_version_scope` and applies it in the filter that the dense, lexical and BM25 queries share, before `ORDER BY` and `LIMIT`. A range whose two ends are the same day keeps exactly the version whose period contains that day: the repository's own database test asserts it (`tests/rag-db/version-scope.test.mts:245`). The semantic cache bypass, the routing of Weaviate and Qdrant requests to pgvector with a degraded trace, the embedded-chat rule, the voice rule and the trace code `superseded_dense_unavailable` all hang on that same scope value and work unchanged. What is missing is on the request side: a field, a switch, and four leg-level corrections (the binding legs and the translation legs do not receive the version scope today; `RAG_EFFECTIVE_DATES` sends today's date next to the scope; the source recheck drops every superseded hit). One small additive SQL function is recommended for the last two points; it redefines nothing.

**CAP-04 needs one migration.** `documents.effective_dates_origin` exists, but its check constraint allows only `'extracted'` and `'admin'`, and the one setter refuses any other origin. The backfill manifest schema is strict, so today a row that carries `effective_from`, `effective_to` or `version_label` is refused with `manifest_schema`; upload routes read named form fields and ignore the rest. "Off handles the row exactly as today" therefore means: refused for a manifest row, ignored for an upload field.

**The newest bodies of `hybrid_search_chunks` and `rag_bm25_search_chunks` are in migration 1026, not in 0936 and 0938** as `AGENTS.md` and the planning brief say. B redefines neither, so it is not affected; a plan of C that redefines one must build on 1026.

**The real-data reading is free** if the cached vectors of plan 10-07 are in the bucket as its record says: BM25 is local, and the arm-0 vectors of superseded chunks and of the questions were cached by `exp2.py`. The fallback (embedding them again) is about USD 0.03.

**Primary recommendation:** serve `as_of = D` as the existing version scope `{ from: D, to: D }` plus a marker on the request, pass that scope to the two leg families that miss it, replace today's date by `D` in the effective-date filter, check the fused candidates with one new function `(tenant, chunk ids, D, access keys)`, and store import validity through the existing setter extended to the origin `import`. Two migrations by role, both small; no index, no new column, no new store.

## Project Constraints (from CLAUDE.md, AGENTS.md and .claude/CLAUDE.md)

- Config sync: a new variable goes into `.env.local`, `scripts/init-env.js`, `src/lib/env.ts`, `scripts/config-server.js`, the Config UI, `scripts/rag/env-manifest.json` and `config/rag/settings-classification.json`; `node scripts/check-config.mjs` and `node scripts/ci/check-settings-classification.mjs` must pass.
- Behaviour to preserve (AGENTS.md section 14): strict "information not available", webSearch with Exa, `source_images`, the `{{context}}` placeholder, voice and embed chat.
- Tenant safety: RLS and tenant isolation never weaker; every SQL function service_role only; tenant key from a verified `TenantScope`.
- Every new component has a switch; off returns today's behaviour; every phase is compared with the baseline.
- Structured formats are defined in Pydantic in the sidecar and the Zod schemas are generated (`npm run gen:schemas`); CI job `schema-parity` fails on a difference (`scripts/ci/local-pr-smoke.sh:49`).
- API inputs validated with `zod/v3`, structured JSON errors; logs carry a bracketed prefix, ids, counts and codes only; no secrets, no customer data in tests or docs.
- All retrieval goes through `@/lib/rag`; `node scripts/ci/check-rag-boundary.mjs` fails otherwise. Language codes and per-language literals live in the registry (`node scripts/ci/check-language-literals.mjs`).
- Migrations are idempotent, not folded into the setup files, with their re-run rule stated. A whole-version writer carries `SET statement_timeout = '60s'` (1031, 1032). No index on `document_chunks` may name `is_current` or `status` (1033).
- `npx next typegen && npx tsc --noEmit -p tsconfig.json` passes; lint and the relevant scripts run before hand-off.
- UI surface work under `scripts/config-ui/` follows the frontend design pipeline of `.claude/CLAUDE.md`; D-30 limits this phase to switch controls, as Phases 4.4 and 5.4 did.

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
|------------|-------------|----------------|-----------|
| Validation of import validity fields | API / backend (backfill CLI, upload routes, `src/lib/rag/ingest/`) | Database (check constraints, setter) | Inputs are checked where they enter; the constraints repeat the rule so no writer can pass it by |
| Storing validity with origin `import` | Database (setter function) | API / backend (stage hook) | Precedence over extraction must hold whatever the order of calls, as it does for `admin` today |
| Skipping the extraction | API / backend (`extract` stage) | none | The rule and model extraction are application code |
| `as_of` request field, switch, channel rules | API / backend (`src/lib/rag/query/filters.ts`, routes) | none | The tenant and the channel are known only server side |
| Restricting each leg to the valid version | Database (existing range predicate) | API / backend (search stage passes the scope to every leg) | "Before ranking" means in the SQL filter, not after the top-k |
| Proposing `as_of` from the question | API / backend (query layer, pure rules) | none | Deterministic text rule; no model call |
| Fixture, gates, real-data reading | Eval harness (`eval/`) and scratch scripts | none | Proof and measurement, no product behaviour |

## 1. Effective dates today (Phase 3.2) and what "import" needs

### Columns and constraints

- `documents.effective_from date`, `effective_to date`, `effective_dates_origin text`, `effective_dates_confidence real`; `document_chunks.effective_from date`, `effective_to date`. `[VERIFIED: supabase/migrations/0801_phase32_columns_checks.sql:73-76, 82-83]`
- The origin check, verbatim: `CHECK (effective_dates_origin IS NULL OR effective_dates_origin IN ('extracted', 'admin'))`, constraint name `documents_effective_dates_origin_values`, added only when no constraint of that name exists. `[VERIFIED: 0801:96-98]` **The value `import` is refused by the table today.** Because 0801 adds the constraint only `IF NOT EXISTS` by name, a widened constraint of the same name survives a re-run of 0801.
- Order checks on both tables: `CHECK (effective_from IS NULL OR effective_to IS NULL OR effective_from <= effective_to)`. `[VERIFIED: 0801:92-94, 108-110]`
- The chunk writers copy the dates from the document row when they write a chunk (`doc.effective_from, doc.effective_to`). Newest bodies: `[VERIFIED: supabase/migrations/0812_chunk_language.sql:147, 187-188, 214-215]` (0812 is the last file that defines `rag_write_chunks` and `rag_write_profile_chunks`). So dates set on the document row before the `write` stage reach every chunk without a second update.
- No index on `document_chunks` names `effective_from` or `effective_to` (a search of every `CREATE INDEX` in `supabase/` finds none). `[VERIFIED: grep over supabase/migrations and supabase/*.sql, this session]` Keep it so: see pitfall 6.
- `documents.version_label text`, check `CHECK (version_label IS NULL OR (pg_catalog.char_length(version_label) <= 40 AND version_label !~ '[[:cntrl:]]'))`; setter `rag_set_document_version_label(p_tenant_key text, p_document_id uuid, p_label text)`, SECURITY INVOKER, service_role only, tenant asserted first, trims, stores an empty label as null. `[VERIFIED: supabase/migrations/0941_documents_version_label.sql:11-24, 26-56]` It can be reused as it is for an imported label.
- Client roles cannot change the Phase 3.2 columns through the table (0937 attaches the 0320 guard). `[VERIFIED: supabase/migrations/0937_phase32_column_guard.sql:1-9]` `version_label` appears in no migration other than 0941 and 0410, so it is not in a guard trigger. `[VERIFIED: grep, this session]` This is an existing gap, not B's; it is named in the security section.

### The setter (newest body) and its timeout

- `rag_set_document_effective_dates(p_document_id uuid, p_tenant_key text, p_from date, p_to date, p_origin text, p_confidence real DEFAULT NULL, p_actor uuid DEFAULT NULL)`, SECURITY DEFINER, `SET search_path TO ''`. Body in 0807 (the only file that defines it; 1031 only alters its settings). `[VERIFIED: supabase/migrations/0807_effective_dates.sql:44-131]`
- Origin rule, verbatim: with an actor, `IF p_origin IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'invalid_origin'`; without one, `IF p_origin IS DISTINCT FROM 'extracted' THEN RAISE EXCEPTION 'invalid_origin'`. `[VERIFIED: 0807:81-93]` A service call with origin `import` raises today.
- Precedence rule, verbatim: `IF p_actor IS NULL AND doc.effective_dates_origin = 'admin' THEN RETURN QUERY SELECT 'kept_admin'::text, ...`. `[VERIFIED: 0807:102-106]` Only `admin` is protected from a later service write.
- It updates the four document columns, removes `metadata.effective_date_proposal`, updates `effective_from` and `effective_to` on every chunk of the document, and calls `rag_cache_invalidate`. `[VERIFIED: 0807:108-121]`
- `rag_propose_document_effective_dates(...)` stores an extracted proposal in `documents.metadata.effective_date_proposal`; it too protects only `admin`. `[VERIFIED: 0807:133-198, 177-180]`
- Timeout: `ALTER FUNCTION public.rag_set_document_effective_dates(uuid, text, date, date, text, real, uuid) SET statement_timeout = '60s';` `[VERIFIED: supabase/migrations/1031_large_version_writer_timeouts.sql:54]` 1031 changes only `proconfig`; `CREATE OR REPLACE` resets it, so a new body must carry the `SET` clause itself and 0807 is in 1031's re-run list. `[VERIFIED: 1031:13-16]`
- Grants: 0410 re-locks the setter by its full signature. `[VERIFIED: supabase/migrations/0410_security_definer_rpc_grants.sql:209-211]` A redefinition with the same signature needs no edit of 0410.

### The extraction, the admin route, the label

- The rules-first extraction runs in the `extract` stage, for every unified-pipeline run: `await recordEffectiveDates(ctx, documentId, tenantKey, filename);` It is not behind `RAG_EFFECTIVE_DATES`; the model step runs only with `RAG_EFFECTIVE_DATE_LLM_EXTRACT`. `[VERIFIED: src/lib/rag/ingest/stages/extract.ts:21-55, 140]`
- The stage calls `decideEffectiveDateProposal(proposal, { origin: null }, ...)` with a constant `origin: null`, then `recordExtractedEffectiveDates`, which calls the setter with `p_origin: 'extracted'` or stores a proposal. `[VERIFIED: extract.ts:38-48; src/lib/rag/ingest/versions/effective-dates.ts:434-489]`
- The application type is `export type EffectiveDatesOrigin = 'extracted' | 'admin';` and `originOf` returns null for any other value. `[VERIFIED: src/lib/rag/ingest/versions/effective-dates.ts:16, 227-229]` Both must learn `import`, or an imported origin reads as empty in the admin list.
- The D-43 apply rule holds an extracted date that would hide the document today (`await_confirmation`). `[VERIFIED: effective-dates.ts:134-147]` Import values must not go through it: a superseded version's `effective_to` is in the past by nature.
- Admin route: `PUT /api/rag/admin/effective-dates/[documentId]`, body `{ from, to, versionLabel }` strict, origin always `admin`, validators `EffectiveDateSchema` and `VersionLabelSchema` in `src/app/api/rag/admin/effective-dates/_lib.ts`. `[VERIFIED: src/app/api/rag/admin/effective-dates/[documentId]/route.ts:10-13, 20-55]` Shared validators already exist: `isIsoDate`, `isValidWindow`, `normalizeVersionLabel`, `MAX_VERSION_LABEL_LENGTH = 40`. `[VERIFIED: effective-dates.ts:90, 105-117, 246-251]`
- Config UI: the Versions and dates panel has texts for two origins only (`'dates.origin.extracted'`, `'dates.origin.admin'`, in three languages). `[VERIFIED: scripts/config-ui/rag-panels/versions-dates.js:60-61, 198-199, 336-337]` An `import` origin needs a third text, or the panel shows a blank.
- Where the label reaches the model: under `RAG_VERSION_LABELS` the block carries `version` and `effective`; in tagged context they are attributes written through `escapeAttr`, and the header through `escapeTags`. `[VERIFIED: src/lib/rag/context/wrap.ts:142-152, 193-194]`

### What "no parser or model call, import wins" requires

1. Apply the import values on the document row right after the version row exists and before any chunk is written, where the upload's scope tags, access label and attributes are applied today: `await applyUploadAccess(ctx); await applyUploadScopes(ctx); await applyDocumentAttributes(ctx);` in the `file_hash_dedup` stage. `[VERIFIED: src/lib/rag/ingest/stages/dedup.ts:50-54]` The progressive final begin repeats these writes for the second version it starts and must repeat this one too. `[VERIFIED: src/lib/rag/ingest/callbacks/advance.ts:370-384]`
2. In the `extract` stage, return before `extractEffectiveDates` when the run carries import validity and the switch is on. That skips the rule patterns and the model step both (CAP-04's "no parser or model call"); a counter in the test proves zero calls.
3. In SQL, make the origin `import` win over a later `extracted` write or proposal, as `admin` does. Without this the precedence depends on the stage skip alone.

## 2. Where manifest rows and upload requests are validated

### Backfill manifest (`npm run rag:backfill -- --source manifest:<ref>`)

- A manifest line is parsed by `BackfillManifestEntrySchema.safeParse(raw)`; a failure is `manifest_schema`. `[VERIFIED: src/lib/rag/ingest/backfill/sources.ts:426-434]`
- The generated schema is strict and has exactly these keys: `"attributes"`, `"doc_type"`, `"path"`, `"source_key"`, `"url"`, closed by `.strict()`. `[VERIFIED: src/lib/rag-eval/contracts.generated.ts:112-128]` **Today a row that carries `effective_from`, `effective_to` or `version_label` is refused as `manifest_schema`.** It is neither dropped silently nor used.
- Source of the schema: Pydantic `class BackfillManifestEntry(_Contract)` with `source_key`, `path`, `url`, `doc_type`, and `attributes` declared with `exclude_if=lambda value: value is None, json_schema_extra=omit_none_schema`. `[VERIFIED: rag-sidecar/src/rag_sidecar/contracts/parse_eval.py:15-34]` New optional fields follow the `attributes` pattern, so a row without them serialises as today. Zod is generated by `npm run gen:schemas` (`uv run --project rag-sidecar python -m rag_sidecar.export_schemas && node scripts/gen-zod.mjs`). `[VERIFIED: package.json:49]`
- One manifest cannot hold two versions of one document: a repeated `source_key` is refused as `manifest_duplicate_key`. `[VERIFIED: sources.ts:479-482]` Versions are imported oldest first, one manifest per version rank, as plan 10-05 did. `[CITED: eval/reports/phase-10-live/baseline-ingest.md:56]`
- An entry whose `source_key` already exists is counted as existing and skipped (`if (existingKeys.has(entry.sourceKey)) { existing += 1; continue; }`). `[VERIFIED: src/lib/rag/ingest/backfill/run.ts:304-307]` **Running a manifest again with validity fields does nothing for documents already ingested.** See open question 2.
- Precedent for a per-row value that needs a switch (Phase 3.3 attributes): the key is in the contract, and with the switch off the row is refused at enqueue with `attributes_not_enabled`. `[VERIFIED: run.ts:294-299, 309-316]`
- "Off exactly as today" for the manifest: the generated schema must accept the three keys (it is generated from one Pydantic model), so `parseManifestLine` must return `{ ok: false, reason: 'manifest_schema' }` when the switch is off and any of the three keys is present. That is the pattern `parseRetrievalFilters` uses for `attributes` ("while it is off a body carrying it gets today's unrecognized-key answer"). `[VERIFIED: src/lib/rag/query/filters.ts:247-259]`

### How a per-row value reaches the queued run

- A backfill job is enqueued with a settings snapshot only; the worker's callback rebuilds the ingest input from the job: `docType: job.settings.doc_type` and `...(job.settings.access_keys ? { accessKeys: job.settings.access_keys } : {})`. `[VERIFIED: src/lib/rag/ingest/callbacks/advance.ts:494-504]`
- The snapshot is built by `buildJobSettings` and passed through `omitDefaultFields(JobSettingsSnapshotSchema.parse(snapshot), JOB_SETTINGS_PHASE32_DEFAULTS)`, so a field at its default is not written and a default job equals today's bytes; `access_keys: null` is such a default. `[VERIFIED: src/lib/rag/ingest/routing/settings-snapshot.ts:91-94; src/lib/rag/ingest/wire-defaults.ts:29-36]`
- The sidecar model is strict: "The model keeps extra="forbid", so an older sidecar rejects a snapshot carrying them: deploy the sidecar first." `[VERIFIED: rag-sidecar/src/rag_sidecar/contracts/queue.py:65-70]` A new snapshot field is safe with the switch off (never written) and needs the sidecar image rebuilt and deployed first when the switch is turned on.
- The other carrier in the code is the attribute staging table (`stageAttributeRows`), chosen because attribute values "never enter logs, traces, stage details or the job settings snapshot". `[VERIFIED: src/lib/rag/ingest/types.ts:81-85; run.ts:352-362]` Dates and a label are not sensitive, so the snapshot is the smaller carrier; a staging table would be a new store with a purge hook.
- In `enqueueRun` the settings are cached per doc type (`settingsFor(docType)`), so a per-row value is laid over the cached snapshot for that job. `[VERIFIED: run.ts:260-280, 343]`
- A queued upload keeps its input in the queued-input record (`scopes`, `attributes`, `replacesDocumentId`, `accessKeys`, `options`), a Zod object in `queued-context.ts`. `[VERIFIED: src/lib/rag/ingest/queued-context.ts:36-75]` It needs the new field too, or a resumed run forgets the import values and extracts.

### Upload requests

- `/api/upload` and `/api/process-document` read multipart form fields by name: `scopes`, `attributes`, `replaces_document_id`, `access`. `[VERIFIED: src/app/api/upload/route.ts:142, 212, 233, 241; src/app/api/process-document/route.ts:741, 751, 760, 769]` A form field with another name is not read. **Today an upload that carries `effective_from` is handled as if the field were absent.**
- "Off exactly as today" for an upload: the fields are not read at all. With the switch on they are validated before any file is stored, and a bad value answers 400 with a typed reason, as scope tags and attributes do. `[VERIFIED: upload/route.ts:225-239]`
- The values travel as fields of `IngestInput` next to `scopes`, `attributes`, `replacesDocumentId`, `accessKeys`. `[VERIFIED: src/lib/rag/ingest/types.ts:68-98]` `submitIngest` copies each of them into the queued run. `[VERIFIED: src/lib/rag/ingest/enqueue.ts:54-57]`
- The legacy writers cannot store these fields. The attribute precedent refuses rather than drops when the pipeline is not unified (`attributes_not_enabled`, 400). `[VERIFIED: upload/route.ts:267-271; process-document/route.ts:1010-1013]`

## 3. The version scope of Phase 4.2, end to end

### Request to SQL

- Body: `retrievalFilters.versions` is `'current'`, `'all'` or `{ from?, to? }` (at least one bound; `from <= to`). The body schema is strict; keys are camelCase (`dateRange`, `documentIds`, `includeUntagged`). `[VERIFIED: src/lib/rag/query/filters.ts:34-71, 303-306]`
- Contract: `RetrievalFilters.versions: VersionScope | None`, omitted when none. `[VERIFIED: rag-sidecar/src/rag_sidecar/contracts/retrieval.py:244, 292-304]`
- Parsed into `RetrievalFilterInput.versionScope?: Exclude<VersionScope, 'current'>`; type `VersionScope = 'current' | 'all' | { from?: string; to?: string }`. `[VERIFIED: filters.ts:201-207; src/lib/rag/backend/types.ts:30-38]`
- Three routes parse it: chat, embed chat and the eval run. `[VERIFIED: grep parseRetrievalFilters: src/app/api/chat/route.ts, src/app/api/embed/chat/route.ts:409, src/app/api/internal/rag/run/route.ts:748]` `/api/internal/voice-rag` has no `retrievalFilters` field. `[VERIFIED: grep, no match in src/app/api/internal/voice-rag/route.ts]`
- Who may read history: `const allowed = config.v2.versionScope && profile !== 'voice' && (!embed || config.v2.embedVersionScope);` otherwise `{ scope: 'current', ignored: true }`. `[VERIFIED: filters.ts:393-403]`
- Config: `RAG_VERSION_SCOPE` is effective only with `RAG_LEXICAL_SEARCH=true`; `RAG_EMBED_VERSION_SCOPE` only with an effective version scope; each unmet need is one warning through `problem(warnings, ...)`. `[VERIFIED: src/lib/rag/config.ts:1279-1320]`
- pgvector argument: `{ mode: 'range', from?, to? }` as `p_version_scope`, left out for a current request. `[VERIFIED: src/lib/rag/backend/pgvector.ts:67-79, 212]`

### The predicate in SQL (newest bodies)

`hybrid_search_chunks` and `rag_bm25_search_chunks` were last redefined by `1026_medical_lexical_latency.sql` ("Bodies: hybrid_search_chunks from 0936, rag_bm25_search_chunks from 0938; the only edits are the variable and the added test"; "A later file that redefines either function builds on these bodies and keeps the live-profile test"). `[VERIFIED: supabase/migrations/1026_medical_lexical_latency.sql:13, 17-18, 61, 445]` A diff of the 0936 and 1026 bodies of `hybrid_search_chunks` shows only the added variable, the live-profile test and the grants. `[VERIFIED: diff, this session]`

- Signature tail (both functions): `p_effective_on date DEFAULT NULL, p_version_scope jsonb DEFAULT NULL, p_identifiers_norm text[] DEFAULT NULL, p_access_keys text[] DEFAULT NULL, p_access_all boolean DEFAULT false` (BM25 adds `p_df_mode text DEFAULT 'raw'`). `[VERIFIED: supabase/migrations/0936_identifier_document_filter.sql:99-103; 1026:474]`
- Accepted scope: `mode` in `'current'`, `'all'`, `'range'`; keys `'mode'`, `'from'`, `'to'` only; dates `'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`; anything else raises 22023. `[VERIFIED: 0936:214-242]`
- The range predicate, appended to the one filter string the probe, dense and lexical queries share (comment in the body: "a range keeps a version whose period overlaps it. Start: effective_from when the column exists and is set, else the creation date (UTC); end: effective_to, else the successor's start (exclusive), else open"). `[VERIFIED: 0936:323-344; the same text in 1026:313 ff. and, for BM25, 1026:765-783]`
- The base filter keeps `c.is_current`; only the lexical query widens it, under `'all'` and `'range'`, to superseded rows that are ready, not provisional, of a ready non-current document of the tenant whose `superseded_by` is set and whose `content_hash` differs from its successor's. `[VERIFIED: 0936:275-276, 399-412; BM25: 1026:785-795]` The dense query never returns a superseded row.
- The access predicate `c.access_groups && $24 AND d.access_groups && $24` is in the same shared filter, so it applies to superseded rows too. `[VERIFIED: 0936:315-321]`
- `rag_version_history_ok(p_document_id, p_tenant_key)` and `rag_version_period_ok(p_document_id, p_tenant_key, p_from, p_to)` hold the same two rules as functions; they are defined only in 0856. `[VERIFIED: supabase/migrations/0856_hybrid_search_42.sql:44-87]`
- `rag_exact_id_documents` and `rag_table_lookup` (newest bodies in 0936) take `p_version_scope` and call both helpers. `[VERIFIED: 0936:825-935, 950-1112]`
- `rag_document_versions(p_tenant_key, p_document_ids)` returns version, currency and the document's own dates for the context labels. `[VERIFIED: supabase/migrations/0855_document_versions.sql:10-40]`

### Which leg applies the scope today

| Leg | Receives the version scope | Evidence |
|-----|----------------------------|----------|
| Query variants (dense and lexical, `ts_rank_cd` or BM25) | yes | `...(own ? scopeForVariant(variant) : versionScopeArg)` `[VERIFIED: src/lib/rag/v2/stages/search.ts:921]`; BM25 parity `[VERIFIED: 1026:765-795]` |
| Terminology list `term:0` | yes | `[VERIFIED: search.ts:797]` |
| Attribute soft list `attr:0` | yes | `[VERIFIED: search.ts:821]` |
| Exact id lookup | yes, but stands down on any narrowing filter | `[VERIFIED: search.ts:1138-1152]` |
| Table lookup `table:0` | yes, but stands down on any narrowing filter | `[VERIFIED: search.ts:1165-1187]` |
| Framework delegate port | yes | `[VERIFIED: search.ts:857]` |
| **Domain binding legs** (dense only) | **no**: `runBindingLegs({ backend, scope, filters: roundFilters, ... })` has no scope argument, and its call is `backend.search({ ... denseLimit: params.candidate_pool_size, lexicalLimit: 0 })` | `[VERIFIED: search.ts:742-758; src/lib/rag/v2/stages/binding-legs.ts:255-264]` |
| **Translation legs** | **no**: `hybrid_search_translations` has no `p_version_scope`; its filter is `c.is_current AND ... d.is_current AND d.status = 'ready'`; it does take `p_effective_on` | `[VERIFIED: supabase/migrations/0933_access_seam_legs.sql:95, 226, 256-258; search.ts:762-778]` |
| Parent expansion | follows the hit; `rag_fetch_parents` joins current, ready documents only | `[VERIFIED: supabase/migrations/0930_access_retrieval_functions.sql:425-475]` |
| Identifier resolve and candidates, duplicate-cluster sources | current versions only | `[VERIFIED: 0933:545-548, 599-602, 676-679]` |
| Attribute resolver (document ids for the hard filter) | current, ready documents only | `[VERIFIED: supabase/migrations/1010_attribute_resolver_access.sql:87, 188]` |

So "every leg applies the range" does not hold today for a `versions` range: the binding legs and the translation legs return current chunks whatever the range says. With `as_of` off this must stay as it is (D-19).

### Around the search

- Undated versions: a version without `effective_from` starts on its creation date; a version without `effective_to` ends when its successor starts, else never. `[VERIFIED: 0856:5-12, 76-84]` The fixture corpus already has a two-version lineage that is dated by `created_at` only. `[VERIFIED: eval/fixtures/corpus/en/versioned-note.v1.en.md:1, versioned-note.v2.en.md:1]`
- Semantic cache: `if (facts.versionScope !== undefined && facts.versionScope !== 'current') return 'version_scope';` and the fact is the effective scope. `[VERIFIED: src/lib/rag/cache/bypass.ts:155; src/lib/rag/query/run-layer.ts:490-496]`
- Embedded chat: the rule is in `effectiveVersionScope`; an ask that is not honoured sets trace code `versions_ignored`. `[VERIFIED: filters.ts:388-403; search.ts:346, 724]`
- Voice: `profile !== 'voice'` in the same function; voice always reads current versions. `[VERIFIED: filters.ts:401]`
- D-58 trace: `anyHistoryScope ? SUPERSEDED_DENSE_UNAVAILABLE : undefined`, with `SUPERSEDED_DENSE_UNAVAILABLE = 'superseded_dense_unavailable'`. `[VERIFIED: search.ts:347, 725]`
- External backends: `requiredCapabilities` asks for `versionScope` when the request's scope is not current; a backend that does not declare it is replaced by pgvector with reason `'backend_field_unsupported'`, the stage is `degraded` and the code `backend_field_unsupported` is in its detail. `[VERIFIED: src/lib/rag/backend/registry.ts:31-51; search.ts:713-730, 1110-1111]` pgvector declares `versionScope: true`; Weaviate and Qdrant declare only `accessFilter` and throw on a non-current scope. `[VERIFIED: src/lib/rag/backend/pgvector.ts:61-65; src/lib/rag/backend/weaviate/adapter.ts:63, 268; src/lib/rag/backend/qdrant/adapter.ts:78, 233]`
- Context labels: under a non-current scope the context stage looks versions up and writes a line such as "[Version 1, superseded, in effect from 2026-01-01 to 2026-03-31]" before each block. `[VERIFIED: src/lib/rag/v2/stages/context.ts:533-545; src/lib/rag/context/version-label.ts:54-63]`
- Config hash: `...(v2.versionScope ? { version_scope: true as const } : {})`, a key only while the switch is on. `[VERIFIED: src/lib/rag/v2/tuning-params.ts:119]`
- Sub-question proposals (Phase 6.2, P-35) already let the query layer propose a version scope, bounded by the caller's own scope and ignored when the caller asked for current versions. `[VERIFIED: src/lib/rag/query/subq-filters.ts:94-121]`

### `RAG_EFFECTIVE_DATES=true` with a non-current scope

- `effectiveOnFor` returns today's UTC date while the switch is on, at three call sites, whatever the version scope is. `[VERIFIED: filters.ts:382-386; src/lib/rag/v2/pipeline.ts:258; src/lib/rag/v2/stages/query.ts:387, 427]`
- pgvector sends both arguments together: `...(filters.effectiveOn ? { p_effective_on: filters.effectiveOn } : {}), ...versionAndIdentifierArgs(req.versionScope, req.identifiersNorm)`. `[VERIFIED: pgvector.ts:211-212]`
- In SQL `p_effective_on` is a containment test on the chunk's own dates, empty meaning unbounded: `(c.effective_from IS NULL OR c.effective_from <= $20::date) AND (c.effective_to IS NULL OR c.effective_to >= $20::date)`. `[VERIFIED: 0936:306-309]`
- Result today: with both switches on, a past version whose `effective_to` is before today is dropped by the today filter although the range asked for it. For `as_of` in the past this would return nothing from any dated past version. **Under an effective `as_of`, the date sent as `p_effective_on` must be `D`, never today.**
- `effectiveOn` counts as a narrowing filter, so the exact-id and table legs stand down whenever it is set. `[VERIFIED: search.ts:434-447]` That is today's behaviour under `RAG_EFFECTIVE_DATES=true` and stays the same under `as_of`.

### An existing interaction B must not inherit

`RAG_SOURCE_RECHECK=true` on pgvector runs `runSourceRecheckStage` on the capped candidates whatever the version scope. `[VERIFIED: search.ts:1304-1322]` `rag_source_recheck` keeps only `c.is_current AND c.status IN ('ready', 'variant') AND d.is_current AND d.status = 'ready'`. `[VERIFIED: supabase/migrations/1023_source_recheck_access_groups.sql:58-70]` So today a history request with the recheck on loses every superseded hit as a stale drop. This is outside B's scope with `as_of` off (off equals today); with `as_of` on, D-27 requires the check to accept the `as_of` version. It is worth a separate note to the orchestrator as a likely defect of `versions` with `RAG_SOURCE_RECHECK=true`.

## 4. The key design question: is a degenerate range enough?

**Yes for the search functions.** `tests/rag-db/version-scope.test.mts:245` asserts that the range `('2024-06-01', '2024-06-01')` returns only version 2 on the lexical leg, "the successor start ends the earlier period", and lines 247-248 assert that the dense leg returns nothing for a range that ends before the current version starts. `[VERIFIED: tests/rag-db/version-scope.test.mts:233-249]` For one day `D`, "the period overlaps `[D, D]`" and "the period contains `D`" are the same statement.

Where the range semantics differ from a naive reading of "the version whose validity period contains D", and what follows:

| Case | What the range does | Consequence for `as_of` |
|------|---------------------|-------------------------|
| Version with both dates | valid from `effective_from` to `effective_to`, both inclusive | as CAP-05 says |
| Superseded version without `effective_to` | ends the day before its successor starts | as wanted |
| Current version without `effective_to` | open ended | as wanted |
| **Version without `effective_from`** | starts on its creation date, the day it was stored | a document stored in 2026 without dates is **not** returned for `as_of` in 2024. With import validity on every version this never happens. For a mixed corpus it is a stated limit (open question 1) |
| Several versions of one lineage contain `D` | all of them are returned | happens only when stored periods overlap, for example when one version's `effective_to` equals the next version's `effective_from`; the fixture pins the boundary day; the import report should count overlapping periods |
| Superseded version with the same text as its successor | never returned (`content_hash IS DISTINCT FROM`) | if the successor started after `D`, that lineage returns nothing for `D`. Rare; stated limit |
| Superseded versions have no vectors (D-58) | the dense query keeps `c.is_current`; a superseded valid version comes from the lexical leg only | the stated limit of B without CAP-12; trace code already exists |
| Current version not valid on `D` | dropped on the dense and the lexical leg alike, because the range is in the shared filter | "no wrong version from the dense leg" holds |
| Legs that default to current versions | binding legs and translation legs ignore the scope | must be corrected under `as_of` (below) |
| `RAG_EFFECTIVE_DATES=true` | today's date is sent next to the scope | must become `D` under `as_of` |
| Source recheck | drops superseded hits | must accept the `as_of` version |
| Hard attribute filter, explicit `documentIds` | resolve to current document ids, which are version rows | under `as_of` they exclude every superseded version; stated limit, same as for `versions` today |

**Does "every retrieval leg, on pgvector, before ranking" hold for a range today?** For the variant legs, `term:0`, `attr:0`, exact id, table lookup and BM25: yes, in SQL, before `ORDER BY` and `LIMIT`. For the binding legs and the translation legs: no.

### Recommended mechanism (smallest correct one)

1. **Request.** `as_of` is its own optional field of the filter contract and of `RetrievalFilterInput`. When it is effective the request's version scope is `{ from: D, to: D }`. One helper next to `effectiveVersionScope` decides: effective only when the switch is on and `effectiveVersionScope` would honour a non-current ask for this profile and channel. Every consumer that reads the effective scope (cache bypass, backend routing, trace codes, context labels, the speculative-search guard at `search.ts:129`) then works unchanged.
2. **Binding legs.** Pass the scope to `runBindingLegs` when it came from `as_of`, and only then, so a `versions` request stays as today. The backend call accepts the field already.
3. **Effective-date argument.** Under an effective `as_of`, `effectiveOn` is `D` wherever it is set today (while `RAG_EFFECTIVE_DATES` is on), and the translation-leg call always carries `effectiveOn: D`, its only date predicate in SQL.
4. **One additive check function** (proposed name `rag_as_of_valid_chunks(p_tenant_key, p_chunk_ids, p_as_of, p_access_keys, p_access_all)`, SECURITY INVOKER, `SET search_path = ''`, service_role only, at most 500 ids as `rag_source_recheck`): it returns the ids whose chunk and document are of the tenant, ready, visible to the caller's groups, and either current or `rag_version_history_ok`, and whose document passes `rag_version_period_ok(document, tenant, D, D)`. Under an effective `as_of` the search stage calls it on the capped candidates in place of `rag_source_recheck`. It does two jobs: it is the source recheck that accepts the `as_of` version (D-27), and it removes a translation hit of an undated current version stored after `D`, which the translation SQL cannot see. It redefines nothing, so it joins no re-run chain; it is classified `FILTERED` in `tests/rag-db/access-catalog-sentinel.test.mts`.
5. **Nothing else in SQL.** No change to `hybrid_search_chunks`, `rag_bm25_search_chunks`, `hybrid_search_translations`, `rag_exact_id_documents`, `rag_table_lookup`, `rag_source_recheck`, `rag_version_period_ok`. The BM25 parity test is not touched.

**If the planner wants no SQL at all for CAP-05**, the fallback is: keep a translation hit only when another leg of the same request also found the chunk (the rule the identifier filter uses, "translation hits cannot be filtered in SQL; while filtered only chunks the filtered legs also found are kept", `search.ts:1127-1135`), and send only the current hits to `rag_source_recheck`. It is correct but it removes what the translation leg alone can find and leaves superseded hits without a recheck. The function is recommended.

**If a later decision changes the rule for undated versions** (open question 1), the range text is in four dynamic bodies and one helper: `hybrid_search_chunks` and `rag_bm25_search_chunks` (newest in 1026), `rag_exact_id_documents` and `rag_table_lookup` through `rag_version_period_ok` (0856), plus the new check. A new argument would then be needed on the two dynamic functions, with the same predicate in both (`tests/rag-db/bm25-filter-parity.test.mts`), in a file above 1026 that keeps the live-profile test, the 0936 identifier fragment and `p_df_mode`; the re-run chain would read "after re-running 0932, 0936, 0938 or 1026, re-run the new file"; the grants are in the files themselves (both functions are SECURITY INVOKER and not in 0410's definer list by a changed signature, `[ASSUMED]` until the planner checks `tests/helpers/security-definer-allow-list.ts`). This is the expensive path and is not recommended.

## 5. Request plumbing for `as_of`

| Point | Today | What B adds |
|-------|-------|-------------|
| Contract | `RetrievalFilters` in `rag-sidecar/src/rag_sidecar/contracts/retrieval.py:292-320`; optional fields use `exclude_if` so they are absent from the wire | `as_of: date | None`, omitted when none; a validator refuses `as_of` together with `versions` |
| Body schema | strict Zod object in `filters.ts:34-71`; camelCase keys | the key is accepted only while the switch is effective, as `attributes` is (`filters.ts:251-259`); off gives today's unrecognised-key 400. Spelling: see open question 3 |
| Eval run | `toFilterBody` maps the contract to the body (`src/app/api/internal/rag/run/route.ts:150-170`) | one more line; a golden item's `retrieval_filters` then carries `as_of` per item |
| Type | `RetrievalFilterInput` (`backend/types.ts:34-38`) | `asOf?: string` |
| Validation | `z.string().date()` for dates (`filters.ts:38-39`); SQL accepts four-digit years only | a real calendar date with a four-digit year from 1000 on (`0000-..` fails the SQL cast); a future date is allowed (a version may start later); never taken from anything but the parsed filter or the layer's proposal |
| Tenant | from the verified scope; the filter never names a tenant | unchanged; `as_of` narrows versions inside the tenant and the caller's groups |
| Embed | `versions` honoured only with `RAG_VERSION_SCOPE` and `RAG_EMBED_VERSION_SCOPE` | the same test, plus the new switch; not honoured gives a trace code (proposed `as_of_ignored`) and current versions |
| Voice | no filter field; always current | unchanged |
| Config | `parseTuningSwitches` in `config.ts:1279-1329` | `asOfFilter = requested && versionScope`, one `[RAG Config]` warning when the need is unmet |
| Config hash | `version_scope: true` only while on (`tuning-params.ts:119`); type at `config-hash.ts:223` | `as_of_filter: true` only while effective |
| Trace | codes joined into the search stage detail (`search.ts:723-729`) | proposed codes `as_of` (applied), `as_of_ignored`, and from the layer `as_of_proposed`; the date itself may be recorded, as the layer records `range=from..to` today (`run-layer.ts:894`) |
| Cache | bypass `version_scope` on a non-current effective scope (`bypass.ts:155`) | follows from the scope; `hasRequestFilters` also fails closed on any new field (`bypass.ts:121-128`) |
| External backends | pgvector serves, degraded (`registry.ts:43-51`) | follows from the scope; no adapter change |
| Chat route | one condition reads `retrievalFilters?.versionScope` (`src/app/api/chat/route.ts:2604`) | must read the effective scope or the marker too |

## 6. The query layer

- Date normalisation today handles relative expressions only. `normalizeRelativeDates` returns `{ range, denseSuffix, matched, timeZone }`; the range is a document-date range with `includeUndated: true`, merged into `dateRange` by `mergeLayerDateRange`; the dense text gets a suffix such as `(2025-01-01 to 2025-12-31)`. `[VERIFIED: src/lib/rag/query/dates.ts:3-19, 208-242; src/lib/rag/query/layer-filters.ts:29-39]` It never touches the version scope.
- The transform is routed only by gate rule R2 (relative time). `[VERIFIED: src/lib/rag/query/rewrite-gate.ts:322, 351, 363]` An explicit date alone does not route `normalize_dates`.
- Explicit dates are already recognised as protected tokens: the gate lexicon has six `explicit_date` patterns (ISO, slash, CJK year-month-day, day and month names in English and Italian). `[VERIFIED: src/lib/rag/query/rewrite-gate.lexicon.json:165-172; src/lib/rag/query/protected.ts:15, 81]` A turn with a protected token already bypasses the semantic cache. `[VERIFIED: bypass.ts:140-143, 158]`
- A parser from a matched date to `YYYY-MM-DD` exists: `findDateSpans`, which refuses a slash date when day and month could be swapped. `[VERIFIED: src/lib/rag/ingest/extractors/dates.ts:34-66, 76]` No new per-language literal is needed.
- How a proposal fits: a pure rule after `condense`, reading the standalone question; exactly one full calendar date and no relative-time range gives a proposal `D`. It applies only when the caller sent neither `versions` nor `as_of` (the P-35 rule: the caller's own filter wins; `callerVersionsCurrent` exists for it, `src/lib/rag/types.ts:325-326`), only for chat, embed and eval, and only where `effectiveVersionScope` would allow a history read. It is recorded on the trace with its date. With the layer off nothing is proposed: only an explicit filter applies.
- Voice: the voice profile may run `normalize_dates` (`RAG_QUERY_VOICE_TRANSFORMS`), but it never reads history, so no proposal is made for it.
- **Risk.** A date in a question is not always a point-in-time ask ("the notice dated 2024-03-01"). With the rule for undated versions of section 4, a proposed `as_of` hides every undated document stored after that date. Two guards are recommended: a proposed `as_of` whose restricted search finds nothing is retried once without it and recorded (the identifier filter does this: `search.ts:1214-1219`, code `identifier_filter_fallback`), and the proposal has its own switch (open question 4). D-28 says "a request without `as_of` retrieves as today" with the switches on; a proposal under `RAG_AS_OF_FILTER` alone would break that sentence.

## 7. D-58 and the limit on a site

- Where the vectors go: in `rag_publish_document_version`, `UPDATE public.document_chunks c SET is_current = false, embedding = NULL WHERE c.document_id = previous.id;` and `DELETE FROM public.chunk_embeddings ce USING public.document_chunks c WHERE ce.chunk_id = c.id AND c.document_id = previous.id;`. The newest body is in 0806; 1031 only sets its timeout and 1033 redefines no function. `[VERIFIED: supabase/migrations/0806_supersession.sql:521-612, lines 595-601; 1033_publish_hot_flip.sql:24-26]`
- The successor link the period rule needs is written in the same place: `UPDATE public.documents d SET is_current = false, superseded_by = doc.id WHERE d.id = previous.id;`. `[VERIFIED: 0806:595]`
- What a point-in-time request for a past version can retrieve: the lexical leg (`ts_rank_cd` or BM25), `term:0`, and, when no narrowing filter is set, the exact-id and table legs. No dense leg, no binding leg, no translation leg reaches a superseded row. The trace says `superseded_dense_unavailable`.
- On the legal pre-launch site: 41,878 current chunks have a stored vector, 20,919 superseded chunks of 22 versions have none. `[CITED: eval/reports/phase-10-live/baseline-eval.md:25-26]`
- What the B reading should record for CAP-12 (not designed here): the paired difference between "fusion as the site serves it under D-58" and "fusion with dense vectors for superseded versions" on the same items, the number of items whose asked version is superseded, and the size of what history vectors would add (20,919 chunks, 4,305,288 tokens, `baseline-eval.md:25, 28`).

## 8. The pre-registered `version@1` reading

### How plan 10-07 defined it (scripts on `origin/ops/orchestrator-briefs`, read with `git show`)

- An item is a point-in-time item when its tag `type` is `point_in_time`; the asked date is the tag `version_date`. `[VERIFIED: eval-legal/phase-10/scripts/common.py, `Corpus.resolve`: `pit = tag(it, 'type') == 'point_in_time'`, `vdate = tag(it, 'version_date')`]`
- The asked version: `version_at(name, date)` takes the version of the named document whose manifest dates satisfy `f <= date <= t`, with an empty `effective_from` read as `'0000'` and an empty `effective_to` as `'9999'`; when that gives nothing, or the gold quote is not in that version, it falls back to a version that holds the quote and is not the current one. `[VERIFIED: common.py `version_at` and `resolve`]`
- Candidate set: `np.ones(self.N, bool) if tag(it, 'type') == 'point_in_time' else self.cur.copy()`, that is every exported chunk, current and superseded. `[VERIFIED: common.py `candidate_mask`]`
- `version@1`: among the ranked candidates (top 100) that are of the gold lineage and whose section matches a gold section, or that are gold chunks, the first one is of the asked version. `[VERIFIED: common.py `item_metrics`]`
- Arm 0 embedded the superseded chunk texts and the questions with the stored model and cached them in the output directory: `OUT + '/cache-arm0-hist.npz'`, `OUT + '/cache-arm0-q.npz'`; the run used the default output directory `exp2/`. `[VERIFIED: eval-legal/phase-10/scripts/exp2.py, arm 0 block; baseline-eval.md:65]`
- The upload of task 4 covered "every file of `exp2/`, `exp3/` and `preflight/` except `vectors-baseline.jsonl`", with a `MANIFEST.json`. `[CITED: baseline-eval.md:243]` That the two cache files are among them follows from this sentence and is not checked here: `[ASSUMED]` until the reading plan reads `MANIFEST.json` (a free read).
- Registered values: arm 0 0.115, BM25 0.462, RRF of BM25 with arm 0 0.308; type Recall@10 arm 0 0.673, BM25 0.712; unit@10 0.808 for both. `[CITED: baseline-eval.md:131, 150, 201]`

### What the restriction changes, said in advance

With the candidate set restricted to versions valid on the asked date, at most one version of the gold lineage is left (unless stored periods overlap). `version@1` then equals the share of items for which the asked version is in the restricted set and the unit is in the top 100. It stops measuring ranking and starts measuring two other things: whether the stored dates put the asked version on the asked date, and whether the leg can find the unit at all. The informative metrics under restriction are Recall@10, unit@10 and MRR.

### Cost

Free. BM25 is local (the 10-07 implementation: lowercase words, Snowball Italian stems, k1 1.2, b 0.75, statistics over all exported chunks). The dense rows use the stored vectors, the cached vectors of superseded chunks and the cached question vectors. If the caches are not in the bucket, embedding 3,662 texts and 293 questions again is 1,257,369 tokens at USD 0.00000002 a token, USD 0.0251. `[CITED: eval/reports/phase-10-live/prices-10-07.md:15, 29]` That is under USD 3.00 and changes no site, so D-21 lets it run automatically with an estimate line and an actual-cost line. Reads from the bucket are free reads under D-21, after the target check of D-22.

The proposed text for `09-GATES.md` is in the section "Proposed wording for 09-GATES.md".

## 9. How the eval harness and the fixture can score versions

- A golden item may carry its own `retrieval_filters` (the contract object); the harness passes it as request options and the run route parses it. `[VERIFIED: eval/harness/run-eval.mts:295-316; src/app/api/internal/rag/run/route.ts:744-753]` 29 items of `eval/fixtures/golden.jsonl` already carry `versions`. `[VERIFIED: count over the file, this session]` **A fixture item can carry `as_of` per item** once the contract has the field.
- Evidence names a document by file name and a quote. Versions of one lineage share the file name; the quote differs. `[VERIFIED: eval/fixtures/golden.jsonl item `en-general-007`: two spans on `versioned-note.en.md`]` So evidence is version-specific as long as the answering sentence differs in each version.
- The contract already has a version spec: `VersionsSpec` with `current`, `stale` and `historical: bool` ("`historical` marks a question about the past"), required for `stale_version` items; a historical item's stale span must be gold evidence. `[VERIFIED: rag-sidecar/src/rag_sidecar/contracts/golden.py:193-198, 407-412]` Answer metrics `current_value` (a historical question asks for the stale value) and `mixed_versions` exist. `[VERIFIED: eval/src/rag_eval/metrics.py:1067-1084]`
- The trace of kept chunks carries `document_version` and `is_current` when the search returns them. `[VERIFIED: rag-sidecar/src/rag_sidecar/contracts/eval_run.py:181-195]` A version-aware number can be computed from the trace without a contract change.
- Fixture documents declare versions in a `fixture-meta` comment: `filename`, `lineage`, `version`, `version_label`, `effective_from`, `created_at`. There is no `effective_to`. `[VERIFIED: eval/harness/corpus.mts:52-58, 130-172]` The harness must learn `effective_to`.
- Fixture items that would disturb the main set load into an isolated fixture tenant reached through a tag (Phase 6.2: `eval/fixtures/q62-corpus`, "Every other item runs against the main fixture tenant unchanged"). `[VERIFIED: eval/harness/q62-fixtures.mts:13-19]`
- Both fixture modes: `prechunked` seeds rows directly; `ingest` runs the documents through `ingest()`. In `ingest` mode the three versions must be ingested oldest first with their validity as input, which exercises CAP-04 end to end.
- Comparison specs: `python -m rag_eval.phase_compare --spec <file> --out <dir>` with runs, both baselines and checks `gate`, `paired_all_zero`, `absolute_zero`. `[VERIFIED: eval/config/phase54-comparison.json]`

**Recommendation.** No new metric in the contract. The gating proof that "every candidate of every leg is of the valid version" is a database test on the real SQL, per leg, in both deployment modes; the eval fixture gates on Recall@10 of version-specific quotes and on the no-slice-drop rule; a `version@1` line computed from `document_version` in the trace may be reported beside them.

## 10. Standard Stack

No new library. B uses what the repository pins: `zod` 3 through `zod/v3`, Pydantic v2 in the sidecar contracts with generated Zod, PGlite `@electric-sql/pglite` `0.5.17` and `tsx` `4.23.15` for database tests, `vitest` `5.1.1` for unit tests. `[VERIFIED: package.json:158, 181, 185]`

## Package Legitimacy Audit

No external package is installed by B. Nothing to audit. The real-data reading reuses the scratch environment of plan 10-07 (`numpy`, `snowballstemmer`, pinned in `baseline-eval.md:70`), outside the repository; that plan's record is the source and the list is `[CITED]`, not re-verified.

## Architecture Patterns

### Data flow

```
IMPORT (CAP-04)
 manifest row / upload form fields
        |
        v
 [switch off?] --yes--> manifest row: refused "manifest_schema"   upload: fields not read   (today)
        | no
        v
 validate dates, order, label  --bad--> typed refusal (row refused / HTTP 400)
        |
        v
 IngestInput.validity  --queued?--> job settings snapshot / queued-input record --> worker callback rebuilds the input
        |
        v
 version row begins (file_hash_dedup, or the progressive final begin)
        |--> setter, origin "import": documents.effective_from/to/origin; label setter
        v
 chunk / enrich
        v
 extract stage --[validity present]--> skip rule and model extraction
        v
 write: chunk writers copy the dates from the document row --> publish

RETRIEVAL (CAP-05)
 retrievalFilters.as_of (chat, embed, eval run)      question with one explicit date (query layer, own switch)
        |                                                   |
        v                                                   v
 parse (key known only while the switch is effective)   proposal, only when the caller sent no versions/as_of
        \_____________________  ______________________/
                              \/
 effective? (switch, RAG_VERSION_SCOPE, not voice, embed needs RAG_EMBED_VERSION_SCOPE)
        | no --> current versions, trace "as_of_ignored"
        v yes
 version scope { from: D, to: D }  --> cache bypass "version_scope"
        |                          --> backend route: Weaviate/Qdrant --> pgvector, degraded
        v
 search stage: every leg gets the scope
   variants (dense | lexical or BM25), term:0, attr:0, exact id, table   [range predicate in SQL, before ranking]
   binding legs                                                           [scope passed: new]
   translation legs                                                       [p_effective_on = D: new]
        v
 fuse (RRF) --> dedupe, cap --> as-of check on the capped ids (replaces the source recheck) --> rerank
        v
 context: version label line per block (existing) --> answer
```

### Where the pieces live (existing files to extend)

```
src/lib/rag/query/filters.ts            # body schema, parse, effective scope, effectiveOnFor
src/lib/rag/backend/types.ts            # RetrievalFilterInput
src/lib/rag/v2/stages/search.ts         # scope to binding legs, translation date, the check, trace codes   (hot: C edits it too)
src/lib/rag/v2/pipeline.ts, stages/query.ts   # effectiveOn call sites
src/lib/rag/query/run-layer.ts          # cache facts, the proposal                                          (hot)
src/lib/rag/config.ts, v2/tuning-params.ts, v2/config-hash.ts   # switch and hash key                        (hot: config sync set)
src/lib/rag/ingest/versions/            # validation of import validity (new module beside effective-dates.ts)
src/lib/rag/ingest/stages/dedup.ts, extract.ts, callbacks/advance.ts, queued-context.ts, enqueue.ts, types.ts
src/lib/rag/ingest/routing/settings-snapshot.ts, wire-defaults.ts
src/lib/rag/ingest/backfill/sources.ts, run.ts
src/app/api/upload/route.ts, src/app/api/process-document/route.ts     # large route files
rag-sidecar/src/rag_sidecar/contracts/parse_eval.py, queue.py, retrieval.py  --> npm run gen:schemas          (hot: generated files)
supabase/migrations/<1035+>_...sql      # two files by role
```

### Pattern 1: a request key that exists only while its switch is on

**What:** the strict body schema is extended only when the switch is effective; otherwise the key gets today's unrecognised-key answer.
**Example (existing, for `attributes`):**
```typescript
// Source: src/lib/rag/query/filters.ts:257-259
const attributesOn =
  typeof body === 'object' && body !== null && 'attributes' in body && (options.attributeFilter ?? effectiveAttributeFilter()) !== 'off';
const parsed = (attributesOn ? retrievalFilterBodyWithAttributesSchema : retrievalFilterBodySchema).safeParse(body);
```

### Pattern 2: an optional contract field that leaves today's wire unchanged

```python
# Source: rag-sidecar/src/rag_sidecar/contracts/parse_eval.py:20-22
attributes: AttributeValues | None = Field(
    default=None, exclude_if=lambda value: value is None, json_schema_extra=omit_none_schema
)
```
```typescript
// Source: src/lib/rag/ingest/routing/settings-snapshot.ts:91-94 (a snapshot field at its default is not written)
access_keys: accessKeys && accessKeys.length > 0 ? [...accessKeys] : null,
...
return omitDefaultFields(JobSettingsSnapshotSchema.parse(snapshot), JOB_SETTINGS_PHASE32_DEFAULTS);
```

### Pattern 3: a per-upload value written when the version row begins

```typescript
// Source: src/lib/rag/ingest/scopes/upload.ts:150-160 (shape to copy for import validity)
export async function applyUploadScopes(ctx: StageContext): Promise<void> {
  const scopes = ctx.input.scopes;
  if (!scopes || scopes.length === 0 || !ctx.document || !ctx.identity) return;
  if (!uploadScopesEnabled(ctx.config)) { /* one warning, nothing written */ return; }
  const db = ctx.deps.db();
  if (!db) throw new IngestStageError('file_hash_dedup', 'db_unavailable');
  await writeUploadScopes(db, ctx.identity.tenantKey, ctx.document.id, scopes, ctx.signal);
}
```

### Pattern 4: an unmet need turns the feature off with one warning

```typescript
// Source: src/lib/rag/config.ts:1301-1309
const versionScope = versionRequested && lexicalSearch;
if (embedRequested && !versionScope) {
  problem(warnings, 'embed-version-scope-needs-version-scope',
    'RAG_EMBED_VERSION_SCOPE needs an effective RAG_VERSION_SCOPE=true; embedded chat scopes to current versions only', { ... });
}
```

### Pattern 5: the version scope argument, spread in only when set

```typescript
// Source: src/lib/rag/backend/pgvector.ts:68-72
export function versionScopeArg(scope: VersionScope | undefined): Record<string, string> | null {
  if (scope === undefined || scope === 'current') return null;
  if (scope === 'all') return { mode: 'all' };
  return { mode: 'range', ...(scope.from ? { from: scope.from } : {}), ...(scope.to ? { to: scope.to } : {}) };
}
```
For `as_of = D` the request sends `{ mode: 'range', from: D, to: D }`; the three values `'range'`, `'from'`, `'to'` are the ones the SQL accepts (`0936:217, 221`).

### Anti-patterns to avoid

- **A new argument on the search functions for `as_of`.** The range does it; a new argument means two redefinitions on top of 1026, the parity test and a re-run chain.
- **Filtering versions after the top-k.** Wrong versions would fill the candidate pool first. The predicate stays in SQL for every leg that can take it.
- **Sending today's date together with `as_of`.** It removes every past version that has an end date.
- **Passing the scope to the binding or translation legs for a plain `versions` request.** That changes behaviour with `as_of` off.
- **An index on `document_chunks(effective_from, effective_to)`.** See pitfall 6.
- **Routing import values through the D-43 apply rule.** It holds any date that hides the document today.
- **Dropping the fields silently.** Where a value cannot be honoured (legacy pipeline, a non-admin uploader) the request is refused with a reason, as attributes are.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
|---------|-------------|-------------|-----|
| "Version valid on D" in SQL | a new predicate or argument | `p_version_scope` with `{ mode: 'range', from: D, to: D }`; `rag_version_period_ok`, `rag_version_history_ok` in the new check | tested in both deployment modes; one rule for every leg |
| Date and window validation | new validators | `isIsoDate`, `isValidWindow`, `normalizeVersionLabel` (`src/lib/rag/ingest/versions/effective-dates.ts`); `EffectiveDateSchema`, `VersionLabelSchema` (`src/app/api/rag/admin/effective-dates/_lib.ts`) | one rule for admin, import and upload |
| Storing a label | a new column or function | `rag_set_document_version_label` (0941) | exists, service-role, tenant-checked |
| Reading a date from a question | a new date parser | `findDateSpans` (`src/lib/rag/ingest/extractors/dates.ts`) and the lexicon's `explicit_date` patterns | refuses ambiguous slash dates; no new language literal |
| Routing away from Weaviate and Qdrant | adapter changes | `backendForRequest` (`src/lib/rag/backend/registry.ts`) | already marks the stage degraded |
| Cache bypass | a new bypass reason | the effective version scope fact | `version_scope` already exists |
| Version labels in the context | new label code | the context stage's history branch and `versionLabelLine` | runs whenever the scope is not current |
| Carrying a per-row value to a queued job | a staging table | the job settings snapshot with `omitDefaultFields` | no new store, no purge hook |
| Fixture isolation | new harness plumbing | the tagged isolated tenant of `q62-fixtures.mts` | keeps the committed baselines untouched |

**Key insight:** B is mostly wiring. The period rule, its SQL, its tests, the cache bypass, the backend fallback and the labels were built by Phases 3.2 and 4.2; the work is to make one date reach them on every leg and to let import write the dates.

## Runtime State Inventory

| Category | Items found | Action required |
|----------|-------------|-----------------|
| Stored data | `documents.effective_dates_origin` holds `extracted`, `admin` or null; no row can hold `import` today (check constraint, 0801:96-98). Dates on the legal pre-launch site are whatever the rule extraction stored; the manifest dates are only in the private tenant file `validity-fields.csv` (699 rows) | Migration widens the constraint (code path). Putting import dates on already-ingested versions is a data step: see open question 2 |
| Live service config | The sidecar reads `JobSettingsSnapshot` with `extra="forbid"` (`queue.py:65-70`) | When the import switch is turned on, the sidecar image with the new contract is deployed first. Off writes no new field |
| OS-registered state | None: B adds no scheduler entry, cron or unit. Verified by the design (no new job kind) | none |
| Secrets and env vars | New variable names only (`RAG_AS_OF_FILTER`, the import switch, possibly the proposal switch); no secret | config sync set, all locations |
| Build artifacts | `src/lib/rag-eval/contracts.generated.ts`, `rag-sidecar/schemas/`, `tests/fixtures/contracts/samples.json` are generated from Pydantic; `src/lib/rag/config-gate/rag-affecting.generated.json` lists RAG-affecting variables | regenerate with `npm run gen:schemas` and the config-gate generator; `NEXT_PUBLIC_` is not involved, so no rebuild rule |

## Common Pitfalls

### Pitfall 1: the newest search bodies are in 1026
**What goes wrong:** a plan builds on 0936 or 0938 and drops the live-profile test of 1026.
**Why:** `AGENTS.md` and the brief name 0936 and 0938. 1026 redefines both functions after them.
**How to avoid:** B redefines neither. Any plan that does must start from 1026 and keep the marker `/* live-profile-filter */`. Worth one line in the phase's documentation plan.

### Pitfall 2: today's date fights `as_of`
**What goes wrong:** with `RAG_EFFECTIVE_DATES=true`, `p_effective_on` is today and removes every past version that has an end date.
**How to avoid:** one function decides the date for all three call sites; a database test with both switches on asserts that a superseded dated version is returned for a past `D`.

### Pitfall 3: legs that never get the scope
**What goes wrong:** a binding leg or a translation leg returns a chunk of the current version for a past `D`.
**How to avoid:** the per-leg database test lists every leg by name and fails on a leg it does not know; the fused candidates go through the as-of check.

### Pitfall 4: the source recheck drops history
**What goes wrong:** with `RAG_SOURCE_RECHECK=true`, superseded candidates disappear and are counted as stale index drops (they also feed the `stale_index_drop_rate` monitor rule).
**How to avoid:** under an effective `as_of` the as-of check runs in place of `rag_source_recheck`; a test turns the recheck on.

### Pitfall 5: a whole-version date write near the 60 s limit
**What goes wrong:** the setter updates every chunk of the version. On pages written before migration 1033 the update is not in place and every row with a vector is inserted into the HNSW index again, about 15 ms a row on the legal project. `[CITED: supabase/migrations/1033_publish_hot_flip.sql:8-9]` A 3,284-chunk version is then about 49 s.
**How to avoid:** at ingestion the dates are written before any chunk exists, so nothing is updated. Only a later write on existing versions is exposed; its checkpoint estimate must say so, and a redefined setter must keep `SET statement_timeout = '60s'` (`tests/rag-db/large-version-writer-timeout.test.mts`).

### Pitfall 6: an index on the chunk dates
**What goes wrong:** any index on `document_chunks` that names `effective_from` or `effective_to` makes the date write a non-HOT update for every chunk, which re-inserts each one into every index, HNSW included. An index that names `is_current` or `status` stops 1033 with 55000.
**How to avoid:** no index. The range reads the dates on `documents`.

### Pitfall 7: a resumed or progressive run forgets the import values
**What goes wrong:** the progressive final begin starts a second version row; a queued run is rebuilt from its record. If the values are not in the snapshot or the record, the second row has no dates and the `extract` stage extracts.
**How to avoid:** apply at both begin points; carry the field in `QueuedInputRecord` and the snapshot; test with `RAG_PARSE_PROGRESSIVE=true` and with `RAG_INGEST_ASYNC=on`.

### Pitfall 8: a later version of the same file loses the dates
**What goes wrong:** an admin type change or a re-parse starts a new version row of unchanged bytes. Nothing copies effective dates to a new version today (no code under `src/lib/rag/ingest/rebuild/` or `change-doc-type.ts` reads them). `[VERIFIED: grep for effective_from under src, this session]` The new row is undated; the old row becomes superseded and its period now ends at the new row's creation date.
**How to avoid:** the plan decides and tests one rule: when a new version of the same lineage has the same file hash as the version it replaces and that version's origin is `import`, copy the dates and the label. `[ASSUMED]` that the file hash is available at begin for these runs; the planner checks `change-doc-type.ts`.

### Pitfall 9: versions in the wrong order
**What goes wrong:** the last version published is the current one. Importing a newer version before an older one makes the older one current.
**How to avoid:** one manifest per version rank, oldest first (a repeated `source_key` in one manifest is refused anyway). Say it in the hand-off note and in the fixture's ingest mode.

### Pitfall 10: the sidecar rejects the new snapshot field
**What goes wrong:** a job with the field fails in an older sidecar (`extra="forbid"`).
**How to avoid:** deploy the sidecar first; the field is never written while the switch is off; keep the two JSON copies and the schema parity job green.

### Pitfall 11: the main baselines move
**What goes wrong:** new fixture documents act as distractors, or new items change the committed baselines, and the off-identity proof is no longer against the pre-phase files.
**How to avoid:** an isolated fixture tenant and tagged items, with their own run configs; the all-off run still compares the untouched baselines.

### Pitfall 12: an `as_of` that silently does nothing
**What goes wrong:** the switch is on but `RAG_VERSION_SCOPE` or `RAG_LEXICAL_SEARCH` is off; the key is refused or ignored and the caller thinks the answer is point-in-time.
**How to avoid:** one `[RAG Config]` warning at load, the key unrecognised while not effective, and a trace code when a channel rule ignores it.

## Code Examples

### The period rule as the SQL writes it (existing)

```sql
-- Source: supabase/migrations/0856_hybrid_search_42.sql:64-87 (rag_version_period_ok)
AND (p_to IS NULL OR COALESCE((dj.j ->> 'effective_from')::date, (d.created_at AT TIME ZONE 'UTC')::date) <= p_to)
AND (
  p_from IS NULL
  OR (dj.j ->> 'effective_to' IS NOT NULL AND (dj.j ->> 'effective_to')::date >= p_from)
  OR (dj.j ->> 'effective_to' IS NULL AND NOT EXISTS (
    SELECT 1 FROM public.documents s CROSS JOIN LATERAL (SELECT pg_catalog.to_jsonb(s) AS j) sj
    WHERE s.id = d.superseded_by AND s.tenant_key = p_tenant_key
      AND COALESCE((sj.j ->> 'effective_from')::date, (s.created_at AT TIME ZONE 'UTC')::date) <= p_from
  ))
)
```

### The source recheck the as-of check mirrors (existing)

```sql
-- Source: supabase/migrations/1023_source_recheck_access_groups.sql:58-70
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
The proposed check replaces the two currency lines by "current, or `rag_version_history_ok(c.document_id, p_tenant_key)` and not provisional" and adds `rag_version_period_ok(c.document_id, p_tenant_key, p_as_of, p_as_of)`; guards, limit of 500 ids and grants as in 1023. The function name and argument names are proposals.

### The setter's two lines that change (existing text)

```sql
-- Source: supabase/migrations/0807_effective_dates.sql:89-91 and 102
IF p_origin IS DISTINCT FROM 'extracted' THEN
  RAISE EXCEPTION 'invalid_origin';
END IF;
...
IF p_actor IS NULL AND doc.effective_dates_origin = 'admin' THEN
```
The new body accepts `'import'` on the service path (no actor), stores no confidence for it, and keeps an `'extracted'` write or proposal out when the stored origin is `'admin'` or `'import'`; an admin write still replaces an import. Everything else in the body stays, and the definition carries `SET statement_timeout = '60s'`.

## State of the Art

| Old approach | Current approach | When changed | Impact |
|--------------|------------------|--------------|--------|
| `p_effective_on` (today only) as the only time filter | version scope with a date range on every main leg | Phase 4.2, migration 0856 | `as_of` is one more caller of the same predicate |
| partial indexes naming `is_current` and `status` | none may name them; `fillfactor = 50` | migration 1033 | whole-version writes are in place only without such an index |
| newest search bodies in 0936 and 0938 | newest in 1026 | migration 1026 | later redefinitions build on 1026 |

## Seams with C and with the shared plans

- **C's exact reference leg and `as_of` (CAP-08: "the current version, or the `as_of` version").** If C's new SQL function takes `p_version_scope` and uses `rag_version_history_ok` and `rag_version_period_ok` as `rag_exact_id_documents` does, and the search stage passes `...versionScopeArg` to it as it does for the exact-id leg (`search.ts:1150`), then `as_of` reaches it with no change in either capability. Nothing in C needs to wait for B.
- **Reference expansion (CAP-09).** Appended chunks should pass the same check as retrieved ones; under an effective `as_of` that is the as-of check function.
- **Hot files.** `src/lib/rag/v2/stages/search.ts`, `src/lib/rag/query/run-layer.ts`, the config sync set (18 files, list below), the generated contract files and `tests/rag-db/access-catalog-sentinel.test.mts` are edited by both capabilities. Plans that touch the same one must not share a wave. One phase-wide switches plan and one contracts plan per capability, in sequence, is the cheapest order.
- **Config sync set for one switch** (files that name `RAG_EMBED_VERSION_SCOPE` today): `src/lib/env.ts`, `src/lib/rag/deps.ts`, `src/lib/rag/config.ts`, `src/lib/rag/types.ts`, `src/lib/rag/query/filters.ts`, `src/lib/rag/config-gate/rag-affecting.generated.json`, `config/rag/settings-classification.json`, `scripts/config-server.js`, `scripts/rag/env-manifest.json`, `scripts/init-env.js`, `scripts/config-ui/index.html`, `scripts/config-ui/rag-panels/retrieval-tuning-switches.js`, `eval/config/rag-eval-env.json`, `tests/ui/config-phase42-switches.test.ts`, `tests/rag/config.test.ts`, `tests/eval-env-pin.test.ts`, `README_RAG_PIPELINE.md`, `AGENTS.md`. `[VERIFIED: grep, this session]`
- **Classification of the import switch.** `RAG_EFFECTIVE_DATES`, `RAG_EFFECTIVE_DATE_LLM_EXTRACT` and `RAG_DOC_ATTRIBUTES` are classified `"side": "query"`. `[VERIFIED: config/rag/settings-classification.json, entries 42, 43, 33]` The import switch follows them: dates are a filter column and never enter the ingestion fingerprint ("setting them never re-embeds, never touches ingest_fingerprint", `0807:2-3`).
- **The shared fixture.** CAP-10 asks for one synthetic fixture with nested numbered units, three versions of one document and cross-references. The three versions are B's need, the references C's. One plan should own the corpus directory and the harness change (`effective_to` in `fixture-meta`); each capability adds its items.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| A1 | The cache files `cache-arm0-hist.npz` and `cache-arm0-q.npz` are in the bucket under `legal-eval/10-07/` | 8 | The reading needs a paid call of about USD 0.03 (automatic under D-21) and a price line first |
| A2 | The document map of the export holds the manifest validity dates for all 699 versions | 8 | Items without dates fall under the creation-date rule and are excluded for past dates; the reading names this outcome |
| A3 | A run started by a type change or a re-parse knows the file hash of the version it replaces at begin | Pitfall 8 | The carry-forward rule needs another key, or becomes a stated limit |
| A4 | `check-rag-boundary.mjs` allows the query layer to import `findDateSpans` from `src/lib/rag/ingest/extractors/dates.ts` | 6 | The helper moves to a shared module; small |
| A5 | The legal site does not run `RAG_SOURCE_RECHECK=true` | 3 | If it does, history requests there lose superseded hits today; the as-of check fixes it for `as_of` only |
| A6 | A redefinition of the two dynamic search functions would need no 0410 edit | 4 | Only matters on the path that is not recommended |
| A7 | Roughly 15 minutes of database time is an upper bound for writing dates on the 699 existing versions of the legal site (41,878 current chunks at about 15 ms a row when not in place; superseded chunks have no vector) | Checkpoints | The checkpoint estimate is wrong; it is recomputed from a dry-run count before the owner starts it |

## Open Questions

1. **What is the period of a version without dates?**
   - Known: the existing rule starts it on its creation date. With dates imported for every version the question never arises.
   - Unclear: for a tenant with a mix of dated and undated documents, an `as_of` in the past hides every undated document stored later. The other reading ("undated means always valid") cannot be expressed by the existing range and would need the expensive path of section 4.
   - Recommendation: keep the existing rule, state it in the documentation and pin it in the fixture; record it as a decision the owner may overturn before the build of plan B-7.

2. **How does a tenant put validity on versions that are already ingested?**
   - Known: CAP-04 names manifest rows and upload requests. A manifest run skips existing source keys; the admin route sets one document at a time with origin `admin`. The legal site has 699 versions ingested without import dates; Phase 10's arm needs them dated.
   - Unclear: whether Phase 9 delivers a report-first command for it (the pattern of `npm run rag:attributes -- --import`), or Phase 10 re-ingests into a fresh tenant.
   - Recommendation: plan the command as an optional plan (B-12). It reuses the same setter and validation, and without it B cannot be tried on a site that already holds its corpus. Its live run is an owner checkpoint.

3. **Spelling of the body key.** CAP-05 writes `retrievalFilters.as_of`. The body schema is camelCase and the contract snake_case (`dateRange` and `date_range`). Recommendation: `asOf` in the HTTP body, `as_of` in the contract, golden items and run configs, and say so in the documentation. If the requirement text is to be taken literally, the body takes `as_of`; one line either way.

4. **Does the proposal from the question get its own switch?** D-28 says a request without `as_of` retrieves as today with the switches on; CAP-05 says date normalisation "may" propose. Recommendation: its own switch, default off (name at the planner's discretion), effective only with `RAG_AS_OF_FILTER`, `RAG_QUERY_LAYER` and `RAG_QUERY_DATE_NORMALIZE`. It adds one variable to the config sync set.

5. **Who may send validity on an upload?** Effective dates are admin-only today (0937 calls them "admin-only effective dates"; the only route is an admin route). Recommendation: on the upload routes the three fields are honoured only for an admin of the tenant (the test the admin dates route uses); from another uploader the request is refused with a reason. The backfill command is run by an operator. If the owner wants every uploader to set them, held uploads (`RAG_UPLOAD_APPROVAL`) are the control.

6. **`as_of` together with `versions`.** Recommendation: refuse the combination with a 400. The alternative (one wins) hides a caller mistake.

7. **A third origin text in the Config UI panel.** The Versions and dates panel shows the origin. A text for `import` in three languages is a display string, not a management panel; D-30 allows switch controls only. Recommendation: include the three strings in the switches plan and note it for the UI gate, or the panel shows a blank origin.

8. **The defect outside B.** `versions` with `RAG_SOURCE_RECHECK=true` drops superseded hits today (section 3). Not B's to change with `as_of` off. Recommendation: a note to the orchestrator for a `/gsd-debug` item.

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | every TypeScript test | yes | v22.23.5 | none needed |
| `node_modules` | vitest, tsx, PGlite | **no** in this planning container | none | the executor runs `npm ci` (`.npmrc` has `legacy-peer-deps=true`) |
| Python | sidecar contracts, eval | yes | 3.13.18 | none needed |
| `uv` | `npm run gen:schemas`, `rag_eval` | yes | 0.11.32 | none needed |
| PGlite (in-process Postgres with pgvector) | `tests/rag-db/*.test.mts` | from `node_modules` | `0.5.17` pinned | none needed; no Postgres server is used by the tests |
| Private bucket of the legal pre-launch project | the real-data reading | not reachable from a planning run (D-24); the reading plan's executor needs the Phase 10 access route | n/a | none: without access the reading waits |
| Hosted database | live verification only | owner checkpoint (D-32) | n/a | none |

**Missing with no fallback:** bucket access for the reading plan (an executor precondition, same as plan 10-07).
**Missing with fallback:** `node_modules` (install).

## Validation Architecture

### Test framework

| Property | Value |
|----------|-------|
| Frameworks | `vitest` 5.1.1 for `tests/**/*.test.ts`; `node:test` through `tsx` on PGlite for `tests/rag-db/*.test.mts` and `tests/rag-e2e/*.test.mts`; `pytest` in `rag-sidecar/` and `eval/` |
| Config | `vitest` config at the repository root; database tests need none |
| Quick run | `npx vitest run tests/rag/query tests/rag/v2/search-version-scope.test.ts` and `node --import tsx --test tests/rag-db/<file>.test.mts` |
| Full suite | `bash scripts/ci/local-pr-smoke.sh` (jobs `ts-vitest`, `ts-rag-db`, `schema-parity`, `eval-smoke`, `ts-tsc`, ...) `[VERIFIED: scripts/ci/local-pr-smoke.sh:35, 49, 71]` |

### Requirements to tests

| Req | Behaviour | Type | Command | File exists? |
|-----|-----------|------|---------|--------------|
| CAP-04 | Constraint accepts `import`; setter stores it; `extracted` write and proposal are kept out by `import` and `admin`; admin replaces import; timeout setting present | database | `node --import tsx --test tests/rag-db/effective-dates-import.test.mts` | no, new (extends `effective-dates.test.mts`, `large-version-writer-timeout.test.mts`) |
| CAP-04 | Manifest row: off refused `manifest_schema`; on validated (dates, order, label length, control characters), bad row refused with a typed reason | unit | `npx vitest run tests/rag/ingest/import-validity.test.ts` | no, new |
| CAP-04 | Ingest run with validity: document and chunks carry the dates, origin `import`, label stored; zero calls of the rule and model extraction; inline, queued and progressive | end to end on PGlite | `node --import tsx --test tests/rag-e2e/import-validity.test.mts` | no, new |
| CAP-04 | Upload routes: off ignores the fields; on validates; non-admin refused; legacy pipeline refused | route | `npx vitest run tests/rag/routes/upload-validity.test.ts` | no, new |
| CAP-04 | Contract parity | generated | `npm run gen:schemas && git diff --exit-code -- rag-sidecar/schemas src/lib/rag-eval/contracts.generated.ts tests/fixtures/contracts/samples.json` | exists as a job |
| CAP-05 | Parse: key unknown while off; date rules; refused with `versions`; effective rules for chat, embed, voice | unit | `npx vitest run tests/rag/query/filters-as-of.test.ts` | no, new |
| CAP-05 | Every leg returns only the valid version, both deployment modes, `ts_rank_cd` and BM25, with `RAG_EFFECTIVE_DATES` on and off, two tenants, access groups | database | `node --import tsx --test tests/rag-db/as-of-legs.test.mts` | no, new (pattern: `version-scope.test.mts`, `access-canary-matrix.test.mts`) |
| CAP-05 | Search stage: scope to binding legs only under `as_of`; translation date; the check replaces the recheck; trace codes; cache bypass; backend route degraded | unit | `npx vitest run tests/rag/v2/search-as-of.test.ts` | no, new (pattern: `search-version-scope.test.ts`) |
| CAP-05 | Embedded chat: honoured only with both version switches; tenant from the widget | database | extend `tests/rag-db/embed-version-scope.test.mts` | exists |
| CAP-05 | Proposal: one explicit date proposes; caller's filter wins; fallback when empty; nothing with the layer off or for voice | unit | `npx vitest run tests/rag/query/as-of-proposal.test.ts` | no, new |
| CAP-10 | All switches off: chat, embed, voice, eval and ingestion as today; hash unchanged; no row with origin `import` | end to end | `node --import tsx --test tests/rag-e2e/defaults-equal-phase9.test.mts` | no, new, shared with C (pattern: `defaults-equal-phase54.test.mts` and its reference JSON) |
| CAP-10 | Fixture gates | eval | `uv run --directory eval python -m rag_eval.phase_compare --spec eval/config/phase9-comparison.json --out eval/reports/phase-09` | no, new, shared with C |
| all | Switch mirrored everywhere | scripts | `node scripts/check-config.mjs`, `node scripts/ci/check-settings-classification.mjs`, `node scripts/ci/check-rag-boundary.mjs`, `node scripts/ci/check-language-literals.mjs` | exist |
| all | Types | compiler | `npx next typegen && npx tsc --noEmit -p tsconfig.json` | exists |

### Sampling rate

- **Per task commit:** the one or two test files of the task.
- **Per wave merge:** `ts-vitest`, `ts-rag-db`, `schema-parity`, `ts-tsc` of `scripts/ci/local-pr-smoke.sh`.
- **Phase gate:** the full local smoke, both fixture modes of the phase comparison, the defaults-equal test.

### Wave 0 gaps

- [ ] `tests/rag-db/as-of-legs.test.mts`: the per-leg purity test; needs a seed helper for three dated versions of one lineage (extends the seeds of `version-scope.test.mts`).
- [ ] `tests/rag-e2e/defaults-equal-phase9.test.mts` and its reference file: shared with C.
- [ ] Fixture corpus directory, `effective_to` in `fixture-meta` (`eval/harness/corpus.mts`), run configs and `eval/config/phase9-comparison.json`: shared with C.
- [ ] No framework install: everything is in `package.json` and the two `pyproject.toml` files.

## Security Domain (ASVS level 1, `security_enforcement` on)

### Applicable ASVS categories

| ASVS category | Applies | Standard control |
|---------------|---------|------------------|
| V2 Authentication | no change | Supabase session; internal routes by shared secret |
| V3 Session management | no | unchanged |
| V4 Access control | yes | tenant from `TenantScope`, checked in SQL by `rag_assert_tenant_key`; access groups as `p_access_keys`, `p_access_all` on the new check; embed rule in `effectiveVersionScope`; admin-only validity on uploads |
| V5 Input validation | yes | `zod/v3` strict schemas; Pydantic contract; check constraints (`documents_effective_dates_order`, `documents_version_label_check`, the widened origin check); SQL regexp `'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'` |
| V6 Cryptography | no | none |
| V7 Errors and logging | yes | typed reasons only; logs carry ids, counts and codes; a date is not personal data, a label is tenant text and is never logged |

### Threat patterns

| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| An anonymous embed visitor sends `as_of` to read superseded text | Information disclosure | Honoured only with `RAG_AS_OF_FILTER`, `RAG_VERSION_SCOPE` and `RAG_EMBED_VERSION_SCOPE` all effective; otherwise ignored with a trace code. With them on this is the documented behaviour of `RAG_EMBED_VERSION_SCOPE`: visitors of that widget can see superseded text of that tenant, `status = ready` only. `as_of` opens nothing that `versions: 'all'` does not already open |
| `as_of` in a body used to step outside a restriction | Elevation of privilege | The field only removes versions. Tenant, access groups, quarantine, pending review and deleted exclusions stay in the same SQL filter for current and superseded rows (`0936:275-276, 315-321, 403-409`). The new check repeats tenant and groups |
| An older version keeps the label it had | Information disclosure | Existing design: an upload's label lands on the new version only; admin and connector relabels cover every version of the lineage (`0927:2-6`). Under `as_of` a caller sees a superseded version by that version's own label. Stated, not changed |
| Import-supplied label as a prompt-injection channel | Tampering | Same rule as the admin label: at most 40 characters, no control characters (constraint and `normalizeVersionLabel`); rendered through `escapeAttr` and `escapeTags` in tagged context. Without `RAG_CONTEXT_TAGGING` the 40 characters enter the context as text, as an admin label does today. Optional hardening for the planner: run the label through the shared injection matcher (`scanText`) when `RAG_INJECTION_SCAN` is on |
| Import-supplied dates as an injection channel | Tampering | Dates are parsed to `date`; a non-date never reaches a prompt |
| A non-admin uploader hides or relabels content with validity fields | Tampering | Admin-only on upload routes (open question 5); refused with a reason otherwise |
| A caller forges the proposal | Spoofing | The proposal is computed server side from the question text and can only narrow; the caller's explicit filter wins |
| Malformed date reaches SQL | Denial of service (error path) | Validated before the call; SQL raises 22023, which the pipeline reports as a backend error, never as "information not available" |
| A date write on a very large version times out | Denial of service | `SET statement_timeout = '60s'` on the setter; dates are written before chunks at ingestion |
| Cross-tenant read through the new function | Information disclosure | service_role only, `SET search_path = ''`, tenant asserted first, both tenant columns compared; two-tenant test in both deployment modes; classified in the catalog sentinel |
| `documents.version_label` writable by a client role | Tampering | Existing gap (no guard trigger names it); outside B, reported here for the security pass |

## Proposed wording for 09-GATES.md (capability B)

The rule numbers are placeholders for the synthesis pass.

### GB-1. Off identity (gating)

With `RAG_AS_OF_FILTER` and the import-validity switch off (and the proposal switch, if the phase adds one):

1. Both fixture modes equal the committed baselines, paired differences zero, on the phase's all-off run.
2. A request body that carries the `as_of` key gets the same unrecognised-key answer as before the phase. A manifest row that carries `effective_from`, `effective_to` or `version_label` is refused with `manifest_schema`. An upload that carries form fields of those names is handled as an upload without them.
3. After an all-off ingest of the fixture, no row of `documents` has `effective_dates_origin = 'import'`, and the phase added no column.
4. The retrieval configuration hash of an all-off request equals the hash before the phase; it gains the key for the as-of switch only while that switch is effective.
5. The defaults-equal test passes for chat, embed, voice, eval and ingestion.

### GB-2. Import validity (gating, fixture)

With the import-validity switch on, for each fixture version ingested with validity: the document row holds the given dates and label with origin `import`; every chunk of the version holds the same dates; the count of calls to the rule extraction and to the model extraction for that document is 0; a later extraction call on that row changes nothing. A row with a bad date, `effective_from` later than `effective_to`, a label over 40 characters or with a control character is refused with a typed reason and nothing is written for it. The same holds inline, queued and progressive, in both deployment modes.

### GB-3. Leg purity (gating, fixture; absolute zero)

Registered period rule: a version is valid from its `effective_from`, or from its creation date (UTC) when it has none, to its `effective_to` inclusive, or to the day before its successor's start when it has none, or without end.

On the synthetic three-version fixture, with the as-of filter effective, on pgvector, for every as-of fixture request and for every leg and list the search stage runs (dense, lexical under `ts_rank_cd`, lexical under BM25, `term:0`, `attr:0`, the domain binding legs, the translation legs, exact id, `table:0`): the number of returned candidates whose document version is not valid on the asked date by the registered rule is 0. The number of such candidates among those handed to rerank is 0. A leg the test does not know fails the test. The test runs with `RAG_EFFECTIVE_DATES` on and off, with `RAG_SOURCE_RECHECK` on and off, in both deployment modes, with a second tenant and with a restricted access group present.

### GB-4. Point-in-time items (gating, fixture)

Every point-in-time fixture item (a question with `as_of` inside the first, the second and the third period, on the last day of a period and on the first day of the next, in each fixture language) has its gold evidence, which is a quote that occurs only in the asked version, at rank 10 or better in both fixture modes: Recall@10 of the slice is 1.0 and `version@1` of the slice is 1.0. An item whose `as_of` lies before the first period gets retrieval status `empty` and, in strict mode with web search off, the unchanged "information not available" text. A request to the same fixture without `as_of` returns what the all-off run returns for it.

### GB-5. No other slice drops (gating, fixture)

With the switches of B on, no other slice of either fixture mode drops beyond the noise band (the `gate` check with the no-slice-drop rule of the phase comparison).

### GB-6. Channel and backend rules (gating, tests)

1. A request with an effective `as_of` is neither checked against nor stored in the semantic cache; the bypass reason is `version_scope`.
2. With Weaviate or Qdrant selected, a request with an effective `as_of` is served by pgvector, the search stage is `degraded` and its detail holds `backend_field_unsupported`.
3. Embedded chat honours `as_of` only while `RAG_VERSION_SCOPE` and `RAG_EMBED_VERSION_SCOPE` are both effective; otherwise it reads current versions and the trace holds the ignored code. Voice never honours it.
4. A superseded version reached under `as_of` adds `superseded_dense_unavailable` to the trace.

### RB-1. The `version@1` reading on real data (report only, D-15)

**Registered before the run.** Nothing in this reading gates a plan, a merge or a default.

- **Items:** the 26 `point_in_time` items of golden v1 DEV (dev file sha256 `88139ac6570ac357ea8e1dc8b95462d5ae52a5ed0767dbe6a48cfdc968ff53f8`). The asked date is the item's `version_date` tag. The asked version and the gold chunks are resolved exactly as in plan 10-07 (`common.py`, `Corpus.resolve`), unchanged.
- **Corpus:** the export of plan 10-07 (62,797 chunks; `eval-artifacts/legal-eval/10-07/`), read only, computed in memory.
- **Candidate set:** for each item, the chunks of the document versions that are valid on the asked date by the registered period rule of GB-3, applied to the validity dates of the document map (the dates an import under CAP-04 would carry). The number of the 699 versions without an `effective_from` is reported.
- **Rows:**
  - R1, lexical only: BM25 as in plan 10-07 arm 1 (same tokeniser, k1 1.2, b 0.75, statistics over all exported chunks), ranked over the candidate set.
  - R2, dense: cosine over the stored arm-0 vectors and the cached arm-0 vectors of superseded chunks, ranked over the candidate set.
  - R3, fusion as a site serves it under D-58: RRF (k 60, top 100 of each list) of R1 with the dense ranking over the current chunks of the candidate set only.
  - R4, fusion with vectors for superseded versions: RRF (k 60, top 100) of R1 with R2.
- **Metrics:** `version@1`, Recall@10, unit@10 and MRR as defined in plan 10-07, per row. Paired differences R4 minus R3 on Recall@10, unit@10 and MRR with a 95% interval from 10,000 bootstrap resamples, seed 20261128.
- **Counts reported beside them:** A, the number of items whose asked version is in the candidate set; the number of items whose candidate set holds more than one version of the gold lineage; the number of items whose asked version is superseded.
- **Registered values to compare with** (same items, unrestricted candidate set): `version@1` arm 0 0.115, BM25 0.462, RRF of BM25 with arm 0 0.308; Recall@10 arm 0 0.673, BM25 0.712.
- **Expectation, written in advance:** with the restriction at most one version of a lineage is left, so `version@1` of each row equals the share of items whose asked version is in the candidate set and whose unit is in that row's top 100. It is expected to be at least 0.80 (21 of 26) for R1 and R2. Recall@10 of R1 is expected to be no lower than 0.712 for the items counted in A. R4 minus R3 is expected to be positive on Recall@10 and MRR with an interval that includes zero at 26 items.
- **Outcome names:**
  - `as_of: effective`: `version@1` of R1 is at least 0.80. The date restriction does what CAP-05 says on real data; B is built as planned.
  - `as_of: limited by dates`: A is below 21. The stored validity dates do not place the asked version on the asked date for six or more items. The causes are counted (no dates; overlapping periods; date outside every period; the 10-07 fallback chose the version). B's mechanism is not judged by this slice; the import data or the items need work before a site arm, and the hand-off note says so.
  - `as_of: limited by retrieval`: A is at least 21 and `version@1` of R1 is below 0.80. The valid version is a candidate but the lexical leg does not find the unit in its top 100. B is still built; this is evidence for CAP-12.
  - `history vectors: shown better`, `history vectors: no difference shown`, `history vectors: shown worse`: by the 95% interval of R4 minus R3 on Recall@10 (MRR reported beside it). This line is the measured evidence CAP-12 asks for. The decision stays the owner's.
- **Weight:** 26 items, below the floor of 30; machine-read with no human review; the type had a high machine error rate (rule G3-5). Every number is recorded with its interval and this sentence.
- **Cost:** no paid call when the cached vectors of plan 10-07 are in the bucket. If they are not: one embedding call set of at most 1,257,369 tokens of `openai/text-embedding-3-small`, USD 0.0251 at the price line of `prices-10-07.md`, upper bound USD 0.03, with an estimate line before and an actual-cost line after (D-21).
- **Record:** `eval/reports/phase-09-live/`, counts and metrics only; no question, quote or corpus text.

A second, optional line for the proposal plan (same items, free): P, the number of the 26 items whose question holds exactly one explicit date that `findDateSpans` reads as the item's `version_date`; and F, the number of the other 267 DEV items whose question holds exactly one explicit full date. Named `proposal agreement P of 26` and `false proposals F of 267`. It informs open question 4 and gates nothing.

## Recommended plans for capability B

Plan numbers are placeholders (`B-n`); the synthesis assigns `09-NN`. Migrations are named by role; the executor's scan decides the number (D-23), starting at 1035.

| Plan | Wave | Depends on | Requirements | What it delivers | Main files (hot ones marked) | Autonomous |
|------|------|-----------|--------------|------------------|------------------------------|-----------|
| B-1 Switches of B | 1 | none (after or with C's switches plan: same files) | CAP-04, CAP-05, CAP-10 | `RAG_AS_OF_FILTER` (needs an effective `RAG_VERSION_SCOPE`), the import-validity switch, the proposal switch if adopted; one `[RAG Config]` warning for an unmet need; hash key only while effective; Config UI switch controls and the third origin text | config sync set **(hot)**: `src/lib/env.ts`, `src/lib/rag/deps.ts`, `src/lib/rag/config.ts`, `src/lib/rag/ingest/config.ts`, `src/lib/rag/v2/tuning-params.ts`, `src/lib/rag/v2/config-hash.ts`, `scripts/init-env.js`, `scripts/config-server.js`, `scripts/config-ui/*`, `scripts/rag/env-manifest.json`, `config/rag/settings-classification.json`, `eval/config/rag-eval-env.json`, their tests | yes |
| B-2 Contracts of B | 1 | none (not in a wave with another plan that regenerates contracts) | CAP-04, CAP-05 | `BackfillManifestEntry` gains the three fields and an order rule; `JobSettingsSnapshot` gains the validity field (default omitted); `RetrievalFilters` gains `as_of`; regenerated Zod, schemas, samples | `rag-sidecar/src/rag_sidecar/contracts/parse_eval.py`, `queue.py`, `retrieval.py`, `samples.py`; generated files **(hot)** | yes |
| B-3 Migration: import origin | 1 | none | CAP-04 | Migration "import origin for effective dates": the origin check accepts `import`; `rag_set_document_effective_dates` and `rag_propose_document_effective_dates` rebuilt on their 0807 bodies (service path accepts `import`; `extracted` kept out by `admin` and `import`; timeout kept). Re-run rule: after re-running 0807, re-run this file. Database tests in both modes | `supabase/migrations/<n>_...sql`, `tests/rag-db/effective-dates-import.test.mts` | yes |
| B-4 Import validity through ingestion | 2 | B-1, B-2, B-3 | CAP-04 | Validation module; `IngestInput` field; apply at the version begin (inline and progressive); queued record and job snapshot; `extract` skip; backfill parse (off: `manifest_schema`), per-row snapshot, dry-run counts (rows with validity, overlapping periods); ingestion trace field | `src/lib/rag/ingest/versions/`, `stages/dedup.ts`, `stages/extract.ts`, `callbacks/advance.ts`, `queued-context.ts`, `enqueue.ts`, `types.ts`, `routing/settings-snapshot.ts`, `wire-defaults.ts`, `backfill/sources.ts`, `backfill/run.ts` | yes |
| B-5 Upload routes | 3 | B-4 | CAP-04 | The three form fields on `/api/upload` and `/api/process-document`: off not read; on validated; admin of the tenant only; refused on the legacy pipeline | `src/app/api/upload/route.ts`, `src/app/api/process-document/route.ts` (large files) | yes |
| B-6 The `as_of` request | 2 | B-1, B-2 | CAP-05 | Body key known only while effective; date rules; refused with `versions`; the effective-scope helper; `effectiveOn` becomes `D`; eval run mapping; cache facts; chat route condition | `src/lib/rag/query/filters.ts`, `src/lib/rag/backend/types.ts`, `src/lib/rag/types.ts`, the three routes that parse filters, `src/lib/rag/v2/pipeline.ts`, `src/lib/rag/v2/stages/query.ts` | yes |
| B-7 `as_of` on every leg | 3 | B-6 (not in a wave with C's search-stage plan) | CAP-05, CAP-10 | Migration "as-of check for candidate chunks" (one new function, redefines nothing, no re-run rule; classified in the catalog sentinel); scope to the binding legs; date on the translation legs; the check in place of the recheck; trace codes; the per-leg purity test; backend-route and embed tests | `src/lib/rag/v2/stages/search.ts` **(hot)**, `src/lib/rag/retrieval/` (new client beside `source-recheck.ts`), `supabase/migrations/<n>_...sql`, `tests/rag-db/as-of-legs.test.mts`, `tests/rag-db/access-catalog-sentinel.test.mts` **(hot)**, `tests/rag-db/embed-version-scope.test.mts` | yes |
| B-8 Proposal from the question | 4 | B-7 | CAP-05 | One explicit date proposes `as_of`; caller's filter wins; retry without it when the restricted search is empty; trace; nothing for voice or with the layer off | `src/lib/rag/query/run-layer.ts` **(hot)**, `src/lib/rag/query/plan.ts`, `src/lib/rag/v2/stages/search.ts` **(hot)** | yes |
| B-9 Fixture, items, comparison, off proof (B's share) | 4 | B-4, B-7 (B-8 for its items); the shared fixture plan | CAP-10 | `effective_to` in `fixture-meta`; three dated versions of one document plus an undated lineage and boundary cases, in an isolated fixture tenant; point-in-time items with `as_of`; run configs; the phase comparison spec entries; the defaults-equal test entries | `eval/harness/corpus.mts`, a new fixture corpus directory, `eval/fixtures/golden.jsonl` or a tagged set, `eval/config/runs/*`, `eval/config/phase9-comparison.json` **(shared with C)**, `tests/rag-e2e/defaults-equal-phase9.test.mts` **(shared with C)** | yes |
| B-10 Real-data reading RB-1 | 1 (needs only `09-GATES.md` pushed) | none | CAP-05 (evidence), D-13 | The reading, computed in memory from the export; free reads after the target check; the fallback paid step under USD 0.03 with its two lines; record under `eval/reports/phase-09-live/` | scratch scripts (kept on `ops/orchestrator-briefs`, no text), `eval/reports/phase-09-live/` | yes (needs the bucket access route of Phase 10) |
| B-11 Documentation and hand-off for B | last | all of B | CAP-04, CAP-05 | `AGENTS.md` section 6 and `README_RAG_PIPELINE.md`: switches, the period rule and its limits, the re-run rule of the import-origin migration, "deploy the sidecar first", the newest-body correction (1026); the hand-off note for Phase 10 (switch names, manifest fields, one manifest per version rank, oldest first) | `AGENTS.md`, `README_RAG_PIPELINE.md` **(shared with C's documentation plan)**, the hand-off note | yes |
| B-12 (optional, open question 2) Validity for existing versions | 3 | B-3, B-4 | CAP-04 (extension) | A report-first command that sets import validity on versions already stored, keyed by source key and version; without `--apply` it stops after the report (exit 2) | a new CLI beside `src/lib/rag/ingest/attributes/`, `package.json` | yes for the code; its live run is a checkpoint |

**Migrations by role:** two. (1) "Import origin for effective dates": widens one check constraint and redefines two functions of 0807 with unchanged signatures (no 0410 edit; the setter keeps its 60 s timeout). (2) "As-of check for candidate chunks": one new SECURITY INVOKER function, service_role only; redefines nothing. No new table, column, index or purge hook. No change to `hybrid_search_chunks`, `rag_bm25_search_chunks` or any other search function.

**Owner checkpoints (D-21, D-32), after B's code has merged:**

| Checkpoint | What the owner starts | Estimate (upper bound) | Source |
|------------|----------------------|------------------------|--------|
| CP-B1 | Apply the two migrations to the legal pre-launch database after a backup note; then a catalog check of the grants and of the setter's `statement_timeout` | USD 0 paid. The constraint change validates `documents` (699 rows) under a short exclusive lock | row count from `baseline-eval.md:27` |
| CP-B2 | Deploy the sidecar image with the new contract, then set the import switch on the pre-launch site | USD 0 paid; one image build and deploy | pitfall 10 |
| CP-B3 | Put validity on the 699 stored versions (plan B-12's command with `--apply`, after its dry-run report), or decide on a fresh ingest instead | Command: USD 0 paid, about 15 minutes of database time as an upper bound; the largest version (3,284 chunks) takes about 49 s of a 60 s limit when its rows are not updated in place. Fresh ingest instead: about USD 0.23 of embeddings for 11,377,045 current tokens at USD 0.00000002 a token, plus the superseded versions' share at ingest | `1033_publish_hot_flip.sql:8-9`; `baseline-eval.md:25-28`; `prices-10-07.md:15`; assumption A7 |
| (none) | The reading B-10 | no checkpoint: free reads; the fallback paid step is under USD 3.00 and changes no site | D-21 |

## Sources

### Primary (HIGH confidence): files read in this session

- `supabase/migrations/0801_phase32_columns_checks.sql` (64-113), `0806_supersession.sql` (521-612), `0807_effective_dates.sql` (whole), `0812_chunk_language.sql` (chunk writer lines), `0855_document_versions.sql` (whole), `0856_hybrid_search_42.sql` (1-95), `0927_access_review_fixes.sql` (1-30), `0930_access_retrieval_functions.sql` (425-490), `0933_access_seam_legs.sql` (1-71 and the version lines), `0936_identifier_document_filter.sql` (1-145, 210-449 and the version lines of the other two functions), `0937_phase32_column_guard.sql` (1-20), `0941_documents_version_label.sql` (whole), `1023_source_recheck_access_groups.sql` (40-80), `1026_medical_lexical_latency.sql` (1-62, 728-837), `1031_large_version_writer_timeouts.sql` (1-60), `1033_publish_hot_flip.sql` (1-31), `0410_security_definer_rpc_grants.sql` (1-25 and the three entries)
- `src/lib/rag/query/filters.ts`, `subq-filters.ts`, `dates.ts`, `protected.ts` (1-20, 76-100), `rewrite-gate.lexicon.json` (160-176), `layer-filters.ts` (20-45), `run-layer.ts` (484-498, 885-900, 1030-1042)
- `src/lib/rag/v2/stages/search.ts` (100-140, 300-460, 640-940, 1090-1335), `stages/context.ts` (525-560), `tuning-params.ts` (100-130), `pipeline.ts` (240-265), `stages/query.ts` (375-432)
- `src/lib/rag/backend/registry.ts`, `types.ts` (1-110), `pgvector.ts` (55-82, 195-215, 320-336); `src/lib/rag/cache/bypass.ts` (45-60, 115-160); `src/lib/rag/config.ts` (1255-1329)
- `src/lib/rag/ingest/stages/extract.ts`, `versions/effective-dates.ts`, `extractors/effective-dates.ts` (1-140), `extractors/dates.ts` (1-80), `types.ts` (36-110), `queued-context.ts` (36-75), `enqueue.ts` (44-62), `callbacks/advance.ts` (370-384, 494-504), `wire-defaults.ts` (20-36), `scopes/upload.ts` (118-160), `backfill/sources.ts` (14-40, 418-500), `backfill/run.ts` (285-362)
- `src/app/api/rag/admin/effective-dates/[documentId]/route.ts`, `src/app/api/internal/rag/run/route.ts` (150-170, 736-762), `src/app/api/embed/chat/route.ts` (400-420); line listings of `src/app/api/upload/route.ts` and `src/app/api/process-document/route.ts`
- `src/lib/rag/context/version-label.ts`, `version-labels.ts` (20-50), `wrap.ts` (170-215)
- `rag-sidecar/src/rag_sidecar/contracts/parse_eval.py` (15-34), `queue.py` (60-109), `retrieval.py` (242-325), `golden.py` (185-205, 395-415), `eval_run.py` (170-198); `eval/src/rag_eval/metrics.py` (1055-1090)
- `tests/rag-db/version-scope.test.mts` (1-25, 205-266), `access-catalog-sentinel.test.mts` (1-40); `scripts/ci/local-pr-smoke.sh` (lines 35, 49, 71); `package.json` (scripts and pins)
- `eval/harness/corpus.mts` (version lines), `q62-fixtures.mts` (1-40), `eval/fixtures/golden.jsonl` (counted and sampled), `eval/config/phase54-comparison.json`
- `eval/reports/phase-10-live/baseline-eval.md` (whole), `prices-10-07.md` (price and estimate lines), `baseline-ingest.md` (version lines)
- `git show origin/ops/orchestrator-briefs:eval-legal/phase-10/scripts/exp2.py` and `common.py` (whole), `eval-legal/tenant_files.py` (head and validity lines)
- `.planning/proposed/v6.0-domain-sites/phases/09-structure-time-reference-capabilities/09-CONTEXT.md`, `REQUIREMENTS.md` (CAP section), `ROADMAP.md` (Phase 9), `.planning/research/legal/GAP-ANALYSIS.md`, `AGENTS.md` section 6

### Secondary (MEDIUM confidence)

- Counts and statements of plan 10-07's record about what was uploaded to the bucket and what the document map holds (cited, not re-checked: the bucket is not reachable from a planning run).

### Tertiary (LOW confidence)

- None. No web source was used: every question of this part is about this repository.

## Metadata

**Confidence breakdown:**
- What exists today (sections 1 to 3, 7, 9): HIGH. Each claim names the file and lines read.
- The thin-layer answer (section 4): HIGH for the SQL behaviour (the repository's test asserts the degenerate range); MEDIUM for the completeness of the leg list (the per-leg test of GB-3 is the proof and fails on an unknown leg).
- The CAP-04 design (sections 1 and 2): MEDIUM. The carrier and the redefinition are choices with a named alternative each.
- The reading (section 8): MEDIUM. Free only under assumption A1; the expectation is a reasoned guess on 26 machine-read items.
- Plan sizes and checkpoint times: MEDIUM to LOW (assumption A7).

**Research date:** 2026-12-06
**Valid until:** the next merge that touches `supabase/migrations/` above 1033, `src/lib/rag/v2/stages/search.ts` or `src/lib/rag/query/filters.ts`; otherwise 30 days.
