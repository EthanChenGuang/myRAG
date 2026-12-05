# Apply record: migrations 1028, 1029, 1030, 1031 on the finance project (muqcvcufvtfwhmrhqdjc)

- Code: main @ 805ea270 (train 81 merge). Files applied verbatim from `supabase/migrations/`:
  - 1028_ingest_retry_resume.sql sha256 119aaf2caeab446c9114158689e2c9d136179db40e4ac63881287394b90621e6
  - 1029_ingest_writer_guards.sql sha256 bdf660e3aa898e442c6391bdb149b7b057f46f1aec0aea824dac72f12dd32f9e
  - 1030_ingest_fail_keeps_deleted.sql sha256 689a9bef199f4c5e3be11daac363d84707e626517e69d1775642e2ea348ce6ae
  - 1031_large_version_writer_timeouts.sql sha256 2c829917d3f1419fe998c16a9382ce4a1cde7488b019a62cd292c6a44786fd73 (same as the legal apply)
- Owner confirmation typed in the desk session: 「财务库 1028–1031 开始」.
- Project: finance only. Medical and legal not touched; 1027 not applied. No service-role key read or used.
- Calls: Management API, `POST /v1/projects/muqcvcufvtfwhmrhqdjc/database/query` (write) one file per call; read-backs through `/database/query/read-only`.
  Not recorded in `supabase_migrations.schema_migrations` (same as the legal applies).

## Preflight (read-only, 2026-12-05 ~14:10Z)

- Postgres 17.12; PostgREST 17.1 (OpenAPI root), so >= 12.2 for the 1031 hoist.
- Deployment mode: multi-tenant (document tenant keys `o:` only).
- has_1028_setter false, has_1029 false, has_1030 false: none of 1028-1030 applied.
- 14/14 signatures listed in 1031 present, each proconfig `search_path=""` only.
- 1028-1030 dependencies present: rag_admin_tenant_keys, rag_ingest_mirror_processing_status, rag_ingest_assert_job_lease(ingestion_jobs,text),
  rag_ingest_broadcast_job(ingestion_jobs), rag_ingest_job_status_for_stage, rag_release_job_reservations, advance/fail/retry/mark_failed;
  document_chunks.doc_type exists.
- Roles: authenticator `session_preload_libraries=supautils, safeupdate; statement_timeout=8s; lock_timeout=8s`; service_role null.
- Ingestion (14:11:23Z): batch 5166dbc9 running (11-05 backfill): 1 job in `chunking` at stage `images` with a live lease, 149 queued
  (+1 images, +1 write), 44 ready, 26 failed; older batches 1e3f08a5, 49507272, 74689124, f9e503e0 failed 3 each; 81468ac2 ready 11.
  No job at the publish stage. Function replacement is transactional; an in-flight call finishes on the old body.

## Apply (2026-12-05)

| Migration | Start | End | HTTP | Result |
| --- | --- | --- | --- | --- |
| 1028 | 14:11:40Z | 14:11:41Z | 201 | `[]` |
| 1029 | 14:11:49Z | 14:11:50Z | 201 | `[]` |
| 1030 | 14:11:58Z | 14:11:58Z | 201 | `[]` |
| 1031 | 14:12:08Z | 14:12:08Z | 201 | `[]` |

## Read-backs (read-only, after each call)

- After 1028: has_1028_setter true; anon EXECUTE on rag_set_document_fields false; service_role EXECUTE on rag_retry_ingestion_job true.
- After 1029: has_1029 true, has_1028_setter true; anon EXECUTE on rag_mark_document_failed false; authenticated on rag_set_document_fields false.
- After 1030: has_1030 true, has_1029 true; anon on rag_advance_ingestion_job false; authenticated on rag_fail_ingestion_job false; service_role on advance true.
- After 1031: exactly the 14 writers of 1031 carry `search_path="" | statement_timeout=60s`. Seven functions carry `statement_timeout=120s`
  from older migrations (rag_activate_chunking_profile, rag_activate_embedding_binding, rag_activate_embedding_profile,
  rag_finetune_clear_slot, rag_rollback_chunking_profile, rag_rollback_embedding_binding, rag_rollback_embedding_profile); untouched.
- Role configs unchanged (authenticator 8s as above; service_role null).
- Ingestion after apply (14:12Z): batch 5166dbc9 still progressing (1 chunking with live lease, 151 queued, 44 ready, 26 failed; last update 14:12:06Z).

## Notes

- The failed count of batch 5166dbc9 went from 20+6 (stage images) to 26 total between preflight and read-back; the same 26, not new failures
  from this apply (no failure was written between the two reads beyond what the running worker writes). Retrying failed jobs is the 11-05 executor's call.
