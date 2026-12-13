# Phase 9 live verification (plan 09-33, legal pre-launch project)

Counts, hashes and code words only. No corpus text, pattern, alias, key or plain project reference is in this file (rule V9-5).

Branch `exec/09-33` from `main` at `e48361dd500fc850e259d3009e5df9e31d74469c`, pushed before the first call.
`phase9_checks.py registered`: ok (2026-12-13T16:52Z).
target check: passed 2026-12-13T16:52:33Z (sha256 prefix aa0159ea)

## Task 1: step S33-1, the apply list

Free read (one read-only query, 2026-12-13T16:52:48Z): `supabase_migrations.schema_migrations` holds 154 names, all `legal_*`, the last trunk name `legal_1022_finetune_export_keyset`. That ledger is stale: files after it were applied through the query endpoint without a ledger row. The apply list is therefore derived from catalog objects, not from the ledger.

Catalog read (two read-only queries, 2026-12-13T16:59:10Z and 16:59:41Z): every function body of schema `public` (md5 of `prosrc`) compared with the body each file defines (a body replaced by a later file counts for the earlier one), plus tables, columns, indexes, triggers, function settings, `document_chunks` reloptions and the grants 1024 revokes. Of the 30 files the stale ledger lacks:
- in place (20): 0993, 1023 (four-argument `rag_source_recheck`), 1024 (no anon or authenticated EXECUTE on its functions), 1025, 1026 (index; bodies replaced by 1035, 1036 and 1043), 1027, 1028 (bodies replaced later), 1029, 1030, 1031 (60 s settings), 1032, 1033 (`fillfactor=50`), 1034, 1035, 1036, 1037, 1038, 1039, 1042 (120 s settings), 1043 (bodies equal);
- missing (10 files; with 0410 last they make the apply list of 11): 1040 (no `rag_reference_lookup`, `rag_reference_cited`), 1041 (no `rag_as_of_valid_chunks`), 1044 (no `rag_runtime_settings`, no fallback marker), 1045 (no narrow GIN index), 1046 (no 15 s setting on the search functions), 1047 to 1050 (no halfvec tables or functions); 1049's common file holds no statement.

Number order keeps every re-run rule of AGENTS.md section 6 for this set (1044 after 1043; 1046 then 1048; 1047 then 1048 and 1050; 1049 common file then mode file), and 0410 runs last because 1049's header asks for it.

| # | File | What it changes, locks |
|---|---|---|
| 1 | `supabase/migrations/1040_reference_read_functions.sql` | Phase 9: `rag_reference_lookup`, `rag_reference_cited` (functions, instant) |
| 2 | `supabase/migrations/1041_as_of_valid_chunks.sql` | Phase 9: `rag_as_of_valid_chunks` (function, instant) |
| 3 | `supabase/migrations/1044_lexical_gather_default.sql` | `rag_runtime_settings` table (new, RLS, no row) and fallback lines in the search bodies |
| 4 | `supabase/migrations/1045_lexical_narrow_gin.sql` | narrow GIN index on `document_chunks`: build it first with `CREATE INDEX CONCURRENTLY` from psql (same name and definition), then the file finds it; not through the Management API |
| 5 | `supabase/migrations/1046_search_rpc_statement_timeout.sql` | 15 s `statement_timeout` on the search functions (settings, instant) |
| 6 | `supabase/migrations/1047_halfvec_store.sql` | halfvec copy and state tables (new, RLS, empty HNSW), sync trigger on `document_chunks` (inert without a state row) |
| 7 | `supabase/migrations/1048_halfvec_search.sql` | `p_dense_storage` on `hybrid_search_chunks` and `rag_bm25_search_chunks` (bodies, instant) |
| 8 | `supabase/migrations/1049_halfvec_legacy_rpcs.sql` | common file, no statement |
| 9 | `supabase/migrations/1049_halfvec_legacy_rpcs.multi-tenant.sql` | `p_dense_storage` on the legacy RPCs (bodies, instant) |
| 10 | `supabase/migrations/1050_halfvec_convert.sql` | halfvec convert, check, mark ready, clear (functions) |
| 11 | `supabase/migrations/0410_security_definer_rpc_grants.sql` | grants, last |

apply list: 11 files

Notes for the owner on the list:
- 1044 to 1050 stay inert until their own switch or settings row (`RAG_DENSE_STORAGE` stays `float4`, no `rag_runtime_settings` row, no `rag_halfvec_state` row). Plan 12-13 only re-reads the catalog afterwards (dispatcher's order).
- 1045: `CREATE INDEX CONCURRENTLY` cannot run inside the Management API's transaction, so its pre-build is a psql step; on this pre-launch table (62,797 rows) it is expected to take seconds.
- The 20 files in place are not re-applied by this step; the ledger keeps lacking their names (recorded here, not repaired).

Estimate (09-PLAN-INDEX.md, row 09-33 task 1): USD 0 metered; new tables lock no existing row beyond the foreign-key reference; function definitions are instant; row counts from `eval/reports/phase-10-live/baseline-eval.md` and the free read above (699 versions, 677 lineages, 62,797 chunks).

Method (as plan 10-04, `eval/reports/phase-10-live/site.md`): one `POST /v1/projects/<ref>/database/migrations` per file, named `legal_<file stem>` (`.multi-tenant` written `_multi_tenant`), in the table's order; then one re-apply of the 11 files (1045 after its psql pre-build) through `POST /v1/projects/<ref>/database/query`; never the setup file.

Catalog read queries prepared for after the apply (free reads, one row each, after a new target check):
- `functions without empty search_path`: `rag_%` functions of schema `public` whose `proconfig` lacks `search_path=""`.
- `unexpected client-executable functions`: `rag_%` functions executable by `anon` or `authenticated` other than `rag_access_enforced`, `rag_caller_access_keys`, `rag_caller_is_access_admin` and the 0410 allowances.
- `tables without RLS`: tables of schema `public` created by the list and by 1037/1038 (`rag_reference_rule_sets`, `rag_reference_aliases`, `rag_reference_keys`, `rag_reference_key_state`, `rag_runtime_settings`, `rag_chunk_halfvec`, `rag_halfvec_state`) with `relrowsecurity` false.
- `vector schema`: the schema of extension `vector`.

waiting for the owner: S33-1 backup note, no measured run or bulk import in flight, ledger line, apply and re-apply of the list

decision: key choices as recommended (document key attribute `doc_key`, key template with one article level), S33-1 list of 11 files with 1045 pre-built by `CREATE INDEX CONCURRENTLY` in psql (orchestrator under standing authority on the owner's relayed words, 2026-12-13T17:48Z; the owner may overturn). Not an approval: A-33-1, the backup note, each 执行 and the signed URLs still come from the owner in this session.

## Task 1 result: step S33-1

Answered in this session by the owner (2026-12-13T23:27Z), exact words: "none, accepted by the owner；现在没有测量和导入在跑；执行". The session ran the step under amendment A-33-1 (`09-GATES.md`, commit `c9e444ae`).
answered: S33-1 backup note, no measured run or bulk import in flight, ledger line, apply and re-apply of the list (owner, 2026-12-13T23:27Z; the ledger line is written by the orchestrator)
backup note: none, accepted by the owner
nothing in flight: stated by the owner
ledger line: written by the orchestrator on `ops/orchestrator-briefs` at `a914ac81b`
owner started S33-1: 2026-12-13T23:28:02Z

First apply: one `POST /v1/projects/<ref>/database/migrations` per file, named `legal_<file stem>` (dots and hyphens written `_`), 11 calls, every one HTTP 200. Re-apply: the same 11 files through `POST /v1/projects/<ref>/database/query`, 11 calls, every one HTTP 201 (the endpoint answers SQL errors with 400).

| # | File | First apply | Re-apply |
|---|---|---|---|
| 1 | `1040_reference_read_functions.sql` | 200 ok | 201 ok |
| 2 | `1041_as_of_valid_chunks.sql` | 200 ok | 201 ok |
| 3 | `1044_lexical_gather_default.sql` | 200 ok | 201 ok |
| 4 | `1045_lexical_narrow_gin.sql` | 200 ok | 201 ok |
| 5 | `1046_search_rpc_statement_timeout.sql` | 200 ok | 201 ok |
| 6 | `1047_halfvec_store.sql` | 200 ok | 201 ok |
| 7 | `1048_halfvec_search.sql` | 200 ok | 201 ok |
| 8 | `1049_halfvec_legacy_rpcs.sql` | 200 ok | 201 ok |
| 9 | `1049_halfvec_legacy_rpcs.multi-tenant.sql` | 200 ok | 201 ok |
| 10 | `1050_halfvec_convert.sql` | 200 ok | 201 ok |
| 11 | `0410_security_definer_rpc_grants.sql` | 200 ok | 201 ok |

re-apply errors: 0

Catalog check (one read-only query after a new target check, 2026-12-13T23:28:51Z; it holds the four registered reads):
functions without empty search_path: 0
unexpected client-executable functions: 0
tables without RLS: 0
vector schema: public

Also read: the 7 tables of 1037, 1038, 1044 and 1047 present; `rag_reference_lookup`, `rag_reference_cited`, `rag_as_of_valid_chunks` and `rag_halfvec_mark_ready` present; `hybrid_search_chunks` carries `statement_timeout=15s`; `idx_document_chunks_lexical_tenant_profile` valid; `btree_gin` in schema `extensions`. The client-executable allowance list is the documented three plus the 0410 authenticated helpers `rag_is_domain_expert`, `rag_caller_reads_access_sets`, `rag_ingest_realtime_topic_allowed`.

## Attribute definitions (prerequisite of W-33-1, under amendment A-33-1)

Tenant: the organisation that holds all 699 versions (tenant key sha256 prefix `7ff7555a9792`, read 2026-12-13T23:30:48Z); the other two organisations of the project hold no document. Actor: the operator account (admin of the tenant), as in plan 10-10. The owner's words in this session, 2026-12-13T23:31Z: "tenant <key>，actor <uuid>，执行" (key and uuid not written here).
attribute definitions written: 11 of 11 (`rag_attribute_definition_upsert`, one query call each, every one HTTP 201, each answer the stored definition), the schema of plan 10-10 (`attribute-schema.json`, sha256 `9a0f0e15…a6ea8bf8`): 4 `code` keys with `in_identifier_index`, 7 `text` keys.

## Facts read for the write runs (free reads, 2026-12-13T16:54Z; counts only)

- Stored versions: 699 (677 current, 22 superseded), 677 lineages, all of source `config_upload` (not the backfill source), all `ready`; 102 versions already carry an effective date (95 current, 7 superseded).
- Attribute definitions of the tenant: 0; staged attribute rows: 0; versions with `documents.attributes` set: 0 of 699.
- Consequence for W-33-1: the rule set names `document_key_attribute`, whose definition must exist before the rule set is saved, so the import would be refused with `rule_set.document_key_attribute: unknown_attribute` (exit 3) until the Phase 3.3 attribute schema and attribute import of plan 10-10 (`attribute-schema.json`, 11 definitions; `attributes.jsonl`, 677 rows) are on the tenant (`npm run rag:attributes -- --tenant <key> --import <file>`, an owner write outside this plan's registered write runs).
- Consequence for W-33-2 and D-51: with no attribute values every version is `without document key` today; the attribute import reaches current versions only (1005), so the 22 superseded versions would stay without a document key after it.
- Consequence for W-33-3: the validity rows must name source `config_upload`.

## Task 2: write runs W-33-1 and W-33-2

Converter: `eval-legal/phase-09/live/convert_tenant_files.py` on `ops/orchestrator-briefs` (commit `e589eb2d3`), no text, no pattern, no key; checked on synthetic input, output validated with `TenantReferenceFile`. Not yet run on the real files: the inputs are not in this container and the session holds no storage route.

Dry runs: not run by the session. The three commands read the database through the service-role client (`getIngestDeps().db()`), which this session may not use; W-33-1 needs the attribute definitions above; W-33-2 reads only 1037 and 1038, which are in place and W-33-1 needs the attribute definitions above. The owner runs each dry run (or gives a route) and relays its counts; the record then says `(run by the owner)`.

waiting for the owner: signed URLs for the private tenant inputs, then the W-33-1 dry run after S33-1 and the attribute import

W-33-2 superseded without document key: not read (W-33-2 dry run not run: write W-33-1 not made yet)

## Task 3: step S33-4 and write run W-33-3

Sidecar image for S33-4: `docker build --target runtime rag-sidecar` at the base commit `e48361dd` (it carries the job-snapshot contract of plans 09-03 and 09-23), tag `phase9-e48361dd`. The phase-10 records name no sidecar deployment or queue for the legal site (no `RAG_SIDECAR_URL`, `RAG_INGEST_ASYNC` row in `site.md` or `resources.md`); if the site runs no sidecar queue the owner answers `not needed: <fact>`. Estimate: USD 0 metered, one image build and deploy.

waiting for the owner: S33-4 sidecar image build and deploy (or `not needed: <fact>`), then the W-33-3 dry run

site switches: unchanged
1045 pre-build by the owner in psql, reported in this session at 2026-12-13T23:27:23Z: `btree_gin` created in schema `extensions` (a first attempt without it failed with no default operator class for text, nothing created), then `CREATE INDEX CONCURRENTLY idx_document_chunks_lexical_tenant_profile`, `indisvalid` true.

Backup options read (free read, 2026-12-13T23:17:19Z): point-in-time recovery off; daily physical backups completed, the latest 2026-12-13T01:53Z.

operations lines: 43 of 43
