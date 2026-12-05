# Phase 10 (Legal) operations log

Append-only. One line per Management API or Vercel call made by a session for Phase 10.

- Purpose: operate Legal's pre-launch database `myrag-legal` and read the Vercel project `rag-leg` for the legal domain site (SITE-01).
- Owner exception: the standing exception of 2026-11-26 12:05Z (non-production databases operated through the Supabase Management API with a personal access token, every operation logged in the ledger), extended to Legal's pre-launch database by OWNER-STEPS Part 1 step 2 (plan set v2, approved by the owner 2026-11-29 about 23:33Z).
- Legal reference: sha256 prefix `aa0159ea` (the plain reference is sent to the orchestrator for the ledger, never written here).
- Target check before every call: the reference equals the legal reference and is neither the production nor the medical reference. Result 2026-11-30: passed.
- Token: proxy-injected network secret for `api.supabase.com`; the request carries a placeholder header only. No key was read or printed.

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-11-30T10:31:07Z | GET | Supabase Management API: project list | list the projects the token reaches; assert production is not listed (it is not) | 200 |
| 2026-11-30T10:31:07Z | GET | Supabase Management API: one project (legal reference) | status, region, Postgres version of the legal project | 200 |
| 2026-11-30T10:31:14Z | GET | Supabase Management API: organisation | plan of the organisation that owns the legal project | 200 |
| 2026-11-30T10:31:30Z | GET | Vercel connector: get_project `rag-leg` | framework, git link, production branch, protection | 200 |
| 2026-11-30T10:31:30Z | GET | Vercel connector: filter_project_envs `rag-leg` (names only, no decrypt) | environment variable names | 200 |
| 2026-11-30T10:33:20Z | GET | Vercel connector: filter_project_envs `rag-leg` (names only, no decrypt) | re-read after the owner answers: still no variables | 200 |
| 2026-12-04T00:13:49Z | POST (write) | Vercel: create env NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY on `rag-leg` (plain; production, preview, development) | made by the orchestrator session at the owner's request ("你帮我做…我给你所有的权限"); source: orchestrator ledger; times from the variables' createdAt | not recorded (variables present on re-read) |
| 2026-12-04T00:15:50Z | owner action | Vercel dashboard: create env SUPABASE_SERVICE_ROLE_KEY on `rag-leg` (sensitive; production, preview) | added by the owner in person; source: orchestrator ledger; time from createdAt | n/a |
| before 2026-12-04T00:18:50Z | owner action | Vercel dashboard: Git link to `EthanChenGuang/myRAG`, Production Branch | set by the owner in person; source: orchestrator ledger | n/a |
| 2026-12-04T00:16Z | GET | Vercel connector: project and env names `rag-leg` (no decrypt) | orchestrator read-only check; source: orchestrator ledger | 200 |
| 2026-12-04T00:19Z | GET | Vercel connector: get_project `rag-leg` | framework, domains, protection, latest deployment | 200 |
| 2026-12-04T00:19Z | GET | Vercel connector: filter_project_envs `rag-leg` (decrypt false) | variable names and targets; values not recorded | 200 |
| 2026-12-04T00:19Z | GET | Vercel connector: list_deployments `rag-leg` | which builds exist (two git-triggered, none started by a session) | 200 |
| 2026-12-04T00:19Z | GET | Vercel connector: get_git_deployment_context (team) | git link of `rag-leg` | 200 |
| 2026-12-04T00:19Z | GET | Vercel connector: get_deployment `dpl_J5cnFo4vE5byqm5TU9QgsNXZukp7` (git info) | target and branch of the production build | 200 |
| 2026-12-04T00:28Z | PATCH (write) | Vercel: project setting `commandForIgnoringBuildStep = "exit 0"` on `rag-leg` (skip every git build) | made by the orchestrator under the owner's grant for the `rag-leg` setup, so that creating the branch builds nothing; source: orchestrator ledger | not recorded |
| 2026-12-04T00:28Z | git push | GitHub: branch `legal-site-release` = `main` `20c6b1f8` | made by the orchestrator, because Vercel refused the branch name before it existed (deviation D-03); no build ran; source: orchestrator ledger | n/a |
| about 2026-12-04T00:30Z | owner action | Vercel dashboard: Environments → Production → Branch Tracking = `legal-site-release` | set by the owner in person ("保存好了"); source: orchestrator ledger | n/a |
| 2026-12-04T00:29:37Z | GET | Vercel connector: get_project `rag-leg` | re-read after the branch change: protection, latest deployment | 200 |
| 2026-12-04T00:29:37Z | GET | Vercel connector: list_deployments `rag-leg` (10) | targets of builds after 00:18:50Z (all preview) | 200 |
| 2026-12-04T00:29:37Z | git ls-remote | GitHub: refs `legal-site-release`, `main` | branch exists at `20c6b1f8` | ok |
| 2026-12-04T00:35Z | POST (read-only query) | Supabase Management API: /database/query (legal reference) | plan 10-04 task 1: empty check (tables per schema) | 201 |
| 2026-12-04T00:35:36Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/multi-tenant-setup.sql` | 200 |
| 2026-12-04T00:35:44Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0426_quarantined_job_keeps_document.sql` | 200 |
| 2026-12-04T00:35:45Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0427_parse_attempt_cost_key.sql` | 200 |
| 2026-12-04T00:35:46Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0428_batch_budget_hard_stop.sql` | 200 |
| 2026-12-04T00:35:48Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0708_vector_sync_status.sql` | 200 |
| 2026-12-04T00:35:49Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0709_backend_index_state_counts.sql` | 200 |
| 2026-12-04T00:36:03Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0720_source_sync_columns.sql` | 200 |
| 2026-12-04T00:36:04Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0721_source_reconcile_runs.sql` | 200 |
| 2026-12-04T00:36:06Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0721_source_reconcile_runs.multi-tenant.sql` | 200 |
| 2026-12-04T00:36:07Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0722_source_delta_tokens.sql` | 200 |
| 2026-12-04T00:36:09Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0723_source_recheck.sql` | 200 |
| 2026-12-04T00:36:10Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0724_purge_citation_scrub.sql` | 200 |
| 2026-12-04T00:36:12Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0724_purge_citation_scrub.multi-tenant.sql` | 200 |
| 2026-12-04T00:36:13Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0726_purge_audit.sql` | 200 |
| 2026-12-04T00:36:15Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0727_purge_lineage.sql` | 200 |
| 2026-12-04T00:36:16Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0728_purge_foreign_stores.sql` | 200 |
| 2026-12-04T00:36:17Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0729_source_purge_daily_cap.sql` | 200 |
| 2026-12-04T00:36:19Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0740_vector_sync_purge.sql` | 200 |
| 2026-12-04T00:36:20Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0741_red_team_review_cases.sql` | 200 |
| 2026-12-04T00:36:21Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0742_vector_sync_access_groups.sql` | 200 |
| 2026-12-04T00:36:23Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0743_language_quality_cells.sql` | 200 |
| 2026-12-04T00:36:24Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0744_rag_rollouts.sql` | 200 |
| 2026-12-04T00:36:26Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0745_language_add_candidates.sql` | 200 |
| 2026-12-04T00:36:27Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0746_purge_lexical_stats.sql` | 200 |
| 2026-12-04T00:36:28Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0747_purge_gap_closure.sql` | 200 |
| 2026-12-04T00:36:30Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0747_purge_gap_closure.multi-tenant.sql` | 200 |
| 2026-12-04T00:36:31Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0748_vector_sync_access_readiness.sql` | 200 |
| 2026-12-04T00:36:32Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0801_phase32_columns_checks.sql` | 200 |
| 2026-12-04T00:36:34Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0802_hybrid_search_scopes_dates_und.sql` | 200 |
| 2026-12-04T00:36:36Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0803_publish_hold.sql` | 200 |
| 2026-12-04T00:36:37Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0804_quarantine_reasons.sql` | 200 |
| 2026-12-04T00:36:39Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0805_scope_tags.sql` | 200 |
| 2026-12-04T00:36:40Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0806_supersession.sql` | 200 |
| 2026-12-04T00:36:42Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0807_effective_dates.sql` | 200 |
| 2026-12-04T00:36:43Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0808_fingerprint_impact.sql` | 200 |
| 2026-12-04T00:36:45Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0809_rebuild_batches.sql` | 200 |
| 2026-12-04T00:36:46Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0810_chunk_translations.sql` | 200 |
| 2026-12-04T00:36:48Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0811_bge_m3_profile.sql` | 200 |
| 2026-12-04T00:36:49Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0812_chunk_language.sql` | 200 |
| 2026-12-04T00:36:50Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0813_caption_language_recaption.sql` | 200 |
| 2026-12-04T00:36:52Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0814_upload_approval_org_admins.sql` | 200 |
| 2026-12-04T00:36:53Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0815_relex_table_candidates.sql` | 200 |
| 2026-12-04T00:36:54Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0816_translation_settings_org_admins.sql` | 200 |
| 2026-12-04T00:36:56Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0817_released_link_targets.sql` | 200 |
| 2026-12-04T00:36:57Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0818_upload_scopes.sql` | 200 |
| 2026-12-04T00:36:58Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0819_supersession_peers.sql` | 200 |
| 2026-12-04T00:37:00Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0820_chunk_translation_producer.sql` | 200 |
| 2026-12-04T00:37:01Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0821_translation_query_state.sql` | 200 |
| 2026-12-04T00:37:02Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0822_rescan_candidates.sql` | 200 |
| 2026-12-04T00:37:04Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0851_lexical_dict_version.sql` | 200 |
| 2026-12-04T00:37:05Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0852_rag_table_rows.sql` | 200 |
| 2026-12-04T00:37:06Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0853_dup_clusters.sql` | 200 |
| 2026-12-04T00:37:08Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0854_identifier_index.sql` | 200 |
| 2026-12-04T00:37:09Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0855_document_versions.sql` | 200 |
| 2026-12-04T00:37:10Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0856_hybrid_search_42.sql` | 200 |
| 2026-12-04T00:37:12Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0857_dup_cluster_functions.sql` | 200 |
| 2026-12-04T00:37:14Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0858_identifier_functions.sql` | 200 |
| 2026-12-04T00:37:15Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0859_relex_dictionary.sql` | 200 |
| 2026-12-04T00:37:16Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0860_write_indexers.sql` | 200 |
| 2026-12-04T00:37:19Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0861_table_lookup.sql` | 200 |
| 2026-12-04T00:37:20Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0862_dup_cluster_sources.sql` | 200 |
| 2026-12-04T00:37:22Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0863_retrieval_log_redundancy.sql` | 200 |
| 2026-12-04T00:37:23Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0864_purge_hooks.sql` | 200 |
| 2026-12-04T00:37:24Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0865_claim_resume_status_for_stage.sql` | 200 |
| 2026-12-04T00:37:26Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0900_lexical_stats_schema.sql` | 200 |
| 2026-12-04T00:37:27Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0901_lexical_stats_triggers.sql` | 200 |
| 2026-12-04T00:37:28Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0902_lexical_stats_functions.sql` | 200 |
| 2026-12-04T00:37:30Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0903_lexical_stats_purge_hook.sql` | 200 |
| 2026-12-04T00:37:31Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0904_bm25_search_chunks.sql` | 200 |
| 2026-12-04T00:37:33Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0905_lexical_cluster_df.sql` | 200 |
| 2026-12-04T00:37:34Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0906_lexical_rerank_stats.sql` | 200 |
| 2026-12-04T00:37:35Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0920_access_groups_tables.sql` | 200 |
| 2026-12-04T00:37:37Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0920_access_groups_tables.multi-tenant.sql` | 200 |
| 2026-12-04T00:37:38Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0921_access_groups_columns.sql` | 200 |
| 2026-12-04T00:37:40Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0922_access_resolution.sql` | 200 |
| 2026-12-04T00:37:41Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0923_access_labels_and_resolution.sql` | 200 |
| 2026-12-04T00:37:42Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0924_access_admin.sql` | 200 |
| 2026-12-04T00:37:44Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0925_access_connectors.sql` | 200 |
| 2026-12-04T00:37:45Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0926_access_rls.sql` | 200 |
| 2026-12-04T00:37:47Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0926_access_rls.multi-tenant.sql` | 200 |
| 2026-12-04T00:37:48Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0927_access_review_fixes.sql` | 200 |
| 2026-12-04T00:37:50Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0927_access_review_fixes.multi-tenant.sql` | 200 |
| 2026-12-04T00:37:51Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0930_access_retrieval_functions.sql` | 200 |
| 2026-12-04T00:37:53Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0930_access_retrieval_functions.multi-tenant.sql` | 200 |
| 2026-12-04T00:37:54Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0931_access_derived_stores.sql` | 200 |
| 2026-12-04T00:37:55Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0932_access_bm25_search.sql` | 200 |
| 2026-12-04T00:37:57Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0933_access_seam_legs.sql` | 200 |
| 2026-12-04T00:37:58Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0934_access_derived_stores_sets.sql` | 200 |
| 2026-12-04T00:38:00Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0935_bm25_search_cluster_df.sql` | 200 |
| 2026-12-04T00:38:01Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0936_identifier_document_filter.sql` | 200 |
| 2026-12-04T00:38:03Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0937_phase32_column_guard.sql` | 200 |
| 2026-12-04T00:38:04Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0938_bm25_search_df_mode.sql` | 200 |
| 2026-12-04T00:38:06Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0940_rag_answer_checks.sql` | 200 |
| 2026-12-04T00:38:07Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0941_documents_version_label.sql` | 200 |
| 2026-12-04T00:38:08Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0942_rag_security_events.sql` | 200 |
| 2026-12-04T00:38:10Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0943_rag_security_alerts_holds.sql` | 200 |
| 2026-12-04T00:38:11Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0944_rag_review_reasons_phase52.sql` | 200 |
| 2026-12-04T00:38:13Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0945_rag_security_admin_keys.sql` | 200 |
| 2026-12-04T00:38:14Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0950_calc_review_reasons.sql` | 200 |
| 2026-12-04T00:38:16Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0960_rag_config_change_records.sql` | 200 |
| 2026-12-04T00:38:17Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0961_rag_eval_run_requests.sql` | 200 |
| 2026-12-04T00:38:18Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0962_rag_monitor_daily.sql` | 200 |
| 2026-12-04T00:38:20Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0963_rag_monitor_alerts.sql` | 200 |
| 2026-12-04T00:38:21Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0964_rag_online_judge_scores.sql` | 200 |
| 2026-12-04T00:38:22Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0965_rag_judge_labels.sql` | 200 |
| 2026-12-04T00:38:24Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0966_rag_query_clusters.sql` | 200 |
| 2026-12-04T00:38:25Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0967_rag_review_item_strata.sql` | 200 |
| 2026-12-04T00:38:26Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0968_rag_drift_weekly.sql` | 200 |
| 2026-12-04T00:38:28Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0969_rag_golden_evidence_index.sql` | 200 |
| 2026-12-04T00:38:29Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0970_rag_pilot_users.sql` | 200 |
| 2026-12-04T00:38:31Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0971_rag_monitor_aggregate.sql` | 200 |
| 2026-12-04T00:38:32Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0972_rag_monitor_alert_evidence.sql` | 200 |
| 2026-12-04T00:38:33Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0973_rag_monitor_cluster_shares.sql` | 200 |
| 2026-12-04T00:38:35Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0974_rag_review_items_re_review.sql` | 200 |
| 2026-12-04T00:38:36Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0975_rag_monitor_runs.sql` | 200 |
| 2026-12-04T00:38:37Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0976_rag_purge_hook_golden_items.sql` | 200 |
| 2026-12-04T00:38:39Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0977_rag_pilot_user_resolve.sql` | 200 |
| 2026-12-04T00:38:40Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0978_rag_monitor_alert_cluster_ids.sql` | 200 |
| 2026-12-04T00:38:41Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0980_term_translation_target.sql` | 200 |
| 2026-12-04T00:38:43Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0981_tenant_doc_types.sql` | 200 |
| 2026-12-04T00:38:44Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0982_scope_gate_tables.sql` | 200 |
| 2026-12-04T00:38:45Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0983_scope_gate_functions.sql` | 200 |
| 2026-12-04T00:38:47Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0984_review_items_access_sets.sql` | 200 |
| 2026-12-04T00:38:48Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0985_translation_gap_glossary_reason.sql` | 200 |
| 2026-12-04T00:38:50Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0986_tenant_doc_types_access.sql` | 200 |
| 2026-12-04T00:38:51Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0987_scope_centroids_access.sql` | 200 |
| 2026-12-04T00:38:53Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0988_review_items_writers_access_sets.sql` | 200 |
| 2026-12-04T00:38:54Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0989_chats_shared_rls.sql` | 200 |
| 2026-12-04T00:38:55Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0989_chats_shared_rls.multi-tenant.sql` | 200 |
| 2026-12-04T00:38:56Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0990_review_items_hardening.sql` | 200 |
| 2026-12-04T00:38:58Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0991_block_direct_document_insert.sql` | 200 |
| 2026-12-04T00:38:59Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0992_rag_purge_hook_finetune.sql` | 200 |
| 2026-12-04T00:39:01Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1001_phase33_schema.sql` | 200 |
| 2026-12-04T00:39:02Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1002_tenant_rule_functions.sql` | 200 |
| 2026-12-04T00:39:04Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1003_attribute_definitions.sql` | 200 |
| 2026-12-04T00:39:05Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1004_flag_document_review.sql` | 200 |
| 2026-12-04T00:39:06Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1005_attribute_writers.sql` | 200 |
| 2026-12-04T00:39:08Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1006_attribute_header.sql` | 200 |
| 2026-12-04T00:39:09Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1007_attribute_identifier_feed.sql` | 200 |
| 2026-12-04T00:39:11Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1008_attribute_resolver.sql` | 200 |
| 2026-12-04T00:39:12Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1009_phase33_purge.sql` | 200 |
| 2026-12-04T00:39:13Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1010_attribute_resolver_access.sql` | 200 |
| 2026-12-04T00:39:15Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1011_attribute_header_stamp_insert_guard.sql` | 200 |
| 2026-12-04T00:39:16Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1012_connector_microsoft_providers.sql` | 200 |
| 2026-12-04T00:39:17Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1013_source_monitor_alerts.sql` | 200 |
| 2026-12-04T00:39:19Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1014_lexstats_compact_tenant_guard.sql` | 200 |
| 2026-12-04T00:39:20Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1015_purge_hardening.sql` | 200 |
| 2026-12-04T00:39:22Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1016_voice_keyword_fallback.sql` | 200 |
| 2026-12-04T00:39:23Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1017_document_chunk_counts.sql` | 200 |
| 2026-12-04T00:39:24Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1018_finetune_taint_stops_serving.sql` | 200 |
| 2026-12-04T00:39:26Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1020_finetune_export_volatile.sql` | 200 |
| 2026-12-04T00:39:27Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1021_injection_verdicts.sql` | 200 |
| 2026-12-04T00:39:29Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/1022_finetune_export_keyset.sql` | 200 |
| 2026-12-04T00:39:30Z | POST (write) | Supabase Management API: POST /database/migrations (legal reference) | plan 10-04 task 1 first apply `supabase/migrations/0410_security_definer_rpc_grants.sql` | 200 |
| 2026-12-04T00:39:40Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0426_quarantined_job_keeps_document.sql` | 201 |
| 2026-12-04T00:39:40Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0427_parse_attempt_cost_key.sql` | 201 |
| 2026-12-04T00:39:41Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0428_batch_budget_hard_stop.sql` | 201 |
| 2026-12-04T00:39:42Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0708_vector_sync_status.sql` | 201 |
| 2026-12-04T00:39:43Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0709_backend_index_state_counts.sql` | 201 |
| 2026-12-04T00:39:44Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0720_source_sync_columns.sql` | 201 |
| 2026-12-04T00:39:44Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0721_source_reconcile_runs.sql` | 201 |
| 2026-12-04T00:39:45Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0721_source_reconcile_runs.multi-tenant.sql` | 201 |
| 2026-12-04T00:39:46Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0722_source_delta_tokens.sql` | 201 |
| 2026-12-04T00:39:47Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0723_source_recheck.sql` | 201 |
| 2026-12-04T00:39:47Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0724_purge_citation_scrub.sql` | 201 |
| 2026-12-04T00:39:48Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0724_purge_citation_scrub.multi-tenant.sql` | 201 |
| 2026-12-04T00:39:49Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0726_purge_audit.sql` | 201 |
| 2026-12-04T00:39:50Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0727_purge_lineage.sql` | 201 |
| 2026-12-04T00:39:51Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0728_purge_foreign_stores.sql` | 201 |
| 2026-12-04T00:39:52Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0729_source_purge_daily_cap.sql` | 201 |
| 2026-12-04T00:39:52Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0740_vector_sync_purge.sql` | 201 |
| 2026-12-04T00:39:53Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0741_red_team_review_cases.sql` | 201 |
| 2026-12-04T00:39:54Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0742_vector_sync_access_groups.sql` | 201 |
| 2026-12-04T00:39:55Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0743_language_quality_cells.sql` | 201 |
| 2026-12-04T00:39:55Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0744_rag_rollouts.sql` | 201 |
| 2026-12-04T00:39:56Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0745_language_add_candidates.sql` | 201 |
| 2026-12-04T00:39:57Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0746_purge_lexical_stats.sql` | 201 |
| 2026-12-04T00:39:58Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0747_purge_gap_closure.sql` | 201 |
| 2026-12-04T00:39:59Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0747_purge_gap_closure.multi-tenant.sql` | 201 |
| 2026-12-04T00:40:00Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0748_vector_sync_access_readiness.sql` | 201 |
| 2026-12-04T00:40:00Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0801_phase32_columns_checks.sql` | 201 |
| 2026-12-04T00:40:01Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0802_hybrid_search_scopes_dates_und.sql` | 201 |
| 2026-12-04T00:40:03Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0803_publish_hold.sql` | 201 |
| 2026-12-04T00:40:04Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0804_quarantine_reasons.sql` | 201 |
| 2026-12-04T00:40:04Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0805_scope_tags.sql` | 201 |
| 2026-12-04T00:40:05Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0806_supersession.sql` | 201 |
| 2026-12-04T00:40:06Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0807_effective_dates.sql` | 201 |
| 2026-12-04T00:40:07Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0808_fingerprint_impact.sql` | 201 |
| 2026-12-04T00:40:08Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0809_rebuild_batches.sql` | 201 |
| 2026-12-04T00:40:08Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0810_chunk_translations.sql` | 201 |
| 2026-12-04T00:40:09Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0811_bge_m3_profile.sql` | 201 |
| 2026-12-04T00:40:10Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0812_chunk_language.sql` | 201 |
| 2026-12-04T00:40:11Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0813_caption_language_recaption.sql` | 201 |
| 2026-12-04T00:40:12Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0814_upload_approval_org_admins.sql` | 201 |
| 2026-12-04T00:40:13Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0815_relex_table_candidates.sql` | 201 |
| 2026-12-04T00:40:13Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0816_translation_settings_org_admins.sql` | 201 |
| 2026-12-04T00:40:14Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0817_released_link_targets.sql` | 201 |
| 2026-12-04T00:40:15Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0818_upload_scopes.sql` | 201 |
| 2026-12-04T00:40:16Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0819_supersession_peers.sql` | 201 |
| 2026-12-04T00:40:17Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0820_chunk_translation_producer.sql` | 201 |
| 2026-12-04T00:40:17Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0821_translation_query_state.sql` | 201 |
| 2026-12-04T00:40:18Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0822_rescan_candidates.sql` | 201 |
| 2026-12-04T00:40:19Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0851_lexical_dict_version.sql` | 201 |
| 2026-12-04T00:40:20Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0852_rag_table_rows.sql` | 201 |
| 2026-12-04T00:40:21Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0853_dup_clusters.sql` | 201 |
| 2026-12-04T00:40:21Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0854_identifier_index.sql` | 201 |
| 2026-12-04T00:40:22Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0855_document_versions.sql` | 201 |
| 2026-12-04T00:40:23Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0856_hybrid_search_42.sql` | 201 |
| 2026-12-04T00:40:24Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0857_dup_cluster_functions.sql` | 201 |
| 2026-12-04T00:40:24Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0858_identifier_functions.sql` | 201 |
| 2026-12-04T00:40:25Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0859_relex_dictionary.sql` | 201 |
| 2026-12-04T00:40:26Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0860_write_indexers.sql` | 201 |
| 2026-12-04T00:40:27Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0861_table_lookup.sql` | 201 |
| 2026-12-04T00:40:28Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0862_dup_cluster_sources.sql` | 201 |
| 2026-12-04T00:40:28Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0863_retrieval_log_redundancy.sql` | 201 |
| 2026-12-04T00:40:29Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0864_purge_hooks.sql` | 201 |
| 2026-12-04T00:40:30Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0865_claim_resume_status_for_stage.sql` | 201 |
| 2026-12-04T00:40:31Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0900_lexical_stats_schema.sql` | 201 |
| 2026-12-04T00:40:32Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0901_lexical_stats_triggers.sql` | 201 |
| 2026-12-04T00:40:33Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0902_lexical_stats_functions.sql` | 201 |
| 2026-12-04T00:40:34Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0903_lexical_stats_purge_hook.sql` | 201 |
| 2026-12-04T00:40:34Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0904_bm25_search_chunks.sql` | 201 |
| 2026-12-04T00:40:35Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0905_lexical_cluster_df.sql` | 201 |
| 2026-12-04T00:40:36Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0906_lexical_rerank_stats.sql` | 201 |
| 2026-12-04T00:40:37Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0920_access_groups_tables.sql` | 201 |
| 2026-12-04T00:40:38Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0920_access_groups_tables.multi-tenant.sql` | 201 |
| 2026-12-04T00:40:39Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0921_access_groups_columns.sql` | 201 |
| 2026-12-04T00:40:40Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0922_access_resolution.sql` | 201 |
| 2026-12-04T00:40:40Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0923_access_labels_and_resolution.sql` | 201 |
| 2026-12-04T00:40:41Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0924_access_admin.sql` | 201 |
| 2026-12-04T00:40:42Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0925_access_connectors.sql` | 201 |
| 2026-12-04T00:40:43Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0926_access_rls.sql` | 201 |
| 2026-12-04T00:40:44Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0926_access_rls.multi-tenant.sql` | 201 |
| 2026-12-04T00:40:45Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0927_access_review_fixes.sql` | 201 |
| 2026-12-04T00:40:46Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0927_access_review_fixes.multi-tenant.sql` | 201 |
| 2026-12-04T00:40:46Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0930_access_retrieval_functions.sql` | 201 |
| 2026-12-04T00:40:47Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0930_access_retrieval_functions.multi-tenant.sql` | 201 |
| 2026-12-04T00:40:48Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0931_access_derived_stores.sql` | 201 |
| 2026-12-04T00:40:49Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0932_access_bm25_search.sql` | 201 |
| 2026-12-04T00:40:50Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0933_access_seam_legs.sql` | 201 |
| 2026-12-04T00:40:51Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0934_access_derived_stores_sets.sql` | 201 |
| 2026-12-04T00:40:52Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0935_bm25_search_cluster_df.sql` | 201 |
| 2026-12-04T00:40:52Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0936_identifier_document_filter.sql` | 201 |
| 2026-12-04T00:40:53Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0937_phase32_column_guard.sql` | 201 |
| 2026-12-04T00:40:54Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0938_bm25_search_df_mode.sql` | 201 |
| 2026-12-04T00:40:55Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0940_rag_answer_checks.sql` | 201 |
| 2026-12-04T00:40:56Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0941_documents_version_label.sql` | 201 |
| 2026-12-04T00:40:57Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0942_rag_security_events.sql` | 201 |
| 2026-12-04T00:40:58Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0943_rag_security_alerts_holds.sql` | 201 |
| 2026-12-04T00:40:58Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0944_rag_review_reasons_phase52.sql` | 201 |
| 2026-12-04T00:40:59Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0945_rag_security_admin_keys.sql` | 201 |
| 2026-12-04T00:41:00Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0950_calc_review_reasons.sql` | 201 |
| 2026-12-04T00:41:01Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0960_rag_config_change_records.sql` | 201 |
| 2026-12-04T00:41:02Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0961_rag_eval_run_requests.sql` | 201 |
| 2026-12-04T00:41:03Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0962_rag_monitor_daily.sql` | 201 |
| 2026-12-04T00:41:04Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0963_rag_monitor_alerts.sql` | 201 |
| 2026-12-04T00:41:05Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0964_rag_online_judge_scores.sql` | 201 |
| 2026-12-04T00:41:06Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0965_rag_judge_labels.sql` | 201 |
| 2026-12-04T00:41:06Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0966_rag_query_clusters.sql` | 201 |
| 2026-12-04T00:41:07Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0967_rag_review_item_strata.sql` | 201 |
| 2026-12-04T00:41:08Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0968_rag_drift_weekly.sql` | 201 |
| 2026-12-04T00:41:09Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0969_rag_golden_evidence_index.sql` | 201 |
| 2026-12-04T00:41:09Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0970_rag_pilot_users.sql` | 201 |
| 2026-12-04T00:41:10Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0971_rag_monitor_aggregate.sql` | 201 |
| 2026-12-04T00:41:11Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0972_rag_monitor_alert_evidence.sql` | 201 |
| 2026-12-04T00:41:12Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0973_rag_monitor_cluster_shares.sql` | 201 |
| 2026-12-04T00:41:12Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0974_rag_review_items_re_review.sql` | 201 |
| 2026-12-04T00:41:13Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0975_rag_monitor_runs.sql` | 201 |
| 2026-12-04T00:41:14Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0976_rag_purge_hook_golden_items.sql` | 201 |
| 2026-12-04T00:41:15Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0977_rag_pilot_user_resolve.sql` | 201 |
| 2026-12-04T00:41:15Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0978_rag_monitor_alert_cluster_ids.sql` | 201 |
| 2026-12-04T00:41:16Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0980_term_translation_target.sql` | 201 |
| 2026-12-04T00:41:17Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0981_tenant_doc_types.sql` | 201 |
| 2026-12-04T00:41:18Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0982_scope_gate_tables.sql` | 201 |
| 2026-12-04T00:41:19Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0983_scope_gate_functions.sql` | 201 |
| 2026-12-04T00:41:19Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0984_review_items_access_sets.sql` | 201 |
| 2026-12-04T00:41:20Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0985_translation_gap_glossary_reason.sql` | 201 |
| 2026-12-04T00:41:21Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0986_tenant_doc_types_access.sql` | 201 |
| 2026-12-04T00:41:22Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0987_scope_centroids_access.sql` | 201 |
| 2026-12-04T00:41:23Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0988_review_items_writers_access_sets.sql` | 201 |
| 2026-12-04T00:41:24Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0989_chats_shared_rls.sql` | 201 |
| 2026-12-04T00:41:24Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0989_chats_shared_rls.multi-tenant.sql` | 201 |
| 2026-12-04T00:41:25Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0990_review_items_hardening.sql` | 201 |
| 2026-12-04T00:41:26Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0991_block_direct_document_insert.sql` | 201 |
| 2026-12-04T00:41:27Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0992_rag_purge_hook_finetune.sql` | 201 |
| 2026-12-04T00:41:28Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1001_phase33_schema.sql` | 201 |
| 2026-12-04T00:41:29Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1002_tenant_rule_functions.sql` | 201 |
| 2026-12-04T00:41:29Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1003_attribute_definitions.sql` | 201 |
| 2026-12-04T00:41:30Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1004_flag_document_review.sql` | 201 |
| 2026-12-04T00:41:31Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1005_attribute_writers.sql` | 201 |
| 2026-12-04T00:41:32Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1006_attribute_header.sql` | 201 |
| 2026-12-04T00:41:33Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1007_attribute_identifier_feed.sql` | 201 |
| 2026-12-04T00:41:34Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1008_attribute_resolver.sql` | 201 |
| 2026-12-04T00:41:35Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1009_phase33_purge.sql` | 201 |
| 2026-12-04T00:41:35Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1010_attribute_resolver_access.sql` | 201 |
| 2026-12-04T00:41:36Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1011_attribute_header_stamp_insert_guard.sql` | 201 |
| 2026-12-04T00:41:37Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1012_connector_microsoft_providers.sql` | 201 |
| 2026-12-04T00:41:38Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1013_source_monitor_alerts.sql` | 201 |
| 2026-12-04T00:41:39Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1014_lexstats_compact_tenant_guard.sql` | 201 |
| 2026-12-04T00:41:40Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1015_purge_hardening.sql` | 201 |
| 2026-12-04T00:41:40Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1016_voice_keyword_fallback.sql` | 201 |
| 2026-12-04T00:41:41Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1017_document_chunk_counts.sql` | 201 |
| 2026-12-04T00:41:42Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1018_finetune_taint_stops_serving.sql` | 201 |
| 2026-12-04T00:41:43Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1020_finetune_export_volatile.sql` | 201 |
| 2026-12-04T00:41:44Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1021_injection_verdicts.sql` | 201 |
| 2026-12-04T00:41:45Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/1022_finetune_export_keyset.sql` | 201 |
| 2026-12-04T00:41:51Z | POST (write) | Supabase Management API: POST /database/query (legal reference) | plan 10-04 task 1 re-apply `supabase/migrations/0410_security_definer_rpc_grants.sql` | 201 |
| 2026-12-04T00:42Z | POST (read-only query) | Supabase Management API: /database/query (legal reference) | plan 10-04 task 1: count of recorded migrations (154, all `legal_*`) | 201 |
| 2026-12-04T00:42Z | POST (read-only query) | Supabase Management API: /database/query (legal reference) | plan 10-04 task 1: `select 1/0`, confirms SQL errors return 400 | 400 |
| 2026-12-04T00:42Z | POST (read-only query) | Supabase Management API: /database/query (legal reference) | plan 10-04 task 2: catalog checks (search_path, client EXECUTE, RLS, vector schema, buckets) | 201 |
| 2026-12-04T00:43:09Z | POST (write) | Supabase Management API: /database/query (legal reference) | plan 10-04 task 2: create private bucket `eval-artifacts` (`storage.buckets` insert) | 201 |
| 2026-12-04T00:43Z | POST (read-only query) | Supabase Management API: /database/query (legal reference) | plan 10-04 task 2: confirm both buckets private; pick probe functions and tables | 201 |
| 2026-12-04T00:43:38Z | GET | Supabase Management API: project api-keys (legal reference) | plan 10-04 task 2: anon key for the probes, held in memory only, never printed or stored | 200 |
| 2026-12-04T00:43:38Z to 00:43:43Z | 6 POST/GET, 3 storage | legal project REST and Storage with the anon key | plan 10-04 task 2: anon probes (3 service-role RPCs, 3 RLS-only tables: 401 each; bucket list and two object lists: empty) | 401 x6, 200 x3 |
| 2026-12-04T00:44Z | POST (read-only query) | Supabase Management API: /database/query (legal reference) | plan 10-04 task 2: storage policies; invoker functions with client EXECUTE | 201 |
| about 2026-12-04T00:46Z | PATCH (write) | Vercel API: project setting `commandForIgnoringBuildStep` on `rag-leg` = build only `legal-site-release` (`if [ "$VERCEL_GIT_COMMIT_REF" = "legal-site-release" ]; then exit 1; else exit 0; fi`) | plan 10-04 checkpoint step A.1; made by the orchestrator; source: orchestrator (response did not echo the field) | not recorded |
| about 2026-12-04T00:46Z | PATCH (write) | Vercel API: project setting `previewDeploymentsDisabled = true` on `rag-leg` | stop pushes to other branches from queuing builds; made by the orchestrator; source: orchestrator | not recorded |
| about 2026-12-04T00:46Z | GET | Vercel: deployments and domains of `rag-leg` | plan 10-04 checkpoint step A.2: the only production-target build `dpl_J5cnFo4vE5byqm5TU9QgsNXZukp7` is ERROR; no custom domain, only generated `*.vercel.app` aliases; SSO protection `all_except_custom_domains`, so no stray build is public; source: orchestrator | 200 |

No write call was made by an executor session. The write rows above are the orchestrator's (env variables, build rule, branch push) and the owner's, copied from the orchestrator ledger. The git-triggered builds of 2026-12-04 00:18Z to 00:29Z were started by Vercel on push, not by a session; none was cancelled.

Plan 10-04 (executor session, 2026-12-04): the write rows of tasks 1 and 2 above are this executor session's (schema and the `eval-artifacts` bucket through the Management API, owner-approved route of OWNER-STEPS Part 1 step 2); no Vercel write, no deployment and no chat request was made.

## Plan 10-04 continuation (2026-12-04)

Step A, made by the orchestrator about 2026-12-04T11:15Z (names only; source: orchestrator):

| Time (UTC) | Kind | Target | Purpose | Result |
|---|---|---|---|---|
| about 2026-12-04T11:15Z | PATCH (write) | Vercel `rag-leg` Ignored Build Step = `if [ "$VERCEL_GIT_COMMIT_REF" = "legal-site-release" ]; then exit 1; else exit 0; fi` | step A1 | source: orchestrator |
| about 2026-12-04T11:15Z | GET | Vercel `rag-leg` deployments and domains | step A2: 30 recent deployments all ERROR, target preview; only domain `rag-leg.vercel.app`; SSO `all_except_custom_domains`; no public alias. ERROR cause (main `035d893d5` included): npm install failed in onnxruntime-node (CUDA download 404) | source: orchestrator |
| about 2026-12-04T11:15Z | POST (write) x19 | Vercel `rag-leg` env, plain, production+preview | step A3: the 13 checkpoint variables plus `NEXT_PUBLIC_AUTH_ENABLED` (orchestrator decision, as on rag-med; owner may overturn), `OPENAI_BASE_URL`, `RAG_OPENAI_EMBEDDINGS_VIA`, `OPENAI_EMBEDDING_MODEL`, `RAG_EMBEDDING_PROFILES`, `ONNXRUNTIME_NODE_INSTALL_CUDA` (build fix) | source: orchestrator |

Deviation from decision 11 ("copy provider keys from rag-med"): rag-med's keys are Vercel sensitive variables and cannot be copied. The owner creates a new OpenRouter key and adds `OPENROUTER_API_KEY` and `OPENAI_API_KEY` in the Vercel dashboard. `VOYAGE_API_KEY`, `DEEPINFRA_API_KEY`, `COHERE_API_KEY` and `RAG_SIDECAR_SECRET` are deferred to 10-05. `NEXT_PUBLIC_AI_PROVIDER` and `RAG_PARSER` are not set (app defaults apply).

| Time (UTC) | Kind | Target | Purpose | Result |
|---|---|---|---|---|
| 2026-12-04 (continuation) | GET | Vercel `rag-leg` env, names only (`decrypt=false`) | 24 entries; `RAG_PRE_CONTEXT`, `RAG_POST_CONTEXT`, `RAG_SYSTEM_PROMPT`, `RAG_EVAL_ENDPOINT_ENABLED`, `RAG_EVAL_SECRET`, `RAG_EVAL_ALLOWED_SCOPES` absent; `OPENROUTER_API_KEY`, `OPENAI_API_KEY` not yet present | 200 |
| 2026-12-04 (continuation) | local | `phase10_checks.py preflight --step OS-04-1` at head `409df651` | output saved to `eval/golden/private/legal/preflight/preflight-OS-04-1.txt` (private, not committed) | `ok preflight` |

prompt and eval variables: not set
| 2026-12-04T11:13:26Z | git push (write) | GitHub `legal-site-release` 20c6b1f8..035d893d5 (fast-forward) | OS-04-1 on the owner's typed go in this session | ok |
| 2026-12-04T11:13Z to 11:19Z | GET | Vercel `rag-leg` deployment `dpl_7tBedh3uTjvusSh2BVHCycYPwWHV` state and build events | watch to READY (production, commit 035d893d5) | READY 11:19:19Z |
| 2026-12-04T12:23Z | GET | Vercel `rag-leg` project domain `rag-leg.laoxiang.app` | step D: verified | 200, verified true |
| 2026-12-04T12:23:41Z | POST (read-only query) | Supabase Management API: /database/query (legal reference, target check passed) | step D: auth user counts only | 201 |
| 2026-12-04T12:24Z | GET | Supabase Management API: config/auth (legal reference) | step D: Site URL and Redirect URLs only (other fields discarded unprinted) | 200 |
| 2026-12-04T12:25Z | POST (read-only query) | Supabase Management API: /database/query (legal reference) | task 4: org/member/admin counts (0/0/0), membership triggers, table constraints, owner id | 201 |
| 2026-12-04T12:25:29Z | POST (write) | Supabase Management API: /database/query (legal reference, target check passed) | task 4: `create_organization_safe` x3 as service role (R, L, E; owner member rows by the function) | 201 |
2026-12-04T12:25Z report W-04-1 planned: 1 auth user, 1 admin row, 3 memberships
2026-12-04T12:42Z write W-04-1 Supabase Auth admin API (legal reference): create operator auth user, email confirmed, password generated in memory and never written | 200
2026-12-04T12:42Z write W-04-1 Supabase Management API /database/query (legal reference): `admin_users` insert (1 row) and `organization_members` inserts role admin in R, L, E (3 rows) | 201
| 2026-12-04T12:42Z | GET | Supabase Management API: project api-keys (legal reference) | W-04-1: service-role key held in memory only, never printed or stored | 200 |
| 2026-12-04T12:43Z | POST (read-only query) | Supabase Management API: /database/query (legal reference) | registered query `operator-account`, request and response saved under `eval/golden/private/legal/site/` | 201 |
| 2026-12-04T12:43Z to 12:48Z | PUT x4 | Supabase Auth admin API (legal reference) | OS-04-2 (handed to the session): set a fresh operator password for each browser run, held in memory only | 200 |
| 2026-12-04T12:43Z to 12:48Z | GET/POST | `rag-leg.laoxiang.app` as the operator account | OS-04-2: 1 failed browser sign-in (proxy), 2 smoke chat requests (second by mistake), admin login/check/status, organisations list | see site.md |
| 2026-12-04T13:5xZ to 14:1xZ | GET x3 | Supabase Management API: project (legal reference) | 10-05 task 1: target check and the project URL for `env.sh` (each `source` of `env.sh` makes one) | 200 |
| 2026-12-04T13:5xZ to 14:1xZ | POST (read-only query) x3 | Supabase Management API: /database/query (legal reference) | 10-05 task 1: ids of organisations R, L, E by name, compared as sha256 with `site.md` (each `source` of `env.sh` makes one, R and E only) | 201 |
| 2026-12-04T13:5xZ | (none sent) | Supabase Management API: project api-keys (legal reference) | 10-05 task 1: refused by the session's permission policy before sending; keys are proxy-injected instead | - |
| 2026-12-04T13:2xZ to 13:4xZ | POST (read-only query) x3 | Supabase Management API: /database/query (legal reference) | 10-05 task 2: ingest job state of organisation R (counts by status), document count, `admin_users` columns | 201 |
| 2026-12-04T13:43Z | POST (write) | Supabase Management API: /database/query (legal reference) | 10-05 task 2: `rag_retry_ingestion_job(job, operator admin)` on the 14 ingest jobs of R that ended `failed` with `embed_failed` in the first rank-1 attempt (the application's own retry function; no row deleted; one `rag_admin_audit` row each) | 201 |
| 2026-12-04T18:53Z | POST (write) | Supabase Management API: /database/query (legal reference) | 10-05 task 2: `rag_retry_ingestion_job(job, operator admin)` on the 21 ingest jobs of R that ended `failed` (20 `callback_transient`, 1 `embed_failed`) after the rank-1 resume (the application's own retry function; no row deleted; one `rag_admin_audit` row each) | 201 |
| 2026-12-04T18:3xZ to 18:5xZ | POST (read-only query) x6 | Supabase Management API: /database/query (legal reference) | 10-05 task 2: ingest job state of R by status, reason, stage and stage-state keys; table columns | 201 |
| 2026-12-05T08:10Z to 08:12Z | POST (write) | Supabase Management API: /database/query (legal reference) | owner desk (not this run): migrations 1028, 1029, 1030 and `rag_retry_ingestion_job` x21 on batch `0c0c1fb8`; logged in `.planning/debug/legal-ingest-advance-500/owner-desk-2026-12-05.md` on `ops/legal-desk-1028` | 201 |
| 2026-12-05T08:1xZ | POST (read-only query) x9 | Supabase Management API: /database/query (legal reference, target check passed) | 10-05 continuation: job state of the batch by status and stage, batch row, job columns, function bodies `rag_update_ingestion_batch` and `rag_batch_has_room`, bucket and object list, organisation key hashes, tenant-key hash of the jobs | 201 |
| 2026-12-05T08:1xZ | GET x3 | Supabase Storage (legal project), private bucket `eval-artifacts` `legal-corpus/2026-12-04/` | 10-05 continuation: corpus archive, its sha256 file and `SHA256SUMS-contents.txt`, into `eval/golden/private/legal/` (private) | 200 |
| 2026-12-05T08:2xZ | GET + POST (read-only query) x2 | Supabase Management API: project and /database/query (legal reference) | 10-05 continuation: one test `source` of `env.sh` (project URL, ids of R and E by hash) | 200 / 201 |
| 2026-12-05T09:55Z | local | `stack.sh start` (application and sidecar worker, legal project) | 10-05 resume after the owner's 「10-05 开始续跑」 | app 200, sidecar 200 |
| 2026-12-05T09:56Z to 10:21Z | POST (write, by the application) | legal project through the sidecar worker and the app callbacks | 10-05 resume: the worker drained the 21 re-queued jobs of batch `0c0c1fb8` (15 ready, 6 failed); no write by the session itself | - |
| 2026-12-05T09:56Z to 10:25Z | POST (read-only query) x~60 | Supabase Management API: /database/query (legal reference) | 10-05 resume: job counts by status every 30 s, failed job details, `pg_roles` timeouts, chunk counts | 201 |
| 2026-12-05T10:2xZ | local | `stack.sh stop` and kill of the sidecar by pid | stop after G2-3 FAIL | processes running: 0 |
| 2026-12-05T12:53Z | local | `stack.sh start` | 10-05 second resume, owner's 「10-05 开始续跑」 after 1031 | app 200, sidecar 200 |
| 2026-12-05T12:54:03Z to 12:54:08Z | POST (write) | Supabase Management API: /database/query (legal reference, target check passed) | `rag_retry_ingestion_job(job, operator admin)` on the 6 failed jobs of batch `0c0c1fb8` (no row deleted; one `rag_admin_audit` row each) | 201 x6, all queued |
| 2026-12-05T13:04Z | local | `stack.sh stop`, `env.sh` gains `RAG_INGEST_CALLBACK_READ_TIMEOUT_SECONDS=300`, `stack.sh start` | sidecar callback read timeout above the 2-minute advance slices | app 200, sidecar 200 |
| 2026-12-05T13:05:42Z to 13:05:43Z | POST (write) | Supabase Management API: /database/query (legal reference) | `rag_retry_ingestion_job(job, operator admin)` on A09 rank 1 (`7379ebcf`) and B161 rank 1 (`96f41d1b`) | 201 x2, queued |
| 2026-12-05T13:2xZ | local | `stack.sh stop` | A09 embed target 33,488 chunks at ~30 per slice; stop and ask | processes running: 0 |
| 2026-12-05T12:5xZ to 13:2xZ | POST (read-only query) x~50 | Supabase Management API: /database/query (legal reference) | job states, function configs, audit actor, chunk counts | 201 |
| 2026-12-05T13:56:54Z | POST (write) | Supabase Management API: /database/query (legal reference) | owner decision: exclude A09; `rag_claim_ingestion_job` then `rag_fail_ingestion_job(..., 'operator_excluded', false)` on job `7379ebcf` (no row deleted) | 201, failed |
| 2026-12-05T13:58Z | local | `stack.sh start` | after the A09 exclusion | app 200, sidecar 200 |
| 2026-12-05T13:59Z to 14:12Z | POST (write, by the application) | legal project through `rag:backfill` and the worker | rank-2 probe: two batches created and closed (cancelled) by the backfill's gate (sample `worker_error`), third batch ingested 1 file | - |
| 2026-12-05T13:59Z | GET | OpenRouter key status (proxy-injected key) | 402 check: credit left | 200 |
| 2026-12-05T14:1xZ to 15:42Z | POST (write, by the application) | legal project through `rag:backfill` and the worker | rank 2 (9 ready) and rank 3 (9 ready, 1 failed) | - |
| 2026-12-05T15:4xZ | POST (read-only query) | Supabase Management API: /database/query (legal reference) | registered query `embed-bytes`, request and response saved under `eval/golden/private/legal/corpus/backfill/` | 201 |
| 2026-12-05T13:5xZ to 15:4xZ | POST (read-only query) x~120 | Supabase Management API: /database/query (legal reference) | job states, version route check, document counts, jobs not ready | 201 (some 502, retried) |
| 2026-12-05T15:43Z | local | `stack.sh stop` | end of OS-05-1 | processes running: 0 |
| 2026-12-05T15:4xZ to 15:5xZ | POST (read-only query) x27 | Supabase Management API: /database/query (legal reference) | 10-05 task 3: G2 read queries q1 to q8 (q8 in 20 pages of chunk text), pairs saved under `eval/golden/private/legal/baseline/g2-queries/` | 201 |
| 2026-12-05T15:5xZ | POST (write) + GET | Supabase Storage (legal project), private bucket `eval-artifacts` | 10-05 task 3 backup: `legal-corpus/2026-12-04/manifest.csv` uploaded (no upsert) and read back, sha256 equal | 200 |
| 2026-12-05T17:1xZ | local | `git worktree add` of `main` `cbe81ee7` at `/home/user/myRAG-main` (deps hard-linked / `uv sync`), `stack.sh start` there with `RAG_SECTION_PATH_FIT=true` | owner decision: A09 and B117 | app 200, sidecar 200 |
| 2026-12-05T17:15:26Z to 17:15:28Z | POST (write) | Supabase Management API: /database/query (legal reference) | `rag_retry_ingestion_job(job, operator admin)` on B117 (`87c04256`) and A09 rank 1 (`7379ebcf`) | 201 x2, queued |
| 2026-12-05T17:17Z to 17:23Z | POST (write, by the application) | legal project through `rag:backfill` and the worker | A09 rank 1 ready; A09 rank 2 and rank 3 batches (concurrency 4), 1 ready each; B117 job failed again (409 at parse-external) | - |
| 2026-12-05T17:24Z | local | `stack.sh stop` | end | processes running: 0 |
| 2026-12-05T17:2xZ to 17:3xZ | POST (read-only query) x~60 | Supabase Management API: /database/query (legal reference) | job states, `embed-bytes` again, G2 read queries q1 to q8 again | 201 |
| 2026-12-05T18:38Z | local | stack worktree moved to `main` `e1c31e7f`, `stack.sh start` (`RAG_SECTION_PATH_FIT=true`) | B117 close-out | app 200, sidecar 200 |
| 2026-12-05T18:38:38Z | POST (write) | Supabase Management API: /database/query (legal reference) | `rag_retry_ingestion_job(87c04256, operator admin)` | 201, queued; job ready 18:38:59Z |
| 2026-12-05T18:39Z | local | `stack.sh stop` | end | processes running: 0 |
| 2026-12-05T19:03Z | local | `stack.sh start` in the `main` `e1c31e7f` worktree (`RAG_SECTION_PATH_FIT=true`) | owner: 「补跑 B161」 | app 200, sidecar 200 |
| 2026-12-05T19:03:07Z | POST (write) | Supabase Management API: /database/query (legal reference) | `rag_retry_ingestion_job(96f41d1b, operator admin)` | 201, queued; job ready 19:03:49Z |
| 2026-12-05T19:04Z | local | `stack.sh stop` | end | processes running: 0 |
| 2026-12-05T19:0xZ | POST (read-only query) x4 | Supabase Management API: /database/query (legal reference) | counts, `embed-bytes` again, jobs not ready | 201 |
| 2026-12-05T21:11Z | local | `stack.sh start` in the `main` `e1c31e7f` worktree (`RAG_SECTION_PATH_FIT=true`) | owner: retry A02 version 3 after 1033 | app 200, sidecar 200 |
| 2026-12-05T21:11:48Z | POST (write) | Supabase Management API: /database/query (legal reference) | `rag_retry_ingestion_job(28775901, operator admin)` | 201, queued; job ready 21:12:52Z |
| 2026-12-05T21:13Z | local | `stack.sh stop` | end | processes running: 0 |
| 2026-12-05T21:0xZ to 21:1xZ | POST (read-only query) x~12 | Supabase Management API: /database/query (legal reference) | 1033 read-back (indexes, function configs), job state, counts, `embed-bytes` again | 201 |
| 2026-12-05T21:27Z to 21:28Z | POST (write, by the owner's probe script) | legal project (owner's machine): Auth admin API and `organization_members` | OS-05-2: 2 throwaway users and 2 membership rows created and removed (`g2-5-members.log`) | 200/201, removals 204/200 |
| 2026-12-05T21:3xZ | POST (read-only query) x2 | Supabase Management API: /database/query (legal reference) | probe users left (0) and orphan membership rows (0) | 201 |
