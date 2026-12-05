/** The writers that change every chunk of one version; migration 1031 gives each SET statement_timeout = '60s'. */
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

const NAMES = new Set(LARGE_VERSION_WRITER_SIGNATURES.map((signature) => signature.slice(0, signature.indexOf('('))));

/** Functions that carry a statement_timeout of their own outside 1031 (1027: one bounded purge batch). */
const OWN_TIMEOUTS: Record<string, string> = { rag_chunking_purge_batch: 'statement_timeout=120s' };

/** The expected proconfig of a service-role function with an empty search_path: 1031's writers and OWN_TIMEOUTS also carry a timeout. */
export function writerProconfig(nameOrSignature: string): string[] {
  const name = nameOrSignature.replace(/^public\./, '').split('(')[0]!.trim();
  if (NAMES.has(name)) return ['search_path=""', LARGE_VERSION_WRITER_TIMEOUT];
  const own = OWN_TIMEOUTS[name];
  return own ? ['search_path=""', own] : ['search_path=""'];
}
