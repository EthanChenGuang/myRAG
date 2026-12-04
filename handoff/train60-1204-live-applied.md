# Train 60 (round of 2026-12-04) live apply: SUMMARY (2026-12-04)

Order file: handoff/train60-1204-live.sql. Owner approval: in the owner desk session, one "跑" per file, before each write.
Target: PROD only (ppvywaxrycaxrtrrditl, myRAG, multi-tenant), via the Supabase connector (`execute_sql`). The medical project fsgaeysipkukqoocgzbx was not touched (it is not visible to this connector). No deploy, no environment change.
Files: read from origin/main fdad302c (train 65 merged).

## Pre-checks (read-only)

- 0990 `rag_review_access_sets(text, jsonb, uuid[], boolean)`, 0934 `rag_caller_reads_access_sets(text, jsonb)`, `rag_access_enforced()`, `rag_assert_tenant_key(text)`: present.
- `access_groups` on documents, document_chunks, document_parents: present. `rag_review_items` with `access_sets`: present, 0 rows.
- `rag_source_recheck`: one overload, `(text, uuid[])`, SECURITY DEFINER, search_path "".
- `rag_access_enforced()` = false before and after.
- 0993 function and trigger: absent before the apply.

## Applied

| Order | File (origin/main blob) | Result | Post-check |
|---|---|---|---|
| 1 | 0993_review_items_relabel_access_sets (73a118d2) | no error | V0993-a: 1 row, prosecdef false, search_path "". V0993-b: 1 row, tgenabled O, shape_ok true. V0993-c: anon false, authenticated false, service_role true. Backfill changed no row (rag_review_items has 0 rows) |
| 2 | 1023_source_recheck_access_groups (b3b7ab60) | no error | V1023-a: exactly one overload `rag_source_recheck(text,uuid[],text[],boolean)`, prosecdef true, search_path "". V1023-b: anon false, authenticated false, service_role true. V1023-c: true |
| 3 | 0410_security_definer_rpc_grants (a817d3d9) | no error | V0993-c and V1023-b unchanged. 768 public functions before and after. The only grant changes are the six base functions of 1024 (see below) |

## Notes

- 0410 on origin/main already carries the 1024 block (train 61 merged), so step 3 also applied the 1024 grants: anon lost EXECUTE on check_storage_quota, get_user_workspace_summary, get_workspace_type, set_last_updated_timestamp, update_org_storage, update_updated_at_column; authenticated lost it on the three trigger functions. Public function ACL fingerprint (md5 over signature and proacl): 244fa51ad09e236305bce42ed3443cd9 before, 974ff606aef516a3573bd1cc3de09c09 after.
- How 0410 was sent: the Management API query endpoint refused this session's token (403), so the file went through the connector. Its 322 entries were sent as a compact list and the statements were rebuilt in the database; they were executed only after their SHA-256 matched the file from origin/main with comment lines removed and whitespace collapsed (67de9b4024ddb2ef44227efb63d116bbdfdf252850735e0c9cddecdaf7a44b34). The file's own BEGIN and COMMIT were not sent; the whole file ran inside one DO block, so still one transaction. A read-only rehearsal of the rebuild matched before the run.
- The guarded `DROP FUNCTION rag_fail_ingestion_job(uuid, text, text, boolean)` in 0410 did not fire: only the five-argument overload exists live.
- No row was written to `supabase_migrations.schema_migrations`: 0993 and 1023 were run with `execute_sql` exactly as committed, not with `apply_migration`. The earlier train 60 record lists a version per file; this round has none.
- Not changed, seen in the grant comparison: `rls_auto_enable()` is SECURITY DEFINER and executable by anon (0410 does not list it); `rag_caller_is_access_admin()` is in 0410's anon list but is not among the functions anon can execute live, before or after (not investigated further).
- App side: `rag_access_enforced()` is false, so the two-argument calls of the live app resolve to the new four-argument function through its defaults.
