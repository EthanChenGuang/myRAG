-- 0410: Every public SECURITY DEFINER function is service_role only unless it is an authenticated-callable RPC or an RLS helper (03-48 follow-up 2, D-08).
-- 0409 closed the four tenant search RPCs. Hosted Supabase grants EXECUTE on each new public function to anon and authenticated, and CREATE OR REPLACE
-- keeps whatever a function already had, so an upgraded database can still expose writers, queue and budget RPCs and the folder, sharing and
-- organisation helpers to anon through PostgREST. This migration closes all of them.
--
--   Section 1: service-role-only RPCs. EXECUTE is revoked from PUBLIC, anon and authenticated and granted to service_role.
--   Section 2: authenticated-callable RPCs and RLS helpers. EXECUTE is revoked from PUBLIC and anon and granted to authenticated and service_role.
--              Only the helpers that policies without a TO clause evaluate for anon (is_org_member, is_org_owner, is_org_admin, check_admin_status) keep anon,
--              and the three helpers of the 0926 restrictive access-group policies (TO anon, authenticated): rag_access_enforced, rag_caller_access_keys,
--              rag_caller_is_access_admin.
--
-- The authoritative allow-list is tests/helpers/security-definer-allow-list.ts; tests/rag/search-rpc-grants.test.ts replays the setup files and the
-- migrations and fails when a SECURITY DEFINER function is neither covered here nor in the setup files' own REVOKE/GRANT.
-- Each function is guarded with to_regprocedure, so the file is safe on single-tenant and multi-tenant databases and on any partial upgrade state.
-- Idempotent: safe to run more than once. Matches the lock-down block at the end of both folded setup files.

BEGIN;

DO $service_role_only$
BEGIN
  IF to_regprocedure('public.can_view_org_member(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.can_view_org_member(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.can_view_org_member(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.get_admin_organization_id()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_admin_organization_id() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_admin_organization_id() TO service_role;
  END IF;
  IF to_regprocedure('public.get_documents_by_type_slug(uuid, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_documents_by_type_slug(uuid, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_documents_by_type_slug(uuid, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.get_documents_by_type_slug_workspace(uuid, uuid, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_documents_by_type_slug_workspace(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_documents_by_type_slug_workspace(uuid, uuid, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.get_folder_stats(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_folder_stats(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_folder_stats(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.get_user_current_org()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_user_current_org() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_user_current_org() TO service_role;
  END IF;
  IF to_regprocedure('public.get_user_org_ids(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_user_org_ids(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_user_org_ids(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.get_user_role_in_org(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_user_role_in_org(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_user_role_in_org(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.get_workspace_context(text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_workspace_context(text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_workspace_context(text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.match_chunks_by_profile(text, text, integer, halfvec, integer, double precision, boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.match_chunks_by_profile(text, text, integer, halfvec, integer, double precision, boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.match_chunks_by_profile(text, text, integer, halfvec, integer, double precision, boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.match_document_chunks_by_org(uuid, vector, integer, double precision)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.match_document_chunks_by_org(uuid, vector, integer, double precision) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.match_document_chunks_by_org(uuid, vector, integer, double precision) TO service_role;
  END IF;
  IF to_regprocedure('public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_access_groups_from_document()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_access_groups_from_document() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_access_groups_from_document() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_access_groups_propagate()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_access_groups_propagate() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_access_groups_propagate() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_access_groups_propagate_table_rows()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_access_groups_propagate_table_rows() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_access_groups_propagate_table_rows() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_access_groups_propagate_translations()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_access_groups_propagate_translations() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_access_groups_propagate_translations() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_access_groups_on_org_member_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_access_groups_on_org_member_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_access_groups_on_org_member_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_access_user_in_tenant(text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_access_user_in_tenant(text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_access_user_in_tenant(text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_access_group_members_list(text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_access_group_members_list(text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_access_group_members_list(text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_access_member_candidates(text, uuid, text, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_access_member_candidates(text, uuid, text, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_access_member_candidates(text, uuid, text, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_activate_embedding_profile(text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_activate_embedding_profile(text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_activate_embedding_profile(text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_admin_document_scope(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_admin_document_scope(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_admin_document_scope(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_admin_tenant_keys(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_admin_tenant_keys(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_admin_tenant_keys(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_advance_ingestion_job(uuid, text, text, text, jsonb, integer, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_advance_ingestion_job(uuid, text, text, text, jsonb, integer, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_advance_ingestion_job(uuid, text, text, text, jsonb, integer, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_approve_upload(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_approve_upload(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_approve_upload(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_batch_budget_state(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_batch_budget_state(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_batch_budget_state(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_batch_has_room(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_batch_has_room(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_batch_has_room(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_batch_progress(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_batch_progress(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_batch_progress(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_begin_document_version(text, uuid, uuid, text, text, text, text, text, text, text, integer, boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_begin_document_version(text, uuid, uuid, text, text, text, text, text, text, text, integer, boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_begin_document_version(text, uuid, uuid, text, text, text, text, text, text, text, integer, boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_begin_progressive_final(uuid, text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_begin_progressive_final(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_begin_progressive_final(uuid, text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_chunk_embeddings_guard()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_chunk_embeddings_guard() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_chunk_embeddings_guard() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_chunks_legacy_defaults()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_chunks_legacy_defaults() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_chunks_legacy_defaults() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_chunks_lexical_tsv()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_chunks_lexical_tsv() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_chunks_lexical_tsv() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_claim_ingestion_job(uuid, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_claim_ingestion_job(uuid, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_claim_ingestion_job(uuid, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_claim_ingestion_jobs(text, integer, boolean, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_claim_ingestion_jobs(text, integer, boolean, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_claim_ingestion_jobs(text, integer, boolean, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_clear_provisional(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_clear_provisional(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_clear_provisional(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_confirm_supersession(uuid, uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_confirm_supersession(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_confirm_supersession(uuid, uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_connector_match_members(text, text[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_connector_match_members(text, text[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_connector_match_members(text, text[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_create_ingestion_batch(text, text, text, numeric, integer, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_create_ingestion_batch(text, text, text, numeric, integer, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_create_ingestion_batch(text, text, text, numeric, integer, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_delete_doc_type_default(text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_delete_doc_type_default(text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_delete_doc_type_default(text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_delete_ingestion_job(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_delete_ingestion_job(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_delete_ingestion_job(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_delete_quarantined(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_delete_quarantined(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_delete_quarantined(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_dismiss_supersession(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_dismiss_supersession(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_dismiss_supersession(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_dismiss_effective_date_proposal(uuid, text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_dismiss_effective_date_proposal(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_dismiss_effective_date_proposal(uuid, text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_lexstats_chunks_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_lexstats_chunks_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_lexstats_chunks_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_lexstats_chunks_insert()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_lexstats_chunks_insert() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_lexstats_chunks_insert() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_lexstats_chunks_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_lexstats_chunks_update() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_lexstats_chunks_update() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_lexstats_run_chunks_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_lexstats_run_chunks_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_chunks_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_lexstats_run_chunks_insert()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_lexstats_run_chunks_insert() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_chunks_insert() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_lexstats_run_chunks_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_lexstats_run_chunks_update() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_lexstats_run_chunks_update() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_set_document_effective_dates(uuid, text, date, date, text, real, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_set_document_effective_dates(uuid, text, date, date, text, real, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_set_document_effective_dates(uuid, text, date, date, text, real, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_embedding_bindings_guard()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_embedding_bindings_guard() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_embedding_bindings_guard() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_activate_embedding_binding(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_activate_embedding_binding(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_activate_embedding_binding(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_create_embedding_binding(text, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_create_embedding_binding(text, text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_create_embedding_binding(text, text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_deactivate_embedding_binding(text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_deactivate_embedding_binding(text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_deactivate_embedding_binding(text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_embedding_bindings()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_embedding_bindings() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_embedding_bindings() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_embedding_profile_scopes()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_embedding_profile_scopes() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_embedding_profile_scopes() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_supersession(uuid, text, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_supersession(uuid, text, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_supersession(uuid, text, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_hook_supersession(text, uuid, uuid[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_hook_supersession(text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_hook_supersession(text, uuid, uuid[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_hook_scope_tags(text, uuid, uuid[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_hook_scope_tags(text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_hook_scope_tags(text, uuid, uuid[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_names_taken(text, text, text[], uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_names_taken(text, text, text[], uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_names_taken(text, text, text[], uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_admin(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_admin(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_admin(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_vocabulary_list(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_vocabulary_list(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_vocabulary_list(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_vocabulary_for(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_vocabulary_for(text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_vocabulary_for(text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_vocabulary_create(uuid, text, text, text, text, text[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_vocabulary_create(uuid, text, text, text, text, text[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_vocabulary_create(uuid, text, text, text, text, text[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_vocabulary_update(uuid, text, uuid, text, text[], boolean, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_vocabulary_update(uuid, text, uuid, text, text[], boolean, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_vocabulary_update(uuid, text, uuid, text, text[], boolean, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_set_document_scopes(uuid, text, text[], uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_set_document_scopes(uuid, text, text[], uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_set_document_scopes(uuid, text, text[], uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_documents_with_scopes(uuid, text, text[], text, integer, integer, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_documents_with_scopes(uuid, text, text[], text, integer, integer, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_documents_with_scopes(uuid, text, text[], text, integer, integer, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_record_binding_evidence(uuid, jsonb, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_record_binding_evidence(uuid, jsonb, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_record_binding_evidence(uuid, jsonb, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rollback_embedding_binding(text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rollback_embedding_binding(text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rollback_embedding_binding(text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_set_embedding_binding_status(uuid, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_set_embedding_binding_status(uuid, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_set_embedding_binding_status(uuid, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_enqueue_backfill_jobs(uuid, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_enqueue_backfill_jobs(uuid, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_enqueue_backfill_jobs(uuid, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_enqueue_ingestion_job(text, text, text, text, text, text, text, jsonb, jsonb, integer, uuid, uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_enqueue_ingestion_job(text, text, text, text, text, text, text, jsonb, jsonb, integer, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_enqueue_ingestion_job(text, text, text, text, text, text, text, jsonb, jsonb, integer, uuid, uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_exact_id_documents(text, text[], integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_exact_id_documents(text, text[], integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_exact_id_documents(text, text[], integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_existing_file_hashes(text, text[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_existing_file_hashes(text, text[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_existing_file_hashes(text, text[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_fail_ingestion_job(uuid, text, text, boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_fail_ingestion_job(uuid, text, text, boolean) FROM PUBLIC, anon, authenticated;
    DROP FUNCTION public.rag_fail_ingestion_job(uuid, text, text, boolean);
  END IF;
  IF to_regprocedure('public.rag_fail_ingestion_job(uuid, text, text, boolean, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_fail_ingestion_job(uuid, text, text, boolean, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_fail_ingestion_job(uuid, text, text, boolean, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_count_ingestion_dead_letters(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_count_ingestion_dead_letters(text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_count_ingestion_dead_letters(text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_quarantine_reasons(uuid, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_quarantine_reasons(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_quarantine_reasons(uuid, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_release_quarantine_reasons(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_release_quarantine_reasons(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_release_quarantine_reasons(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_not_checked(uuid, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_not_checked(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_not_checked(uuid, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_pending_uploads(uuid, text, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_pending_uploads(uuid, text, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_pending_uploads(uuid, text, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_stale_ingestion_jobs(integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_stale_ingestion_jobs(integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_stale_ingestion_jobs(integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_retrieval_log(integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_retrieval_log(integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_retrieval_log(integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_feedback_loop_on_chat_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_feedback_loop_on_chat_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_feedback_loop_on_chat_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_mine_failed_queries(timestamptz, timestamptz, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_mine_failed_queries(timestamptz, timestamptz, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_mine_failed_queries(timestamptz, timestamptz, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_find_content_duplicate(text, text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_find_content_duplicate(text, text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_find_content_duplicate(text, text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_find_invoices(text, text, date, date, numeric, numeric, text, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_find_invoices(text, text, date, date, numeric, numeric, text, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_find_invoices(text, text, date, date, numeric, numeric, text, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_get_doc_type_defaults(text, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_get_doc_type_defaults(text, text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_get_doc_type_defaults(text, text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_get_document_for_type_change(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_get_document_for_type_change(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_get_document_for_type_change(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_get_ingest_document(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_get_ingest_document(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_get_ingest_document(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_get_ingest_origin(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_get_ingest_origin(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_get_ingest_origin(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_get_ingestion_job(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_get_ingestion_job(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_get_ingestion_job(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_get_ingestion_job_internal(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_get_ingestion_job_internal(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_get_ingestion_job_internal(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_get_job_for_document(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_get_job_for_document(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_get_job_for_document(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_get_parse_tier_overrides()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_get_parse_tier_overrides() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_get_parse_tier_overrides() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_golden_evidence_on_documents_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_golden_evidence_on_documents_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_golden_evidence_on_documents_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_golden_evidence_on_documents_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_golden_evidence_on_documents_update() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_golden_evidence_on_documents_update() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_heartbeat_ingestion_job(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_heartbeat_ingestion_job(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_heartbeat_ingestion_job(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_ingest_broadcast_job(ingestion_jobs)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_ingest_broadcast_job(ingestion_jobs) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_ingest_broadcast_job(ingestion_jobs) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_latest_backfill_runs(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_latest_backfill_runs(text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_latest_backfill_runs(text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_batch_jobs(uuid, text, uuid, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_batch_jobs(uuid, text, uuid, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_batch_jobs(uuid, text, uuid, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_chunking_profiles()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_chunking_profiles() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_chunking_profiles() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_embedding_profiles()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_embedding_profiles() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_embedding_profiles() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_ingestion_jobs(text, text[], text, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_ingestion_jobs(text, text[], text, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_ingestion_jobs(text, text[], text, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_quarantine(uuid, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_quarantine(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_quarantine(uuid, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_mark_provisional(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_mark_provisional(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_mark_provisional(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_mark_document_failed(uuid, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_mark_document_failed(uuid, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_mark_document_failed(uuid, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_open_embed_batches(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_open_embed_batches(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_open_embed_batches(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_parse_budget_month(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_parse_budget_month(text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_parse_budget_month(text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_pilot_user_resolve(text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_pilot_user_resolve(text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_pilot_user_resolve(text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_pilot_users_list(text, integer, timestamptz, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_pilot_users_list(text, integer, timestamptz, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_pilot_users_list(text, integer, timestamptz, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_parse_cache_for_document(text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_parse_cache_for_document(text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_parse_cache_for_document(text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_parse_cache_lookup(uuid, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_parse_cache_lookup(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_parse_cache_lookup(uuid, text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_parse_cache_prefix(uuid, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_parse_cache_prefix(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_parse_cache_prefix(uuid, text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_parse_cache_put(uuid, text, text, text, text, jsonb, bigint)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_parse_cache_put(uuid, text, text, text, text, jsonb, bigint) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_parse_cache_put(uuid, text, text, text, text, jsonb, bigint) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_publish_document_version(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_publish_document_version(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_publish_document_version(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_record_backfill_gap(uuid, uuid[], text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_record_backfill_gap(uuid, uuid[], text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_record_backfill_gap(uuid, uuid[], text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_record_embed_batch(uuid, text, text, text, text, integer, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_record_embed_batch(uuid, text, text, text, text, integer, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_record_embed_batch(uuid, text, text, text, text, integer, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_record_eval_evidence(text, jsonb, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_record_eval_evidence(text, jsonb, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_record_eval_evidence(text, jsonb, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_record_similarity_floor(text, jsonb, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_record_similarity_floor(text, jsonb, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_record_similarity_floor(text, jsonb, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_record_parse_attempt(uuid, text, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_record_parse_attempt(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_record_parse_attempt(uuid, text, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rechunk_advance(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rechunk_advance(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rechunk_advance(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rechunk_documents(text, text, text, uuid, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rechunk_documents(text, text, text, uuid, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rechunk_documents(text, text, text, uuid, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rechunk_finish_run(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rechunk_finish_run(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rechunk_finish_run(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rechunk_gaps(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rechunk_gaps(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rechunk_gaps(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rechunk_get_run(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rechunk_get_run(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rechunk_get_run(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rechunk_missing(text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rechunk_missing(text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rechunk_missing(text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rechunk_record_gap(uuid, uuid, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rechunk_record_gap(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rechunk_record_gap(uuid, uuid, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rechunk_resume_run(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rechunk_resume_run(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rechunk_resume_run(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rechunk_start_run(text, text, text, boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rechunk_start_run(text, text, text, boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rechunk_start_run(text, text, text, boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_count(text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_count(text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_count(text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_derive_batch(uuid, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_derive_batch(uuid, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_derive_batch(uuid, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_finish_run(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_finish_run(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_finish_run(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_get_run(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_get_run(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_get_run(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_legacy_guard()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_legacy_guard() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_legacy_guard() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_missing_batch(uuid, uuid, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_missing_batch(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_missing_batch(uuid, uuid, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_next_batch(uuid, uuid, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_next_batch(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_next_batch(uuid, uuid, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_pick(text, text, uuid, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_pick(text, text, uuid, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_pick(text, text, uuid, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_preview_batch(text, text, uuid, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_preview_batch(text, text, uuid, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_preview_batch(text, text, uuid, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_remaining(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_remaining(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_remaining(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_resume_run(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_resume_run(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_resume_run(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_rollback_run(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_rollback_run(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_rollback_run(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_start_run(text, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_start_run(text, text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_start_run(text, text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reembed_write_batch(uuid, jsonb, uuid, bigint)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reembed_write_batch(uuid, jsonb, uuid, bigint) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reembed_write_batch(uuid, jsonb, uuid, bigint) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reject_upload(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reject_upload(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reject_upload(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_release_ingestion_job(uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_release_ingestion_job(uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_release_ingestion_job(uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_release_job_reservations(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_release_job_reservations(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_release_job_reservations(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_release_parse_budget(uuid, integer, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_release_parse_budget(uuid, integer, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_release_parse_budget(uuid, integer, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_release_quarantine(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_release_quarantine(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_release_quarantine(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reserve_batch_budget(uuid, numeric)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reserve_batch_budget(uuid, numeric) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reserve_batch_budget(uuid, numeric) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_reserve_parse_budget(uuid, integer, integer, text, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_reserve_parse_budget(uuid, integer, integer, text, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_reserve_parse_budget(uuid, integer, integer, text, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_retry_ingestion_job(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_retry_ingestion_job(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_retry_ingestion_job(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rollback_embedding_profile(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rollback_embedding_profile(text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rollback_embedding_profile(text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_save_ingest_state(uuid, text, text, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_save_ingest_state(uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_save_ingest_state(uuid, text, text, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_rollback_similarity_floor(text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_rollback_similarity_floor(text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_rollback_similarity_floor(text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_semantic_cache_on_access_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_semantic_cache_on_access_update() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_semantic_cache_on_access_update() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_semantic_cache_on_documents_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_semantic_cache_on_documents_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_semantic_cache_on_documents_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_semantic_cache_on_documents_insert()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_semantic_cache_on_documents_insert() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_semantic_cache_on_documents_insert() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_semantic_cache_on_documents_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_semantic_cache_on_documents_update() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_semantic_cache_on_documents_update() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_set_doc_type_default(text, text, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_set_doc_type_default(text, text, text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_set_doc_type_default(text, text, text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_set_document_fields(uuid, text, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_set_document_fields(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_set_document_fields(uuid, text, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_set_document_parse_cache(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_set_document_parse_cache(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_set_document_parse_cache(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_set_embedding_profile_status(text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_set_embedding_profile_status(text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_set_embedding_profile_status(text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_set_parse_tier_override(text, text, text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_set_parse_tier_override(text, text, text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_set_parse_tier_override(text, text, text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_settle_parse_budget(uuid, integer, text, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_settle_parse_budget(uuid, integer, text, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_settle_parse_budget(uuid, integer, text, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_similarity_floor_status(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_similarity_floor_status(text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_similarity_floor_status(text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_soft_delete_document(text, uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_soft_delete_document(text, uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_soft_delete_document(text, uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_supersession_raise(text, uuid, uuid, jsonb, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_supersession_raise(text, uuid, uuid, jsonb, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_supersession_raise(text, uuid, uuid, jsonb, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_undo_supersession(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_undo_supersession(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_undo_supersession(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_update_embed_batch(uuid, text, text, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_update_embed_batch(uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_update_embed_batch(uuid, text, text, text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_update_ingestion_batch(uuid, text, jsonb, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_update_ingestion_batch(uuid, text, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_update_ingestion_batch(uuid, text, jsonb, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_upload_approval_keys(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_upload_approval_keys(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_upload_approval_keys(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_upload_exemption_add(uuid, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_upload_exemption_add(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_upload_exemption_add(uuid, text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_upload_exemption_list(uuid, text, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_upload_exemption_list(uuid, text, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_upload_exemption_list(uuid, text, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_upload_exemption_remove(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_upload_exemption_remove(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_upload_exemption_remove(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_vector_sync_chunking_profiles()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_vector_sync_chunking_profiles() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_vector_sync_chunking_profiles() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_vector_sync_chunks_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_vector_sync_chunks_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_vector_sync_chunks_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_vector_sync_chunks_insert()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_vector_sync_chunks_insert() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_vector_sync_chunks_insert() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_vector_sync_chunks_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_vector_sync_chunks_update() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_vector_sync_chunks_update() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_vector_sync_documents_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_vector_sync_documents_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_vector_sync_documents_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_vector_sync_documents_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_vector_sync_documents_update() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_vector_sync_documents_update() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_vector_sync_embedding_profiles()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_vector_sync_embedding_profiles() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_vector_sync_embedding_profiles() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_vector_sync_embeddings_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_vector_sync_embeddings_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_vector_sync_embeddings_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_vector_sync_embeddings_insert()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_vector_sync_embeddings_insert() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_vector_sync_embeddings_insert() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_vector_sync_embeddings_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_vector_sync_embeddings_update() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_vector_sync_embeddings_update() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_write_chunks(uuid, text, jsonb, jsonb, boolean, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_write_chunks(uuid, text, jsonb, jsonb, boolean, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_write_chunks(uuid, text, jsonb, jsonb, boolean, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_sync_parent_currency()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_sync_parent_currency() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_sync_parent_currency() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_write_profile_chunks(uuid, text, text, jsonb, jsonb, jsonb, boolean, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_write_profile_chunks(uuid, text, text, jsonb, jsonb, jsonb, boolean, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_write_profile_chunks(uuid, text, text, jsonb, jsonb, jsonb, boolean, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_apply_import(uuid, text, jsonb, text, bigint)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_apply_import(uuid, text, jsonb, text, bigint) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_apply_import(uuid, text, jsonb, text, bigint) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_delete_entry(uuid, text, uuid, bigint)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_delete_entry(uuid, text, uuid, bigint) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_delete_entry(uuid, text, uuid, bigint) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_list_audit(uuid, text, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_list_audit(uuid, text, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_list_audit(uuid, text, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_list_entries(uuid, text, integer, integer, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_list_entries(uuid, text, integer, integer, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_list_entries(uuid, text, integer, integer, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_list_entries(uuid, text, integer, integer, text, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_list_entries(uuid, text, integer, integer, text, text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_list_entries(uuid, text, integer, integer, text, text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_set_suppression(uuid, text, uuid, boolean, bigint)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_set_suppression(uuid, text, uuid, boolean, bigint) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_set_suppression(uuid, text, uuid, boolean, bigint) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_upsert_entry(uuid, text, jsonb, bigint)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_upsert_entry(uuid, text, jsonb, bigint) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_upsert_entry(uuid, text, jsonb, bigint) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_corpus_df(text, text[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_corpus_df(text, text[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_corpus_df(text, text[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_decide_candidate(uuid, uuid, text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_decide_candidate(uuid, uuid, text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_decide_candidate(uuid, uuid, text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_list_candidates(uuid, text, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_list_candidates(uuid, text, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_list_candidates(uuid, text, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_purge_misses(integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_purge_misses(integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_purge_misses(integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_read_misses(text, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_read_misses(text, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_read_misses(text, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_record_miss(text, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_record_miss(text, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_record_miss(text, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_term_upsert_candidates(text, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_term_upsert_candidates(text, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_term_upsert_candidates(text, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.share_chat(uuid, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.share_chat(uuid, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.share_chat(uuid, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.unshare_chat(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.unshare_chat(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.unshare_chat(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_withdrawn_citation(jsonb, timestamptz)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_withdrawn_citation(jsonb, timestamptz) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_withdrawn_citation(jsonb, timestamptz) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_withdrawn_citations(jsonb, text[], timestamptz)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_withdrawn_citations(jsonb, text[], timestamptz) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_withdrawn_citations(jsonb, text[], timestamptz) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_withdrawn_document_refs(jsonb, text[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_withdrawn_document_refs(jsonb, text[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_withdrawn_document_refs(jsonb, text[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_image_pattern(text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_image_pattern(text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_image_pattern(text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_withdrawn_chat_messages(jsonb, text[], text, timestamptz)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_withdrawn_chat_messages(jsonb, text[], text, timestamptz) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_withdrawn_chat_messages(jsonb, text[], text, timestamptz) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_citation_leftover_count(jsonb, text[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_citation_leftover_count(jsonb, text[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_citation_leftover_count(jsonb, text[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_chat_messages_leftover_count(jsonb, text[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_chat_messages_leftover_count(jsonb, text[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_chat_messages_leftover_count(jsonb, text[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_chat_messages_reference(jsonb, text[], text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_chat_messages_reference(jsonb, text[], text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_chat_messages_reference(jsonb, text[], text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_scrub_answer_records(text, uuid, uuid[], timestamptz)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_scrub_answer_records(text, uuid, uuid[], timestamptz) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_scrub_answer_records(text, uuid, uuid[], timestamptz) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_scrub_chats(text, uuid, uuid[], timestamptz)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_scrub_chats(text, uuid, uuid[], timestamptz) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_scrub_chats(text, uuid, uuid[], timestamptz) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_citation_leftovers(text, uuid[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_citation_leftovers(text, uuid[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_citation_leftovers(text, uuid[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_chat_image_leftovers(text, uuid, text[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_chat_image_leftovers(text, uuid, text[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_chat_image_leftovers(text, uuid, text[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_audit_finish(uuid, jsonb, text[], jsonb, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_audit_finish(uuid, jsonb, text[], jsonb, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_audit_finish(uuid, jsonb, text[], jsonb, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_admin_target(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_admin_target(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_admin_target(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_audit_list(uuid, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_audit_list(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_audit_list(uuid, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_audit_get(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_audit_get(uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_audit_get(uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_audit_pending(integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_audit_pending(integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_audit_pending(integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_tombstone_exists(text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_tombstone_exists(text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_tombstone_exists(text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_lineage(text, uuid, jsonb, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_lineage(text, uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_lineage(text, uuid, jsonb, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_verify(text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_verify(text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_verify(text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_store_inventory()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_store_inventory() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_store_inventory() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_foreign_stores(text, uuid, uuid[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_foreign_stores(text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_foreign_stores(text, uuid, uuid[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_foreign_leftovers(text, uuid, uuid[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_foreign_leftovers(text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_foreign_leftovers(text, uuid, uuid[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_table_rows_follow_document()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_table_rows_follow_document() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_table_rows_follow_document() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_hook_table_rows(text, uuid, uuid[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_hook_table_rows(text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_hook_table_rows(text, uuid, uuid[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_documents_access_inherit()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_documents_access_inherit() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_documents_access_inherit() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_dup_clusters_mark_dirty_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_dup_clusters_mark_dirty_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_dup_clusters_mark_dirty_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_dup_clusters_mark_dirty_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_dup_clusters_mark_dirty_update() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_dup_clusters_mark_dirty_update() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_hook_dup_clusters(text, uuid, uuid[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_hook_dup_clusters(text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_hook_dup_clusters(text, uuid, uuid[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_nango_owner_tenant_key(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_nango_owner_tenant_key(uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_nango_owner_tenant_key(uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_source_reconcile_run_record(text, uuid, text, text, jsonb, text[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_source_reconcile_run_record(text, uuid, text, text, jsonb, text[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_source_reconcile_run_record(text, uuid, text, text, jsonb, text[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_source_reconcile_run_decide(uuid, uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_source_reconcile_run_decide(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_source_reconcile_run_decide(uuid, uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_source_reconcile_run_finish(uuid, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_source_reconcile_run_finish(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_source_reconcile_run_finish(uuid, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_source_sync_admin_connections(uuid, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_source_sync_admin_connections(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_source_sync_admin_connections(uuid, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_source_sync_set_deletion_mode(uuid, uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_source_sync_set_deletion_mode(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_source_sync_set_deletion_mode(uuid, uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_source_purge_reserve(text, uuid, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_source_purge_reserve(text, uuid, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_source_purge_reserve(text, uuid, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_source_purge_release(text, uuid, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_source_purge_release(text, uuid, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_source_purge_release(text, uuid, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_source_purge_hold(text, uuid, text[], integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_source_purge_hold(text, uuid, text[], integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_source_purge_hold(text, uuid, text[], integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_hook_identifiers(text, uuid, uuid[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_hook_identifiers(text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_hook_identifiers(text, uuid, uuid[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_purge_hook_duplicate_clusters(text, uuid, uuid[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_purge_hook_duplicate_clusters(text, uuid, uuid[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_purge_hook_duplicate_clusters(text, uuid, uuid[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_set_consent(text, text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_set_consent(text, text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_set_consent(text, text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_list_consent()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_list_consent() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_list_consent() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_consent_for_export(text[], text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_consent_for_export(text[], text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_consent_for_export(text[], text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_register_model(jsonb, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_register_model(jsonb, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_register_model(jsonb, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_list_models(boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_list_models(boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_list_models(boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_set_model_status(text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_set_model_status(text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_set_model_status(text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_bind_slot(text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_bind_slot(text, text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_bind_slot(text, text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_clear_slot(text, text, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_clear_slot(text, text, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_clear_slot(text, text, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_release_rollback(text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_release_rollback(text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_release_rollback(text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_slot_guard()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_slot_guard() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_slot_guard() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_version_taint_guard()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_version_taint_guard() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_version_taint_guard() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_export_vectors(text, text, text, uuid, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_export_vectors(text, text, text, uuid, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_export_vectors(text, text, text, uuid, integer) TO service_role;
  END IF;
  -- Phase 5.2, migrations 0940 to 0943: document version label, security events, alerts and uploader holds (SECURITY INVOKER, service_role only).
  IF to_regprocedure('public.rag_set_document_version_label(text, uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_set_document_version_label(text, uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_set_document_version_label(text, uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_record_security_events(text, jsonb, integer, integer, boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_record_security_events(text, jsonb, integer, integer, boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_record_security_events(text, jsonb, integer, integer, boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_hold_uploader(text, uuid, uuid, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_hold_uploader(text, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_hold_uploader(text, uuid, uuid, text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_release_uploader_hold(text, uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_release_uploader_hold(text, uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_release_uploader_hold(text, uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_acknowledge_security_alert(text, uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_acknowledge_security_alert(text, uuid, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_acknowledge_security_alert(text, uuid, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_uploader_hold_active(text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_uploader_hold_active(text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_uploader_hold_active(text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_active_uploader_holds(text, uuid[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_active_uploader_holds(text, uuid[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_active_uploader_holds(text, uuid[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_security_events(text[], text, uuid, timestamptz, integer, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_security_events(text[], text, uuid, timestamptz, integer, integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_security_events(text[], text, uuid, timestamptz, integer, integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_security_alerts(text[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_security_alerts(text[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_security_alerts(text[]) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_list_security_uploaders(text[], integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_list_security_uploaders(text[], integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_list_security_uploaders(text[], integer) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_bind_scoped_slot(text, text, text[], text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_bind_scoped_slot(text, text, text[], text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_bind_scoped_slot(text, text, text[], text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_finetune_scope_slot(text, text[], text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_finetune_scope_slot(text, text[], text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_finetune_scope_slot(text, text[], text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_enqueue_review_item(text, text, jsonb, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_enqueue_review_item(text, text, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_enqueue_review_item(text, text, jsonb, jsonb) TO service_role;
  END IF;
  -- Phase 5.2, migration 0945: security-events admin tenant resolution (SECURITY INVOKER, service_role only).
  IF to_regprocedure('public.rag_security_admin_keys(uuid, boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_security_admin_keys(uuid, boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_security_admin_keys(uuid, boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_security_uploader_in_tenant(text, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_security_uploader_in_tenant(text, uuid) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_security_uploader_in_tenant(text, uuid) TO service_role;
  END IF;
  IF to_regprocedure('public.match_chunks_by_profile(text, text, integer, halfvec, integer, double precision, boolean, text[], boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.match_chunks_by_profile(text, text, integer, halfvec, integer, double precision, boolean, text[], boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.match_chunks_by_profile(text, text, integer, halfvec, integer, double precision, boolean, text[], boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid, text[], boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid, text[], boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.match_documents_by_workspace(vector, integer, double precision, uuid, uuid, text[], boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_find_invoices(text, text, date, date, numeric, numeric, text, integer, text[], boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_find_invoices(text, text, date, date, numeric, numeric, text, integer, text[], boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_find_invoices(text, text, date, date, numeric, numeric, text, integer, text[], boolean) TO service_role;
  END IF;
  -- Phase 4.3 follow-up, migration 0984: review-queue access sets (SECURITY INVOKER, service_role only).
  IF to_regprocedure('public.rag_review_access_sets(text, jsonb, uuid[], boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_review_access_sets(text, jsonb, uuid[], boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_review_access_sets(text, jsonb, uuid[], boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_enqueue_review_item(text, text, jsonb, jsonb, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_enqueue_review_item(text, text, jsonb, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_enqueue_review_item(text, text, jsonb, jsonb, jsonb) TO service_role;
  END IF;
  -- 0983 (Phase 6.2, 06.2-15): scope-gate invalidation helper and trigger functions, service_role only.
  IF to_regprocedure('public.rag_scope_centroids_invalidate(text[], text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_centroids_invalidate(text[], text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_centroids_invalidate(text[], text) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_centroids_on_documents_insert()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_centroids_on_documents_insert() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_centroids_on_documents_insert() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_centroids_on_documents_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_centroids_on_documents_update() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_centroids_on_documents_update() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_centroids_on_documents_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_centroids_on_documents_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_centroids_on_documents_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_centroids_on_chunks_insert()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_centroids_on_chunks_insert() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_centroids_on_chunks_insert() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_centroids_on_chunks_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_centroids_on_chunks_update() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_centroids_on_chunks_update() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_centroids_on_chunks_delete()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_centroids_on_chunks_delete() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_centroids_on_chunks_delete() TO service_role;
  END IF;
  IF to_regprocedure('public.rag_scope_centroids_on_chunk_embeddings_change()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_centroids_on_chunk_embeddings_change() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_centroids_on_chunk_embeddings_change() TO service_role;
  END IF;
  -- Migration 0987: scope centroids are cleared when the access enforcement flag changes (SECURITY DEFINER trigger, service_role only).
  IF to_regprocedure('public.rag_scope_centroids_on_access_settings_change()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_scope_centroids_on_access_settings_change() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_scope_centroids_on_access_settings_change() TO service_role;
  END IF;
  -- Migration 1010: the attribute resolver with the access filter (SECURITY INVOKER, service_role only).
  IF to_regprocedure('public.rag_attribute_filter_values(text, integer, text[], boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_attribute_filter_values(text, integer, text[], boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_attribute_filter_values(text, integer, text[], boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_attribute_documents(text, jsonb, integer, text[], boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_attribute_documents(text, jsonb, integer, text[], boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_attribute_documents(text, jsonb, integer, text[], boolean) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_source_recheck(text, uuid[])') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_source_recheck(text, uuid[]) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_source_recheck(text, uuid[]) TO service_role;
  END IF;
  -- Migration 1023: the source recheck with the access filter.
  IF to_regprocedure('public.rag_source_recheck(text, uuid[], text[], boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_source_recheck(text, uuid[], text[], boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_source_recheck(text, uuid[], text[], boolean) TO service_role;
  END IF;
  -- Migration 1056: the source recheck with the version scope.
  IF to_regprocedure('public.rag_source_recheck(text, uuid[], text[], boolean, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_source_recheck(text, uuid[], text[], boolean, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_source_recheck(text, uuid[], text[], boolean, jsonb) TO service_role;
  END IF;
  -- Migration 0986: the tenant doc types with the access filter (SECURITY INVOKER, service_role only).
  IF to_regprocedure('public.rag_tenant_doc_types(text, text[], boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_tenant_doc_types(text, text[], boolean) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_tenant_doc_types(text, text[], boolean) TO service_role;
  END IF;
  -- 0988 (quick task, renumbered from 0986 in train 40): Phase 5.3 review-queue writers with access sets (SECURITY INVOKER, service_role only).
  IF to_regprocedure('public.rag_review_items_enqueue(text, text, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_review_items_enqueue(text, text, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_review_items_enqueue(text, text, jsonb) TO service_role;
  END IF;
  IF to_regprocedure('public.rag_review_items_enqueue_re_review(text, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_review_items_enqueue_re_review(text, jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_review_items_enqueue_re_review(text, jsonb) TO service_role;
  END IF;
  -- 0990 (quick task): review items owner trigger function (SECURITY INVOKER, service_role only).
  IF to_regprocedure('public.rag_review_items_fill_owner()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_review_items_fill_owner() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_review_items_fill_owner() TO service_role;
  END IF;
  -- 0993 (debug fix): review items relabel propagation trigger function (SECURITY INVOKER, service_role only).
  IF to_regprocedure('public.rag_access_groups_propagate_review_items()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_access_groups_propagate_review_items() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_access_groups_propagate_review_items() TO service_role;
  END IF;
  -- Migration 1011: the chunk attribute header stamp insert guard trigger function (SECURITY INVOKER, service_role only).
  IF to_regprocedure('public.rag_chunk_attribute_header_stamp_insert_guard()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_chunk_attribute_header_stamp_insert_guard() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rag_chunk_attribute_header_stamp_insert_guard() TO service_role;
  END IF;
END
$service_role_only$;

DO $authenticated_callable$
BEGIN
  IF to_regprocedure('public.rag_access_enforced()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_access_enforced() FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.rag_access_enforced() TO authenticated, anon, service_role;
  END IF;
  IF to_regprocedure('public.rag_caller_access_keys()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_caller_access_keys() FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.rag_caller_access_keys() TO authenticated, anon, service_role;
  END IF;
  IF to_regprocedure('public.rag_caller_is_access_admin()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_caller_is_access_admin() FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.rag_caller_is_access_admin() TO authenticated, anon, service_role;
  END IF;
  IF to_regprocedure('public.check_admin_status()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.check_admin_status() FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.check_admin_status() TO authenticated, anon, service_role;
  END IF;
  IF to_regprocedure('public.create_organization_safe(text, text, uuid, boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.create_organization_safe(text, text, uuid, boolean) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.create_organization_safe(text, text, uuid, boolean) TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.delete_folder(uuid, boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.delete_folder(uuid, boolean) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.delete_folder(uuid, boolean) TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.get_nango_stats(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_nango_stats(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.get_nango_stats(uuid) TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.is_admin(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.is_org_admin(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.is_org_admin(uuid) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.is_org_admin(uuid) TO authenticated, anon, service_role;
  END IF;
  IF to_regprocedure('public.is_org_member(uuid, uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.is_org_member(uuid, uuid) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.is_org_member(uuid, uuid) TO authenticated, anon, service_role;
  END IF;
  IF to_regprocedure('public.is_org_owner(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.is_org_owner(uuid) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.is_org_owner(uuid) TO authenticated, anon, service_role;
  END IF;
  IF to_regprocedure('public.is_subscribed(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.is_subscribed(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.is_subscribed(uuid) TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.kb_writes_locked()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.kb_writes_locked() FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.kb_writes_locked() TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.move_chats_to_folder(uuid[], uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.move_chats_to_folder(uuid[], uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.move_chats_to_folder(uuid[], uuid) TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.rag_is_domain_expert(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_is_domain_expert(text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.rag_is_domain_expert(text) TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.rag_caller_reads_access_sets(text, jsonb)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_caller_reads_access_sets(text, jsonb) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.rag_caller_reads_access_sets(text, jsonb) TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.rag_ingest_realtime_topic_allowed(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rag_ingest_realtime_topic_allowed(text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.rag_ingest_realtime_topic_allowed(text) TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.share_personal_organization(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.share_personal_organization(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.share_personal_organization(uuid) TO authenticated, service_role;
  END IF;
END
$authenticated_callable$;

-- 1024 (grant review, Legal 10-04): base-schema SECURITY INVOKER functions without a client caller; kept equal to 1024.
DO $base_invoker_grants$
BEGIN
  IF to_regprocedure('public.set_last_updated_timestamp()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.set_last_updated_timestamp() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.set_last_updated_timestamp() TO service_role;
  END IF;
  IF to_regprocedure('public.update_document_url_by_filename(text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.update_document_url_by_filename(text, text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.update_document_url_by_filename(text, text) TO service_role;
  END IF;
  IF to_regprocedure('public.update_org_storage()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.update_org_storage() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.update_org_storage() TO service_role;
  END IF;
  IF to_regprocedure('public.update_updated_at_column()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.update_updated_at_column() TO service_role;
  END IF;
  IF to_regprocedure('public.check_storage_quota(uuid, bigint)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.check_storage_quota(uuid, bigint) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.check_storage_quota(uuid, bigint) TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.get_user_workspace_summary()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_user_workspace_summary() FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.get_user_workspace_summary() TO authenticated, service_role;
  END IF;
  IF to_regprocedure('public.get_workspace_type(uuid)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_workspace_type(uuid) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.get_workspace_type(uuid) TO authenticated, service_role;
  END IF;
END
$base_invoker_grants$;

NOTIFY pgrst, 'reload schema';

COMMIT;
