# Phase 10 (Legal): site record (plan 10-04)

Legal project: `myrag-legal`, reference sha256 prefix `aa0159ea` (plain reference in the orchestrator ledger only). Target check before every call: the reference equals the legal reference of plan 10-01 and is neither the production nor the medical reference: passed 2026-12-04.

`stop-answers --plan 10-04` before the first call: ok.

## Task 1: schema

schema commit: `035d893d5` (`origin/main` tip on 2026-12-04, "Merge pull request #181"); the SQL files were read from a detached worktree of that commit, nothing merged into this branch.

Empty check before the first write (read query, 2026-12-04T00:35Z, before the first write at 00:35:36Z): schema `public` held no table; schemas present were `auth`, `extensions`, `realtime`, `storage`, `vault` only; `supabase_migrations` did not exist.

Apply order: `supabase/multi-tenant-setup.sql`, then the 152 files of `bash scripts/setup-database.sh --list-migrations multi-tenant` (233 files) that the setup file does not fold, in the listed order. The folded set is the one of `tests/rag-db/schema-equality.test.mts` (`FOLDED_MIGRATION`: 0301-0320, 0351-0359, 0401-0413, 0420-0425, 0440-0442, 0471-0473, 0501-0502, 0531-0537, 0601-0603, 0651-0654, 0701-0707), which matches AGENTS.md section 6. AGENTS.md prescribes no order other than plain number order for a fresh apply (its 0932/0936/0938, 0747/1015, 1012/1013 and 08xx/09xx notes are re-run rules, and number order already satisfies them); its one fresh-apply addition, "then re-run 0410" after the 0920 block and 0940-0945, is followed by a closing run of `0410_security_definer_rpc_grants.sql` (idempotent, every function guarded) after each pass.

First apply: one `POST /v1/projects/<ref>/database/migrations` per file, named `legal_<file stem>`, 154 calls, every one HTTP 200; `supabase_migrations.schema_migrations` then holds 154 rows, all `legal_*`.
Re-apply: the 152 non-folded files once more in the same order through `POST /v1/projects/<ref>/database/query` (not recorded as new migrations), then 0410: 153 calls, every one HTTP 201, no error. The endpoint answers SQL errors with HTTP 400 (checked with a read-only `select 1/0`), so 201 means the file ran. The setup file is not re-run (LIVE-RUNBOOK: never re-run a setup file on an existing database).

re-apply errors: 0

| # | File | First apply (POST /database/migrations, name `legal_<file>`) | Re-apply (POST /database/query) |
|---|---|---|---|
| 1 | `supabase/multi-tenant-setup.sql` | 200 ok | not re-applied (setup file is never re-run on an existing database) |
| 2 | `supabase/migrations/0426_quarantined_job_keeps_document.sql` | 200 ok | 201 ok |
| 3 | `supabase/migrations/0427_parse_attempt_cost_key.sql` | 200 ok | 201 ok |
| 4 | `supabase/migrations/0428_batch_budget_hard_stop.sql` | 200 ok | 201 ok |
| 5 | `supabase/migrations/0708_vector_sync_status.sql` | 200 ok | 201 ok |
| 6 | `supabase/migrations/0709_backend_index_state_counts.sql` | 200 ok | 201 ok |
| 7 | `supabase/migrations/0720_source_sync_columns.sql` | 200 ok | 201 ok |
| 8 | `supabase/migrations/0721_source_reconcile_runs.sql` | 200 ok | 201 ok |
| 9 | `supabase/migrations/0721_source_reconcile_runs.multi-tenant.sql` | 200 ok | 201 ok |
| 10 | `supabase/migrations/0722_source_delta_tokens.sql` | 200 ok | 201 ok |
| 11 | `supabase/migrations/0723_source_recheck.sql` | 200 ok | 201 ok |
| 12 | `supabase/migrations/0724_purge_citation_scrub.sql` | 200 ok | 201 ok |
| 13 | `supabase/migrations/0724_purge_citation_scrub.multi-tenant.sql` | 200 ok | 201 ok |
| 14 | `supabase/migrations/0726_purge_audit.sql` | 200 ok | 201 ok |
| 15 | `supabase/migrations/0727_purge_lineage.sql` | 200 ok | 201 ok |
| 16 | `supabase/migrations/0728_purge_foreign_stores.sql` | 200 ok | 201 ok |
| 17 | `supabase/migrations/0729_source_purge_daily_cap.sql` | 200 ok | 201 ok |
| 18 | `supabase/migrations/0740_vector_sync_purge.sql` | 200 ok | 201 ok |
| 19 | `supabase/migrations/0741_red_team_review_cases.sql` | 200 ok | 201 ok |
| 20 | `supabase/migrations/0742_vector_sync_access_groups.sql` | 200 ok | 201 ok |
| 21 | `supabase/migrations/0743_language_quality_cells.sql` | 200 ok | 201 ok |
| 22 | `supabase/migrations/0744_rag_rollouts.sql` | 200 ok | 201 ok |
| 23 | `supabase/migrations/0745_language_add_candidates.sql` | 200 ok | 201 ok |
| 24 | `supabase/migrations/0746_purge_lexical_stats.sql` | 200 ok | 201 ok |
| 25 | `supabase/migrations/0747_purge_gap_closure.sql` | 200 ok | 201 ok |
| 26 | `supabase/migrations/0747_purge_gap_closure.multi-tenant.sql` | 200 ok | 201 ok |
| 27 | `supabase/migrations/0748_vector_sync_access_readiness.sql` | 200 ok | 201 ok |
| 28 | `supabase/migrations/0801_phase32_columns_checks.sql` | 200 ok | 201 ok |
| 29 | `supabase/migrations/0802_hybrid_search_scopes_dates_und.sql` | 200 ok | 201 ok |
| 30 | `supabase/migrations/0803_publish_hold.sql` | 200 ok | 201 ok |
| 31 | `supabase/migrations/0804_quarantine_reasons.sql` | 200 ok | 201 ok |
| 32 | `supabase/migrations/0805_scope_tags.sql` | 200 ok | 201 ok |
| 33 | `supabase/migrations/0806_supersession.sql` | 200 ok | 201 ok |
| 34 | `supabase/migrations/0807_effective_dates.sql` | 200 ok | 201 ok |
| 35 | `supabase/migrations/0808_fingerprint_impact.sql` | 200 ok | 201 ok |
| 36 | `supabase/migrations/0809_rebuild_batches.sql` | 200 ok | 201 ok |
| 37 | `supabase/migrations/0810_chunk_translations.sql` | 200 ok | 201 ok |
| 38 | `supabase/migrations/0811_bge_m3_profile.sql` | 200 ok | 201 ok |
| 39 | `supabase/migrations/0812_chunk_language.sql` | 200 ok | 201 ok |
| 40 | `supabase/migrations/0813_caption_language_recaption.sql` | 200 ok | 201 ok |
| 41 | `supabase/migrations/0814_upload_approval_org_admins.sql` | 200 ok | 201 ok |
| 42 | `supabase/migrations/0815_relex_table_candidates.sql` | 200 ok | 201 ok |
| 43 | `supabase/migrations/0816_translation_settings_org_admins.sql` | 200 ok | 201 ok |
| 44 | `supabase/migrations/0817_released_link_targets.sql` | 200 ok | 201 ok |
| 45 | `supabase/migrations/0818_upload_scopes.sql` | 200 ok | 201 ok |
| 46 | `supabase/migrations/0819_supersession_peers.sql` | 200 ok | 201 ok |
| 47 | `supabase/migrations/0820_chunk_translation_producer.sql` | 200 ok | 201 ok |
| 48 | `supabase/migrations/0821_translation_query_state.sql` | 200 ok | 201 ok |
| 49 | `supabase/migrations/0822_rescan_candidates.sql` | 200 ok | 201 ok |
| 50 | `supabase/migrations/0851_lexical_dict_version.sql` | 200 ok | 201 ok |
| 51 | `supabase/migrations/0852_rag_table_rows.sql` | 200 ok | 201 ok |
| 52 | `supabase/migrations/0853_dup_clusters.sql` | 200 ok | 201 ok |
| 53 | `supabase/migrations/0854_identifier_index.sql` | 200 ok | 201 ok |
| 54 | `supabase/migrations/0855_document_versions.sql` | 200 ok | 201 ok |
| 55 | `supabase/migrations/0856_hybrid_search_42.sql` | 200 ok | 201 ok |
| 56 | `supabase/migrations/0857_dup_cluster_functions.sql` | 200 ok | 201 ok |
| 57 | `supabase/migrations/0858_identifier_functions.sql` | 200 ok | 201 ok |
| 58 | `supabase/migrations/0859_relex_dictionary.sql` | 200 ok | 201 ok |
| 59 | `supabase/migrations/0860_write_indexers.sql` | 200 ok | 201 ok |
| 60 | `supabase/migrations/0861_table_lookup.sql` | 200 ok | 201 ok |
| 61 | `supabase/migrations/0862_dup_cluster_sources.sql` | 200 ok | 201 ok |
| 62 | `supabase/migrations/0863_retrieval_log_redundancy.sql` | 200 ok | 201 ok |
| 63 | `supabase/migrations/0864_purge_hooks.sql` | 200 ok | 201 ok |
| 64 | `supabase/migrations/0865_claim_resume_status_for_stage.sql` | 200 ok | 201 ok |
| 65 | `supabase/migrations/0900_lexical_stats_schema.sql` | 200 ok | 201 ok |
| 66 | `supabase/migrations/0901_lexical_stats_triggers.sql` | 200 ok | 201 ok |
| 67 | `supabase/migrations/0902_lexical_stats_functions.sql` | 200 ok | 201 ok |
| 68 | `supabase/migrations/0903_lexical_stats_purge_hook.sql` | 200 ok | 201 ok |
| 69 | `supabase/migrations/0904_bm25_search_chunks.sql` | 200 ok | 201 ok |
| 70 | `supabase/migrations/0905_lexical_cluster_df.sql` | 200 ok | 201 ok |
| 71 | `supabase/migrations/0906_lexical_rerank_stats.sql` | 200 ok | 201 ok |
| 72 | `supabase/migrations/0920_access_groups_tables.sql` | 200 ok | 201 ok |
| 73 | `supabase/migrations/0920_access_groups_tables.multi-tenant.sql` | 200 ok | 201 ok |
| 74 | `supabase/migrations/0921_access_groups_columns.sql` | 200 ok | 201 ok |
| 75 | `supabase/migrations/0922_access_resolution.sql` | 200 ok | 201 ok |
| 76 | `supabase/migrations/0923_access_labels_and_resolution.sql` | 200 ok | 201 ok |
| 77 | `supabase/migrations/0924_access_admin.sql` | 200 ok | 201 ok |
| 78 | `supabase/migrations/0925_access_connectors.sql` | 200 ok | 201 ok |
| 79 | `supabase/migrations/0926_access_rls.sql` | 200 ok | 201 ok |
| 80 | `supabase/migrations/0926_access_rls.multi-tenant.sql` | 200 ok | 201 ok |
| 81 | `supabase/migrations/0927_access_review_fixes.sql` | 200 ok | 201 ok |
| 82 | `supabase/migrations/0927_access_review_fixes.multi-tenant.sql` | 200 ok | 201 ok |
| 83 | `supabase/migrations/0930_access_retrieval_functions.sql` | 200 ok | 201 ok |
| 84 | `supabase/migrations/0930_access_retrieval_functions.multi-tenant.sql` | 200 ok | 201 ok |
| 85 | `supabase/migrations/0931_access_derived_stores.sql` | 200 ok | 201 ok |
| 86 | `supabase/migrations/0932_access_bm25_search.sql` | 200 ok | 201 ok |
| 87 | `supabase/migrations/0933_access_seam_legs.sql` | 200 ok | 201 ok |
| 88 | `supabase/migrations/0934_access_derived_stores_sets.sql` | 200 ok | 201 ok |
| 89 | `supabase/migrations/0935_bm25_search_cluster_df.sql` | 200 ok | 201 ok |
| 90 | `supabase/migrations/0936_identifier_document_filter.sql` | 200 ok | 201 ok |
| 91 | `supabase/migrations/0937_phase32_column_guard.sql` | 200 ok | 201 ok |
| 92 | `supabase/migrations/0938_bm25_search_df_mode.sql` | 200 ok | 201 ok |
| 93 | `supabase/migrations/0940_rag_answer_checks.sql` | 200 ok | 201 ok |
| 94 | `supabase/migrations/0941_documents_version_label.sql` | 200 ok | 201 ok |
| 95 | `supabase/migrations/0942_rag_security_events.sql` | 200 ok | 201 ok |
| 96 | `supabase/migrations/0943_rag_security_alerts_holds.sql` | 200 ok | 201 ok |
| 97 | `supabase/migrations/0944_rag_review_reasons_phase52.sql` | 200 ok | 201 ok |
| 98 | `supabase/migrations/0945_rag_security_admin_keys.sql` | 200 ok | 201 ok |
| 99 | `supabase/migrations/0950_calc_review_reasons.sql` | 200 ok | 201 ok |
| 100 | `supabase/migrations/0960_rag_config_change_records.sql` | 200 ok | 201 ok |
| 101 | `supabase/migrations/0961_rag_eval_run_requests.sql` | 200 ok | 201 ok |
| 102 | `supabase/migrations/0962_rag_monitor_daily.sql` | 200 ok | 201 ok |
| 103 | `supabase/migrations/0963_rag_monitor_alerts.sql` | 200 ok | 201 ok |
| 104 | `supabase/migrations/0964_rag_online_judge_scores.sql` | 200 ok | 201 ok |
| 105 | `supabase/migrations/0965_rag_judge_labels.sql` | 200 ok | 201 ok |
| 106 | `supabase/migrations/0966_rag_query_clusters.sql` | 200 ok | 201 ok |
| 107 | `supabase/migrations/0967_rag_review_item_strata.sql` | 200 ok | 201 ok |
| 108 | `supabase/migrations/0968_rag_drift_weekly.sql` | 200 ok | 201 ok |
| 109 | `supabase/migrations/0969_rag_golden_evidence_index.sql` | 200 ok | 201 ok |
| 110 | `supabase/migrations/0970_rag_pilot_users.sql` | 200 ok | 201 ok |
| 111 | `supabase/migrations/0971_rag_monitor_aggregate.sql` | 200 ok | 201 ok |
| 112 | `supabase/migrations/0972_rag_monitor_alert_evidence.sql` | 200 ok | 201 ok |
| 113 | `supabase/migrations/0973_rag_monitor_cluster_shares.sql` | 200 ok | 201 ok |
| 114 | `supabase/migrations/0974_rag_review_items_re_review.sql` | 200 ok | 201 ok |
| 115 | `supabase/migrations/0975_rag_monitor_runs.sql` | 200 ok | 201 ok |
| 116 | `supabase/migrations/0976_rag_purge_hook_golden_items.sql` | 200 ok | 201 ok |
| 117 | `supabase/migrations/0977_rag_pilot_user_resolve.sql` | 200 ok | 201 ok |
| 118 | `supabase/migrations/0978_rag_monitor_alert_cluster_ids.sql` | 200 ok | 201 ok |
| 119 | `supabase/migrations/0980_term_translation_target.sql` | 200 ok | 201 ok |
| 120 | `supabase/migrations/0981_tenant_doc_types.sql` | 200 ok | 201 ok |
| 121 | `supabase/migrations/0982_scope_gate_tables.sql` | 200 ok | 201 ok |
| 122 | `supabase/migrations/0983_scope_gate_functions.sql` | 200 ok | 201 ok |
| 123 | `supabase/migrations/0984_review_items_access_sets.sql` | 200 ok | 201 ok |
| 124 | `supabase/migrations/0985_translation_gap_glossary_reason.sql` | 200 ok | 201 ok |
| 125 | `supabase/migrations/0986_tenant_doc_types_access.sql` | 200 ok | 201 ok |
| 126 | `supabase/migrations/0987_scope_centroids_access.sql` | 200 ok | 201 ok |
| 127 | `supabase/migrations/0988_review_items_writers_access_sets.sql` | 200 ok | 201 ok |
| 128 | `supabase/migrations/0989_chats_shared_rls.sql` | 200 ok | 201 ok |
| 129 | `supabase/migrations/0989_chats_shared_rls.multi-tenant.sql` | 200 ok | 201 ok |
| 130 | `supabase/migrations/0990_review_items_hardening.sql` | 200 ok | 201 ok |
| 131 | `supabase/migrations/0991_block_direct_document_insert.sql` | 200 ok | 201 ok |
| 132 | `supabase/migrations/0992_rag_purge_hook_finetune.sql` | 200 ok | 201 ok |
| 133 | `supabase/migrations/1001_phase33_schema.sql` | 200 ok | 201 ok |
| 134 | `supabase/migrations/1002_tenant_rule_functions.sql` | 200 ok | 201 ok |
| 135 | `supabase/migrations/1003_attribute_definitions.sql` | 200 ok | 201 ok |
| 136 | `supabase/migrations/1004_flag_document_review.sql` | 200 ok | 201 ok |
| 137 | `supabase/migrations/1005_attribute_writers.sql` | 200 ok | 201 ok |
| 138 | `supabase/migrations/1006_attribute_header.sql` | 200 ok | 201 ok |
| 139 | `supabase/migrations/1007_attribute_identifier_feed.sql` | 200 ok | 201 ok |
| 140 | `supabase/migrations/1008_attribute_resolver.sql` | 200 ok | 201 ok |
| 141 | `supabase/migrations/1009_phase33_purge.sql` | 200 ok | 201 ok |
| 142 | `supabase/migrations/1010_attribute_resolver_access.sql` | 200 ok | 201 ok |
| 143 | `supabase/migrations/1011_attribute_header_stamp_insert_guard.sql` | 200 ok | 201 ok |
| 144 | `supabase/migrations/1012_connector_microsoft_providers.sql` | 200 ok | 201 ok |
| 145 | `supabase/migrations/1013_source_monitor_alerts.sql` | 200 ok | 201 ok |
| 146 | `supabase/migrations/1014_lexstats_compact_tenant_guard.sql` | 200 ok | 201 ok |
| 147 | `supabase/migrations/1015_purge_hardening.sql` | 200 ok | 201 ok |
| 148 | `supabase/migrations/1016_voice_keyword_fallback.sql` | 200 ok | 201 ok |
| 149 | `supabase/migrations/1017_document_chunk_counts.sql` | 200 ok | 201 ok |
| 150 | `supabase/migrations/1018_finetune_taint_stops_serving.sql` | 200 ok | 201 ok |
| 151 | `supabase/migrations/1020_finetune_export_volatile.sql` | 200 ok | 201 ok |
| 152 | `supabase/migrations/1021_injection_verdicts.sql` | 200 ok | 201 ok |
| 153 | `supabase/migrations/1022_finetune_export_keyset.sql` | 200 ok | 201 ok |
| 154 | `supabase/migrations/0410_security_definer_rpc_grants.sql` | 200 ok (closing re-run of 0410) | 201 ok (closing re-run of 0410) |

schema applied

## Task 2: catalog checks, buckets, anon probes

Read queries through `POST /database/query` (read-only), 2026-12-04T00:42Z to 00:45Z, after both passes. Functions and tables owned by an extension (`vector`, `pg_trgm`) are left out.

- `rag_*` functions in schema `public`: 586
functions without empty search_path: 0
- Client-executable scope, as in the repository's own checks (`tests/helpers/rag-client-grants.ts` and `tests/rag/search-rpc-grants.test.ts`): every SECURITY DEFINER function in `public` (273 of 622 functions), every `rag_*`, `match_chunks_by_profile` and every function with a `p_access_keys` argument. Executable by `anon` or `authenticated`: 16, compared with `AUTHENTICATED_ALLOW_LIST` in `tests/helpers/security-definer-allow-list.ts` by normalised signature, including its `anon` flag:
  - authenticated only: `create_organization_safe(text,text,uuid,boolean)`, `delete_folder(uuid,boolean)`, `get_nango_stats(uuid)`, `is_admin(uuid)`, `is_subscribed(uuid)`, `move_chats_to_folder(uuid[],uuid)`, `share_personal_organization(uuid)`, `rag_caller_reads_access_sets(text,jsonb)`, `rag_ingest_realtime_topic_allowed(text)`, `rag_is_domain_expert(text)`
  - anon and authenticated (allow-list `anon: true`): `check_admin_status()`, `is_org_admin(uuid)`, `is_org_member(uuid,uuid)`, `is_org_owner(uuid)`, `rag_access_enforced()`, `rag_caller_access_keys()` (the Phase 4.3 policy helpers AGENTS.md names; `rag_caller_is_access_admin()` and `kb_writes_locked()` are single-tenant and absent here)
unexpected client-executable functions: 0
- Outside that scope (not definer, not `rag_*`): 7 SECURITY INVOKER functions of the base schema keep the default client EXECUTE and run under the caller's privileges and RLS: `check_storage_quota(uuid,bigint)`, `get_user_workspace_summary()`, `get_workspace_type(uuid)`, `set_last_updated_timestamp()`, `update_document_url_by_filename(text,text)`, `update_org_storage()`, `update_updated_at_column()`. The repository's grant tests do not cover them; listed for completeness, not counted.
- Tables in `public`: 123; tables without RLS: 0
tables without RLS: 0
- Extension `vector` schema: `public`
vector extension schema: public

Buckets (`storage.buckets`): `rag-originals` private (created by the setup file, 0311), `eval-artifacts` absent after the setup, so created private by one write (`insert into storage.buckets (id, name, public) values ('eval-artifacts','eval-artifacts', false) on conflict do nothing`, 2026-12-04T00:43:09Z); both now `public = false`. The other buckets are the base schema's public ones (`3d-models`, `backgrounds`, `chat-images`, `chat-videos`). No `storage.objects` policy names `rag-originals` or `eval-artifacts`, so neither anon nor authenticated reads or lists their objects.
private buckets: rag-originals, eval-artifacts

Anon probes with the project's anon key (read from the Management API into memory for the run only; never printed or stored), 2026-12-04T00:43:38Z to 00:43:43Z:

| Probe | Expected | Result |
|---|---|---|
| `POST rest/v1/rpc/rag_assert_tenant_key` (service role only) | refusal | 401, 42501 permission denied |
| `POST rest/v1/rpc/rag_tenant_language_shares` (service role only) | refusal | 401, 42501 permission denied |
| `POST rest/v1/rpc/rag_purge_retrieval_log` (service role only) | refusal | 401, 42501 permission denied |
| `GET rest/v1/rag_semantic_cache` (RLS on, no policy) | refusal | 401, 42501 permission denied |
| `GET rest/v1/rag_security_events` (RLS on, no policy) | refusal | 401, 42501 permission denied |
| `GET rest/v1/rag_purge_audit` (RLS on, no policy) | refusal | 401, 42501 permission denied |
| `GET storage/v1/bucket` | private buckets not visible | 200, empty list |
| `POST storage/v1/object/list/rag-originals` | nothing listed | 200, empty list (no anon policy on the bucket; it is also empty) |
| `POST storage/v1/object/list/eval-artifacts` | nothing listed | 200, empty list (no anon policy on the bucket; it is also empty) |

anon probes refused: 6 of 6
No user was created.

catalog verified

## Task 3: deployment (OS-04-1)

Preflight OS-04-1 run in the continuation session at head `409df651`, output saved to `eval/golden/private/legal/preflight/preflight-OS-04-1.txt`; last line `ok preflight`.

owner started OS-04-1: 2026-12-04T11:13

The owner typed the go ("部署") in the continuation session at 2026-12-04T11:13Z, after `OPENROUTER_API_KEY` and `OPENAI_API_KEY` were confirmed present (names only). At that word the session pushed `035d893d5` to `legal-site-release` (fast-forward from `20c6b1f8`, no force) at 11:13:26Z; the push is the owner's start by the route of checkpoint step B.2 (route chosen by the orchestrator brief). Vercel built production deployment `dpl_7tBedh3uTjvusSh2BVHCycYPwWHV` from commit `035d893d5b1732f9ba84883a3d96e75c947b1e89`, branch `legal-site-release`, region `dub1`; READY at 2026-12-04T11:19:19Z; aliases are `*.vercel.app` only.

deployed by owner go: 035d893d5

prompt and eval variables: not set

## Task 3: public address, Auth URLs, sign-up (read and recorded 2026-12-04T12:23Z)

- Domain `rag-leg.laoxiang.app` attached to `rag-leg` (added by the orchestrator at 12:15Z on the owner's step C; Vercel project domain read: `verified: true`, no redirect, no branch).
- Supabase `myrag-legal` Auth configuration (two fields read only): Site URL `https://rag-leg.laoxiang.app`, Redirect URLs `https://rag-leg.laoxiang.app/**`. The `.vercel.app` redirect of checkpoint step C.2 was not added; not needed by the plan.
- Auth users of the legal project (counts only): 1 user, 1 confirmed, 1 signed in, created 2026-12-04T12:17Z. The owner's "signed up" reached this session as an orchestrator relay (12:26Z by the orchestrator's clock), not as words typed here; the read above confirms it.

public address verified: rag-leg.laoxiang.app
re-point at go-live: Phase 8 checklist
owner signed up

## Task 4: organisations, operator account, smoke (OS-04-2)

Owner's standing authorization, typed in this session at 2026-12-04T12:24Z: "这几个事情你帮我做，我给你权限。记住，以后这种你能做的事情，就由你自己做，不要再问我。" ("Do these things for me, I give you permission. From now on, do what you can do yourself and stop asking me.") The session treats it as the owner's go for the steps below that it can carry out. Each use is marked "by standing authorization".

Preflight OS-04-2 run at head `a38b3eb3`, output saved to `eval/golden/private/legal/preflight/preflight-OS-04-2.txt`; last line `ok preflight`.

Organisations, created 2026-12-04T12:25:29Z with the application's own write `create_organization_safe(name, slug, owner, false)` as service role (it also inserts the owner's `organization_members` row, role `owner`). They are collaborative (`is_personal = false`, member limit 5), because the operator account joins each one. Tenant keys are shown only as sha256 of `o:<org id>`:

| Org | Role | Tenant key sha256 |
|---|---|---|
| R | R reference index | `7ff7555a9792594c866f341388be476da193d0d8b42168bd211d3146933c6228` |
| L | L legal index (empty) | `c64e3ce02288c9fffd4d37abe303cd4fd00228997933e032a3126cee7f7ff36f` |
| E | E isolation (empty) | `532a63a2fd39a9a7e385f818132d1e7c3aea5ba284e0dfc02552b389a448dad3` |

organisations: 3

owner go W-04-1: 2026-12-04T12:42 (typed in this session: "go W-04-1，你来做冒烟测试"; the report counts were shown first)

Owner handed step OS-04-2 to the session in the same reply ("你来做冒烟测试"): the session asks the smoke question and checks the admin pages with the operator account. This deviates from rule V-13 (session sends no chat request) by the owner's explicit choice.

operator account: created (role only)
operator account: separate from the owner's account (registered query)

owner started OS-04-2: 2026-12-04T12:42 (the owner's reply "你来做冒烟测试" handed the step to the session; preflight OS-04-2 `ok preflight` was run before)

Smoke and admin check, made by the session as the operator account on https://rag-leg.laoxiang.app at the owner's request (deviation from V-13 by owner choice). The operator was signed in with a password grant from the shell, and the session cookie was handed to a headless browser. This container's network proxy breaks the browser's own sign-in ("Forbidden use of secret API key in browser"), while the shell request works, so the cause is local, not the site. Each run set a new password through the Auth admin API, held in memory only and never written.

- Admin: `POST /api/admin/login` 200, `GET /api/admin/check` `isAdmin: true`, `GET /api/admin/status` `isAdmin: true` (settings shown). `GET /api/organizations` lists `Eval reference`, `Legal index`, `Isolation check`, all with role `admin`.
- owner confirmed admin pages: delegated by the owner (reply 2026-12-04T12:42Z); confirmed by the session with the operator account as above
- Smoke (12:45Z): one Italian question on the empty knowledge base, a neutral one about the ordinary limitation period of a contract. The site showed "Informazione non disponibile … Non ho trovato questa informazione nella base di conoscenza. La ricerca web è disattivata …", which is the strict refusal in Italian, not the outage message.
- A second, identical smoke run went out by mistake at about 12:46Z: a session command meant as a no-op re-ran the smoke script. That added one query embedding, below $0.01, with the same refusal expected. No other chat request was sent.

smoke answer: information not available (it)
site smoke passed
