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

The 400 at 16:54:31Z was a SQL quoting error of the session (no row read), sent again at 16:54:36Z.
