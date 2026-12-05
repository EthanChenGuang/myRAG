import type { IngestionJob } from '@/lib/rag-eval/contracts.generated';
import { IngestLedgerError } from '../ledger';
import { ParseCacheError } from '../parse-cache';
import { IngestWriterError, isWriterRefusalCode } from '../writer';

/** What a callback handler hands the route: a status and a JSON body, so the route stays a thin wrapper. */
export interface CallbackResult<T> {
  status: 200 | 400 | 404 | 409 | 500;
  body: T | { error: string };
}

export function refuse(status: 400 | 404 | 409 | 500, error: string): CallbackResult<never> {
  return { status, body: { error } };
}

export const TERMINAL_JOB_STATUSES: ReadonlySet<IngestionJob['status']> = new Set(['ready', 'failed', 'quarantined', 'needs_review', 'skipped_duplicate', 'pending_review']);

export function isTerminal(job: IngestionJob): boolean {
  return TERMINAL_JOB_STATUSES.has(job.status);
}

/** The worker must hold a live lease on the job; the ledger functions check the same rule on every write. */
export function leaseHolds(job: IngestionJob, workerId: string, now: number): boolean {
  if (job.locked_by !== workerId || !job.lease_until) return false;
  const until = Date.parse(job.lease_until);
  return Number.isFinite(until) && until > now;
}

export function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'unknown';
}

/**
 * A failed writer RPC, also when the class identity differs (a second copy of the writer module in a dev bundle): the name and the
 * rpc field identify it. Only the function name, the code and the known reason word are read, never the database message.
 */
export function writerErrorOf(error: unknown): { name: string; rpc: string; code: string | null; reason: string | null } | null {
  if (error instanceof IngestWriterError) return { name: error.name, rpc: error.rpc, code: error.code, reason: error.reason };
  if (!(error instanceof Error) || error.name !== 'IngestWriterError') return null;
  const fields = error as Error & { rpc?: unknown; code?: unknown; reason?: unknown };
  if (typeof fields.rpc !== 'string') return null;
  return {
    name: error.name,
    rpc: fields.rpc,
    code: typeof fields.code === 'string' ? fields.code : null,
    reason: typeof fields.reason === 'string' ? fields.reason : null,
  };
}

/** The job and version reason when a writer refusal stops the rebuild of a resumed slice's stage inputs. */
export const REHYDRATE_WRITE_REFUSED = 'rehydrate_write_refused';

/** True for a writer failure that cannot pass on a later attempt (a tenant, field, status or state check); see isWriterRefusalCode. */
export function isWriterRefusal(writer: { code: string | null }): boolean {
  return isWriterRefusalCode(writer.code);
}

/**
 * Maps a failure to a response. Only the error name and the stable codes are logged: never document text or keys. A writer refusal
 * (tenant, field, status or state check) answers 409 writer_refused; every other writer code (transient, failover, unknown) stays 500
 * callback_failed, which the worker retries. The sidecar fails the job without retry on 409 writer_refused (error class writer_refused).
 */
export function mapError(action: string, error: unknown): CallbackResult<never> {
  if (error instanceof IngestLedgerError) {
    console.error('[RAG Ingest] callback failed', { action, error: error.name, rpc: error.rpc, code: error.code });
    if (error.code === 'lease_lost') return refuse(409, 'lease_lost');
    if (error.code === 'ingest_refused' || error.code === '22023') return refuse(409, 'job_refused');
    return refuse(500, 'ledger_error');
  }
  if (error instanceof ParseCacheError) {
    console.error('[RAG Ingest] callback failed', { action, error: error.name, code: error.code });
    if (error.code === 'document_not_linked') return refuse(409, 'document_not_linked');
    if (error.code === 'no_db' || error.code === 'rpc_failed') return refuse(500, 'cache_error');
    return refuse(404, 'cache_not_found');
  }
  const writer = writerErrorOf(error);
  if (writer) {
    console.error('[RAG Ingest] callback failed', { action, error: writer.name, rpc: writer.rpc, code: writer.code, ...(writer.reason ? { reason: writer.reason } : {}) });
    return isWriterRefusal(writer) ? refuse(409, 'writer_refused') : refuse(500, 'callback_failed');
  }
  console.error('[RAG Ingest] callback failed', { action, error: errorName(error) });
  return refuse(500, 'callback_failed');
}
