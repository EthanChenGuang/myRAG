# Phase 9 live verification (plan 09-33, legal pre-launch project)

Counts, hashes and code words only. No corpus text, pattern, alias, key or plain project reference is in this file (rule V9-5).

Branch `exec/09-33` from `main` at `e48361dd500fc850e259d3009e5df9e31d74469c`, pushed before the first call.
`phase9_checks.py registered`: ok (2026-12-13T16:52Z).
target check: passed 2026-12-13T16:52:33Z (sha256 prefix aa0159ea)

## Task 1: step S33-1, the apply list

Free read (one read-only query, 2026-12-13T16:52:48Z): `supabase_migrations.schema_migrations` holds 154 names, all `legal_*` (the setup file and the files applied by plan 10-04 and later). Compared with `bash scripts/setup-database.sh --list-migrations multi-tenant` at the base (263 files) minus the files the setup file folds (AGENTS.md section 6), the database lacks 30 files. Number order keeps every re-run rule of AGENTS.md section 6 for this set (1028, 1029, 1030; 1031 then 1032; 1026 then 1035, 1036, 1043, 1044, 1046, 1048; 1047 then 1050; 1049 common file then mode file), and 0410 runs last because the headers of 1023, 1024, 1025 and 1049 ask for it. The five files of the phase are 1037 to 1041 (D-50: the numbers the executors used).

| # | File | What it changes, locks |
|---|---|---|
| 1 | `supabase/migrations/0993_review_items_relabel_access_sets.sql` | review items relabel propagation of access_sets (functions) |
| 2 | `supabase/migrations/1023_source_recheck_access_groups.sql` | rag_source_recheck access-group arguments (function); 0410 after |
| 3 | `supabase/migrations/1024_base_invoker_function_grants.sql` | revokes anon EXECUTE on base invoker functions (grants); 0410 after |
| 4 | `supabase/migrations/1025_source_reconcile_run_merge.sql` | source reconcile run merge (functions); 0410 after |
| 5 | `supabase/migrations/1026_medical_lexical_latency.sql` | hybrid_search_chunks / rag_bm25_search_chunks bodies, index idx_document_chunks_live_profile (btree build on document_chunks) |
| 6 | `supabase/migrations/1027_chunking_profile_retire_purge.sql` | chunking profile retire/purge: 3 columns on chunking_profiles, functions |
| 7 | `supabase/migrations/1028_ingest_retry_resume.sql` | ingest retry resume (writer functions) |
| 8 | `supabase/migrations/1029_ingest_writer_guards.sql` | writer status-transition guard (functions) |
| 9 | `supabase/migrations/1030_ingest_fail_keeps_deleted.sql` | failed job keeps deleted version (functions) |
| 10 | `supabase/migrations/1031_large_version_writer_timeouts.sql` | 60 s statement_timeout on 14 whole-version writers (function settings) |
| 11 | `supabase/migrations/1032_whole_version_writer_timeouts.sql` | 60 s timeouts and paged rebuild publishes (functions) |
| 12 | `supabase/migrations/1033_publish_hot_flip.sql` | document_chunks fillfactor 50 (no rewrite), two btree indexes redefined (write lock for the build); precheck 55000 |
| 13 | `supabase/migrations/1034_similarity_floor_calibration.sql` | similarity floor calibration columns on embedding_profiles, functions |
| 14 | `supabase/migrations/1035_lexical_leg_bounded_rank.sql` | bounded ts_rank_cd lexical leg (function body) |
| 15 | `supabase/migrations/1036_bm25_first_pass_bounded.sql` | bounded BM25 first pass (function body) |
| 16 | `supabase/migrations/1037_reference_tenant_data.sql` | Phase 9: reference rule sets and aliases tables (new, RLS) and 8 functions |
| 17 | `supabase/migrations/1038_reference_key_store.sql` | Phase 9: reference key store tables (new, RLS), writer, state reader; redefines purge inventory and access readiness |
| 18 | `supabase/migrations/1039_effective_dates_import_origin.sql` | Phase 9: origin import on the effective-date setters; widens documents check, validated under a short exclusive lock (699 rows) |
| 19 | `supabase/migrations/1040_reference_read_functions.sql` | Phase 9: rag_reference_lookup, rag_reference_cited (functions) |
| 20 | `supabase/migrations/1041_as_of_valid_chunks.sql` | Phase 9: rag_as_of_valid_chunks (function) |
| 21 | `supabase/migrations/1042_lexstats_timeouts.sql` | 120 s timeouts on lexstats rebuild/check (function settings) |
| 22 | `supabase/migrations/1043_lexical_gather_bounded.sql` | bounded lexical gather (function bodies) |
| 23 | `supabase/migrations/1044_lexical_gather_default.sql` | rag_runtime_settings table (RLS) and fallback lines in search bodies |
| 24 | `supabase/migrations/1045_lexical_narrow_gin.sql` | narrow GIN index on document_chunks (SHARE lock for the build) |
| 25 | `supabase/migrations/1046_search_rpc_statement_timeout.sql` | 15 s statement_timeout on search RPCs (function settings) |
| 26 | `supabase/migrations/1047_halfvec_store.sql` | halfvec copy table and state table (new, RLS, empty HNSW), sync trigger on document_chunks |
| 27 | `supabase/migrations/1048_halfvec_search.sql` | p_dense_storage on hybrid_search_chunks and rag_bm25_search_chunks (function bodies) |
| 28 | `supabase/migrations/1049_halfvec_legacy_rpcs.sql` | p_dense_storage on the legacy RPCs, common file (function bodies) |
| 29 | `supabase/migrations/1049_halfvec_legacy_rpcs.multi-tenant.sql` | p_dense_storage on the legacy RPCs, multi-tenant mode file |
| 30 | `supabase/migrations/1050_halfvec_convert.sql` | halfvec convert, check, mark ready, clear (functions) |
| 31 | `supabase/migrations/0410_security_definer_rpc_grants.sql` | grants; re-run last (1023, 1024, 1025 and 1049 headers ask for it) |

apply list: 31 files

Notes for the owner on the list:
- 1044 to 1050 are trunk files merged after this plan was written (bounded-gather defaults, narrow GIN, search timeouts, Phase 12 halfvec). The plan's rule ("every file the database lacks") puts them in; each is inert until its own switch or settings row (`RAG_DENSE_STORAGE` stays `float4`, no `rag_runtime_settings` row, no `rag_halfvec_state` row). Leaving them out needs `change: <what>`.
- Index builds on `document_chunks` (62,797 rows, 41,878 current; largest version 3,284 chunks): 1026 (one btree), 1033 (two btree rebuilds), 1045 (one GIN), 1047 (empty HNSW on a new table). The headers advise `CREATE INDEX CONCURRENTLY` first on large live tables; on this pre-launch table each plain build is expected to take seconds under the lock the header names. The Management API answers within about 2 minutes, so a file that runs longer must be applied from psql.
- 1039 widens the effective-dates origin check on `documents` (699 version rows) under a short exclusive lock, first apply only.

Estimate (09-PLAN-INDEX.md, row 09-33 task 1): USD 0 metered; new tables lock no existing row beyond the foreign-key reference; function definitions are instant; row counts from `eval/reports/phase-10-live/baseline-eval.md` and the free read above (699 versions, 677 lineages, 62,797 chunks).

Method (as plan 10-04, `eval/reports/phase-10-live/site.md`): one `POST /v1/projects/<ref>/database/migrations` per file, named `legal_<file stem>` (`.multi-tenant` written `_multi_tenant`), in the table's order; then one re-apply of the 31 files through `POST /v1/projects/<ref>/database/query`; never the setup file.

Catalog read queries prepared for after the apply (free reads, one row each, after a new target check):
- `functions without empty search_path`: `rag_%` functions of schema `public` whose `proconfig` lacks `search_path=""`.
- `unexpected client-executable functions`: `rag_%` functions executable by `anon` or `authenticated` other than `rag_access_enforced`, `rag_caller_access_keys`, `rag_caller_is_access_admin` and the 0410 allowances.
- `tables without RLS`: tables of schema `public` created by the list (`rag_reference_rule_sets`, `rag_reference_aliases`, `rag_reference_keys`, `rag_reference_key_state`, `rag_runtime_settings`, `rag_chunk_halfvec`, `rag_halfvec_state`) with `relrowsecurity` false.
- `vector schema`: the schema of extension `vector`.

waiting for the owner: S33-1 backup note, no measured run or bulk import in flight, ledger line, apply and re-apply of the list

## Facts read for the write runs (free reads, 2026-12-13T16:54Z; counts only)

- Stored versions: 699 (677 current, 22 superseded), 677 lineages, all of source `config_upload` (not the backfill source), all `ready`; 102 versions already carry an effective date (95 current, 7 superseded).
- Attribute definitions of the tenant: 0; staged attribute rows: 0; versions with `documents.attributes` set: 0 of 699.
- Consequence for W-33-1: the rule set names `document_key_attribute`, whose definition must exist before the rule set is saved, so the import would be refused with `rule_set.document_key_attribute: unknown_attribute` (exit 3) until the Phase 3.3 attribute schema and attribute import of plan 10-10 (`attribute-schema.json`, 11 definitions; `attributes.jsonl`, 677 rows) are on the tenant (`npm run rag:attributes -- --tenant <key> --import <file>`, an owner write outside this plan's registered write runs).
- Consequence for W-33-2 and D-51: with no attribute values every version is `without document key` today; the attribute import reaches current versions only (1005), so the 22 superseded versions would stay without a document key after it.
- Consequence for W-33-3: the validity rows must name source `config_upload`.

## Task 2: write runs W-33-1 and W-33-2

Converter: `eval-legal/phase-09/live/convert_tenant_files.py` on `ops/orchestrator-briefs` (commit `e589eb2d3`), no text, no pattern, no key; checked on synthetic input, output validated with `TenantReferenceFile`. Not yet run on the real files: the inputs are not in this container and the session holds no storage route.

Dry runs: not run by the session. The three commands read the database through the service-role client (`getIngestDeps().db()`), which this session may not use; W-33-1 and W-33-2 also need 1037 and 1038 applied (S33-1) and W-33-1 needs the attribute definitions above. The owner runs each dry run (or gives a route) and relays its counts; the record then says `(run by the owner)`.

waiting for the owner: signed URLs for the private tenant inputs, then the W-33-1 dry run after S33-1 and the attribute import

W-33-2 superseded without document key: not read (W-33-2 dry run not run: S33-1 not applied)

## Task 3: step S33-4 and write run W-33-3

Sidecar image for S33-4: `docker build --target runtime rag-sidecar` at the base commit `e48361dd` (it carries the job-snapshot contract of plans 09-03 and 09-23), tag `phase9-e48361dd`. The phase-10 records name no sidecar deployment or queue for the legal site (no `RAG_SIDECAR_URL`, `RAG_INGEST_ASYNC` row in `site.md` or `resources.md`); if the site runs no sidecar queue the owner answers `not needed: <fact>`. Estimate: USD 0 metered, one image build and deploy.

waiting for the owner: S33-4 sidecar image build and deploy (or `not needed: <fact>`), then the W-33-3 dry run

site switches: unchanged
operations lines: 5 of 5
