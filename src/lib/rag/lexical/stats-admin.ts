import type { RpcError, RpcResponse } from '../backend/supabase-rpc';
import { isTenantKey } from '../ingest/writer';

/** The part of a supabase-js query builder the tenant listing uses. */
export interface LexstatsQuery extends PromiseLike<{ data: unknown; error: RpcError | null }> {
  select(columns: string): LexstatsQuery;
  eq(column: string, value: unknown): LexstatsQuery;
  in(column: string, values: unknown[]): LexstatsQuery;
  gt(column: string, value: unknown): LexstatsQuery;
  order(column: string, options?: { ascending?: boolean }): LexstatsQuery;
  limit(count: number): LexstatsQuery;
}

/** The service-role admin client: the 0902 functions and the statistics tables are service_role only. */
export interface LexstatsDb {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<RpcResponse>;
  from(table: string): LexstatsQuery;
}

/** A failed call. Carries the rpc (or table) name and the error code only, never the message, the client or the tenant key. */
export class LexstatsRpcError extends Error {
  readonly rpc: string;
  readonly code: string;

  constructor(rpc: string, code: string | undefined) {
    const safe = code && /^[0-9A-Za-z_]{1,16}$/.test(code) ? code : 'unknown';
    super(`[Lexical Stats] ${rpc} failed (${safe})`);
    this.name = 'LexstatsRpcError';
    this.rpc = rpc;
    this.code = safe;
  }
}

export type LexstatsState = 'building' | 'ready';

export interface TenantStatsStatus {
  state: LexstatsState | null;
  chunkCount: number;
  lexemeCount: number;
  pending: number;
  oldestPendingAgeS: number | null;
  /** D-46 to D-49 (0905): present only for a cluster-enabled tenant. */
  cluster?: { status: LexstatsState; dirty: number; oldestDirtyAgeS: number | null };
}

export interface TenantStatsCheck {
  state: LexstatsState | null;
  pending: number;
  dfMismatch: number | null;
  dfMismatchWithPending: number | null;
  chunkCountDiff: number | null;
  chunkCountDiffWithPending: number | null;
  totalLenDiff: number | null;
  totalLenDiffWithPending: number | null;
  /** null when the tenant keeps no statistics. */
  clean: boolean | null;
  /** 0905: present only for a cluster-enabled tenant; any non-zero difference makes clean false. */
  cluster?: { status: LexstatsState; dirty: number; dfDiff: number; chunkCountDiff: number; totalLenDiff: number; ledgerDiff: number };
}

export interface TenantStatsRebuild {
  chunkCount: number;
  lexemeRows: number;
  corpusRows: number;
}

export const DEFAULT_COMPACT_MAX_ROWS = 5000;
const MEMBER_STATUSES = ['ready', 'variant'];

async function call(db: LexstatsDb, fn: string, args: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new LexstatsRpcError(fn, error.code);
  return data;
}

function num(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function numOrNull(value: unknown): number | null {
  return value === null || value === undefined ? null : num(value);
}

function stateOf(value: unknown): LexstatsState | null {
  return value === 'building' || value === 'ready' ? value : null;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/** Inserts the state row (`building`); returns the state after the call. Its own call, so it is committed before the rebuild (D-18). */
export async function enableTenantStats(db: LexstatsDb, tenantKey: string): Promise<LexstatsState> {
  const state = stateOf(await call(db, 'rag_lexstats_enable', { p_tenant_key: tenantKey }));
  if (!state) throw new LexstatsRpcError('rag_lexstats_enable', 'bad_answer');
  return state;
}

export async function rebuildTenantStats(db: LexstatsDb, tenantKey: string): Promise<TenantStatsRebuild> {
  const r = record(await call(db, 'rag_lexstats_rebuild', { p_tenant_key: tenantKey }));
  return { chunkCount: num(r.chunk_count), lexemeRows: num(r.lexeme_rows), corpusRows: num(r.corpus_rows) };
}

/** One compaction batch of at most maxRows pending rows; returns the rows folded (0 when nothing is left). */
export async function compactTenantStats(db: LexstatsDb, tenantKey: string, maxRows = DEFAULT_COMPACT_MAX_ROWS): Promise<number> {
  return num(await call(db, 'rag_lexstats_compact', { p_tenant_key: tenantKey, p_max_rows: maxRows }));
}

export async function statusTenantStats(db: LexstatsDb, tenantKey: string): Promise<TenantStatsStatus> {
  const r = record(await call(db, 'rag_lexstats_status', { p_tenant_key: tenantKey }));
  return {
    state: stateOf(r.state),
    chunkCount: num(r.chunk_count),
    lexemeCount: num(r.lexeme_count),
    pending: num(r.pending),
    oldestPendingAgeS: numOrNull(r.oldest_pending_age_s),
    ...(stateOf(r.cluster_status)
      ? { cluster: { status: stateOf(r.cluster_status) as LexstatsState, dirty: num(r.cluster_dirty), oldestDirtyAgeS: numOrNull(r.cluster_oldest_dirty_age_s) } }
      : {}),
  };
}

export async function checkTenantStats(db: LexstatsDb, tenantKey: string): Promise<TenantStatsCheck> {
  return checkOf(await call(db, 'rag_lexstats_check', { p_tenant_key: tenantKey }));
}

function checkOf(value: unknown): TenantStatsCheck {
  const r = record(value);
  return {
    state: stateOf(r.state),
    pending: num(r.pending),
    dfMismatch: numOrNull(r.df_mismatch),
    dfMismatchWithPending: numOrNull(r.df_mismatch_with_pending),
    chunkCountDiff: numOrNull(r.chunk_count_diff),
    chunkCountDiffWithPending: numOrNull(r.chunk_count_diff_with_pending),
    totalLenDiff: numOrNull(r.total_len_diff),
    totalLenDiffWithPending: numOrNull(r.total_len_diff_with_pending),
    clean: typeof r.clean === 'boolean' ? r.clean : null,
    ...(stateOf(r.cluster_status)
      ? {
          cluster: {
            status: stateOf(r.cluster_status) as LexstatsState,
            dirty: num(r.cluster_dirty),
            dfDiff: num(r.cluster_df_diff),
            chunkCountDiff: num(r.cluster_chunk_count_diff),
            totalLenDiff: num(r.cluster_total_len_diff),
            ledgerDiff: num(r.cluster_ledger_diff),
          },
        }
      : {}),
  };
}

/** 0905: marks the tenant cluster-enabled (`building`); needs the tenant's state row (55000 otherwise). Returns the cluster state. */
export async function enableClusterStats(db: LexstatsDb, tenantKey: string): Promise<LexstatsState> {
  const state = stateOf(await call(db, 'rag_lexstats_cluster_enable', { p_tenant_key: tenantKey }));
  if (!state) throw new LexstatsRpcError('rag_lexstats_cluster_enable', 'bad_answer');
  return state;
}

/** 0905: removes the tenant's cluster corpus, markers and ledger; corpus chunks is untouched. Returns whether it was enabled. */
export async function disableClusterStats(db: LexstatsDb, tenantKey: string): Promise<boolean> {
  return (await call(db, 'rag_lexstats_cluster_disable', { p_tenant_key: tenantKey })) === true;
}

/** Removes every statistics row of the tenant; returns whether a state row existed. */
export async function disableTenantStats(db: LexstatsDb, tenantKey: string): Promise<boolean> {
  return (await call(db, 'rag_lexstats_disable', { p_tenant_key: tenantKey })) === true;
}

/**
 * Tenant keys in key order. `chunks`: distinct tenant keys of member chunks (current, ready or variant), one keyset step per key
 * (`gt` on the last key, limit 1), so no distinct query or extra RPC is needed. `enabled`: the tenants with a state row, in pages.
 */
export async function* listStatsTenants(db: LexstatsDb, source: 'chunks' | 'enabled', pageSize = 500): AsyncGenerator<string> {
  let last: string | null = null;
  const table = source === 'chunks' ? 'document_chunks' : 'rag_lexical_stats_state';
  const limit = source === 'chunks' ? 1 : pageSize;
  for (;;) {
    let query = db.from(table).select('tenant_key');
    if (source === 'chunks') query = query.eq('is_current', true).in('status', MEMBER_STATUSES);
    if (last !== null) query = query.gt('tenant_key', last);
    const { data, error } = await query.order('tenant_key', { ascending: true }).limit(limit);
    if (error) throw new LexstatsRpcError(table, error.code);
    const rows = Array.isArray(data) ? (data as Array<{ tenant_key?: unknown }>) : [];
    let advanced = false;
    for (const row of rows) {
      const key = typeof row.tenant_key === 'string' ? row.tenant_key : null;
      if (key === null) return;
      if (last !== null && key <= last) continue;
      last = key;
      advanced = true;
      if (isTenantKey(key)) yield key;
    }
    if (!advanced || rows.length < limit) return;
  }
}

/** 1057: paged, resumable runs. Page size bounds of `rag_lexstats_run_start`. */
export const DEFAULT_PAGE_SIZE = 5000;
export const MAX_PAGE_SIZE = 20000;

export type StatsRunKind = 'rebuild' | 'check';
export type StatsRunPhase = 'settling' | 'scanning' | 'final' | 'done';
export type StatsRunOutcome = 'waiting' | 'more' | 'final' | 'gone' | 'done' | 'compact_first';

export interface StatsRun {
  runId: string;
  kind: StatsRunKind;
  phase: StatsRunPhase;
  pages: number;
  chunksScanned: number;
  members: number;
  queue: number;
  ageS: number | null;
  cluster: boolean;
  pageSize: number;
  resumed?: boolean;
}

const RUN_KINDS: readonly string[] = ['rebuild', 'check'];
const RUN_PHASES: readonly string[] = ['settling', 'scanning', 'final', 'done'];
const RUN_OUTCOMES: readonly string[] = ['waiting', 'more', 'final', 'gone', 'done', 'compact_first'];

function runOf(fn: string, value: unknown): StatsRun {
  const r = record(value);
  const kind = String(r.kind ?? '');
  const phase = String(r.phase ?? '');
  if (typeof r.run_id !== 'string' || !RUN_KINDS.includes(kind) || !RUN_PHASES.includes(phase)) throw new LexstatsRpcError(fn, 'bad_answer');
  return {
    runId: r.run_id,
    kind: kind as StatsRunKind,
    phase: phase as StatsRunPhase,
    pages: num(r.pages),
    chunksScanned: num(r.chunks_scanned),
    members: num(r.members),
    queue: num(r.queue ?? r.queue_left),
    ageS: numOrNull(r.age_s),
    cluster: r.cluster === true,
    pageSize: num(r.page_size),
    ...(typeof r.resumed === 'boolean' ? { resumed: r.resumed } : {}),
  };
}

function outcomeOf(fn: string, value: unknown): StatsRunOutcome {
  const outcome = String(record(value).outcome ?? '');
  if (!RUN_OUTCOMES.includes(outcome)) throw new LexstatsRpcError(fn, 'bad_answer');
  return outcome as StatsRunOutcome;
}

/** Starts a run, or returns the open run of the same kind (`resumed: true`); `restart` discards an open run of any kind first. */
export async function startStatsRun(db: LexstatsDb, tenantKey: string, kind: StatsRunKind, pageSize = DEFAULT_PAGE_SIZE, restart = false): Promise<StatsRun> {
  const fn = 'rag_lexstats_run_start';
  return runOf(fn, await call(db, fn, { p_tenant_key: tenantKey, p_kind: kind, p_page_size: pageSize, p_restart: restart }));
}

export interface StatsRunPage {
  outcome: StatsRunOutcome;
  run: StatsRun | null;
}

/** One page call: settle, scan or drain; `gone` when the run no longer exists. */
export async function pageStatsRun(db: LexstatsDb, tenantKey: string, runId: string): Promise<StatsRunPage> {
  const fn = 'rag_lexstats_run_page';
  const data = await call(db, fn, { p_tenant_key: tenantKey, p_run_id: runId });
  const outcome = outcomeOf(fn, data);
  return { outcome, run: outcome === 'gone' ? null : runOf(fn, data) };
}

export interface StatsRebuildFinish {
  outcome: StatsRunOutcome;
  result?: TenantStatsRebuild;
}

export async function finishStatsRebuild(db: LexstatsDb, tenantKey: string, runId: string): Promise<StatsRebuildFinish> {
  const fn = 'rag_lexstats_run_finish_rebuild';
  const data = await call(db, fn, { p_tenant_key: tenantKey, p_run_id: runId });
  const outcome = outcomeOf(fn, data);
  if (outcome !== 'done') return { outcome };
  const r = record(data);
  return { outcome, result: { chunkCount: num(r.chunk_count), lexemeRows: num(r.lexeme_rows), corpusRows: num(r.corpus_rows) } };
}

export interface StatsCheckFinish {
  outcome: StatsRunOutcome;
  check?: TenantStatsCheck;
}

/** The check final; on `done` the result has the key set of `rag_lexstats_check` and is mapped the same way. */
export async function finishStatsCheck(db: LexstatsDb, tenantKey: string, runId: string): Promise<StatsCheckFinish> {
  const fn = 'rag_lexstats_run_finish_check';
  const data = await call(db, fn, { p_tenant_key: tenantKey, p_run_id: runId });
  const outcome = outcomeOf(fn, data);
  return outcome === 'done' ? { outcome, check: checkOf(data) } : { outcome };
}

/** The tenant's run (open or `done`), or null without one. */
export async function statusStatsRun(db: LexstatsDb, tenantKey: string): Promise<StatsRun | null> {
  const fn = 'rag_lexstats_run_status';
  const data = await call(db, fn, { p_tenant_key: tenantKey });
  return data === null || data === undefined ? null : runOf(fn, data);
}

/** Deletes the tenant's run and its working rows; the live statistics are untouched. Returns whether a run existed. */
export async function abortStatsRun(db: LexstatsDb, tenantKey: string): Promise<boolean> {
  return (await call(db, 'rag_lexstats_run_abort', { p_tenant_key: tenantKey })) === true;
}

/** 1062: the codes of rag_lexical_index_advice(). */
export const LEXICAL_INDEX_ADVICE_CODES = ['build_1045', 'present', 'not_needed', 'invalid_rebuild'] as const;
export type LexicalIndexAdviceCode = (typeof LEXICAL_INDEX_ADVICE_CODES)[number];
/** Counts in the 0 / 1 / 2+ form; 1+ is a lower bound the loose index scan left unresolved (the advice does not depend on it). */
export type LexicalIndexCount = '0' | '1' | '1+' | '2+';

export interface LexicalIndexAdvice {
  tenants: LexicalIndexCount;
  profiles: LexicalIndexCount;
  countsSource: 'live_profile_index' | 'heap_scan';
  countsComplete: boolean;
  btreeGinInstalled: boolean;
  indexName: string;
  indexPresent: boolean;
  indexValid: boolean;
  indexBytes: number | null;
  indexIdxScan: number | null;
  baseIndexIdxScan: number | null;
  advice: LexicalIndexAdviceCode;
  createSql: string;
  dropSql: string;
}

const COUNTS: readonly string[] = ['0', '1', '1+', '2+'];

/** Read-only (1062): whether 1045 is advised on this database. Counts, index state and DDL text only; it builds nothing. */
export async function lexicalIndexAdvice(db: LexstatsDb): Promise<LexicalIndexAdvice> {
  const fn = 'rag_lexical_index_advice';
  const data = await call(db, fn, {});
  const r = record(Array.isArray(data) ? data[0] : data);
  const tenants = String(r.tenants ?? '');
  const profiles = String(r.profiles ?? '');
  const advice = String(r.advice ?? '');
  const source = r.counts_source;
  if (
    !COUNTS.includes(tenants) ||
    !COUNTS.includes(profiles) ||
    !(LEXICAL_INDEX_ADVICE_CODES as readonly string[]).includes(advice) ||
    (source !== 'live_profile_index' && source !== 'heap_scan') ||
    typeof r.create_sql !== 'string' ||
    typeof r.drop_sql !== 'string'
  ) {
    throw new LexstatsRpcError(fn, 'bad_answer');
  }
  return {
    tenants: tenants as LexicalIndexCount,
    profiles: profiles as LexicalIndexCount,
    countsSource: source,
    countsComplete: r.counts_complete === true,
    btreeGinInstalled: r.btree_gin_installed === true,
    indexName: String(r.index_name ?? ''),
    indexPresent: r.index_present === true,
    indexValid: r.index_valid === true,
    indexBytes: numOrNull(r.index_bytes),
    indexIdxScan: numOrNull(r.index_idx_scan),
    baseIndexIdxScan: numOrNull(r.base_index_idx_scan),
    advice: advice as LexicalIndexAdviceCode,
    createSql: r.create_sql,
    dropSql: r.drop_sql,
  };
}
