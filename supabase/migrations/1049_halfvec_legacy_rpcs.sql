-- 1049: the half-precision read switch for the two legacy dense search RPCs the application calls (phase 12 plan 12-05, role M3; VEC-05,
-- D-09, D-18, D-19). This common file holds no statement; the mode files do the work (the 0930 convention):
--   1049_halfvec_legacy_rpcs.single-tenant.sql  match_document_chunks(query_embedding, similarity_threshold, match_count, p_access_keys,
--                                               p_access_all, p_dense_storage text DEFAULT 'float4'), SECURITY INVOKER
--   1049_halfvec_legacy_rpcs.multi-tenant.sql   match_documents_by_workspace(p_query_embedding, p_match_count, p_min_similarity, p_org_id,
--                                               p_user_id, p_access_keys, p_access_all, p_dense_storage text DEFAULT 'float4'), SECURITY DEFINER
-- Why: RAG_PIPELINE=legacy reads document_chunks.embedding through these two functions (vectorSearch in src/lib/rag/backend/supabase-rpc.ts).
-- VEC-05 asks every dense leg to read the copy under the switch, and D-09 refuses any float4 removal while a deployment still reads float4
-- on a path such as legacy retrieval, so a legacy site must be able to read rag_chunk_halfvec (1047) too.
-- Each is rebuilt from its 0930 mode-file body: same security mode, empty search_path, result columns, threshold logic, access guard and
-- predicate. Without p_dense_storage (or with 'float4') the query is the 0930 query (off equals today). 'halfvec' for a tenant whose
-- rag_halfvec_state row is not 'ready', or while rag_chunk_halfvec_hnsw is not valid, raises halfvec_not_ready (55000); any other value,
-- NULL included, raises invalid_dense_storage (22023). The tenant key is the one the body already derives: 's:default' in single-tenant
-- mode, 'o:' || p_org_id or else 'u:' || p_user_id in multi-tenant mode. When ready, similarity and order come from rag_chunk_halfvec joined
-- to document_chunks with every predicate of the body, h.tenant_key equal to that key, and no embedding IS NOT NULL test on the copy path.
-- Every overload of each function is dropped by catalog lookup first, so exactly one exists. Both definitions carry SET statement_timeout =
-- '15s', the value 1046 set by ALTER FUNCTION on the old signatures (a dropped and recreated function loses it). EXECUTE for service_role
-- only, revoked from PUBLIC, anon and authenticated in the mode file. No other legacy function (match_documents,
-- match_document_chunks_optimized, the multi-tenant three-argument match_document_chunks, match_document_chunks_by_org,
-- match_documents_by_organization) is changed.
-- Re-run rule: after re-running 0930 (its common or mode file), 0425's multi-tenant file or 1046, re-run this migration's files (this file,
-- then the mode file), then 0410. A later redefinition of either function builds on these bodies and keeps SET statement_timeout = '15s'.
-- Rollback: set RAG_DENSE_STORAGE=float4 everywhere, drop the new overload, then re-run the 0930 mode file (it recreates the old signature)
-- and 1046.
-- Idempotent; not folded into the setup files.

BEGIN;
COMMIT;
