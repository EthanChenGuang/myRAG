import type { RpcResponse } from '../backend/supabase-rpc';

/** The service-role client: every rag_halfvec_* function is service_role only (1047, 1050). */
export interface HalfvecDb {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<RpcResponse>;
}

/** Refusal words the 1050 functions raise; a refusal is matched against this list so no other message text reaches the output. */
const REFUSALS = ['halfvec_not_enabled', 'halfvec_cursor_mismatch', 'halfvec_not_converted', 'halfvec_enabled'] as const;
export type HalfvecRefusal = (typeof REFUSALS)[number];

/** A failed call. Carries the function name, the SQLSTATE and a known refusal word only, never the message or the tenant key. */
export class HalfvecRpcError extends Error {
  readonly rpc: string;
  readonly code: string;
  readonly refusal: HalfvecRefusal | null;

  constructor(rpc: string, code: string | undefined, message?: string) {
    const safe = code && /^[0-9A-Za-z_]{1,16}$/.test(code) ? code : 'unknown';
    const word = message ? (/^(halfvec_[a-z_]+)/.exec(message.trim())?.[1] ?? null) : null;
    const refusal = word !== null && (REFUSALS as readonly string[]).includes(word) ? (word as HalfvecRefusal) : null;
    super(`[RAG Halfvec] ${rpc} failed (${safe}${refusal ? `: ${refusal}` : ''})`);
    this.name = 'HalfvecRpcError';
    this.rpc = rpc;
    this.code = safe;
    this.refusal = refusal;
  }

  /** A gate refused (SQLSTATE 55000 with a known word): exit 3, not a database error. */
  get refused(): boolean {
    return this.code === '55000' && this.refusal !== null;
  }
}

export type HalfvecStatus = 'converting' | 'ready' | 'disabled' | 'absent';

export interface HalfvecState {
  status: HalfvecStatus;
  enabledAt: string | null;
  convertedAt: string | null;
  readyAt: string | null;
  disabledAt: string | null;
  indexValid: boolean;
}

export interface HalfvecCheck {
  status: HalfvecStatus;
  float4Rows: number;
  copyRows: number;
  missing: number;
  orphans: number;
  sampleSize: number;
  mismatchedSample: number;
  indexValid: boolean;
  indexBytes: number;
  enabledAt: string | null;
  convertedAt: string | null;
  convertCursor: string | null;
}

export interface ConvertBatch {
  scanned: number;
  toInsert: number;
  toUpdate: number;
  unchanged: number;
  nextAfter: string | null;
  hasMore: boolean;
  sweepDone: boolean;
}

export interface OrphanBatch {
  scanned: number;
  orphans: number;
  nextAfter: string | null;
  hasMore: boolean;
}

export interface ClearBatch {
  total: number;
  batchRows: number;
  hasMore: boolean;
}

export interface RemovalRow {
  kind: 'float4_index' | 'copy_index' | 'tenant';
  tenantKey: string | null;
  rows: number | null;
  bytes: number | null;
  ok: boolean;
  detail: string | null;
}

export const DEFAULT_BATCH_SIZE = 500;
export const MAX_BATCH_SIZE = 1000;

async function call(db: HalfvecDb, fn: string, args: Record<string, unknown>): Promise<Record<string, unknown>[]> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new HalfvecRpcError(fn, error.code, error.message);
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  return data === null || data === undefined ? [] : [data as Record<string, unknown>];
}

async function first(db: HalfvecDb, fn: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const rows = await call(db, fn, args);
  if (!rows[0]) throw new HalfvecRpcError(fn, 'no_row');
  return rows[0];
}

const num = (value: unknown): number => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};
const str = (value: unknown): string | null => (value === null || value === undefined ? null : value instanceof Date ? value.toISOString() : String(value));
const status = (value: unknown): HalfvecStatus => {
  const s = String(value ?? 'absent');
  return s === 'converting' || s === 'ready' || s === 'disabled' ? s : 'absent';
};

export async function enableTenant(db: HalfvecDb, tenantKey: string): Promise<{ status: HalfvecStatus }> {
  const row = await first(db, 'rag_halfvec_enable', { p_tenant_key: tenantKey });
  return { status: status(row.status) };
}

export async function disableTenant(db: HalfvecDb, tenantKey: string): Promise<{ status: HalfvecStatus }> {
  const row = await first(db, 'rag_halfvec_disable', { p_tenant_key: tenantKey });
  return { status: status(row.status) };
}

export async function tenantState(db: HalfvecDb, tenantKey: string): Promise<HalfvecState> {
  const row = await first(db, 'rag_halfvec_status', { p_tenant_key: tenantKey });
  return {
    status: status(row.status),
    enabledAt: str(row.enabled_at),
    convertedAt: str(row.converted_at),
    readyAt: str(row.ready_at),
    disabledAt: str(row.disabled_at),
    indexValid: row.index_valid === true,
  };
}

export async function checkTenant(db: HalfvecDb, tenantKey: string): Promise<HalfvecCheck> {
  const row = await first(db, 'rag_halfvec_check', { p_tenant_key: tenantKey });
  return {
    status: status(row.status),
    float4Rows: num(row.float4_rows),
    copyRows: num(row.copy_rows),
    missing: num(row.missing),
    orphans: num(row.orphans),
    sampleSize: num(row.sample_size),
    mismatchedSample: num(row.mismatched_sample),
    indexValid: row.index_valid === true,
    indexBytes: num(row.index_bytes),
    enabledAt: str(row.enabled_at),
    convertedAt: str(row.converted_at),
    convertCursor: str(row.convert_cursor),
  };
}

export async function convertBatch(db: HalfvecDb, tenantKey: string, after: string | null, limit: number, apply: boolean): Promise<ConvertBatch> {
  const row = await first(db, 'rag_halfvec_convert_batch', { p_tenant_key: tenantKey, p_after: after, p_limit: limit, p_apply: apply });
  return {
    scanned: num(row.scanned),
    toInsert: num(row.to_insert),
    toUpdate: num(row.to_update),
    unchanged: num(row.unchanged),
    nextAfter: str(row.next_after),
    hasMore: row.has_more === true,
    sweepDone: row.sweep_done === true,
  };
}

export async function orphanBatch(db: HalfvecDb, tenantKey: string, after: string | null, limit: number, apply: boolean): Promise<OrphanBatch> {
  const row = await first(db, 'rag_halfvec_orphan_batch', { p_tenant_key: tenantKey, p_after: after, p_limit: limit, p_apply: apply });
  return { scanned: num(row.scanned), orphans: num(row.orphans), nextAfter: str(row.next_after), hasMore: row.has_more === true };
}

export async function markReady(db: HalfvecDb, tenantKey: string): Promise<{ status: HalfvecStatus }> {
  const row = await first(db, 'rag_halfvec_mark_ready', { p_tenant_key: tenantKey });
  return { status: status(row.status) };
}

export async function clearBatch(db: HalfvecDb, tenantKey: string, limit: number, apply: boolean): Promise<ClearBatch> {
  const row = await first(db, 'rag_halfvec_clear_batch', { p_tenant_key: tenantKey, p_limit: limit, p_apply: apply });
  return { total: num(row.total), batchRows: num(row.batch_rows), hasMore: row.has_more === true };
}

export async function removalReport(db: HalfvecDb): Promise<RemovalRow[]> {
  const rows = await call(db, 'rag_halfvec_removal_report', {});
  return rows.map((row) => ({
    kind: row.kind === 'float4_index' || row.kind === 'copy_index' ? row.kind : 'tenant',
    tenantKey: str(row.tenant_key),
    rows: row.rows === null || row.rows === undefined ? null : num(row.rows),
    bytes: row.bytes === null || row.bytes === undefined ? null : num(row.bytes),
    ok: row.ok === true,
    detail: str(row.detail),
  }));
}

/** Dry sweep totals of the float4 conversion and the orphan sweep: what an apply would write, nothing written. */
export async function convertReport(
  db: HalfvecDb,
  tenantKey: string,
  limit: number,
): Promise<{ scanned: number; toInsert: number; toUpdate: number; unchanged: number; orphans: number; batches: number }> {
  const total = { scanned: 0, toInsert: 0, toUpdate: 0, unchanged: 0, orphans: 0, batches: 0 };
  let after: string | null = null;
  for (;;) {
    const batch = await convertBatch(db, tenantKey, after, limit, false);
    total.batches += 1;
    total.scanned += batch.scanned;
    total.toInsert += batch.toInsert;
    total.toUpdate += batch.toUpdate;
    total.unchanged += batch.unchanged;
    if (!batch.hasMore) break;
    after = batch.nextAfter;
  }
  after = null;
  for (;;) {
    const batch = await orphanBatch(db, tenantKey, after, limit, false);
    total.orphans += batch.orphans;
    if (!batch.hasMore) break;
    after = batch.nextAfter;
  }
  return total;
}

/** Applied sweep from the stored cursor, then the orphan sweep. `onBatch` sees each float4 batch (for progress lines). */
export async function convertApply(
  db: HalfvecDb,
  tenantKey: string,
  limit: number,
  onBatch?: (batch: ConvertBatch) => void,
): Promise<{ resumed: boolean; inserted: number; updated: number; orphansDeleted: number; batches: number }> {
  const start = (await checkTenant(db, tenantKey)).convertCursor;
  const total = { resumed: start !== null, inserted: 0, updated: 0, orphansDeleted: 0, batches: 0 };
  let after = start;
  for (;;) {
    const batch = await convertBatch(db, tenantKey, after, limit, true);
    total.batches += 1;
    total.inserted += batch.toInsert;
    total.updated += batch.toUpdate;
    onBatch?.(batch);
    if (!batch.hasMore) break;
    after = batch.nextAfter;
  }
  after = null;
  for (;;) {
    const batch = await orphanBatch(db, tenantKey, after, limit, true);
    total.orphansDeleted += batch.orphans;
    if (!batch.hasMore) break;
    after = batch.nextAfter;
  }
  return total;
}

/** Applied clear: bounded deletes until the tenant holds no copy row. */
export async function clearApply(db: HalfvecDb, tenantKey: string, limit: number): Promise<{ deleted: number; batches: number }> {
  const total = { deleted: 0, batches: 0 };
  for (;;) {
    const batch = await clearBatch(db, tenantKey, limit, true);
    total.batches += 1;
    total.deleted += batch.batchRows;
    if (!batch.hasMore || batch.batchRows === 0) break;
  }
  return total;
}
