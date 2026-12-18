import { SEARCH_RPC_TIMEOUT, SEARCH_RPC_TIMEOUT_FUNCTIONS } from './search-rpc-timeout.ts';
/** The ingest, approval and retry writers that change every chunk of one version; migration 1031 gives each SET statement_timeout = '60s'. */
export const LARGE_VERSION_WRITER_SIGNATURES = [
  'rag_publish_document_version(uuid,text)',
  'rag_publish_deferred_ingestion_job(uuid,text)',
  'rag_approve_upload(uuid,uuid)',
  'rag_release_quarantine_reasons(uuid,uuid)',
  'rag_reject_upload(uuid,uuid)',
  'rag_set_document_fields(uuid,text,jsonb)',
  'rag_mark_document_failed(uuid,text,text)',
  'rag_set_document_effective_dates(uuid,text,date,date,text,real,uuid)',
  'rag_hold_document_for_review(uuid,text)',
  'rag_set_upload_scopes(uuid,text,text[])',
  'rag_retry_ingestion_job(uuid,uuid)',
  'rag_soft_delete_document(text,uuid,text)',
  'rag_write_chunks(uuid,text,jsonb,jsonb,boolean,integer)',
  'rag_write_profile_chunks(uuid,text,text,jsonb,jsonb,jsonb,boolean,integer)',
] as const;

export const LARGE_VERSION_WRITER_TIMEOUT = 'statement_timeout=60s';

/**
 * Migration 1032 (REVIEW HR-01, HR-02): the other whole-version chunk writers, the SQL callers of the publish and access setter, and the
 * paged rebuild and rollout entry points; each carries the same SET statement_timeout = '60s'.
 */
export const WHOLE_VERSION_WRITER_SIGNATURES = [
  'rag_confirm_supersession(uuid,uuid,uuid)',
  'rag_undo_supersession(uuid,uuid)',
  'rag_set_document_scopes(uuid,text,text[],uuid)',
  'rag_set_document_attributes(text,uuid,jsonb)',
  'rag_apply_document_attributes(text,uuid,jsonb)',
  'rag_import_document_attributes(text,jsonb,boolean)',
  'rag_set_document_access_groups(text,uuid[],text[],uuid,text,text)',
  'rag_connector_apply_access(text,uuid,text,jsonb,uuid,text)',
  'rag_mark_provisional(uuid,text)',
  'rag_clear_provisional(uuid)',
  'rag_release_quarantine(uuid,uuid)',
  'rag_rebuild_activate(uuid,text)',
  'rag_rebuild_rollback(uuid,text)',
  'rag_rollout_rebuild_publish_tenant(uuid,text)',
  'rag_rollout_rebuild_restore_tenant(uuid,text)',
  'rag_rollout_rebuild_sync(uuid)',
  'rag_rollout_rebuild_sync_page(uuid)',
  'rag_rollout_start(text,jsonb,text,integer,text[],uuid)',
  'rag_rollout_set_tenant(uuid,text,text,uuid)',
  'rag_rollout_rollback(uuid,uuid)',
  'rag_rollout_finish(uuid,text,uuid)',
] as const;

const NAMES = new Set(
  [...LARGE_VERSION_WRITER_SIGNATURES, ...WHOLE_VERSION_WRITER_SIGNATURES].map((signature) => signature.slice(0, signature.indexOf('('))),
);

/** Functions that carry a statement_timeout of their own outside 1031 (1027: one bounded purge batch). */
const OWN_TIMEOUTS: Record<string, string> = {
  rag_chunking_purge_batch: 'statement_timeout=120s',
  // 1042 (plan 04-53 Task 1): the lexstats rebuild and check run past the role timeout on a large tenant.
  rag_lexstats_check: 'statement_timeout=120s',
  rag_lexstats_rebuild: 'statement_timeout=120s',
  // 1057 (plan 04-54): the paged lexical statistics run page (30 s) and its two finals (120 s).
  rag_lexstats_run_page: 'statement_timeout=30s',
  rag_lexstats_run_finish_check: 'statement_timeout=120s',
  rag_lexstats_run_finish_rebuild: 'statement_timeout=120s',
  // 1050 (plan 12-06): the halfvec conversion batches, check, mark-ready and removal report.
  rag_halfvec_check: 'statement_timeout=120s',
  rag_halfvec_clear_batch: 'statement_timeout=120s',
  rag_halfvec_convert_batch: 'statement_timeout=120s',
  rag_halfvec_mark_ready: 'statement_timeout=120s',
  rag_halfvec_orphan_batch: 'statement_timeout=120s',
  rag_halfvec_removal_report: 'statement_timeout=120s',
  // 1062 (plan 04-59): the read-only 1045 advice; a heap count only when the live-profile btree is absent.
  rag_lexical_index_advice: 'statement_timeout=60s',
  // 1046 (quick search-rpc-timeout): the search RPCs end at the app's 15 s search budget.
  ...Object.fromEntries(SEARCH_RPC_TIMEOUT_FUNCTIONS.map((name) => [name, `statement_timeout=${SEARCH_RPC_TIMEOUT}`])),
};

/** The expected proconfig of a service-role function with an empty search_path: 1031's and 1032's writers and OWN_TIMEOUTS also carry a timeout. */
export function writerProconfig(nameOrSignature: string): string[] {
  const name = nameOrSignature.replace(/^public\./, '').split('(')[0]!.trim();
  if (NAMES.has(name)) return ['search_path=""', LARGE_VERSION_WRITER_TIMEOUT];
  const own = OWN_TIMEOUTS[name];
  return own ? ['search_path=""', own] : ['search_path=""'];
}
