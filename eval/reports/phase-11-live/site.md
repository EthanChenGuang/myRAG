# Phase 11 (Finance): site record (plan 11-04)

Finance project: `myrag-finance`, reference sha256 prefix `aac7c337` (plain reference in the orchestrator ledger only). Target check before every call: passed 2026-12-04T18:00Z (`target ok sha256 prefix aac7c337`).

`pushed` and `stop-answers --plan 11-04` before the first call: ok. Decisions read: 3 = `en`, 14 = (a).

## Task 1: schema

schema commit: 036062be6bbbf8c6f58f8753f9850c65e8b3e78c

(`origin/main` tip on 2026-12-04, "Merge pull request #198"; the same commit as the placeholder `finance-site-release` of plan 11-01. SQL files are read from a detached worktree of that commit outside the repository; nothing merged into this branch.)

Empty check (read query, 2026-12-04T18:01Z, before any write): schema `public` holds no table; `supabase_migrations` does not exist; schemas present: auth, extensions, graphql, graphql_public, public, realtime, storage, vault.

The list at the schema commit: `bash scripts/setup-database.sh --list-migrations multi-tenant` gives 237 files; the folded-migration pattern of `tests/rag-db/schema-equality.test.mts` equals the helper's `FOLDED`; 156 files are not folded. Planned calls: first pass 158 (setup file, 156 files, closing 0410), re-apply 157 (156 files, closing 0410). Script: `eval-finance/apply_schema.py` on `ops/orchestrator-briefs` (dry run gives 158 and 157 calls).

owner word schema apply: apply finance schema [owner 2026-12-04T18:17Z, typed in the executor session]
owner reply O-6: keys set [owner 2026-12-04T18:19Z, typed in the executor session; checked by the names-only read of task 3]

First pass (2026-12-04T18:17:47Z to 2026-12-04T18:21:39Z): one `POST /v1/projects/<ref>/database/migrations` per file, 158 calls, every one HTTP 200. Re-apply (2026-12-04T18:21:45Z to 2026-12-04T18:24:00Z): the 156 non-folded files and then 0410 through `POST /v1/projects/<ref>/database/query`, 157 calls, every one HTTP 201 (the endpoint answers an SQL error with HTTP 400). The setup file was applied once.

Registered read `migrations` (2026-12-04T18:24Z): 158 applied, 158 named `finance_*`.

first-apply calls: 158
re-apply calls: 157
re-apply errors: 0

| # | File | First apply (POST /database/migrations, name `finance_<stem>`) | Re-apply (POST /database/query) |
|---|---|---|---|
| 1 | `supabase/multi-tenant-setup.sql` | 200 ok | not re-applied (setup file is never re-run) |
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
| 133 | `supabase/migrations/0993_review_items_relabel_access_sets.sql` | 200 ok | 201 ok |
| 134 | `supabase/migrations/1001_phase33_schema.sql` | 200 ok | 201 ok |
| 135 | `supabase/migrations/1002_tenant_rule_functions.sql` | 200 ok | 201 ok |
| 136 | `supabase/migrations/1003_attribute_definitions.sql` | 200 ok | 201 ok |
| 137 | `supabase/migrations/1004_flag_document_review.sql` | 200 ok | 201 ok |
| 138 | `supabase/migrations/1005_attribute_writers.sql` | 200 ok | 201 ok |
| 139 | `supabase/migrations/1006_attribute_header.sql` | 200 ok | 201 ok |
| 140 | `supabase/migrations/1007_attribute_identifier_feed.sql` | 200 ok | 201 ok |
| 141 | `supabase/migrations/1008_attribute_resolver.sql` | 200 ok | 201 ok |
| 142 | `supabase/migrations/1009_phase33_purge.sql` | 200 ok | 201 ok |
| 143 | `supabase/migrations/1010_attribute_resolver_access.sql` | 200 ok | 201 ok |
| 144 | `supabase/migrations/1011_attribute_header_stamp_insert_guard.sql` | 200 ok | 201 ok |
| 145 | `supabase/migrations/1012_connector_microsoft_providers.sql` | 200 ok | 201 ok |
| 146 | `supabase/migrations/1013_source_monitor_alerts.sql` | 200 ok | 201 ok |
| 147 | `supabase/migrations/1014_lexstats_compact_tenant_guard.sql` | 200 ok | 201 ok |
| 148 | `supabase/migrations/1015_purge_hardening.sql` | 200 ok | 201 ok |
| 149 | `supabase/migrations/1016_voice_keyword_fallback.sql` | 200 ok | 201 ok |
| 150 | `supabase/migrations/1017_document_chunk_counts.sql` | 200 ok | 201 ok |
| 151 | `supabase/migrations/1018_finetune_taint_stops_serving.sql` | 200 ok | 201 ok |
| 152 | `supabase/migrations/1020_finetune_export_volatile.sql` | 200 ok | 201 ok |
| 153 | `supabase/migrations/1021_injection_verdicts.sql` | 200 ok | 201 ok |
| 154 | `supabase/migrations/1022_finetune_export_keyset.sql` | 200 ok | 201 ok |
| 155 | `supabase/migrations/1023_source_recheck_access_groups.sql` | 200 ok | 201 ok |
| 156 | `supabase/migrations/1024_base_invoker_function_grants.sql` | 200 ok | 201 ok |
| 157 | `supabase/migrations/1025_source_reconcile_run_merge.sql` | 200 ok | 201 ok |
| 158 | `supabase/migrations/0410_security_definer_rpc_grants.sql` | 200 ok | 201 ok |

schema applied

## Task 2: catalog checks, buckets, anon probes

Buckets (read 2026-12-04T18:24Z): `rag-originals` private (from the setup file); `3d-models`, `backgrounds`, `chat-images`, `chat-videos` public (setup file, unchanged). `eval-artifacts` was absent and was created private by one logged write (`insert ... on conflict (id) do nothing`, 18:24Z). No other bucket created and no other row changed.

Registered query `catalog` (18:24Z):

| Reading | Value |
|---|---|
| rag_functions | 587 |
| rag_functions_without_empty_search_path | 0 |
| public_tables | 123 |
| public_tables_without_rls | 0 |
| vector_schema | public |
| private_buckets | 2 |

Registered query `client-executable` (18:24Z), compared by `grants` with the allow-list of `tests/helpers/security-definer-allow-list.ts` at the schema commit, `anon` flag included:
- authenticated only: `create_organization_safe(text,text,uuid,boolean)`, `delete_folder(uuid,boolean)`, `get_nango_stats(uuid)`, `is_admin(uuid)`, `is_subscribed(uuid)`, `move_chats_to_folder(uuid[],uuid)`, `rag_caller_reads_access_sets(text,jsonb)`, `rag_ingest_realtime_topic_allowed(text)`, `rag_is_domain_expert(text)`, `share_personal_organization(uuid)`
- anon and authenticated: `check_admin_status()`, `is_org_admin(uuid)`, `is_org_member(uuid,uuid)`, `is_org_owner(uuid)`, `rag_access_enforced()`, `rag_caller_access_keys()`

client-executable functions: 16
unexpected client-executable functions: 0

Anon probes (`eval-finance/anon_probes.py`; anon key read from the Management API into the process for the run only, never printed or stored). The six targets were confirmed by a read at 18:24Z: the three functions not executable by `anon` or `authenticated`; the three tables with RLS on and no policy. A first run at 18:25:11Z called the functions with an empty body; PostgREST answered 404 `PGRST202` (no function with those argument names), so those three calls reached no function and decide nothing; their lines are kept in `anon-probes.earlier.jsonl`. The run at 18:25:36Z sent the functions' own argument names:

| Probe | Kind | Result |
|---|---|---|
| `rag_assert_tenant_key` | function | 401, 42501 |
| `rag_tenant_language_shares` | function | 401, 42501 |
| `rag_purge_retrieval_log` | function | 401, 42501 |
| `rag_semantic_cache` | table | 401, 42501 |
| `rag_security_events` | table | 401, 42501 |
| `rag_purge_audit` | table | 401, 42501 |
| storage bucket list (not counted) | storage | 200, [] |
| object list rag-originals (not counted) | storage | 200, [] |
| object list eval-artifacts (not counted) | storage | 200, [] |

anon probes refused: 6 of 6
No user was created.

catalog verified

## Task 3: variables, the pair, release (OS-04-1)

Variables (2026-12-04T18:26Z): the 13 plain variables of plan 11-04 set by the session in one call (`POST /v10/projects/rag-fin/env?upsert=true`, Production and Preview, type plain): NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE, NEXT_PUBLIC_SITE_URL, RAG_SUPPORTED_LANGUAGES, RAG_PRIMARY_LANGUAGE (decision 3: en), RAG_PIPELINE, RAG_INGEST_PIPELINE, RAG_INGEST_ASYNC, RAG_PARSER_ALLOW_CLOUD, RAG_BEHAVIOR_MODE, RAG_SEMANTIC_CACHE, RAG_OPENAI_EMBEDDINGS_VIA, OPENAI_BASE_URL, OPENAI_EMBEDDING_MODEL. The owner's keys OPENROUTER_API_KEY and OPENAI_API_KEY (step O-6, reply `keys set`) are Sensitive on Production and Preview. Names-only read saved as `env-names.json`: 21 names, `env-names --stage 11-04` ok; no name of the list `absent` is set.

deploy commit: 036062be6bbbf8c6f58f8753f9850c65e8b3e78c

(the same commit as `schema commit`: the site runs the commit its schema came from.)

vercel.json ignoreCommand at the deploy commit: script keyed on SITE_RELEASE_BRANCH

Saved before the link (2026-12-04T18:27Z, `GET /v9/projects/rag-fin`, `GET /v6/deployments`): no git link, `previewDeploymentsDisabled` true, Ignored Build Step keyed on `finance-site-release`, Node 22.x; 0 deployments. Checks without an owner line (18:27Z): `pushed --registered`, `schema-pair --stage before-push`, `legal-finished` (10-04-SUMMARY.md on origin/main), `env-names --stage 11-04`, `vercel-state --stage created`, `ignore-command`: all ok. `origin/finance-site-release` is 036062be, the deploy commit itself, so the release push is a fast-forward of zero commits onto the same hash.

ready for the release: 2026-12-04T18:28Z (orchestrator asked to hold every other push)

Orchestrator reply (18:27Z): instead of holding every push, it holds `finance-site-release` (no other session touches it) and every merge train to `main` until this task reports the deployment list; reason given: previews are off and the ignore script builds only `SITE_RELEASE_BRANCH`. Recorded as a deviation from step 8 (a narrower hold).

owner started OS-04-1: 2026-12-04T18:29
owner word OS-04-1: release finance

Preflight OS-04-1 at head a7416e2b, 2026-12-04T18:29Z, saved to `preflight/preflight-OS-04-1.txt`; last line `ok preflight`.

After the link (18:29Z, saved `vercel-project.linked.json`, `deployments.linked.json`): link github EthanChenGuang/myRAG, production branch `finance-site-release`, previews disabled; `vercel-state --stage linked` ok.

deployments before the push: 0

Release push (18:30:00Z): `git push origin 036062be…:refs/heads/finance-site-release` answered "Everything up-to-date": the placeholder of plan 11-01 already was the deploy commit (fast-forward of zero commits), so the push started no build; the list read at 18:30Z still held 0 deployments.

deployed by owner word: 036062be6bbbf8c6f58f8753f9850c65e8b3e78c

Because the branch already held the deploy commit, the production build was started by one call, after the owner's word, the preflight and the linked read: `POST /v13/deployments` with git source github `myRAG`, ref `finance-site-release`, sha 036062be…, target production (18:30:08Z) → `dpl_GmbtW5quyQFqKeeo4ZBnUdPDziSE`, INITIALIZING. This is the route the plan gives for a retry ("one new production build of the deploy commit on finance-site-release ... without a push"), used here for the first build; recorded as a deviation.

Deployment list read once a minute (18:31Z to 18:34Z: BUILDING ×3, READY), last answers saved as `deployments.released.json` and `vercel-project.released.json`. `vercel-state --stage released` ok (one deployment, from `finance-site-release` at the deploy commit, production, READY, created after the owner's word); `schema-pair --stage after-push` ok.

deployment state: READY

Deployment `dpl_GmbtW5quyQFqKeeo4ZBnUdPDziSE`, region dub1, aliases `rag-fin.vercel.app`, `rag-fin-chenguangregis-gmailcoms-projects.vercel.app`, `rag-fin-git-finance-si-2b74b6-chenguangregis-gmailcoms-projects.vercel.app`.

Release hold ended: orchestrator told 2026-12-04T18:35Z. Private files copied to the bucket (`site/11-04/priv-11-04-20261204T183452Z.tar.gz`, sha256 43847ddb1a55a9b46c962f3c4d67c40bc0e1c3d95ecb300328d19675e898c948).

## Task 4: address, Auth URLs, accounts, smoke (OS-04-2)

Decision 14 reads (a) (2026-12-04T18:35Z).

Step O-8: the owner asked the session to do it ("你来帮我做这件事儿，我给你所有授权。", 2026-12-04T18:36Z). `laoxiang.app` is served by Vercel DNS (nameservers ns1/ns2.vercel-dns.com, domain in the team), so adding the domain to the project needs no DNS record: `POST /v10/projects/rag-fin/domains` `rag-fin.laoxiang.app` answered 200, `verified: true`; the domain configuration reads `misconfigured: false`. Recorded as a deviation (the session, not the owner, attached the address, at the owner's word).

One GET to https://rag-fin.laoxiang.app/ from the session's network, following redirects (2026-12-04T18:36:21Z): 200, saved in `address.jsonl`.

public address verified: rag-fin.laoxiang.app
re-point at go-live: Phase 8 checklist

Write run W-04-1: Auth configuration read (`GET /v1/projects/<ref>/config/auth`, 18:36Z, saved as `auth-config.before.response.json`): `site_url` `http://localhost:3000`, `uri_allow_list` empty. Values to set: `site_url` `https://rag-fin.laoxiang.app`; `uri_allow_list` `https://rag-fin.laoxiang.app/**,https://rag-fin.vercel.app/**` (the `.vercel.app` host is the production alias of the released deployment).

owner go W-04-1: 2026-12-04T18:37

Write W-04-1: one `PATCH /v1/projects/<ref>/config/auth` with `site_url` and `uri_allow_list` (18:37Z, 200). Read again (saved as `auth-config.after.response.json`): `site_url` `https://rag-fin.laoxiang.app`, `uri_allow_list` `https://rag-fin.laoxiang.app/**,https://rag-fin.vercel.app/**`; `auth-urls` ok.

auth URLs verified

Sign-up (step O-10): the owner replied "signed up" and then "signed up luc" (2026-12-04T18:42Z). Read at 18:41Z: one account in `auth.users`, created after the release, email confirmed; read at 2026-12-04T18:42Z (saved `owner-user.*`): exactly one account whose address starts with the three characters and was created after the release.

owner signed up

Write run W-04-2: code read at the schema commit: `create_organization_safe(name, slug, owner, is_personal)` inserts the organisation and its creator as `owner` member (service role may name the owner); `admin_users(id, created_by)`; `organization_members(organization_id, user_id, role)`. Present counts (18:42Z, saved `w042-counts.*`): 0 organisations, 0 membership rows, 0 admin rows; no trigger on `auth.users`. Planned: 1 auth user (operator, reserved non-delivering domain, confirmed, password generated in process and kept nowhere), 2 admin rows (operator, owner), 3 organisations R (reference index), L (finance index, takes rebuilds and tenant data), E (isolation, empty for good), collaborative, created with the owner's account as creator, 6 membership rows (owner as `owner` of each, operator as `admin` of each).

owner go W-04-2: 2026-12-04T18:45

Writes of W-04-2 (18:45Z, after the go): the operator account through the Auth admin interface (an address on the reserved domain `example.com`, never the owner's, marked confirmed so no mail was sent, password generated in the process and kept nowhere; a later session sets a new one through the same interface); admin rows of the operator and of the owner; organisations R, L and E through the application's own `create_organization_safe(name, slug, owner, false)` called as service role (each also inserts the owner's `owner` membership row); the operator as `admin` member of each. Every write answered 2xx; plain ids are in `PRIV/site/organisations.json` and go to the orchestrator for the ledger.

Registered query `operator-account` (18:45Z, saved): operator_rows 1, owner_rows 1, same_mailbox 0.
Registered query `site-tenants` (18:45Z, saved): organisations 3, operator_memberships 3, operator_admin_rows 1.

organisations: 3
- organisation R: reference index, collaborative, id sha256 prefix `4e351b369801`, tenant key sha256 of `o:<id>` `a8d5726d4d78`
- organisation L: finance index (takes every rebuild and all tenant data in later waves), collaborative, id sha256 prefix `f07bf56cb8b5`, tenant key sha256 of `o:<id>` `fcdaffe5f742`
- organisation E: isolation check (empty for good), collaborative, id sha256 prefix `3b074f47272b`, tenant key sha256 of `o:<id>` `00753ea20ac3`

operator account: created (role only)

Preflight OS-04-2 at head 59b9e1eb, 2026-12-04T18:45Z, saved to `preflight/preflight-OS-04-2.txt`; last line `ok preflight`. Said `ready for the smoke` (18:46Z).

earlier attempt (2026-12-04T18:47): owner started OS-04-2: 2026-12-04T18:47
Owner's words (2026-12-04T18:47Z, typed in this session, after the passed preflight): "你来帮我做冒烟测试" ("you do the smoke test for me"). The session asks the four questions and checks the admin pages as the operator account; this deviates from rule V-13 (no session sends a chat request) by the owner's explicit choice, as on Legal (10-04). The owner's acceptance word `smoke done` is asked after the results are shown.
The session's smoke command was interrupted by the owner while it ran (the owner said to stop and wait); it ran in part (its private log holds 6 lines, not yet read). No smoke result is recorded.

Owner's words again (2026-12-04T20:39Z, typed in this session): "你来帮我做冒烟测试". The first run's 6 lines (operator sign-in and admin checks, no chat request) are kept as `smoke.earlier.jsonl`.

earlier attempt (2026-12-04T20:41): owner started OS-04-2: 2026-12-04T20:39

Smoke, made by the session as the operator account at the owner's request (deviation from V-13 by owner choice, as on Legal 10-04). The operator got a new password through the Auth admin API (held in memory only, never written), a password grant from the shell, and the session cookie on requests to the site. The headless browser could not load the site through this container's proxy (navigation timeout), so the four questions went to `POST https://rag-fin.laoxiang.app/api/chat` directly, the request the chat page sends, with organisation L as context, web search off, a ghost chat id (not persisted). Log `smoke.jsonl` (question text not kept).

- Admin (20:39Z): `POST /api/admin/login` 200; `GET /api/admin/check` 200 `isAdmin: true`; `GET /api/admin/status` 200 `isAdmin: true`; `GET /api/organizations` 200 lists Eval reference, Finance index, Isolation check.
earlier attempt (2026-12-04T20:41): owner confirmed admin pages [owner 2026-12-04T20:39Z, words "你来帮我做冒烟测试": delegated to the session; confirmed by the session with the operator account through the admin and organisation routes the admin tab and the workspace switcher call]

earlier attempt (2026-12-04T20:41): smoke answer (zh): strict refusal in Chinese ("暂无相关信息 … 我在知识库中没有找到这项信息。网络搜索已关闭 …"), not the shipped English text [session, at the owner's request, 20:41Z]
earlier attempt (2026-12-04T20:41): smoke answer (en): information not available (shipped English text) [session, at the owner's request, 20:41Z]
earlier attempt (2026-12-04T20:41): smoke answer (it): strict refusal in Italian ("Informazione non disponibile … Non ho trovato questa informazione nella base di conoscenza. La ricerca web è disattivata …"), not the shipped English text [session, at the owner's request, 20:41Z]
earlier attempt (2026-12-04T20:41): smoke answer (out of domain): information not available (shipped English text) [session, at the owner's request, 20:41Z]

All four answers are the strict "information not available" refusal; none is the outage message or an answer from general knowledge. The plan (A-08) expected the English text for every question language while `RAG_REGISTRY_TEXTS` is unset; the deployed commit answers Chinese and Italian questions with a localized refusal (Legal's Italian smoke on 2026-12-04 showed the same Italian text). By the plan's rule any other text is written as reported and fails.

earlier attempt (2026-12-04T20:41): GS-10: FAIL
plan 11-04 resumed after: GS-10 FAIL (owner decision 16 (a))

decision 16 (11-04): (a) 2026-12-04T20:56 [owner, typed in this session: "16 a: accept the localized strict refusal for zh and it"; the same answer was given earlier in the orchestrator session ("按你的推荐做", about 20:45Z, relayed by the orchestrator)]

The repair is a revision of rule GS-10 and of the registered smoke value and check, which this plan may not edit (rule V-4); it comes as a new commit on the plan branch. Until it lands the stop line stands; after it, the continuation run writes the resumed line, puts this attempt's smoke lines behind `earlier attempt (...)`, runs a new preflight OS-04-2 and the smoke again, and closes the plan.

GS-10 revised in commit a9a2f13fc7ba98be1c4b50b4d59d90b97db7b1cf (11-GATES.md GS-10, 11-CONTEXT A-08, 11-04-PLAN final verify: zh and it accept the strict refusal localized to the question language), made by this session at the owner's request ("你来帮我做这件事儿", typed in this session).

Preflight OS-04-2 (continuation) at head ed1cf994, 2026-12-04T20:57Z, saved to `preflight/preflight-OS-04-2.txt` (the earlier one kept as `preflight-OS-04-2.earlier.txt`); last line `ok preflight`.

Smoke again (20:57Z), by the session as the operator account at the owner's request (V-13 deviation by owner choice, as above), same route (`POST /api/chat`, organisation L, web search off, ghost chat ids), log `smoke.jsonl` (earlier logs kept as `smoke.earlier.jsonl`, `smoke.earlier2.jsonl`):
- Admin: `POST /api/admin/login` 200; `GET /api/admin/check` 200 `isAdmin: true`; `GET /api/admin/status` 200 `isAdmin: true`; `GET /api/organizations` 200: Eval reference, Finance index, Isolation check.

earlier attempt (2026-12-04T20:57): owner confirmed admin pages [owner 2026-12-04T20:39Z and 20:5xZ, words "你来帮我做冒烟测试" / "你来帮我做这件事儿": delegated to the session; confirmed by the session with the operator account through the routes the admin tab and the workspace switcher call]

earlier attempt (2026-12-04T20:57): smoke answer (zh): information not available (strict refusal in the question language) ["暂无相关信息 … 我在知识库中没有找到这项信息。网络搜索已关闭 …"; session at the owner's request, 20:57Z]
earlier attempt (2026-12-04T20:57): smoke answer (en): information not available (shipped English text) ["Information Not Available … I couldn't find this information in your knowledge base …"; session at the owner's request, 20:57Z]
earlier attempt (2026-12-04T20:57): smoke answer (it): information not available (strict refusal in the question language) ["Informazione non disponibile … Non ho trovato questa informazione nella base di conoscenza …"; session at the owner's request, 20:57Z]
earlier attempt (2026-12-04T20:57): smoke answer (out of domain): information not available (shipped English text) [session at the owner's request, 20:57Z]

The orchestrator then committed the registered form of the revision as Amendment 1 of `11-GATES.md` on `plan/phase-11-finance` (1425ba3b: gate amendment, check helper, plan verify), and named it as the one allowed merge; merged into this branch (2774488d), the three conflicting files taken from the plan branch, so this session's interim revision a9a2f13f is superseded. The 20:57 lines above stand as an earlier attempt; preflight and smoke are run again under the merged helper.

Preflight OS-04-2 (after Amendment 1) at head 30543ab8, 2026-12-04T21:00Z, saved to `preflight/preflight-OS-04-2.txt` (earlier ones kept as `.earlier.txt`, `.earlier2.txt`); last line `ok preflight`.

Smoke after Amendment 1 (21:00Z). Who sent each request: this session (executor of plan 11-04), signed in as the operator account, at the owner's request ("你来帮我做冒烟测试", "你来帮我做这件事儿"); the owner sent none. Each question a full sentence in a fresh ghost chat (a new chat id per question, no history), `POST https://rag-fin.laoxiang.app/api/chat`, organisation L, web search off; the out-of-domain question in English. Log `smoke.jsonl` (question text not kept; earlier logs `smoke.earlier*.jsonl`).
- Admin: `POST /api/admin/login` 200; `GET /api/admin/check` 200 `isAdmin: true`; `GET /api/admin/status` 200 `isAdmin: true`; `GET /api/organizations` 200: Eval reference, Finance index, Isolation check.

owner confirmed admin pages [owner 2026-12-04T20:39Z and 20:5xZ, words "你来帮我做冒烟测试" / "你来帮我做这件事儿": delegated to the session; confirmed by the session with the operator account through the routes the admin tab and the workspace switcher call, 21:00Z]

smoke answer (zh): information not available (strict refusal in the question language) ["暂无相关信息 … 我在知识库中没有找到这项信息。网络搜索已关闭 …"; sent by the session as the operator account, 21:00Z]
smoke answer (en): information not available (shipped English text) ["Information Not Available … I couldn't find this information in your knowledge base …"; sent by the session as the operator account, 21:00Z]
smoke answer (it): information not available (strict refusal in the question language) ["Informazione non disponibile … Non ho trovato questa informazione nella base di conoscenza …"; sent by the session as the operator account, 21:00Z]
smoke answer (out of domain): information not available (shipped English text) ["Information Not Available …"; sent by the session as the operator account, 21:00Z]

owner started OS-04-2: 2026-12-04T23:09
owner word OS-04-2: smoke done
(The owner typed `smoke done` in this session at 2026-12-04T23:09Z, after the 21:00Z preflight and after the results above were shown; it accepts the smoke the session ran at the owner's request.)

not on Anthropic (OS-04-2): the deployed site runs the product's own model path; on the empty knowledge base the strict refusal is produced before generation

site smoke passed

