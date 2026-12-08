// Migration 1046: every overload of these retrieval search RPCs carries statement_timeout = '15s' next to its empty search_path.
export const SEARCH_RPC_TIMEOUT = '15s';
export const SEARCH_RPC_TIMEOUT_FUNCTIONS: readonly string[] = [
  'hybrid_search_chunks',
  'rag_bm25_search_chunks',
  'hybrid_search_translations',
  'match_chunks_by_profile',
  'match_document_chunks',
  'match_documents_by_workspace',
];

/** The proconfig a service-role function with an empty search_path carries after 1046 (search RPCs add the statement timeout). */
export function searchRpcConfig(name: string): string[] {
  return SEARCH_RPC_TIMEOUT_FUNCTIONS.includes(name) ? ['search_path=""', `statement_timeout=${SEARCH_RPC_TIMEOUT}`] : ['search_path=""'];
}
