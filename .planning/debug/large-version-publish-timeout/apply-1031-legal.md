# Apply record: migration 1031 on the legal project (qxtrsysycjypvnamozzt)

- Code: main @ e33d51e9 (train 80 merge).
- Body: `supabase/migrations/1031_large_version_writer_timeouts.sql`, sha256 2c829917d3f1419fe998c16a9382ce4a1cde7488b019a62cd292c6a44786fd73; byte-identical to the 1031 section of `train80-live.sql`.
- Owner confirmation typed in the desk session: 「应用 1031 到法律库」.
- Project: legal only. No other database touched; 1027 not applied.

## Prechecks (read-only, 2026-12-05T12:50:40Z)

- has_1029 true, has_1030 true; functions with statement_timeout=60s: 0.
- 14/14 writer signatures present, each proconfig `search_path=""` only.
- authenticator: `session_preload_libraries=supautils, safeupdate`, `statement_timeout=8s`, `lock_timeout=8s`; service_role: null.
- ingestion_jobs: batch 0dd25ee0 (10-05) ready 691, failed 6; batch 01e98302 ready 20; no running job, no live lease.

## Apply

- 2026-12-05T12:51:15Z to 12:51:16Z, Management API write endpoint, file verbatim (BEGIN … COMMIT; NOTIFY pgrst). HTTP 201, result `[]`.

## Read-backs (read-only, 2026-12-05T12:51:20Z)

- 14 rows with `statement_timeout=60s`, each proconfig `search_path=""`, `statement_timeout=60s`: the 14 listed in 1031, no others.
- Role configs unchanged (authenticator 8s as above; service_role null).
- ingestion_jobs unchanged (same counts, no live lease).

## Next (not part of this desk)

- Decision 46 (a): re-queue the 6 failed jobs of batch 0dd25ee0 with `rag_retry_ingestion_job` and run the worker.
