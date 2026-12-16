import type { RpcClient } from '@/lib/rag/backend/supabase-rpc';
import { getRagDeps } from '@/lib/rag/deps';
import { isTenantScope, scopeKey, type TenantScope } from '@/lib/rag/tenant/scope';
import { originalName, safeContentType } from '../artifacts';
import { loadIngestConfig } from '../config';
import { getIngestDeps } from '../deps';
import { backfillEmbedProvider } from '../enqueue';
import { fileSha256 } from '../hash';
import { ORIGINALS_BUCKET, ORIGINALS_MAX_BYTES, getObjectStore } from '../object-store';
import { profileFor, type DocType } from '../profiles/load';
import { resolveDocType } from '../profiles/resolve-doc-type';
import { queueConfigFromProcessEnv, type QueueConfig } from '../queue-config';
import { loadRoutingConfig } from '../routing/config';
import { ingestLanguageSettings } from '../routing/effective-settings';
import { buildJobSettings, withImportValidity } from '../routing/settings-snapshot';
import { effectiveTierBounds } from '../routing/tier-bounds';
import type { BackfillBatchRef, InventoryEntry } from './inventory';
import type { SourceItem } from './sources';
import { stageAttributeRows, type AttributeRowInput } from '../attributes/apply';
import { loadAttributeSchema, type LoadAttributeSchemaResult } from '../attributes/schema';
import { validateAttributes } from '../attributes/validate';
import type { IngestAttributeValues } from '../types';
import type { ImportValidity } from '../versions/import-validity';

/** Every backfill job is an operator import of the tenant's own files; the ledger and the document rows record it as such. */
export const BACKFILL_SOURCE = 'config_upload';
const ENQUEUE_CHUNK = 500;
const LIST_PAGE = 1_000;
const TERMINAL = new Set(['ready', 'failed', 'quarantined', 'needs_review', 'skipped_duplicate']);
/** Jobs whose staged original is no longer needed: a failed job can be retried and keeps it. */
const SETTLED = new Set(['ready', 'quarantined', 'needs_review', 'skipped_duplicate']);
const DEFAULT_MONITOR_INTERVAL_MS = 5_000;

/** An inventory entry the run can read: its file is opened again to stage it at enqueue. */
export type RunEntry = InventoryEntry & Pick<SourceItem, 'open' | 'attributes' | 'importValidity'>;

export interface RunDeps {
  rpc?: RpcClient;
  signal: AbortSignal;
}

export interface EnqueueRunOptions extends RunDeps {
  /** The queue switches the job snapshots are built from. Defaults to the process environment. */
  snapshot?: () => QueueConfig;
  /** ingest for the run, dry_run for the sample of D-33 step 2. */
  kind?: 'ingest' | 'dry_run';
  /**
   * D-16 (--access-groups): the label every document of the batch gets. Absent: the label the batch's existing ingest jobs carry (a resumed
   * batch keeps the label it was started with), else untouched.
   */
  accessKeys?: readonly string[];
}

export interface EnqueueRunResult {
  /** New ledger rows. */
  enqueued: number;
  /** Entries the batch already had a job of this kind for (a repeated call). */
  existing: number;
  /** Entries left out, by reason code; their files changed or grew past the size limit after the inventory. */
  refused: Record<string, number>;
}

/** rag_batch_budget_state (0428): the batch budget against its actual cost; exhausted only for a running batch with a budget. */
export interface BatchBudgetState {
  budgetUsd: number | null;
  actualUsd: number;
  exhausted: boolean;
}

export interface BatchProgress {
  spentUsd: number;
  /** Set when monitoring stopped because the running batch's actual cost reached its budget and nothing was leased any more. */
  budgetStop?: BatchBudgetState;
  /** Jobs whose lease has not expired. */
  leased: number;
  /** Job counts by kind, then by status. */
  counts: Record<string, Record<string, number>>;
}

export interface MonitorOptions extends RunDeps {
  intervalMs?: number;
  /** Waits between attempts of one progress or budget read; a read is tried once more than there are delays. */
  readRetryDelaysMs?: readonly number[];
  /** Gives up after this long and returns the last progress. */
  timeoutMs?: number;
  onProgress?: (progress: BatchProgress) => void;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  /**
   * The ingest run of a budgeted batch: once nothing is leased, stop when the batch's actual cost reached its budget, since the claim
   * functions then dispatch no further job (0428). Off for the sample rounds.
   */
  budgetStop?: boolean;
}

export interface EndReportFailure {
  sourceKey: string;
  errorClass: string | null;
  deadLetter: boolean;
}

export interface EndReportReview {
  sourceKey: string;
  documentId: string | null;
  reason: string | null;
}

export interface BackfillEndReport {
  batchId: string;
  /** Ingest jobs only: the counts that reconcile with the inventory. */
  ingest: { total: number; byStatus: Record<string, number> };
  /** The sample's dry_run jobs, kept out of every ingest count. */
  sample: { total: number; byStatus: Record<string, number> };
  failures: EndReportFailure[];
  needsReview: EndReportReview[];
  cost: {
    /** projected_cost.total_usd of the stored dry-run report, null when there is none. */
    projectedUsd: number | null;
    /** The parse cost the worker recorded on the batch's jobs, sample included (its premium pages count against the budget). */
    actualUsd: number;
    /** The budget reservations charged to the batch. */
    spentUsd: number;
    /** actual minus projected, null without a projection. */
    differenceUsd: number | null;
  };
}

interface BatchRow {
  id: string;
  tenantKey: string;
  spentUsd: number;
  dryRunReport: Record<string, unknown>;
}

type JobRow = Record<string, unknown>;

/** The access label stored in a job's settings snapshot, or null. */
function jobAccessKeys(job: JobRow): string[] | null {
  const settings = job.settings;
  if (!settings || typeof settings !== 'object') return null;
  const keys = (settings as Record<string, unknown>).access_keys;
  return Array.isArray(keys) && keys.length > 0 && keys.every((key) => typeof key === 'string') ? (keys as string[]) : null;
}

function rpcOf(deps: RunDeps): RpcClient {
  const rpc = deps.rpc ?? getIngestDeps().db();
  if (!rpc) throw new Error('[Backfill] admin client unavailable');
  return rpc;
}

function numberOf(value: unknown): number {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

function textOf(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

/** A failed RPC: the function name and the PostgREST or SQL error code only (never the message, which can carry row values). */
export class BackfillRpcError extends Error {
  constructor(
    readonly fn: string,
    readonly code: string | null,
  ) {
    super(`[Backfill] ${fn} failed`);
    this.name = 'BackfillRpcError';
  }
}

async function call(rpc: RpcClient, fn: string, args: Record<string, unknown>, signal: AbortSignal): Promise<unknown> {
  signal.throwIfAborted();
  const { data, error } = await rpc.rpc(fn, args).abortSignal(signal);
  if (error) throw new BackfillRpcError(fn, error.code ? String(error.code) : null);
  return data;
}

/** The batch row. A no-op update is the one existing RPC that returns it (the inventory reads it the same way); it touches updated_at only. */
async function readBatch(rpc: RpcClient, batchId: string, signal: AbortSignal): Promise<BatchRow> {
  const data = await call(rpc, 'rag_update_ingestion_batch', { p_batch_id: batchId }, signal);
  const row = (Array.isArray(data) ? data[0] : data) as JobRow | null | undefined;
  const tenantKey = textOf(row?.tenant_key);
  if (!row || !tenantKey) throw new Error('[Backfill] batch lookup failed');
  const report = row.dry_run_report;
  return {
    id: batchId,
    tenantKey,
    spentUsd: numberOf(row.spent_usd),
    dryRunReport: report && typeof report === 'object' && !Array.isArray(report) ? (report as Record<string, unknown>) : {},
  };
}

/** The batch row must belong to the scope's tenant: the enqueue function takes the tenant from the row, so a mismatch is refused. */
async function checkedBatch(batch: BackfillBatchRef, rpc: RpcClient, signal: AbortSignal): Promise<BatchRow> {
  if (!isTenantScope(batch.scope)) throw new Error('[Backfill] batch tenant mismatch');
  const row = await readBatch(rpc, batch.id, signal);
  if (scopeKey(batch.scope).toLowerCase() !== row.tenantKey) {
    console.warn('[Backfill] batch tenant mismatch');
    throw new Error('[Backfill] batch tenant mismatch');
  }
  return row;
}

async function* batchJobs(rpc: RpcClient, batchId: string, signal: AbortSignal): AsyncGenerator<JobRow> {
  let after: string | null = null;
  for (;;) {
    const data = await call(rpc, 'rag_list_batch_jobs', { p_batch_id: batchId, p_status: null, p_after_id: after, p_limit: LIST_PAGE }, signal);
    const rows = (Array.isArray(data) ? data : []) as JobRow[];
    for (const row of rows) yield row;
    if (rows.length < LIST_PAGE) return;
    after = textOf(rows[rows.length - 1]?.id);
    if (!after) return;
  }
}

/** The staging key of a batch file: under the tenant's own prefix, one folder per file hash (the inventory keeps one file per hash). */
export function stagedOriginalKey(tenantKey: string, batchId: string, entry: Pick<InventoryEntry, 'fileSha256' | 'filename'>): string {
  return `${tenantKey}/backfill/${batchId.toLowerCase()}/${entry.fileSha256}/${originalName(entry.filename)}`;
}

function stagingPrefix(tenantKey: string, batchId: string): string {
  return `${tenantKey}/backfill/${batchId.toLowerCase()}/`;
}

async function readAll(entry: RunEntry, signal: AbortSignal): Promise<Uint8Array | 'too_large'> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of await entry.open(signal)) {
    const buffer = typeof part === 'string' ? Buffer.from(part, 'utf8') : Buffer.from(part as Uint8Array);
    size += buffer.byteLength;
    if (size > ORIGINALS_MAX_BYTES) return 'too_large';
    parts.push(buffer);
  }
  return new Uint8Array(Buffer.concat(parts));
}

/**
 * D-33 step 4 (and the sample of step 2 with kind dry_run): stages each file in the private originals bucket under the batch
 * tenant's prefix and enqueues one job per entry at priority 10 with the batch id and a backfill snapshot (never progressive; Batch
 * API embeddings only when RAG_EMBED_BATCH_MODE asks for them). No document row is created: a job gets its version when the worker
 * first claims it (advance phase begin, D-31). Re-entrant: entries the batch already has a job of this kind for are skipped before
 * any upload, and the ledger's unique (batch_id, kind, source_key) drops a row that raced in (D-34). Nothing here activates an
 * embedding profile (D-36).
 */
export async function enqueueRun(batch: BackfillBatchRef, entries: readonly RunEntry[], options: EnqueueRunOptions): Promise<EnqueueRunResult> {
  const { signal } = options;
  const rpc = rpcOf(options);
  const row = await checkedBatch(batch, rpc, signal);
  const kind = options.kind ?? 'ingest';

  const existingKeys = new Set<string>();
  let batchAccessKeys: string[] | null = options.accessKeys && options.accessKeys.length > 0 ? [...options.accessKeys] : null;
  for await (const job of batchJobs(rpc, batch.id, signal)) {
    if (job.kind === kind && typeof job.source_key === 'string') existingKeys.add(job.source_key);
    if (batchAccessKeys === null && options.accessKeys === undefined && job.kind === 'ingest') batchAccessKeys = jobAccessKeys(job);
  }

  const queueConfig = (options.snapshot ?? queueConfigFromProcessEnv)();
  const deps = getIngestDeps();
  const ingestConfig = loadIngestConfig(deps.ingestEnv());
  const routingConfig = loadRoutingConfig();
  const embedProfileProvider = await backfillEmbedProvider();
  const settingsByType = new Map<DocType, ReturnType<typeof buildJobSettings>>();
  const settingsFor = async (docType: DocType) => {
    let settings = settingsByType.get(docType);
    if (!settings) {
      settings = buildJobSettings({
        queueConfig,
        profile: profileFor(BACKFILL_SOURCE, docType),
        bounds: await effectiveTierBounds(docType),
        routingConfig,
        kind,
        isBackfill: true,
        embedProfileProvider,
        ingestConfig,
        languageSettings: ingestLanguageSettings(ingestConfig),
        hiddenTextCheck: ingestConfig.hiddenTextCheck,
        ...(kind === 'ingest' && batchAccessKeys ? { accessKeys: batchAccessKeys } : {}),
      });
      settingsByType.set(docType, settings);
    }
    return settings;
  };

  const store = getObjectStore();
  const refused: Record<string, number> = {};
  const refuse = (reason: string) => {
    refused[reason] = (refused[reason] ?? 0) + 1;
    console.warn('[Backfill] entry refused at enqueue', { reason });
  };
  const jobs: Record<string, unknown>[] = [];
  // D-23: a manifest row's values are checked against the batch tenant's schema (read once, fresh) and staged under the backfill source and
  // the entry's source key before its job is enqueued; the worker's begin applies them. A dry run neither checks nor stages.
  const staged: AttributeRowInput[] = [];
  const stagedJobs = new Set<Record<string, unknown>>();
  let schema: LoadAttributeSchemaResult | null = null;
  const checkAttributes = async (raw: unknown): Promise<{ ok: true; values: IngestAttributeValues } | { ok: false; reason: string }> => {
    if (!ingestConfig.docAttributes) return { ok: false, reason: 'attributes_not_enabled' };
    schema ??= await loadAttributeSchema(batch.scope, { signal, fresh: true });
    if (!schema.ok) return { ok: false, reason: 'attributes_unavailable' };
    const checked = validateAttributes(schema.definitions, raw);
    return checked.ok ? { ok: true, values: checked.values } : { ok: false, reason: 'attributes_invalid' };
  };
  let existing = 0;
  for (const entry of entries) {
    signal.throwIfAborted();
    if (existingKeys.has(entry.sourceKey)) {
      existing += 1;
      continue;
    }
    let values: IngestAttributeValues | undefined;
    if (kind === 'ingest' && entry.attributes !== undefined) {
      const checked = await checkAttributes(entry.attributes);
      if (!checked.ok) {
        refuse(checked.reason);
        continue;
      }
      values = checked.values;
    }
    const key = stagedOriginalKey(row.tenantKey, batch.id, entry);
    if (!(await store.exists(key, { signal }))) {
      const bytes = await readAll(entry, signal);
      if (bytes === 'too_large') {
        refuse('file_too_large');
        continue;
      }
      if (fileSha256(bytes) !== entry.fileSha256) {
        refuse('source_changed');
        continue;
      }
      await store.put(key, bytes, { contentType: safeContentType(entry.mimeType), signal });
    }
    const resolved = await resolveDocType(
      batch.scope,
      { ...(entry.docType ? { picked: entry.docType } : {}), source: BACKFILL_SOURCE, filename: entry.filename, mimeType: entry.mimeType },
      { db: deps.db, config: ingestConfig, signal },
    );
    const job = {
      kind,
      source: BACKFILL_SOURCE,
      source_key: entry.sourceKey,
      file_sha256: entry.fileSha256,
      filename: entry.filename,
      mime_type: entry.mimeType,
      original_ref: { bucket: ORIGINALS_BUCKET, path: key },
      // CAP-04: a row's import validity rides in its own job snapshot; sample jobs of the dry run never carry it.
      settings:
        kind === 'ingest' && entry.importValidity !== undefined
          ? withImportValidity(await settingsFor(resolved.docType), entry.importValidity)
          : await settingsFor(resolved.docType),
    };
    jobs.push(job);
    if (values !== undefined) {
      staged.push({ source: BACKFILL_SOURCE, sourceKey: entry.sourceKey, attributes: values });
      stagedJobs.add(job);
    }
  }

  if (staged.length > 0) {
    const result = await stageAttributeRows(rpc, row.tenantKey, staged, signal);
    if (!result.ok) {
      // Never enqueued without their values: every entry that carries values is refused when they cannot be staged.
      const reason = result.reason === 'unavailable' ? 'attributes_unavailable' : 'attributes_invalid';
      for (let i = 0; i < staged.length; i += 1) refuse(reason);
      for (let i = jobs.length - 1; i >= 0; i -= 1) if (stagedJobs.has(jobs[i] as Record<string, unknown>)) jobs.splice(i, 1);
    } else {
      console.log('[Backfill] attributes staged', { staged: result.staged, unchanged: result.unchanged });
    }
  }

  let enqueued = 0;
  for (let i = 0; i < jobs.length; i += ENQUEUE_CHUNK) {
    const data = await call(rpc, 'rag_enqueue_backfill_jobs', { p_batch_id: batch.id, p_jobs: jobs.slice(i, i + ENQUEUE_CHUNK) }, signal);
    enqueued += numberOf(Array.isArray(data) ? Object.values((data[0] ?? {}) as Record<string, unknown>)[0] : data);
  }
  console.log('[Backfill] run enqueued', { kind, enqueued, existing, refused: Object.values(refused).reduce((sum, n) => sum + n, 0) });
  return { enqueued, existing, refused };
}

/** The stored current version of a source key: its validity dates and creation time only. */
export interface StoredValidity {
  effectiveFrom: string | null;
  effectiveTo: string | null;
  createdAt: string;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const OVERLAP_PAGE = 100;

function utcDay(timestamp: string): string | null {
  const ms = Date.parse(timestamp);
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : null;
}

/**
 * The registered period rule (09-GATES.md, D-36) for a row about to become the current version of its source key: the stored version is
 * valid from its effective_from (else its creation date in UTC) to its effective_to, or to the day before the new start when it has none.
 * The new version starts on the row's effective_from, else today. A row starting on or before the stored start counts as overlapping
 * (versions out of order, pitfall 9).
 */
export function validityOverlaps(row: ImportValidity, stored: StoredValidity | null, today: string): boolean {
  if (stored === null) return false;
  const start = row.effectiveFrom ?? today;
  const storedStart = stored.effectiveFrom ?? utcDay(stored.createdAt);
  if (storedStart !== null && start <= storedStart) return true;
  return stored.effectiveTo !== null && stored.effectiveTo >= start;
}

interface ValidityLookupClient {
  from(table: string): {
    select(columns: string): {
      eq(column: string, value: unknown): ValidityLookupQuery;
    };
  };
}

interface ValidityLookupQuery {
  eq(column: string, value: unknown): ValidityLookupQuery;
  in(column: string, values: readonly string[]): ValidityLookupQuery;
  abortSignal(signal: AbortSignal): PromiseLike<{ data: unknown; error: { code?: string } | null }>;
}

const textOrNull = (value: unknown): string | null => (typeof value === 'string' && ISO_DAY.test(value.slice(0, 10)) ? value.slice(0, 10) : null);

/**
 * The dry-run count of CAP-04: how many rows carry validity and how many of them would overlap the stored current version of their source
 * key once published. Reads dates and creation time only, on the admin client, for the batch tenant's backfill source, in pages of at most
 * 100 keys. A failed read gives overlapping null; nothing about a row is logged.
 */
export async function countValidityOverlaps(
  scope: TenantScope,
  rows: ReadonlyArray<{ sourceKey: string; importValidity: ImportValidity }>,
  options: { signal: AbortSignal; now?: () => number; client?: ValidityLookupClient | null },
): Promise<{ rows: number; overlapping: number | null }> {
  if (rows.length === 0) return { rows: 0, overlapping: 0 };
  const today = new Date((options.now ?? Date.now)()).toISOString().slice(0, 10);
  const tenantKey = scopeKey(scope).toLowerCase();
  let client: ValidityLookupClient | null = options.client ?? null;
  if (!client) {
    try {
      client = getRagDeps().adminClient() as unknown as ValidityLookupClient | null;
    } catch {
      client = null;
    }
  }
  if (!client) {
    console.warn('[Backfill] validity overlap not read', { reason: 'unavailable' });
    return { rows: rows.length, overlapping: null };
  }
  const stored = new Map<string, StoredValidity>();
  const keys = [...new Set(rows.map((row) => row.sourceKey))];
  try {
    for (let i = 0; i < keys.length; i += OVERLAP_PAGE) {
      options.signal.throwIfAborted();
      const { data, error } = await client
        .from('documents')
        .select('source_key, effective_from, effective_to, created_at')
        .eq('tenant_key', tenantKey)
        .eq('source', BACKFILL_SOURCE)
        .eq('is_current', true)
        .in('source_key', keys.slice(i, i + OVERLAP_PAGE))
        .abortSignal(options.signal);
      if (error) {
        console.warn('[Backfill] validity overlap not read', { reason: 'read_failed', code: error.code ?? null });
        return { rows: rows.length, overlapping: null };
      }
      for (const raw of (Array.isArray(data) ? data : []) as Record<string, unknown>[]) {
        if (typeof raw.source_key !== 'string' || typeof raw.created_at !== 'string') continue;
        stored.set(raw.source_key, { effectiveFrom: textOrNull(raw.effective_from), effectiveTo: textOrNull(raw.effective_to), createdAt: raw.created_at });
      }
    }
  } catch (error) {
    if (options.signal.aborted) throw error;
    console.warn('[Backfill] validity overlap not read', { reason: 'read_failed' });
    return { rows: rows.length, overlapping: null };
  }
  const overlapping = rows.filter((row) => validityOverlaps(row.importValidity, stored.get(row.sourceKey) ?? null, today)).length;
  return { rows: rows.length, overlapping };
}

function progressOf(data: unknown): BatchProgress {
  const raw = (Array.isArray(data) ? Object.values((data[0] ?? {}) as Record<string, unknown>)[0] : data) as JobRow | null;
  const counts: Record<string, Record<string, number>> = {};
  const rawCounts = raw?.counts;
  if (rawCounts && typeof rawCounts === 'object') {
    for (const [kind, byStatus] of Object.entries(rawCounts as Record<string, unknown>)) {
      if (!byStatus || typeof byStatus !== 'object') continue;
      counts[kind] = {};
      for (const [status, n] of Object.entries(byStatus as Record<string, unknown>)) counts[kind][status] = numberOf(n);
    }
  }
  return { spentUsd: numberOf(raw?.spent_usd), leased: numberOf(raw?.leased), counts };
}

const MISSING_FUNCTION_CODES: ReadonlySet<string> = new Set(['PGRST202', '42883']);

/** The budget state of the batch, or null on a database without migration 0428 (the caller then monitors as before). */
export async function batchBudgetState(batchId: string, deps: RunDeps): Promise<BatchBudgetState | null> {
  deps.signal.throwIfAborted();
  const { data, error } = await rpcOf(deps).rpc('rag_batch_budget_state', { p_batch_id: batchId }).abortSignal(deps.signal);
  if (error) {
    if (error.code && MISSING_FUNCTION_CODES.has(error.code)) return null;
    throw new BackfillRpcError('rag_batch_budget_state', error.code ? String(error.code) : null);
  }
  const raw = (Array.isArray(data) ? Object.values((data[0] ?? {}) as Record<string, unknown>)[0] : data) as JobRow | null;
  if (!raw || typeof raw !== 'object') return null;
  const budget = raw.budget_usd === null || raw.budget_usd === undefined ? null : numberOf(raw.budget_usd);
  return { budgetUsd: budget, actualUsd: numberOf(raw.actual_usd), exhausted: raw.exhausted === true };
}

export async function batchProgress(batchId: string, deps: RunDeps): Promise<BatchProgress> {
  return progressOf(await call(rpcOf(deps), 'rag_batch_progress', { p_batch_id: batchId }, deps.signal));
}

/** Deferred jobs wait for the rag:backfill process (Batch API embeddings), not for a worker (D-35). */
export const EMBED_DEFERRED = 'embed_deferred';

/** Jobs a worker still has to finish: queued, leased, or leased by a worker that died and waiting for the lease to expire. */
export function openJobs(progress: BatchProgress): number {
  let open = 0;
  for (const byStatus of Object.values(progress.counts)) {
    for (const [status, n] of Object.entries(byStatus)) if (!TERMINAL.has(status) && status !== EMBED_DEFERRED) open += n;
  }
  return open;
}

/** Ingest jobs parked at embed_deferred, waiting for their Batch API vectors. */
export function deferredJobs(progress: BatchProgress): number {
  return progress.counts.ingest?.[EMBED_DEFERRED] ?? 0;
}

function defaultSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

/** Five attempts per monitoring read: a PostgREST or database hiccup (schema cache reload, dropped connection) clears within seconds. */
export const MONITOR_READ_RETRY_DELAYS_MS: readonly number[] = [1_000, 2_000, 4_000, 8_000];

/** Codes that a retry cannot fix: a missing function, a refused grant, a guard or input rejection. */
const PERMANENT_RPC_CODES: ReadonlySet<string> = new Set([...MISSING_FUNCTION_CODES, '42501', 'P0001', '22P02', '22023', 'PGRST301']);

function errorClassOf(error: unknown): string {
  if (error instanceof BackfillRpcError) return error.code ? `rpc_${error.code}` : 'rpc_error';
  if (error instanceof Error) return error.name || 'Error';
  return 'unknown';
}

function isTransient(error: unknown): boolean {
  return !(error instanceof BackfillRpcError && error.code !== null && PERMANENT_RPC_CODES.has(error.code));
}

/**
 * One monitoring read with bounded retries. A transient failure is retried after each delay, with one `[Ingest]` line naming the error
 * class and the batch id; an abort is never retried. Once the attempts are spent the last error is rethrown with the count.
 */
async function readWithRetry<T>(
  label: string,
  batchId: string,
  read: () => Promise<T>,
  options: { signal: AbortSignal; sleep: (ms: number, signal: AbortSignal) => Promise<void>; delays: readonly number[] },
): Promise<T> {
  const attempts = options.delays.length + 1;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await read();
    } catch (error) {
      if (options.signal.aborted) throw error;
      const errorClass = errorClassOf(error);
      if (!isTransient(error) || attempt >= attempts) {
        throw new Error(`[Backfill] ${label} failed after ${attempt} attempt${attempt === 1 ? '' : 's'} (${errorClass})`, { cause: error });
      }
      console.warn(`[Ingest] ${label} read failed; retrying`, { batchId, errorClass, attempt, of: attempts });
      await options.sleep(options.delays[attempt - 1] ?? 0, options.signal);
    }
  }
}

/**
 * D-33 step 5 and D-34: polls the batch's progress until no job is queued or leased. A job held by a worker that was killed stays
 * open until its lease expires and a worker reclaims it, so monitoring simply continues across the restart.
 */
export async function monitor(batch: BackfillBatchRef, options: MonitorOptions): Promise<BatchProgress> {
  const { signal } = options;
  const rpc = rpcOf(options);
  await checkedBatch(batch, rpc, signal);
  const interval = Math.max(10, options.intervalMs ?? DEFAULT_MONITOR_INTERVAL_MS);
  const sleep = options.sleep ?? defaultSleep;
  const started = Date.now();
  let budgetCheck = options.budgetStop === true;
  const retry = { signal, sleep, delays: options.readRetryDelaysMs ?? MONITOR_READ_RETRY_DELAYS_MS };
  for (;;) {
    const progress = await readWithRetry('rag_batch_progress', batch.id, () => batchProgress(batch.id, { rpc, signal }), retry);
    options.onProgress?.(progress);
    if (openJobs(progress) === 0) return progress;
    if (budgetCheck && progress.leased === 0) {
      const budget = await readWithRetry('rag_batch_budget_state', batch.id, () => batchBudgetState(batch.id, { rpc, signal }), retry);
      if (budget === null) {
        console.warn('[Backfill] budget state unavailable (migration 0428 not applied); the batch is not stopped at its budget');
        budgetCheck = false;
      } else if (budget.exhausted) {
        return { ...progress, budgetStop: budget };
      }
    }
    if (options.timeoutMs !== undefined && Date.now() - started >= options.timeoutMs) return progress;
    await sleep(interval, signal);
  }
}

function projectedTotal(report: Record<string, unknown>): number | null {
  const cost = report.projected_cost;
  if (!cost || typeof cost !== 'object') return null;
  const total = (cost as Record<string, unknown>).total_usd;
  return typeof total === 'number' && Number.isFinite(total) ? total : null;
}

/**
 * D-33 step 5: the outcome of the batch. Ingest counts and the sample's dry_run counts are kept apart, so the ingest counts reconcile
 * with the inventory (ready + needs_review + skipped_duplicate + failed + quarantined = inventory total less unreadable files). Lists
 * every failure with its error class and every needs_review document with its reason, and the actual against the projected cost.
 */
export async function endReport(batch: BackfillBatchRef, deps: RunDeps): Promise<BackfillEndReport> {
  const { signal } = deps;
  const rpc = rpcOf(deps);
  const row = await checkedBatch(batch, rpc, signal);
  const ingest = { total: 0, byStatus: {} as Record<string, number> };
  const sample = { total: 0, byStatus: {} as Record<string, number> };
  const failures: EndReportFailure[] = [];
  const needsReview: EndReportReview[] = [];
  let actualUsd = 0;
  for await (const job of batchJobs(rpc, batch.id, signal)) {
    const status = String(job.status);
    actualUsd += numberOf(job.est_cost_usd);
    const bucket = job.kind === 'dry_run' ? sample : job.kind === 'ingest' ? ingest : null;
    if (!bucket) continue;
    bucket.total += 1;
    bucket.byStatus[status] = (bucket.byStatus[status] ?? 0) + 1;
    if (job.kind !== 'ingest') continue;
    const sourceKey = String(job.source_key);
    if (status === 'failed') failures.push({ sourceKey, errorClass: textOf(job.error_class), deadLetter: job.dead_letter_at != null });
    if (status === 'needs_review') needsReview.push({ sourceKey, documentId: textOf(job.document_id), reason: textOf(job.needs_review_reason) });
  }
  const projectedUsd = projectedTotal(row.dryRunReport);
  const actual = Math.round(actualUsd * 1e6) / 1e6;
  return {
    batchId: batch.id,
    ingest,
    sample,
    failures,
    needsReview,
    cost: {
      projectedUsd,
      actualUsd: actual,
      spentUsd: row.spentUsd,
      differenceUsd: projectedUsd === null ? null : Math.round((actual - projectedUsd) * 1e6) / 1e6,
    },
  };
}

/**
 * Removes the staged originals no job of the batch needs any more: every job that points at one has settled (a failed job keeps its
 * file so it can be retried). Each version keeps its own copy, stored by begin. Returns the number of objects removed.
 */
export async function releaseStagedOriginals(batch: BackfillBatchRef, deps: RunDeps): Promise<number> {
  const { signal } = deps;
  const rpc = rpcOf(deps);
  const row = await checkedBatch(batch, rpc, signal);
  const prefix = stagingPrefix(row.tenantKey, batch.id);
  const settledByKey = new Map<string, boolean>();
  for await (const job of batchJobs(rpc, batch.id, signal)) {
    const ref = job.original_ref as { bucket?: unknown; path?: unknown } | null;
    if (!ref || ref.bucket !== ORIGINALS_BUCKET || typeof ref.path !== 'string' || !ref.path.startsWith(prefix)) continue;
    const settled = SETTLED.has(String(job.status));
    settledByKey.set(ref.path, (settledByKey.get(ref.path) ?? true) && settled);
  }
  const store = getObjectStore();
  let removed = 0;
  for (const [key, settled] of settledByKey) {
    if (!settled) continue;
    await store.remove(key, { signal });
    removed += 1;
  }
  return removed;
}
