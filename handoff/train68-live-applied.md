# Train 68 live apply: SUMMARY (2026-12-05)

Order file: handoff/train68-live.sql. Owner approval: in the owner desk session, before each write (1025, then "跑" for 0410).
Target: PROD only (ppvywaxrycaxrtrrditl, myRAG, multi-tenant), via the Supabase connector (`execute_sql`). The medical project fsgaeysipkukqoocgzbx was not touched. No deploy, no environment change.
Files: read from origin/main 80fec8dc (train 82 merged); both blobs are the same as at 55691887 (train 68).

## Pre-checks (read-only, 2026-12-04 and again right before the apply)

- V1025-pre: one row, `pause_reason` (0729 applied).
- `rag_source_reconcile_run_record(text, uuid, text, text, jsonb, text[])`: present with the inserting body, SECURITY DEFINER, search_path "", service_role only, same return type as 1025.
- `rag_ingest_assert_tenant_key(text)`, `rag_nango_owner_tenant_key(uuid)` and the `nango_connections` columns the body uses: present.
- `rag_source_reconcile_runs`: 0 rows.

## Applied

| Order | File (origin/main blob) | Result | Post-check |
|---|---|---|---|
| 1 | 1025_source_reconcile_run_merge (f3f5d63f) | no error | V1025-a: has_merge true, definer true, search_path_empty true. V1025-b: anon false, authenticated false, service_role true. V1025-c: 0 rows. Live prosrc SHA-256 equals the function body in the file (3c41cadf5c0ce66b677629bf288c0e4307ae54ff28a9e7bb080434a10ccf0186) |
| 2 | 0410_security_definer_rpc_grants (a817d3d9), re-run | no error | No-op: 768 public functions, ACL fingerprint unchanged (974ff606aef516a3573bd1cc3de09c09). V1025-a/b/c unchanged |

## Notes

- 0410 is the same file as in the train 60 and 61 rounds and was sent the same way: entries as a compact list, statements rebuilt in the database and executed only after the SHA-256 match with the origin/main file (67de9b4024ddb2ef44227efb63d116bbdfdf252850735e0c9cddecdaf7a44b34), one transaction.
- No row was written to `supabase_migrations.schema_migrations` (run with `execute_sql`, not `apply_migration`).
- `rag_source_reconcile_runs` still has 0 rows, so no existing run was affected.
- The app was not deployed from this desk. 1025 keeps the function signature, so the live app keeps calling it as before.
