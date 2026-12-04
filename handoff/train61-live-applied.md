# Train 61 live apply: SUMMARY (2026-12-04)

Order file: handoff/train61-live.sql. Owner approval: in the owner desk session, one "跑" per file, before each write.
Target: PROD only (ppvywaxrycaxrtrrditl, myRAG, multi-tenant), via the Supabase connector (`execute_sql`). The medical project fsgaeysipkukqoocgzbx was not touched. No deploy, no environment change.
Files: read from origin/main fdad302c. Applied right after the train 60 round of the same day (handoff/train60-1204-live-applied.md).

## State before

The 0410 run of the train 60 round (origin/main version, which already carries the 1024 block) had set the 1024 grants. V1024-a therefore already read as expected before 1024 itself ran. Before that 0410 run, all six existing functions were executable by anon, authenticated and service_role.

## Applied

| Order | File (origin/main blob) | Result | Post-check |
|---|---|---|---|
| 1 | 1024_base_invoker_function_grants (1fb82c44) | no error | V1024-a as expected (table below). ACL fingerprint unchanged (974ff606aef516a3573bd1cc3de09c09): no-op on top of 0410 |
| 2 | 0410_security_definer_rpc_grants (a817d3d9), re-run | no error | ACL fingerprint unchanged, 768 public functions; V0993-a/b/c, V1023-a/b/c and V1024-a all as expected |

V1024-a (final):

| Function | anon | authenticated | service_role |
|---|---|---|---|
| check_storage_quota(uuid,bigint) | false | true | true |
| get_user_workspace_summary() | false | true | true |
| get_workspace_type(uuid) | false | true | true |
| set_last_updated_timestamp() | false | false | true |
| update_org_storage() | false | false | true |
| update_updated_at_column() | false | false | true |

## Notes

- `update_document_url_by_filename(text, text)` does not exist live; its guarded entry was skipped. Six of the seven functions exist.
- 0410 was sent the same way as in the train 60 round: entries as a compact list, statements rebuilt in the database and executed only after the SHA-256 match with the origin/main file (67de9b4024ddb2ef44227efb63d116bbdfdf252850735e0c9cddecdaf7a44b34), one transaction.
- No row was written to `supabase_migrations.schema_migrations` (run with `execute_sql`, not `apply_migration`).
- `rag_access_enforced()` is still false.
