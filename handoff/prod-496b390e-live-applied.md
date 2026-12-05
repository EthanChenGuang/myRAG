# Production release 496b390e — applied on myRAG prod

- Database: Supabase project `ppvywaxrycaxrtrrditl` (myRAG production, multi-tenant). The medical, legal and finance projects were not touched.
- Plan: `handoff/prod-release-496b390e.md` on `ops/prod-release-plan`, run from step 0c. Migration files were read from origin/main at `496b390e0de7fbee0ee8c96591c726417c78a79d`.
- How: Supabase connector `execute_sql`. Each file's body (the text between `BEGIN;` and `COMMIT;`) ran inside a `DO` block that checked its SHA-256 before `EXECUTE`. A failed check would have applied nothing. Every check passed on the first try. Files that end with `NOTIFY pgrst, 'reload schema';` had it sent as a separate statement in the same call.
- `supabase_migrations.schema_migrations`: this desk wrote no rows (currently 244 rows).
- Not done here: no deploy, no environment change. 1027 was not applied (optional, needs the owner's "生产库装 1027"). The legal-only no-op UPDATE sections of train84-live.sql were not run.
- No errors and no retries.

## Step 0c and the 3a detour

Step 0c first run: missing 1018, 1020, 1021, 1022. Following section 3a, these were applied first, then 0410 was re-run:

| File | Result |
|---|---|
| 1018 (ffce483f) | `rag_finetune_version_taint_guard` body sha 97cdb3a53947cf22…; service_role only |
| 1020 (a6bca9d0) | `rag_finetune_export_vectors` VOLATILE |
| 1021 (a40f6d19, payload 14a177ab…a16d) | `rag_injection_verdicts`: 8 columns, 6 constraints, RLS on, 0 policies, 0 rows, service_role only. The live purge bodies equalled 0747's before the run. Six bodies match the file (read 4147b91f, write 2f7c538e, hook 43eb588f, inventory 63b08a17, foreign_stores b203699c, verify 02d976b4). Store inventory has 58 rows. Functions 768 → 771 |
| 1022 (4566cc06) | body sha 956962318e9975ab…; `idx_document_chunks_tenant_current_id` valid (with the is_current/status predicate, replaced in 8a) |
| 0410 (a817d3d9) | no-op: ACL fingerprint 7f262311424c8f2d7570ceee56b02c5a before and after; 771 functions |

Step 0c re-run: 0 rows. Steps 0 and 0b gave the expected results (blocking_indexes 1 until 8a).

## Steps 1–10

| Step | File | Result |
|---|---|---|
| 1 | `idx_document_chunks_live_profile` CONCURRENTLY | valid |
| 2 | 1026 (073b67d3, payload e8341ee4…6d34) | both functions have 1 overload each, live_profile true, anon/auth false, service true; bodies 890e2e9b (18063 chars), 0abb2618 (18683 chars) |
| 3 | 1028 (a8f44860, payload 9587d8b6…6e33) | applied; its bodies were then replaced by 1029 and 1030, as the plan expects |
| 4 | 1029 (c7404fb6, payload b1bf1b6d…4a1c) | applied |
| 5 | 1030 (payload a318cfec…2f10) | applied |
| check 3–5 | | g1029_fields true, g1030_retry true, grants_ok true, path_ok true. Bodies: set_document_fields 0a2ce83599ad6559/9326, mark_document_failed 0910dd8cae735308/1137, retry_ingestion_job 63086070be2710d9/2322, advance_ingestion_job 081dd9855918b848/5896, fail_ingestion_job 3b61f206eca8a3ad/2203 (all equal the file) |
| 6 | 1031 (7f58400a, payload 6a05ebc5…093e) | applied |
| 7 | 1032 (20ede5a8, payload 7be2ad87…6682) | applied |
| check 6–7 | | missing_60s 0, names_found 35, sync_page true. All 10 bodies equal the file (page_begin f1e35ac8, page_room fb24e6a4, page_spend 9d7f2034, rebuild_activate a356a45c, rebuild_rollback 60396e79, publish_tenant 24b001a6, restore_tenant 4454afdb, rebuild_sync aa9766ce, set_tenant c95fbb9c, sync_page 6323e82c). The four new functions are service_role only. Role settings: anon statement_timeout=3s; authenticated 8s; authenticator 8s plus lock_timeout 8s and session_preload_libraries supautils, safeupdate; service_role none |
| 8a(i) | live_profile swap | `_1033` built CONCURRENTLY and valid → old index dropped CONCURRENTLY → renamed |
| 8a(ii) | tenant_current_id, "present" branch (the 1022 index had the is_current/status predicate) | `_1033` built CONCURRENTLY and valid → old index dropped CONCURRENTLY → renamed |
| 8b | 1033 (9a33b13f, payload cb102f5c…a187) | reloptions `{fillfactor=50}`; tenant_current_id `(tenant_key, id) WHERE ((embedding IS NOT NULL) AND (id IS NOT NULL))`; live_profile `(tenant_key, chunking_profile_id) WHERE (lexical_tsv IS NOT NULL)`; blocking_indexes 0; invalid_indexes 0 |
| 9 | 1027 | not applied (optional) |
| 10 | `NOTIFY pgrst, 'reload schema'` | sent |

## Final state

- Public functions: 771 → 775. 1032 added four: `rag_rebuild_page_begin`, `rag_rebuild_page_room`, `rag_rebuild_page_spend`, `rag_rollout_rebuild_sync_page`. The plan expected one (only `sync_page`). The three page helpers also come from 1032 and are service_role only.
- anon-executable 156 and authenticated-executable 169, the same as before the release, so no function became newly callable.
- Public function ACL fingerprint after the release: `7b3c67a04055bf641239405c61bd5109` (md5 over `regprocedure|proacl`; it includes the four new functions).

## Left for the owner

- Run `rag-release-gate` for 496b390e, then `promote-production`, by hand. Also the three owner pre-release checks in the plan.
- Open (seen earlier, no action taken): `rls_auto_enable()` is SECURITY DEFINER and anon can execute it; 0410 lists `rag_caller_is_access_admin()` for anon, but live anon cannot execute it; `update_document_url_by_filename(text,text)` does not exist live.
