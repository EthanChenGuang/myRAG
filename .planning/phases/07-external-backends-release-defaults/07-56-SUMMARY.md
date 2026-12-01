---
phase: 07-external-backends-release-defaults
plan: 56
status: complete
gap_closure: true
completed: 2026-12-01
---

# 07-56 — Readiness migration 0748 applied live (summary)

Gap closure for SEC-12 and RET-06. Both live projects have the 0742 access-group sync and the 0748 readiness function, and both answer `ready`. This session changed nothing on either database: the medical check below was read-only, and the PROD apply was done earlier by the owner.

## PROD (project `ppvywaxrycaxrtrrditl`)

Source: `log/prod-actions.md` on branch `origin/ops/owner-actions` (tip `4ec586e0`), entry "2026-11-28 PROD train 47 (owner said 跑)".

- Applied as `train47_0748_vector_sync_access_readiness`, verbatim from `ops/sql/train47-live.sql` (`efc09361`). md5 match: `29b8218211e66eda656ccc0e73d1aaab`.
- Verify: one function row, `security_definer` false, `search_path=""`, service_role may execute, anon and authenticated may not; as service_role `rag_vector_sync_access_readiness()` returns `ready true, reasons {}, objects {}`.
- DROPs: none; no row written.
- Later read-only smoke (same log, "PROD read-only smoke"): `rag_vector_sync_access_readiness` ready; `schema_migrations` 240 rows, newest `train47_0748`.
- 0742 on PROD: applied in train 43 (2026-11-28, same log).

## Medical project (`fsgaeysipkukqoocgzbx`)

Read-only checks through the Supabase Management API, 2026-12-01:

- `select * from public.rag_vector_sync_access_readiness();` → `ready: true`, `reasons: []`, `objects: []`.
- `supabase_migrations.schema_migrations` records `20261128144607 eval_train43_0742_vector_sync_access_groups` and `20261128154619 eval_train47_0748_vector_sync_access_readiness`.

## Not covered

The anon-refusal REST call (step 4) and `npm run rag:vector-sync -- status` (step 6) were not run here. The PROD log records the grants (anon and authenticated false); the medical project's grants were not re-read.
