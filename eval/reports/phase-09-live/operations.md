# Phase 9 operations log (plan 09-25)

Append-only. One row per call a session makes to a hosted project for Phase 9.

- Purpose: free reads of the legal pre-launch project's private bucket `eval-artifacts` and read-only queries for plan 09-25; the upload of plan 09-25's result files only on the owner's go (step S25-2). Plan 09-33 appends later.
- Owner exception: the standing exception of 2026-11-26 12:05Z (non-production databases operated through the Supabase Management API, every operation logged), extended to Legal's pre-launch database by OWNER-STEPS Part 1 step 2 (approved 2026-11-29), as `eval/reports/phase-10-live/operations.md` records.
- Legal reference: sha256 prefix `aa0159ea` (the plain reference is never written here).
- Target check (`phase9_checks.py target`) before the first call and again before any upload.
- Token: proxy-injected network secret for the project's storage host and `api.supabase.com`; requests carry a placeholder header only. No key was read or printed.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-07T09:22:41Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-eval/10-07/ | 09-25 download | 200 |
| 2026-12-07T09:22:46Z | GET | Supabase Storage: object download, legal-eval/10-07/MANIFEST.json | 09-25 download | 200 |
| 2026-12-07T09:22:58Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-eval/10-07/exp2/ | 09-25 download | 200 |
| 2026-12-07T09:23:02Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-eval/10-07/exp2/ | 09-25 download | 200 |
| 2026-12-07T09:23:08Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/chunks.jsonl.gz | 09-25 download | 200 |
| 2026-12-07T09:23:11Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/document-map.jsonl.gz | 09-25 download | 200 |
| 2026-12-07T09:23:12Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/misses.jsonl.gz | 09-25 download | 200 |
| 2026-12-07T09:23:12Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/rankings.jsonl.gz | 09-25 download | 200 |
| 2026-12-07T09:23:13Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/ranks.jsonl.gz | 09-25 download | 200 |
| 2026-12-07T09:23:13Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/results.json.gz | 09-25 download | 200 |
| 2026-12-07T09:23:14Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/run-head.txt.gz | 09-25 download | 200 |
| 2026-12-07T09:23:15Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/token-counts.json.gz | 09-25 download | 200 |
| 2026-12-07T09:23:15Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/tokens-cl100k.npy | 09-25 download | 200 |
| 2026-12-07T09:23:16Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline-mask.npy | 09-25 download | 200 |
| 2026-12-07T09:23:16Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/cache-arm0-hist.npz | 09-25 download | 200 |
| 2026-12-07T09:23:18Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/cache-arm0-q.npz | 09-25 download | 200 |
| 2026-12-07T09:23:18Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part00 | 09-25 download | 200 |
| 2026-12-07T09:23:22Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part01 | 09-25 download | 200 |
| 2026-12-07T09:23:26Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part02 | 09-25 download | 200 |
| 2026-12-07T09:23:30Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part03 | 09-25 download | 200 |
| 2026-12-07T09:23:34Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part04 | 09-25 download | 200 |
| 2026-12-07T09:23:38Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part05 | 09-25 download | 200 |
| 2026-12-07T09:23:42Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part06 | 09-25 download | 200 |
| 2026-12-07T09:23:48Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part07 | 09-25 download | 200 |
| 2026-12-07T09:23:52Z | GET | Supabase Storage: object download, legal-eval/10-07/exp2/vectors-baseline.npy.part08 | 09-25 download | 200 |
| 2026-12-07T09:24:01Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-golden/v1/dev/ | 09-25 download | 200 |
| 2026-12-07T09:24:01Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-tenant/2026-12-04/ | 09-25 download | 200 |
| 2026-12-07T09:24:07Z | GET | Supabase Storage: object download, legal-golden/v1/dev/golden-v1.dev.jsonl | 09-25 download | 200 |
| 2026-12-07T09:24:07Z | GET | Supabase Storage: object download, legal-tenant/2026-12-04/legal-tenant-2026-12-04.tar.gz | 09-25 download | 200 |
| 2026-12-07T09:24:08Z | GET | Supabase Storage: object download, legal-tenant/2026-12-04/SHA256SUMS.tenant | 09-25 download | 200 |
| 2026-12-07T09:49:24Z | POST | Supabase Management API: database query (read_only true) | 09-25 read | 201 |
| 2026-12-07T10:10:28Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-eval/09-25/ | 09-25 upload | 200 |
| 2026-12-07T10:10:36Z | POST | Supabase Storage: object upload, legal-eval/09-25/tenant/phase9/inline-markers.json (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:36Z | POST | Supabase Storage: object upload, legal-eval/09-25/tenant/phase9/reference-patterns.json (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:37Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/private-scripts/make_patterns.py (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:39Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/preflight/preflight-S25-1.txt (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:39Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/calls.jsonl (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:39Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/doc-created.json (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:40Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/date-count-run-head.txt (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:41Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/readings/m0-built.npy (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:41Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/readings/record-lines.md (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:41Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/readings/run-head.txt (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:42Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/readings/s25-1-plan.json (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:42Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/readings/s25-1-tokens.json (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:43Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/sim/record-lines.md (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:43Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/sim/run-head.txt (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:44Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/sim/vec-L1.npz (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:49Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/sim/vec-L2.npz (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:52Z | POST | Supabase Storage: object upload, legal-eval/09-25/phase9/work/sim/vec-control.npz (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:10:55Z | POST | Supabase Storage: object upload, legal-eval/09-25/MANIFEST.json (no upsert) | 09-25 upload | 200 |
| 2026-12-07T10:11:00Z | GET | Supabase Storage: object download, legal-eval/09-25/tenant/phase9/inline-markers.json (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:01Z | GET | Supabase Storage: object download, legal-eval/09-25/tenant/phase9/reference-patterns.json (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:02Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/private-scripts/make_patterns.py (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:03Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/preflight/preflight-S25-1.txt (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:04Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/calls.jsonl (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:05Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/work/doc-created.json (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:06Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/work/date-count-run-head.txt (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:06Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/work/readings/m0-built.npy (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:07Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/work/readings/record-lines.md (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:08Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/work/readings/run-head.txt (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:09Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/work/readings/s25-1-plan.json (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:10Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/work/readings/s25-1-tokens.json (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:11Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/work/sim/record-lines.md (round-trip check) | 09-25 upload | 200 |
| 2026-12-07T10:11:12Z | GET | Supabase Storage: object download, legal-eval/09-25/phase9/work/sim/run-head.txt (round-trip check) | 09-25 upload | 200 |

## Plan 09-33 (legal pre-launch project, session calls)

Target check (`phase9_checks.py target`) before every call. Session calls are free reads only: read-only queries (`read_only` true) and one storage list. The storage route is not held in this session (HTTP 400 `Invalid Compact JWS`), so tenant files need owner signed URLs.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-13T16:52:48Z | POST (read-only query) | Supabase Management API: database query | 09-33 applied migration names | 201 |
| 2026-12-13T16:53:37Z | POST | Supabase Storage: object list, eval-artifacts prefix legal-tenant/2026-12-04/ | 09-33 download | 400 |
| 2026-12-13T16:54:31Z | POST (read-only query) | Supabase Management API: database query | 09-33 document version counts | 400 |
| 2026-12-13T16:54:36Z | POST (read-only query) | Supabase Management API: database query | 09-33 document version counts | 201 |
| 2026-12-13T16:54:48Z | POST (read-only query) | Supabase Management API: database query | 09-33 attribute and chunk counts | 201 |
| 2026-12-13T16:59:10Z | POST (read-only query) | Supabase Management API: database query | 09-33 catalog objects for the apply list | 201 |
| 2026-12-13T16:59:41Z | POST (read-only query) | Supabase Management API: database query | 09-33 grants of 1024 functions | 201 |
| 2026-12-13T23:17:19Z | GET | Supabase Management API: database backups (list) | 09-33 backup options | 200 |
| 2026-12-13T23:27:23Z | owner action | psql, owner: CREATE EXTENSION btree_gin (schema extensions); CREATE INDEX CONCURRENTLY idx_document_chunks_lexical_tenant_profile (1045 pre-build) | owner, 1045 index pre-build (reported in session) | ok, indisvalid t |
| 2026-12-13T23:28:02Z | POST | Supabase Management API: database migrations (apply, name legal_1040_reference_read_functions) | 09-33 owner-desk apply | 200 |
| 2026-12-13T23:28:04Z | POST | Supabase Management API: database migrations (apply, name legal_1041_as_of_valid_chunks) | 09-33 owner-desk apply | 200 |
| 2026-12-13T23:28:06Z | POST | Supabase Management API: database migrations (apply, name legal_1044_lexical_gather_default) | 09-33 owner-desk apply | 200 |
| 2026-12-13T23:28:07Z | POST | Supabase Management API: database migrations (apply, name legal_1045_lexical_narrow_gin) | 09-33 owner-desk apply | 200 |
| 2026-12-13T23:28:09Z | POST | Supabase Management API: database migrations (apply, name legal_1046_search_rpc_statement_timeout) | 09-33 owner-desk apply | 200 |
| 2026-12-13T23:28:10Z | POST | Supabase Management API: database migrations (apply, name legal_1047_halfvec_store) | 09-33 owner-desk apply | 200 |
| 2026-12-13T23:28:12Z | POST | Supabase Management API: database migrations (apply, name legal_1048_halfvec_search) | 09-33 owner-desk apply | 200 |
| 2026-12-13T23:28:13Z | POST | Supabase Management API: database migrations (apply, name legal_1049_halfvec_legacy_rpcs) | 09-33 owner-desk apply | 200 |
| 2026-12-13T23:28:15Z | POST | Supabase Management API: database migrations (apply, name legal_1049_halfvec_legacy_rpcs_multi_tenant) | 09-33 owner-desk apply | 200 |
| 2026-12-13T23:28:17Z | POST | Supabase Management API: database migrations (apply, name legal_1050_halfvec_convert) | 09-33 owner-desk apply | 200 |
| 2026-12-13T23:28:19Z | POST | Supabase Management API: database migrations (apply, name legal_0410_security_definer_rpc_grants) | 09-33 owner-desk apply | 200 |
| 2026-12-13T23:28:26Z | POST | Supabase Management API: database query (re-apply 1040_reference_read_functions) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:28:27Z | POST | Supabase Management API: database query (re-apply 1041_as_of_valid_chunks) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:28:28Z | POST | Supabase Management API: database query (re-apply 1044_lexical_gather_default) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:28:29Z | POST | Supabase Management API: database query (re-apply 1045_lexical_narrow_gin) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:28:30Z | POST | Supabase Management API: database query (re-apply 1046_search_rpc_statement_timeout) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:28:31Z | POST | Supabase Management API: database query (re-apply 1047_halfvec_store) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:28:32Z | POST | Supabase Management API: database query (re-apply 1048_halfvec_search) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:28:33Z | POST | Supabase Management API: database query (re-apply 1049_halfvec_legacy_rpcs) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:28:34Z | POST | Supabase Management API: database query (re-apply 1049_halfvec_legacy_rpcs.multi-tenant) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:28:35Z | POST | Supabase Management API: database query (re-apply 1050_halfvec_convert) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:28:36Z | POST | Supabase Management API: database query (re-apply 0410_security_definer_rpc_grants) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:28:51Z | POST (read-only query) | Supabase Management API: database query | 09-33 catalog check after S33-1 | 201 |
| 2026-12-13T23:30:48Z | POST (read-only query) | Supabase Management API: database query | 09-33 tenant key and admin lookup | 201 |
| 2026-12-13T23:32:06Z | POST | Supabase Management API: database query (attribute definition doc_key) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:32:08Z | POST | Supabase Management API: database query (attribute definition doc_key_alias) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:32:08Z | POST | Supabase Management API: database query (attribute definition cite_short) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:32:09Z | POST | Supabase Management API: database query (attribute definition cite_long) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:32:10Z | POST | Supabase Management API: database query (attribute definition act_type) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:32:11Z | POST | Supabase Management API: database query (attribute definition act_number) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:32:12Z | POST | Supabase Management API: database query (attribute definition act_date) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:32:13Z | POST | Supabase Management API: database query (attribute definition act_year) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:32:13Z | POST | Supabase Management API: database query (attribute definition issuer) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:32:14Z | POST | Supabase Management API: database query (attribute definition short_title) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:32:15Z | POST | Supabase Management API: database query (attribute definition source) | 09-33 owner-desk apply | 201 |
| 2026-12-13T23:42:01Z | GET | Supabase Storage: object download (owner signed URL), legal-tenant/2026-12-04/legal-tenant-2026-12-04.tar.gz | 09-33 download | 200 |
| 2026-12-13T23:42:02Z | GET | Supabase Storage: object download (owner signed URL), legal-tenant/2026-12-04/SHA256SUMS.tenant | 09-33 download | 200 |
| 2026-12-13T23:42:03Z | GET | Supabase Storage: object download (owner signed URL), legal-eval/09-25/tenant/phase9/reference-patterns.json | 09-33 download | 200 |
| 2026-12-13T23:42:04Z | GET | Supabase Storage: object download (owner signed URL), legal-corpus/2026-12-04/legal-corpus-md-meta-2026-12-04.tar.gz | 09-33 download | 200 |
| 2026-12-13T23:42:06Z | GET | Supabase Storage: object download (owner signed URL), legal-corpus/2026-12-04/legal-corpus-md-meta-2026-12-04.tar.gz.sha256 | 09-33 download | 400 |
| 2026-12-13T23:45:14Z | POST (read-only query) | Supabase Management API: database query (adapter: select organizations) | 09-33 attributes dry run | 401 |
| 2026-12-13T23:45:23Z | POST (read-only query) | Supabase Management API: database query (adapter: select organizations) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:45:24Z | POST (read-only query) | Supabase Management API: database query (adapter: function signature rag_attribute_definitions_for) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:45:25Z | POST (read-only query) | Supabase Management API: database query (adapter: rpc rag_attribute_definitions_for) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:45:51Z | POST (read-only transaction) | Supabase Management API: database query (read-only transaction in SQL, role service_role; adapter test) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select organizations) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: function signature rag_attribute_definitions_for) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_attribute_definitions_for) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: function signature rag_import_document_attributes) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_import_document_attributes) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:46:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select organizations) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: function signature rag_attribute_definitions_for) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_attribute_definitions_for) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: function signature rag_import_document_attributes) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_import_document_attributes) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:46:47Z | POST (rolled-back transaction) | Supabase Management API: database query (adapter: rpc rag_import_document_attributes) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:46:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select organizations) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: function signature rag_attribute_definitions_for) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_attribute_definitions_for) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:46:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: function signature rag_import_document_attributes) | 09-33 attributes dry run | 201 |
| 2026-12-13T23:47:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_import_document_attributes) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:47:01Z | POST (rolled-back transaction) | Supabase Management API: database query (adapter: rpc rag_import_document_attributes) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:47:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_import_document_attributes) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:47:04Z | POST (rolled-back transaction) | Supabase Management API: database query (adapter: rpc rag_import_document_attributes) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:47:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_import_document_attributes) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:47:08Z | POST (rolled-back transaction) | Supabase Management API: database query (adapter: rpc rag_import_document_attributes) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:47:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_import_document_attributes) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:47:10Z | POST (rolled-back transaction) | Supabase Management API: database query (adapter: rpc rag_import_document_attributes) | 09-33 attributes dry run | 400 |
| 2026-12-13T23:48:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select organizations) | 09-33 W-33-1 dry run | 201 |
| 2026-12-13T23:48:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: function signature rag_reference_rule_sets_list) | 09-33 W-33-1 dry run | 201 |
| 2026-12-13T23:48:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_reference_rule_sets_list) | 09-33 W-33-1 dry run | 201 |
| 2026-12-13T23:48:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: function signature rag_attribute_definitions_list) | 09-33 W-33-1 dry run | 201 |
| 2026-12-13T23:48:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_attribute_definitions_list) | 09-33 W-33-1 dry run | 201 |
| 2026-12-13T23:48:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: function signature rag_reference_alias_upsert) | 09-33 W-33-1 dry run | 201 |
| 2026-12-13T23:48:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: rpc rag_reference_alias_upsert) | 09-33 W-33-1 dry run | 201 |
| 2026-12-13T23:48:53Z | POST (read-only query) | Supabase Management API: database query | 09-33 W-33-3 stored versions | 201 |
| 2026-12-13T23:49:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select organizations) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select documents) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select documents) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select documents) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select documents) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:49:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:50:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:51:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:52:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:53:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:54:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:55:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:56:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:57:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:58:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select organizations) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select documents) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select documents) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select documents) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: select documents) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-13T23:59:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:00:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:01:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:02:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:03:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:04:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:05:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:06:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:07:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:21Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:39Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:57Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:58Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:08:59Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:00Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:01Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:01Z | POST (read-only query) | Supabase Management API: database query | 09-33 A-33-3 pre-check | 201 |
| 2026-12-14T00:09:02Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:03Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:04Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:05Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:06Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:07Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:08Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:09Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:10Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:11Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:12Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:13Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:14Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:15Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:16Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:17Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:18Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:19Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:20Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:22Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:23Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:24Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:25Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:26Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:27Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:28Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:29Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:30Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:31Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:32Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:33Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:34Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:35Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:36Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:37Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:38Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:40Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:41Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:42Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:43Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:44Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:45Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:46Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:47Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:48Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:49Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:50Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:51Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:52Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:53Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:54Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:55Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:56Z | POST | Supabase Management API: database query (attribute definition delete doc_key, organisation R) | 09-33 owner-desk apply | 201 |
| 2026-12-14T00:09:56Z | POST (read-only transaction) | Supabase Management API: database query (adapter: count document_chunks) | 09-33 W-33-3 dry run | 201 |
| 2026-12-14T00:09:57Z | POST | Supabase Management API: database query (attribute definition delete doc_key_alias, organisation R) | 09-33 owner-desk apply | 201 |
| 2026-12-14T00:09:58Z | POST | Supabase Management API: database query (attribute definition delete cite_short, organisation R) | 09-33 owner-desk apply | 201 |
| 2026-12-14T00:09:59Z | POST | Supabase Management API: database query (attribute definition delete cite_long, organisation R) | 09-33 owner-desk apply | 201 |
| 2026-12-14T00:10:00Z | POST | Supabase Management API: database query (attribute definition delete act_type, organisation R) | 09-33 owner-desk apply | 201 |
| 2026-12-14T00:10:01Z | POST | Supabase Management API: database query (attribute definition delete act_number, organisation R) | 09-33 owner-desk apply | 201 |
| 2026-12-14T00:10:02Z | POST | Supabase Management API: database query (attribute definition delete act_date, organisation R) | 09-33 owner-desk apply | 201 |
| 2026-12-14T00:10:03Z | POST | Supabase Management API: database query (attribute definition delete act_year, organisation R) | 09-33 owner-desk apply | 201 |
| 2026-12-14T00:10:03Z | POST | Supabase Management API: database query (attribute definition delete issuer, organisation R) | 09-33 owner-desk apply | 201 |
| 2026-12-14T00:10:05Z | POST | Supabase Management API: database query (attribute definition delete short_title, organisation R) | 09-33 owner-desk apply | 201 |
| 2026-12-14T00:10:06Z | POST | Supabase Management API: database query (attribute definition delete source, organisation R) | 09-33 owner-desk apply | 201 |
| 2026-12-14T00:10:07Z | POST (read-only query) | Supabase Management API: database query | 09-33 A-33-3 post-check | 201 |
| 2026-12-14T11:00:01Z | POST (read-only query) | Supabase Management API: database query | 09-33 S33-4 ingestion queue use | 201 |

The 400 at 16:54:31Z was a SQL quoting error of the session (no row read), sent again at 16:54:36Z.

2026-12-13T23:59:01Z report attributes-on-R (adapter, rolled-back transaction; organisation R, not a write-run report under A-33-3): rows read 677, documents to change 677, unchanged 0, rows to stage 0, chunk rows to update 41878; exit 2
2026-12-13T23:47:40Z report W-33-1-on-R (adapter, read-only transaction; organisation R, not the W-33-1 report under A-33-3): rule set create (reference patterns 6, unit patterns 2, levels 1); aliases in file 994, new 994, existing 0, ambiguous 0; exit 2
2026-12-14T00:08Z report W-33-3-on-R (adapter, read-only transaction; organisation R, not the W-33-3 report under A-33-3): rows read 663, valid 663, versions found 663, not found 0, not ready 0, unchanged 0, to set 663, label only 0, kept by admin 0, lineages that would overlap 0, chunks to update 62148, largest version chunks 3284; exit 2
An earlier W-33-3 run on R (from 2026-12-13T23:49Z) was stopped by the session because the adapter did not yet answer exact counts; its read-only calls are in the table above and its output was discarded.
