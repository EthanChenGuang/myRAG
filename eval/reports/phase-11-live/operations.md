# Phase 11 (Finance) operations log

Append-only. One row per Management API, Supabase connector or Vercel call made by a session for Phase 11.

- Purpose: create and operate Finance's pre-launch database `myrag-finance` and the Vercel project `rag-fin` (SITE-01).
- Owner exception: 11-CONTEXT D-02; decision 1 approved by the owner on 2026-12-04 (11-CONTEXT A-17).
- Finance project: sha256 prefix `aac7c337` (plain reference sent to the orchestrator for the ledger).
- Token: proxy-injected network secret for `api.supabase.com`; requests carry a placeholder header only. It lists three projects by role: medical, legal, finance; production is not listed.
- First target check (2026-12-04T17:27): passed (`target ok sha256 prefix aac7c337`).

| UTC time | Method | Endpoint kind | Purpose | HTTP status |
|---|---|---|---|---|
| 2026-12-04T17:05 | GET | Vercel connector: list_teams | find the team | 200 |
| 2026-12-04T17:06 | GET | Vercel connector: list_projects (search `rag-`, names only) | find the team whose list names rag-med and rag-leg; confirm no rag-fin | 200 |
| 2026-12-04T17:06 | GET | Supabase connector: list_organizations | find ChenGuang's Org | 200 (only "<owner email>'s Org" listed) |
| 2026-12-04T17:07 | GET | Supabase connector: get_organization | plan of the listed organisation | 200 (plan free) |
| 2026-12-04T17:26 | GET | Supabase Management API: organisations (proxy token) | find ChenGuang's Org | 200 |
| 2026-12-04T17:26 | GET | Supabase Management API: organisation ChenGuang's Org | plan (pro) | 200 |
| 2026-12-04T17:26 | GET | Supabase Management API: project list | projects the token reaches: medical and legal only; production not listed | 200 |
| 2026-12-04T17:27 | POST (write) | Supabase Management API: create project `myrag-finance` (eu-west-1, micro) | create the finance database at the owner's word | 201 |
| 2026-12-04T17:27 | POST (write) | Vercel connector: create_project `rag-fin` (no git repository, previews disabled, ignored build step `exit 0`) | create the finance Vercel project at the owner's word | 200 |
| 2026-12-04T17:44 | GET | Supabase Management API: project list | access check: medical, legal, finance listed; production not listed | 200 |
| 2026-12-04T17:44 | GET | Supabase Management API: one project (finance reference, sha256 prefix aac7c337) | status, region, Postgres version | 200 |
| 2026-12-04T17:44 | GET | Supabase Management API: organisation ChenGuang's Org | plan of the organisation (pro) | 200 |
| 2026-12-04T17:46 | GET | Vercel connector: get_project `rag-fin` | step 1: link and settings (fields not returned) | 200 |
| 2026-12-04T17:46 | GET | Vercel connector: list_deployments `rag-fin` | step 1: 0 deployments | 200 |
| 2026-12-04T17:46 | PATCH (write) | Vercel connector: update_project `rag-fin` | step 2: previewDeploymentsDisabled, Ignored Build Step, nodeVersion 22.x | 200 |
| 2026-12-04T17:47 | GET | api.vercel.com REST: project `rag-fin` | try to read the preview field | 403 |
| 2026-12-04T17:48 | GET | Supabase connector: get_publishable_keys (finance reference) | step 3: anon key | error (no permission: connector account) |
| 2026-12-04T17:54 | GET | Supabase Management API: api-keys (finance reference) | step 3 and owner exception for O-4: anon and service_role keys, values not printed to any file | 200 |
| 2026-12-04T17:55 | POST (write) | Vercel connector: create_project_env `rag-fin` (six names, Production and Preview) | steps 3 and 4 | 200 |
| 2026-12-04T17:55 | GET | Vercel connector: filter_project_envs `rag-fin` (no decrypt) | step 5: names-only read, 6 names | 200 |
| 2026-12-04T17:56 | owner action | Claude environment: network secret for api.vercel.com | owner added a Vercel token ("token ready") | n/a |
| 2026-12-04T17:57 | GET | Vercel REST: /v9/projects/rag-fin | step 5: preview field, Ignored Build Step, link | 200 |
| 2026-12-04T17:57 | GET | Vercel REST: /v6/deployments (rag-fin) | step 5: 0 deployments | 200 |
| 2026-12-04T17:57 | GET | Vercel REST: /v10/projects/rag-fin/env (no decrypt) | step 5: names-only read, 6 names | 200 |
| 2026-12-04T17:58 | git push | GitHub: refs/heads/finance-site-release at origin/main 036062be | step 6: placeholder branch; no git link, no build possible | ok |
| 2026-12-04T17:59 | GET | Vercel REST: /v9/projects/rag-fin | step 7: read-back | 200 |
| 2026-12-04T17:59 | GET | Vercel REST: /v6/deployments (rag-fin) | step 7: 0 deployments after the push | 200 |
| 2026-12-04T17:59 | GET | Vercel REST: /v10/projects/rag-fin/env (no decrypt) | step 7: names-only read, 6 names | 200 |
| 2026-12-04T18:00 | local | target check (finance reference, sha256 prefix aac7c337) | plan 11-04 task 1 start | ok |
| 2026-12-04T18:01 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1: empty check (public tables, supabase_migrations) | 201 |
| 2026-12-04T18:03 | git push | GitHub: ops/orchestrator-briefs eval-finance/apply_schema.py | plan 11-04 task 1: apply script registered before its first call | ok |
| 2026-12-04T18:17 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_multi-tenant-setup` | 200 |
| 2026-12-04T18:17 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0426_quarantined_job_keeps_document` | 200 |
| 2026-12-04T18:17 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0427_parse_attempt_cost_key` | 200 |
| 2026-12-04T18:17 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0428_batch_budget_hard_stop` | 200 |
| 2026-12-04T18:17 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0708_vector_sync_status` | 200 |
| 2026-12-04T18:17 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0709_backend_index_state_counts` | 200 |
| 2026-12-04T18:17 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0720_source_sync_columns` | 200 |
| 2026-12-04T18:17 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0721_source_reconcile_runs` | 200 |
| 2026-12-04T18:17 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0721_source_reconcile_runs.multi-tenant` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0722_source_delta_tokens` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0723_source_recheck` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0724_purge_citation_scrub` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0724_purge_citation_scrub.multi-tenant` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0726_purge_audit` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0727_purge_lineage` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0728_purge_foreign_stores` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0729_source_purge_daily_cap` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0740_vector_sync_purge` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0741_red_team_review_cases` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0742_vector_sync_access_groups` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0743_language_quality_cells` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0744_rag_rollouts` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0745_language_add_candidates` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0746_purge_lexical_stats` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0747_purge_gap_closure` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0747_purge_gap_closure.multi-tenant` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0748_vector_sync_access_readiness` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0801_phase32_columns_checks` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0802_hybrid_search_scopes_dates_und` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0803_publish_hold` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0804_quarantine_reasons` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0805_scope_tags` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0806_supersession` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0807_effective_dates` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0808_fingerprint_impact` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0809_rebuild_batches` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0810_chunk_translations` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0811_bge_m3_profile` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0812_chunk_language` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0813_caption_language_recaption` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0814_upload_approval_org_admins` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0815_relex_table_candidates` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0816_translation_settings_org_admins` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0817_released_link_targets` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0818_upload_scopes` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0819_supersession_peers` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0820_chunk_translation_producer` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0821_translation_query_state` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0822_rescan_candidates` | 200 |
| 2026-12-04T18:18 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0851_lexical_dict_version` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0852_rag_table_rows` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0853_dup_clusters` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0854_identifier_index` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0855_document_versions` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0856_hybrid_search_42` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0857_dup_cluster_functions` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0858_identifier_functions` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0859_relex_dictionary` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0860_write_indexers` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0861_table_lookup` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0862_dup_cluster_sources` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0863_retrieval_log_redundancy` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0864_purge_hooks` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0865_claim_resume_status_for_stage` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0900_lexical_stats_schema` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0901_lexical_stats_triggers` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0902_lexical_stats_functions` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0903_lexical_stats_purge_hook` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0904_bm25_search_chunks` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0905_lexical_cluster_df` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0906_lexical_rerank_stats` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0920_access_groups_tables` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0920_access_groups_tables.multi-tenant` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0921_access_groups_columns` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0922_access_resolution` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0923_access_labels_and_resolution` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0924_access_admin` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0925_access_connectors` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0926_access_rls` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0926_access_rls.multi-tenant` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0927_access_review_fixes` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0927_access_review_fixes.multi-tenant` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0930_access_retrieval_functions` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0930_access_retrieval_functions.multi-tenant` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0931_access_derived_stores` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0932_access_bm25_search` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0933_access_seam_legs` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0934_access_derived_stores_sets` | 200 |
| 2026-12-04T18:19 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0935_bm25_search_cluster_df` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0936_identifier_document_filter` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0937_phase32_column_guard` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0938_bm25_search_df_mode` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0940_rag_answer_checks` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0941_documents_version_label` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0942_rag_security_events` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0943_rag_security_alerts_holds` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0944_rag_review_reasons_phase52` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0945_rag_security_admin_keys` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0950_calc_review_reasons` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0960_rag_config_change_records` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0961_rag_eval_run_requests` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0962_rag_monitor_daily` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0963_rag_monitor_alerts` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0964_rag_online_judge_scores` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0965_rag_judge_labels` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0966_rag_query_clusters` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0967_rag_review_item_strata` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0968_rag_drift_weekly` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0969_rag_golden_evidence_index` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0970_rag_pilot_users` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0971_rag_monitor_aggregate` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0972_rag_monitor_alert_evidence` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0973_rag_monitor_cluster_shares` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0974_rag_review_items_re_review` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0975_rag_monitor_runs` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0976_rag_purge_hook_golden_items` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0977_rag_pilot_user_resolve` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0978_rag_monitor_alert_cluster_ids` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0980_term_translation_target` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0981_tenant_doc_types` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0982_scope_gate_tables` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0983_scope_gate_functions` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0984_review_items_access_sets` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0985_translation_gap_glossary_reason` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0986_tenant_doc_types_access` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0987_scope_centroids_access` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0988_review_items_writers_access_sets` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0989_chats_shared_rls` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0989_chats_shared_rls.multi-tenant` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0990_review_items_hardening` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0991_block_direct_document_insert` | 200 |
| 2026-12-04T18:20 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0992_rag_purge_hook_finetune` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0993_review_items_relabel_access_sets` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1001_phase33_schema` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1002_tenant_rule_functions` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1003_attribute_definitions` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1004_flag_document_review` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1005_attribute_writers` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1006_attribute_header` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1007_attribute_identifier_feed` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1008_attribute_resolver` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1009_phase33_purge` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1010_attribute_resolver_access` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1011_attribute_header_stamp_insert_guard` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1012_connector_microsoft_providers` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1013_source_monitor_alerts` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1014_lexstats_compact_tenant_guard` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1015_purge_hardening` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1016_voice_keyword_fallback` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1017_document_chunk_counts` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1018_finetune_taint_stops_serving` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1020_finetune_export_volatile` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1021_injection_verdicts` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1022_finetune_export_keyset` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1023_source_recheck_access_groups` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1024_base_invoker_function_grants` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_1025_source_reconcile_run_merge` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/migrations (finance reference) | plan 11-04 task 1 first pass: `finance_0410_security_definer_rpc_grants` | 200 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0426_quarantined_job_keeps_document.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0427_parse_attempt_cost_key.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0428_batch_budget_hard_stop.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0708_vector_sync_status.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0709_backend_index_state_counts.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0720_source_sync_columns.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0721_source_reconcile_runs.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0721_source_reconcile_runs.multi-tenant.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0722_source_delta_tokens.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0723_source_recheck.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0724_purge_citation_scrub.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0724_purge_citation_scrub.multi-tenant.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0726_purge_audit.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0727_purge_lineage.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0728_purge_foreign_stores.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0729_source_purge_daily_cap.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0740_vector_sync_purge.sql` | 201 |
| 2026-12-04T18:21 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0741_red_team_review_cases.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0742_vector_sync_access_groups.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0743_language_quality_cells.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0744_rag_rollouts.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0745_language_add_candidates.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0746_purge_lexical_stats.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0747_purge_gap_closure.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0747_purge_gap_closure.multi-tenant.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0748_vector_sync_access_readiness.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0801_phase32_columns_checks.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0802_hybrid_search_scopes_dates_und.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0803_publish_hold.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0804_quarantine_reasons.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0805_scope_tags.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0806_supersession.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0807_effective_dates.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0808_fingerprint_impact.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0809_rebuild_batches.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0810_chunk_translations.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0811_bge_m3_profile.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0812_chunk_language.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0813_caption_language_recaption.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0814_upload_approval_org_admins.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0815_relex_table_candidates.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0816_translation_settings_org_admins.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0817_released_link_targets.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0818_upload_scopes.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0819_supersession_peers.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0820_chunk_translation_producer.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0821_translation_query_state.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0822_rescan_candidates.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0851_lexical_dict_version.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0852_rag_table_rows.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0853_dup_clusters.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0854_identifier_index.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0855_document_versions.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0856_hybrid_search_42.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0857_dup_cluster_functions.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0858_identifier_functions.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0859_relex_dictionary.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0860_write_indexers.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0861_table_lookup.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0862_dup_cluster_sources.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0863_retrieval_log_redundancy.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0864_purge_hooks.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0865_claim_resume_status_for_stage.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0900_lexical_stats_schema.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0901_lexical_stats_triggers.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0902_lexical_stats_functions.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0903_lexical_stats_purge_hook.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0904_bm25_search_chunks.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0905_lexical_cluster_df.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0906_lexical_rerank_stats.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0920_access_groups_tables.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0920_access_groups_tables.multi-tenant.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0921_access_groups_columns.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0922_access_resolution.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0923_access_labels_and_resolution.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0924_access_admin.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0925_access_connectors.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0926_access_rls.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0926_access_rls.multi-tenant.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0927_access_review_fixes.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0927_access_review_fixes.multi-tenant.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0930_access_retrieval_functions.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0930_access_retrieval_functions.multi-tenant.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0931_access_derived_stores.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0932_access_bm25_search.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0933_access_seam_legs.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0934_access_derived_stores_sets.sql` | 201 |
| 2026-12-04T18:22 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0935_bm25_search_cluster_df.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0936_identifier_document_filter.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0937_phase32_column_guard.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0938_bm25_search_df_mode.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0940_rag_answer_checks.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0941_documents_version_label.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0942_rag_security_events.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0943_rag_security_alerts_holds.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0944_rag_review_reasons_phase52.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0945_rag_security_admin_keys.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0950_calc_review_reasons.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0960_rag_config_change_records.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0961_rag_eval_run_requests.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0962_rag_monitor_daily.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0963_rag_monitor_alerts.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0964_rag_online_judge_scores.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0965_rag_judge_labels.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0966_rag_query_clusters.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0967_rag_review_item_strata.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0968_rag_drift_weekly.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0969_rag_golden_evidence_index.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0970_rag_pilot_users.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0971_rag_monitor_aggregate.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0972_rag_monitor_alert_evidence.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0973_rag_monitor_cluster_shares.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0974_rag_review_items_re_review.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0975_rag_monitor_runs.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0976_rag_purge_hook_golden_items.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0977_rag_pilot_user_resolve.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0978_rag_monitor_alert_cluster_ids.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0980_term_translation_target.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0981_tenant_doc_types.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0982_scope_gate_tables.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0983_scope_gate_functions.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0984_review_items_access_sets.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0985_translation_gap_glossary_reason.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0986_tenant_doc_types_access.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0987_scope_centroids_access.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0988_review_items_writers_access_sets.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0989_chats_shared_rls.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0989_chats_shared_rls.multi-tenant.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0990_review_items_hardening.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0991_block_direct_document_insert.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0992_rag_purge_hook_finetune.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0993_review_items_relabel_access_sets.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1001_phase33_schema.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1002_tenant_rule_functions.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1003_attribute_definitions.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1004_flag_document_review.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1005_attribute_writers.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1006_attribute_header.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1007_attribute_identifier_feed.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1008_attribute_resolver.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1009_phase33_purge.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1010_attribute_resolver_access.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1011_attribute_header_stamp_insert_guard.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1012_connector_microsoft_providers.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1013_source_monitor_alerts.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1014_lexstats_compact_tenant_guard.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1015_purge_hardening.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1016_voice_keyword_fallback.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1017_document_chunk_counts.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1018_finetune_taint_stops_serving.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1020_finetune_export_volatile.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1021_injection_verdicts.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1022_finetune_export_keyset.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1023_source_recheck_access_groups.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1024_base_invoker_function_grants.sql` | 201 |
| 2026-12-04T18:23 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `1025_source_reconcile_run_merge.sql` | 201 |
| 2026-12-04T18:24 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1 re-apply: `0410_security_definer_rpc_grants.sql` | 201 |
| 2026-12-04T18:24 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1: registered query `migrations` (first send had an empty query body, answered 400, nothing read) | 400 |
| 2026-12-04T18:24 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 1: registered query `migrations` | 201 |
| 2026-12-04T18:24 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 2: bucket rows | 201 |
| 2026-12-04T18:24 | POST (write) | Supabase Management API: database/query (finance reference) | plan 11-04 task 2: create bucket `eval-artifacts` private (on conflict do nothing) | 201 |
| 2026-12-04T18:24 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 2: registered query `catalog` | 201 |
| 2026-12-04T18:24 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 2: registered query `client-executable` | 201 |
| 2026-12-04T18:24 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 2: probe targets (privileges, RLS, policies) | 201 |
| 2026-12-04T18:25 | git push | GitHub: ops/orchestrator-briefs eval-finance/anon_probes.py | plan 11-04 task 2: probe script registered before its first call | ok |
| 2026-12-04T18:25 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 2: anon key into the probe process (answer not saved) | 200 |
| 2026-12-04T18:25 | POST/GET | finance project REST (anon key) x9 | plan 11-04 task 2: first probe run (function calls with empty body: 404 PGRST202 x3; tables 401 x3; storage 200 x3) | mixed |
| 2026-12-04T18:25 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 2: argument names of the three probe functions | 201 |
| 2026-12-04T18:25 | git push | GitHub: ops/orchestrator-briefs eval-finance/anon_probes.py | plan 11-04 task 2: script takes the function argument body | ok |
| 2026-12-04T18:25 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 2: anon key into the probe process (answer not saved) | 200 |
| 2026-12-04T18:25 | POST/GET | finance project REST (anon key) x9 | plan 11-04 task 2: probe run (6 refused 401/42501; storage 200 empty x3) | 401 x6, 200 x3 |
| 2026-12-04T18:26 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 2: service role key into the bucket-copy process (answer not saved) | 200 |
| 2026-12-04T18:26 | POST (write) | finance project storage (service role) | plan 11-04 task 2: copy of PRIV/site and PRIV/preflight to eval-artifacts site/11-04/ | 200 |
| 2026-12-04T18:26 | GET | Vercel REST: /v10/projects/rag-fin/env (no decrypt) | plan 11-04 task 3: names-only read before setting (owner keys present) | 200 |
| 2026-12-04T18:26 | POST (write) | Vercel REST: /v10/projects/rag-fin/env upsert (13 plain names of plan 11-04, Production and Preview) | plan 11-04 task 3 step 2 | 201 |
| 2026-12-04T18:26 | GET | Vercel REST: /v10/projects/rag-fin/env (no decrypt) | plan 11-04 task 3 step 4: names-only read, 21 names, saved | 200 |
| 2026-12-04T18:27 | GET | Vercel REST: /v9/projects/rag-fin | plan 11-04 task 3 step 6: project before the link (saved) | 200 |
| 2026-12-04T18:27 | GET | Vercel REST: /v6/deployments (rag-fin) | plan 11-04 task 3 step 6: 0 deployments before the link (saved) | 200 |
| 2026-12-04T18:29 | GET | Vercel REST: /v9/projects/rag-fin | plan 11-04 task 3 step 3: project after the link (saved) | 200 |
| 2026-12-04T18:29 | GET | Vercel REST: /v6/deployments (rag-fin) | plan 11-04 task 3 step 3: 0 deployments after the link (saved) | 200 |
| 2026-12-04T18:30 | git push | GitHub: 036062be to refs/heads/finance-site-release | plan 11-04 task 3 step 4: release push (Everything up-to-date) | ok |
| 2026-12-04T18:30 | GET | Vercel REST: /v6/deployments (rag-fin) | plan 11-04 task 3: after the push, 0 deployments | 200 |
| 2026-12-04T18:30 | POST (write) | Vercel REST: /v13/deployments (rag-fin, git source finance-site-release@036062be, target production) | plan 11-04 task 3: start the release build after the owner's word | 200 |
| 2026-12-04T18:31 | GET | Vercel REST: /v6/deployments (rag-fin) | plan 11-04 task 3 step 5: poll 1 (BUILDING) | 200 |
| 2026-12-04T18:32 | GET | Vercel REST: /v6/deployments (rag-fin) | plan 11-04 task 3 step 5: poll 2 (BUILDING) | 200 |
| 2026-12-04T18:33 | GET | Vercel REST: /v6/deployments (rag-fin) | plan 11-04 task 3 step 5: poll 3 (BUILDING) | 200 |
| 2026-12-04T18:34 | GET | Vercel REST: /v6/deployments (rag-fin) | plan 11-04 task 3 step 5: poll 4 (READY) | 200 |
| 2026-12-04T18:34 | GET | Vercel REST: /v9/projects/rag-fin | plan 11-04 task 3 step 5: project after the release (saved) | 200 |
| 2026-12-04T18:34 | GET | Vercel REST: /v13/deployments/<id> | plan 11-04 task 3 step 5: region and aliases | 200 |
| 2026-12-04T18:34 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 3: service role key into the bucket-copy process (answer not saved) | 200 |
| 2026-12-04T18:34 | POST (write) | finance project storage (service role) | plan 11-04 task 3: copy of PRIV/site and PRIV/preflight to eval-artifacts site/11-04/ | 200 |
| 2026-12-04T18:36 | POST (write) | Vercel REST: /v10/projects/rag-fin/domains rag-fin.laoxiang.app | plan 11-04 task 4 step 1: attach the address at the owner's word | 200 |
| 2026-12-04T18:36 | GET | Vercel REST: /v6/domains/rag-fin.laoxiang.app/config | plan 11-04 task 4 step 1: misconfigured false | 200 |
| 2026-12-04T18:36 | GET | https://rag-fin.laoxiang.app/ (session network) | plan 11-04 task 4 step 1: address probe | 200 |
| 2026-12-04T18:36 | GET | Supabase Management API: config/auth (finance reference) | plan 11-04 task 4 step 2: W-04-1 read (saved) | 200 |
| 2026-12-04T18:37 | PATCH (write) | Supabase Management API: config/auth (finance reference) | plan 11-04 task 4 step 2: write W-04-1 after the owner's go | 200 |
| 2026-12-04T18:37 | GET | Supabase Management API: config/auth (finance reference) | plan 11-04 task 4 step 2: read after W-04-1 (saved) | 200 |
| 2026-12-04T18:41 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 4 step 3: sign-up check (counts only) | 201 |
| 2026-12-04T18:42 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 4 step 3: owner account by prefix (saved) | 201 |
| 2026-12-04T18:42 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 4 step 4: present counts for W-04-2 (saved) | 201 |
| 2026-12-04T18:45 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 4 step 4: service role key into the W-04-2 process (answer not saved) | 200 |
| 2026-12-04T18:45 | POST (write) | finance project Auth admin: admin/users | W-04-2: operator account | 200 |
| 2026-12-04T18:45 | POST (write) | finance project REST: admin_users | W-04-2: 2 admin rows | 201 |
| 2026-12-04T18:45 | POST (write) | finance project REST: rpc/create_organization_safe x3 | W-04-2: organisations R, L, E | 200 |
| 2026-12-04T18:45 | POST (write) | finance project REST: organization_members | W-04-2: 3 operator admin rows | 201 |
| 2026-12-04T18:45 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 4: registered query `operator-account` | 201 |
| 2026-12-04T18:45 | POST (read) | Supabase Management API: database/query (finance reference) | plan 11-04 task 4: registered query `site-tenants` | 201 |
| 2026-12-04T18:46 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 4: service role key into the bucket-copy process (answer not saved) | 200 |
| 2026-12-04T18:46 | POST (write) | finance project storage (service role) | plan 11-04 task 4: copy of PRIV/site and PRIV/preflight to eval-artifacts site/11-04/ | 200 |
| 2026-12-04T18:47 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 4: keys into the first smoke process (answer not saved) | 200 |
| 2026-12-04T18:47 | PUT/POST | finance project Auth: admin/users/<operator> password, token password grant | first smoke run (interrupted by the owner) | 200, 200 |
| 2026-12-04T18:47 | POST/GET | rag-fin.laoxiang.app: /api/admin/login, /api/admin/check, /api/admin/status, /api/organizations | first smoke run: admin checks | 200 x4 |
| 2026-12-04T20:39 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 4: keys into the smoke process (answer not saved) | 200 |
| 2026-12-04T20:39 | PUT/POST | finance project Auth: admin/users/<operator> password, token password grant | smoke run: operator sign-in | 200, 200 |
| 2026-12-04T20:39 | POST/GET | rag-fin.laoxiang.app: /api/admin/login, /api/admin/check, /api/admin/status, /api/organizations | smoke run: admin checks | 200 x4 |
| 2026-12-04T20:39 | GET | rag-fin.laoxiang.app/ (headless browser) | smoke run: page load through the container proxy | timeout |
| 2026-12-04T20:41 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 4: keys into the API smoke process (answer not saved) | 200 |
| 2026-12-04T20:41 | PUT/POST | finance project Auth: admin/users/<operator> password, token password grant | API smoke: operator sign-in | 200, 200 |
| 2026-12-04T20:41 | POST | rag-fin.laoxiang.app: /api/chat x4 (zh, en, it, out of domain; ghost chat ids) | OS-04-2 smoke at the owner's request | 200 x4 |
| 2026-12-04T20:41 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 4: service role key into the bucket-copy process (answer not saved) | 200 |
| 2026-12-04T20:41 | POST (write) | finance project storage (service role) | plan 11-04: copy of PRIV/site and PRIV/preflight to eval-artifacts site/11-04/ | 200 |
| 2026-12-04T20:57 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 4: keys into the smoke process (answer not saved) | 200 |
| 2026-12-04T20:57 | PUT/POST | finance project Auth: admin/users/<operator> password, token password grant | smoke (continuation): operator sign-in | 200, 200 |
| 2026-12-04T20:57 | POST/GET | rag-fin.laoxiang.app: /api/admin/login, /api/admin/check, /api/admin/status, /api/organizations | smoke (continuation): admin checks | 200 x4 |
| 2026-12-04T20:57 | POST | rag-fin.laoxiang.app: /api/chat x4 (zh, en, it, out of domain; ghost chat ids) | OS-04-2 smoke (continuation) at the owner's request | 200 x4 |
| 2026-12-04T21:00 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 task 4: keys into the smoke process (answer not saved) | 200 |
| 2026-12-04T21:00 | PUT/POST | finance project Auth: admin/users/<operator> password, token password grant | smoke after Amendment 1: operator sign-in | 200, 200 |
| 2026-12-04T21:00 | POST/GET | rag-fin.laoxiang.app: /api/admin/login, /api/admin/check, /api/admin/status, /api/organizations | smoke after Amendment 1: admin checks | 200 x4 |
| 2026-12-04T21:00 | POST | rag-fin.laoxiang.app: /api/chat x4 (zh, en, it, out of domain in English; fresh ghost chat ids) | OS-04-2 smoke after Amendment 1, sent by the session | 200 x4 |
| 2026-12-04T23:09 | GET | Supabase Management API: api-keys (finance reference) | plan 11-04 close: service role key into the bucket-copy process (answer not saved) | 200 |
| 2026-12-04T23:09 | POST (write) | finance project storage (service role) | plan 11-04 close: last copy of PRIV/site and PRIV/preflight to eval-artifacts site/11-04/ | 200 |
| 2026-12-05T11:14 | POST | finance project storage (eval-artifacts), list | 11-05 list site/11-04/ | 200 |
| 2026-12-05T11:14 | POST | finance project storage (eval-artifacts), list | 11-05 list finance-corpus prefix | 200 |
| 2026-12-05T11:14 | POST | finance project storage (eval-artifacts), list | 11-05 list carry | 200 |
| 2026-12-05T11:14 | GET | finance project storage (eval-artifacts), object | 11-05 download corpus SHA256SUMS | 200 |
| 2026-12-05T11:14 | GET | finance project storage (eval-artifacts), object | 11-05 download corpus SHA256SUMS.parts | 200 |
| 2026-12-05T11:14 | GET | finance project storage (eval-artifacts), object | 11-05 download corpus carry archive | 200 |
| 2026-12-05T11:14 | GET | finance project storage (eval-artifacts), object | 11-05 download plan 11-04 private archive (latest | 200 |
| 2026-12-05T11:16 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T11:19 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T11:29 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T11:30 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T11:30 | local process | backfill command (dry-run) | 11-05 npm run rag:backfill against the finance project: started | n/a |
| 2026-12-05T11:34 | local process | backfill command (dry-run) | 11-05 npm run rag:backfill against the finance project: exit 2 | n/a |
| 2026-12-05T11:34 | POST | Supabase Management API: database/query (read only) | 11-05 dryrun-failures.request.json | 201 |
| 2026-12-05T11:34 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T11:35 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T11:35 | local process | backfill command (dry-run-2) | 11-05 npm run rag:backfill against the finance project: started | n/a |
| 2026-12-05T11:39 | local process | backfill command (dry-run-2) | 11-05 npm run rag:backfill against the finance project: exit 2 | n/a |
| 2026-12-05T11:39 | POST | Supabase Management API: database/query (read only) | 11-05 embed-bytes.request.json | 201 |
| 2026-12-05T11:40 | POST | finance project storage (eval-artifacts), object | 11-05 upload backup/11-05/priv-11-05-20261205T114008Z.tar.gz | 200 |
| 2026-12-05T12:02 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T12:12 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T12:13 | local process | backfill command (dry-run-3) | 11-05 npm run rag:backfill against the finance project: started | n/a |
| 2026-12-05T12:17 | local process | backfill command (dry-run-3) | 11-05 npm run rag:backfill against the finance project: exit 2 | n/a |
| 2026-12-05T12:17 | POST | Supabase Management API: database/query (read only) | 11-05 dryrun3-failures.request.json | 201 |
| 2026-12-05T12:17 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T12:17 | local process | backfill command (dry-run-4) | 11-05 npm run rag:backfill against the finance project: started | n/a |
| 2026-12-05T12:21 | local process | backfill command (dry-run-4) | 11-05 npm run rag:backfill against the finance project: exit 2 | n/a |
| 2026-12-05T12:21 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T12:21 | local process | backfill command (dry-run-5) | 11-05 npm run rag:backfill against the finance project: started | n/a |
| 2026-12-05T12:22 | local process | backfill command (dry-run-5) | 11-05 npm run rag:backfill against the finance project: exit 2 | n/a |
| 2026-12-05T12:22 | POST | Supabase Management API: database/query (read only) | 11-05 embed-bytes-after-dryrun.request.json | 201 |
| 2026-12-05T12:23 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T12:23 | local process | backfill command (rank-1) | 11-05 npm run rag:backfill against the finance project: started | n/a |
| 2026-12-05T12:28 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T12:28 | local process | backfill command (rank-1) | 11-05 npm run rag:backfill against the finance project: interrupted by the session (embed_failed: provider calls bypass the proxy) | n/a |
| 2026-12-05T12:29 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T12:35 | local process | backfill command (rank-1-resume) | 11-05 npm run rag:backfill against the finance project: started | n/a |
| 2026-12-05T12:35 | local process | backfill command (rank-1-resume) | 11-05 npm run rag:backfill against the finance project: interrupted by the session (application not running: NODE_OPTIONS form) | n/a |
| 2026-12-05T12:35 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T12:35 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T12:35 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T12:35 | local process | backfill command (rank-1-resume2) | 11-05 npm run rag:backfill against the finance project: started | n/a |
| 2026-12-05T12:45 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T12:46 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T14:08 | POST | Supabase Management API: database/query (read only) | 11-05 publish-timeout-job.request.json | 400 |
| 2026-12-05T14:08 | POST | Supabase Management API: database/query (read only) | 11-05 publish-timeout-job.request.json | 201 |
| 2026-12-05T15:48 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-not-ready.request.json | 201 |
| 2026-12-05T15:48 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T15:48 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, callback_transient | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, embed_failed | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, embed_failed | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, embed_failed | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, embed_failed | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, embed_failed | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, embed_failed | 200 |
| 2026-12-05T15:48 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry failed job, embed_failed | 200 |
| 2026-12-05T15:48 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T15:50 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T15:52 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T15:54 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T15:56 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T15:58 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:00 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:02 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:04 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:06 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:08 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:10 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:12 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:15 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:17 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:19 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:21 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:23 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:25 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:27 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:29 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:31 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 201 |
| 2026-12-05T16:33 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 502 |
| 2026-12-05T16:33 | POST | Supabase Management API: database/query (read only) | 11-05 rank1-status.request.json | 504 |
| 2026-12-05T16:33 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T16:33 | GET | rest:ingestion_jobs | 11-05 batch status | 200 |
| 2026-12-05T16:33 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T16:33 | GET | rest:ingestion_jobs | 11-05 batch status | 200 |
| 2026-12-05T16:35 | GET | rest:ingestion_jobs | 11-05 batch status | 200 |
| 2026-12-05T16:37 | GET | rest:ingestion_jobs | 11-05 batch status | 200 |
| 2026-12-05T16:39 | GET | rest:ingestion_jobs | 11-05 batch status | 200 |
| 2026-12-05T16:41 | GET | rest:ingestion_jobs | 11-05 batch status | 200 |
| 2026-12-05T16:43 | GET | rest:ingestion_jobs | 11-05 batch status | 200 |
| 2026-12-05T16:45 | GET | rest:ingestion_jobs | 11-05 batch status | 200 |
| 2026-12-05T16:45 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T16:45 | GET | rest:ingestion_jobs | 11-05 failed jobs of the batch | 200 |
| 2026-12-05T16:46 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T16:46 | local process | backfill command (rank-2) | 11-05 npm run rag:backfill against the finance project: started | n/a |
| 2026-12-05T16:49 | local process | backfill command (rank-2) | 11-05 npm run rag:backfill against the finance project: exit 0 | n/a |
| 2026-12-05T16:49 | POST | Supabase Management API: database/query (read only) | 11-05 embed-bytes.request.json | 201 |
| 2026-12-05T18:37 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T18:38 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T18:39 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry on stack e1c31e7f | 200 |
| 2026-12-05T18:39 | POST | rest:rpc/rag_retry_ingestion_job | 11-05 retry on stack e1c31e7f | 200 |
| 2026-12-05T18:39 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T18:39 | GET | rest:ingestion_jobs | 11-05 two retried jobs | 200 |
| 2026-12-05T18:40 | GET | rest:ingestion_jobs | 11-05 two retried jobs | 200 |
| 2026-12-05T18:40 | POST | Supabase Management API: database/query (read only) | 11-05 embed-bytes.request.json | 201 |
| 2026-12-05T18:41 | POST | Supabase Management API: database/query (read only) | 11-05 tenant-documents.request.json | 201 |
| 2026-12-05T18:41 | POST | Supabase Management API: database/query (read only) | 11-05 org-counts-R.request.json | 201 |
| 2026-12-05T18:41 | POST | Supabase Management API: database/query (read only) | 11-05 org-counts-E.request.json | 201 |
| 2026-12-05T18:41 | POST | Supabase Management API: database/query (read only) | 11-05 org-counts-L.request.json | 201 |
| 2026-12-05T18:42 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T18:42 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T18:43 | GET | Supabase Management API: api-keys (finance reference) | 11-05 env.sh: URL, anon and service role key into the local process (answer not saved) | 200 |
| 2026-12-05T18:44 | POST | Supabase Management API: database/query (read only) | 11-05 columns.request.json | 201 |
| 2026-12-05T18:44 | POST | Supabase Management API: database/query (read only) | 11-05 chunk-kinds.request.json | 201 |
| 2026-12-05T18:44 | POST | Supabase Management API: database/query (read only) | 11-05 token-columns.request.json | 201 |
| 2026-12-05T18:44 | POST | Supabase Management API: database/query (read only) | 11-05 measure-languages.request.json | 201 |
| 2026-12-05T18:44 | POST | Supabase Management API: database/query (read only) | 11-05 db-size.request.json | 201 |
| 2026-12-05T18:45 | POST | finance project storage (eval-artifacts), object | 11-05 upload backup/11-05/backup-11-05.tar.gz | 200 |
| 2026-12-05T23:04 | POST | storage: object list | 11-07 list golden/11-06/ | 200 |
| 2026-12-05T23:05 | GET | storage: object download | 11-07 fetch DEV half golden/11-06/dev/golden-v1.dev.jsonl | 200 |
| 2026-12-05T23:05 | POST | storage: object list | 11-07 list finance-corpus/2026-12-05/ | 200 |
| 2026-12-05T23:05 | POST | storage: object list | 11-07 list site/11-04/ | 200 |
| 2026-12-05T23:05 | POST | storage: object list | 11-07 list backup/11-05/ | 200 |
| 2026-12-05T23:05 | GET | storage: object download | 11-07 corpus restore: SHA256SUMS | 200 |
| 2026-12-05T23:05 | GET | storage: object download | 11-07 corpus restore: SHA256SUMS.parts | 200 |
| 2026-12-05T23:05 | GET | storage: object download | 11-07 corpus restore: carry/corpus-carry.tar.gz | 200 |
| 2026-12-05T23:05 | GET | storage: object download | 11-07 site restore: priv-11-04-20261204T230930Z.tar.gz | 200 |
| 2026-12-05T23:05 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 read query org-counts (organisation R) | 400 |
| 2026-12-05T23:05 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 read query tenant-documents (organisation R) | 400 |
| 2026-12-05T23:05 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 read query org-counts (organisation R), retry after an empty query body | 201 |
| 2026-12-05T23:05 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 read query tenant-documents (organisation R), retry after an empty query body | 201 |
| 2026-12-05T23:06 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 1 (select only) | 201 |
| 2026-12-05T23:06 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 2 (select only) | 201 |
| 2026-12-05T23:06 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 3 (select only) | 201 |
| 2026-12-05T23:06 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 4 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 5 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 6 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 7 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 8 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 9 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 10 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 11 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 12 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 13 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 14 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 15 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 16 (select only) | 201 |
| 2026-12-05T23:07 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 17 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 18 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 19 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 20 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 21 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 22 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 23 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 24 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 25 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 26 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 27 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 28 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 29 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 30 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 31 (select only) | 201 |
| 2026-12-05T23:08 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 32 (select only) | 201 |
| 2026-12-05T23:09 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 33 (select only) | 201 |
| 2026-12-05T23:09 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 34 (select only) | 201 |
| 2026-12-05T23:09 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 35 (select only) | 201 |
| 2026-12-05T23:09 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 36 (select only) | 201 |
| 2026-12-05T23:09 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 37 (select only) | 201 |
| 2026-12-05T23:09 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 38 (select only) | 201 |
| 2026-12-05T23:09 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 39 (select only) | 201 |
| 2026-12-05T23:09 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 40 (select only) | 201 |
| 2026-12-05T23:09 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 41 (select only) | 201 |
| 2026-12-05T23:09 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 42 (select only) | 201 |
| 2026-12-05T23:09 | POST (read) | Supabase Management API: database/query (finance reference) | 11-07 export R chunks page 43 (select only) | 201 |
| 2026-12-06T10:18 | POST | storage: object upload | 11-07 backup exp/11-07/results-11-07.tar.gz | 200 |
| 2026-12-06T10:19 | POST | storage: object upload | 11-07 backup exp/11-07/misses.jsonl | 200 |
| 2026-12-06T10:19 | POST | storage: object upload | 11-07 backup exp/11-07/calls.jsonl | 200 |

11-07 calls logged: 59 of 59

## Write runs

2026-12-04T18:37 report W-04-1 auth URL configuration: 2 values read, 2 values to set
2026-12-04T18:37 write W-04-1 PATCH auth configuration, 200
2026-12-04T18:43 report W-04-2 planned: 1 auth user, 2 admin rows, 3 organisations, 6 membership rows
2026-12-04T18:45 write W-04-2 POST auth/v1/admin/users (operator account, confirmed, reserved domain), 200
2026-12-04T18:45 write W-04-2 POST rest/v1/admin_users (2 rows: operator, owner), 201
2026-12-04T18:45 write W-04-2 POST rest/v1/rpc/create_organization_safe (organisation R, owner member row), 200
2026-12-04T18:45 write W-04-2 POST rest/v1/rpc/create_organization_safe (organisation L, owner member row), 200
2026-12-04T18:45 write W-04-2 POST rest/v1/rpc/create_organization_safe (organisation E, owner member row), 200
2026-12-04T18:45 write W-04-2 POST rest/v1/organization_members (3 rows: operator admin of R, L, E), 201
