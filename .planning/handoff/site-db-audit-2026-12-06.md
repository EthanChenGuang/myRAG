# Site database audit, 2026-12-06

Read-only audit before the medical, legal and finance sites move from their release branches to `main` (`022b1a6f7`).
All three site release branches (`medical-site-release`, `legal-site-release`, `finance-site-release`) point at `036062be` (train 69).
Queries were SELECT-only catalog reads through the Supabase Management API (`database/query`); nothing was written to any database.

## Method

- `supabase_migrations.schema_migrations` was not trusted (it is incomplete). Each database's catalog was read instead: every function
  (`md5(prosrc)`, identity arguments, `proconfig`), relation, column, index, policy, trigger and CHECK constraint outside the system schemas.
- Every file under `supabase/migrations` numbered 0700 and above (179 files, mode files of the detected mode) was parsed for the functions,
  tables, columns, indexes, policies, triggers and constraints it creates. A function counts as present when the database body hash equals
  that file's body, or a later file's body for the same name (superseded). A different hash is reported with the file whose body the
  database holds (that is how the re-run-order drift shows up).
- Non-body effects were checked separately: `SET statement_timeout` (1031, 1032), volatility (1020), anon EXECUTE grants (1024),
  `document_chunks` fillfactor and index definitions (1033), CHECK-constraint value lists (0720-1013), the 1012 provider list.
- The only `trainNN-live.sql` on `main` is `train95-live.sql` (1034, 1035, 1036); it is covered by the migration rows below.
- The migration files carry no verify queries of their own; the verify queries in the catch-up files are catalog checks written for this
  audit (the 1029, 1030, 1032 markers were tested against legal, which has those files).
- **Prod comparison not done:** the Management API refuses `ppvywaxrycaxrtrrditl` ("does not have the necessary privileges"), so bodies were
  compared with the repository files, not with prod's `md5(prosrc)`.

All three databases are **multi-tenant** (mode files matched: multi 22, single 9).

## Summary

| Site | DB | document_chunks (est.) | Missing | Catch-up file |
| --- | --- | --- | --- | --- |
| medical (rag-med) | `fsgaeysipkukqoocgzbx` | ~289,000 | 14: 0993, 1021, 1023, 1024, 1025, 1028, 1029, 1030, 1031, 1032, 1033, 1034, 1035, 1036 | `site-catchup-medical.sql` |
| legal (rag-leg) | `qxtrsysycjypvnamozzt` | ~63,000 | 7: 0993, 1023, 1024, 1025, 1027, 1034, 1036 | `site-catchup-legal.sql` |
| finance | `muqcvcufvtfwhmrhqdjc` | ~43,000 | 6: 1026, 1027, 1033, 1034, 1035, 1036 | `site-catchup-finance.sql` |

Each catch-up file ends with a re-run of `0410` (main's copy adds the 1034 grants). Everything from 0701 to 1022 that is not listed is
present on that database. Every CHECK constraint of 0700+ files carries its newest value list on all three; 1012 is applied on all three;
1020 (VOLATILE export) is applied on all three.

## Per database

Legend: present = every object found with the expected (or a later file's) body; missing = objects absent; stale = the object exists with an
older file's body or without the file's setting.

### medical `fsgaeysipkukqoocgzbx`

| Migration | State | Evidence |
| --- | --- | --- |
| 0701-0992 | present | except the note on 0707 below |
| 0993 | missing | `rag_access_groups_propagate_review_items` and its trigger absent |
| 1001-1020, 1022 | present | |
| 1021 | missing | `rag_injection_verdicts` table and 3 functions absent; purge inventory functions hold the 0747 bodies |
| 1023 | stale | `rag_source_recheck` holds the 0723 body (no access-group arguments) |
| 1024 | missing | anon can EXECUTE `set_last_updated_timestamp`, `update_org_storage` |
| 1025 | stale | `rag_source_reconcile_run_record` holds the 0721 body |
| 1026, 1027 | present | |
| 1028, 1029, 1030 | stale | `rag_set_document_fields` holds the 0801 body; `rag_advance/fail_ingestion_job` hold 0810 bodies; retry and mark-failed bodies predate 1028 |
| 1031 | missing | none of the 14 writers carries `statement_timeout` |
| 1032 | missing | 4 paging functions absent; 0744/0809 rollout and rebuild bodies; no timeouts on the 21 writers |
| 1033 | missing | `document_chunks` reloptions empty; `idx_document_chunks_live_profile` and `idx_document_chunks_tenant_current_id` still name `is_current`/`status` (the name-only check passes, the definitions do not) |
| 1034 | missing | 3 functions, 2 `embedding_profiles` columns absent |
| 1035, 1036 | stale | `hybrid_search_chunks` and `rag_bm25_search_chunks` hold the 1026 bodies |

Note 0707: `rag_set_backend_index_state` differs from the setup/0707 body by one comment line only (`-- Codes only: ...`); logic is the
same, so it is not listed as missing. A re-run of 0707 would align the hash; not needed.

### legal `qxtrsysycjypvnamozzt`

| Migration | State | Evidence |
| --- | --- | --- |
| 0701-0992 | present | |
| 0993 | missing | `rag_access_groups_propagate_review_items` and its trigger absent |
| 1001-1022 | present | |
| 1023 | stale | `rag_source_recheck` holds the 0723 body |
| 1024 | missing | anon can EXECUTE `set_last_updated_timestamp`, `update_document_url_by_filename`, `update_org_storage` |
| 1025 | stale | `rag_source_reconcile_run_record` holds the 0721 body |
| 1026 | present | |
| 1027 | missing | 13 objects (retire/purge/hold functions) absent |
| 1028-1033 | present | fillfactor 50, no index names `is_current`/`status`, all timeouts set |
| 1034 | missing | 3 functions, 2 columns absent |
| 1035 | present | applied 2026-12-06 (`legal-1035-desk.md`) |
| 1036 | stale | `rag_bm25_search_chunks` holds the 1026 body |

### finance `muqcvcufvtfwhmrhqdjc`

| Migration | State | Evidence |
| --- | --- | --- |
| 0701-1025 | present | |
| 1026 | missing | `hybrid_search_chunks` holds the 0936 body, `rag_bm25_search_chunks` the 0938 body, `idx_document_chunks_live_profile` absent |
| 1027 | missing | 13 objects absent |
| 1028-1032 | present | |
| 1033 | missing | reloptions empty; `idx_document_chunks_tenant_current_id` still names `is_current` |
| 1034 | missing | 3 functions, 2 columns absent |
| 1035 | stale | `hybrid_search_chunks` holds the 0936 body (needs 1026 first) |
| 1036 | stale | `rag_bm25_search_chunks` holds the 0938 body (needs 1026 first) |

## Order and blockers

- medical: 0993, 1021, 1023, 1024, 1025, 1028, 1029, 1030, 1031, 1032, 1033, 1034, 1035, 1036, 0410. 1028 -> 1032 is the AGENTS.md re-run
  chain (never stop after 1028). 1033 on ~289k chunk rows: build its two indexes `CONCURRENTLY` first, as the file header and
  `.planning/debug/legal-supersede-publish/train-live.sql` describe; rows written before 1033 keep packed pages until they move.
- legal: 0993, 1023, 1024, 1025, 1027, 1034, 1036, 0410.
- finance: 1026, 1027, 1033, 1034, 1035, 1036, 0410. 1026 before 1033 (1033 redefines the 1026 index); 1035 and 1036 stop with 55000
  without 1026. Build `idx_document_chunks_live_profile` concurrently before 1026 (file header).
- No blocker found in the catalog: every precondition of the listed files is met on its database today (or by an earlier step in the same
  file). The one open point is the missing prod comparison above.
