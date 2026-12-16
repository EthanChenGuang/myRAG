import type { RpcClient } from '../backend/supabase-rpc';
import { lexstatsReadiness } from './stats';

/**
 * Plan 08.1-34 (D-60): the query-time common-term cutoff of the lexical leg. A natural, letters-only query token whose share of the
 * tenant's chunks (df over N, from the tenant's own lexical statistics) is above the share is dropped from the lexical request.
 * Counts only leave this module; a token is never logged or traced.
 */

export interface CommonTermParams {
  /** A token is dropped when its df share is above this value. */
  share: number;
  /** The rarest dropped tokens come back until at least this many tokens remain. */
  keep: number;
  /** Below this many chunks (N) nothing is dropped. */
  minChunks: number;
}

export type CommonTermStats =
  | { status: 'ready'; chunks: number; df: ReadonlyMap<string, number> }
  | { status: 'unavailable' };

export type CommonTermOutcome = 'dropped' | 'kept' | 'small_corpus' | 'unavailable';

export interface CommonTermSelection {
  tokens: string[];
  outcome: CommonTermOutcome;
  dropped: number;
}

const LETTERS_ONLY = /^\p{L}+$/u;
const CORPUS = 'chunks';
const DF_TABLE = 'rag_lexical_df';
const CORPUS_TABLE = 'rag_lexical_corpus';
const MAX_LEXEMES = 64;
const UNAVAILABLE: CommonTermStats = { status: 'unavailable' };

/** Only a natural token made of letters can be dropped; prefixed additive tokens, numbers and codes never are. */
export function isCommonTermCandidate(token: string): boolean {
  return LETTERS_ONLY.test(token);
}

interface TableResponse {
  data: unknown;
  error: unknown;
}

interface TableQuery extends PromiseLike<TableResponse> {
  eq(column: string, value: string): TableQuery;
  in(column: string, values: readonly string[]): TableQuery;
  abortSignal(signal: AbortSignal): TableQuery;
}

/** The supabase-js surface the read needs: the status RPC and two filtered selects on service-role tables. */
export interface CommonTermStatsClient extends RpcClient {
  from(table: string): { select(columns: string): TableQuery };
}

function toCount(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
}

async function rows(query: TableQuery, signal: AbortSignal | undefined): Promise<Record<string, unknown>[] | null> {
  const response = await (signal ? query.abortSignal(signal) : query);
  if (response.error || !Array.isArray(response.data)) return null;
  return response.data as Record<string, unknown>[];
}

async function readCorpusChunks(client: CommonTermStatsClient, tenantKey: string, signal: AbortSignal | undefined): Promise<number | null> {
  const data = await rows(client.from(CORPUS_TABLE).select('chunk_count').eq('tenant_key', tenantKey).eq('corpus', CORPUS), signal);
  if (data === null) return null;
  let total = 0;
  for (const row of data) {
    const count = toCount(row.chunk_count);
    if (count === null) return null;
    total += count;
  }
  return total;
}

async function readDf(
  client: CommonTermStatsClient,
  tenantKey: string,
  lexemes: readonly string[],
  signal: AbortSignal | undefined,
): Promise<Map<string, number> | null> {
  const df = new Map<string, number>(lexemes.map((lexeme) => [lexeme, 0]));
  if (lexemes.length === 0) return df;
  const query = client.from(DF_TABLE).select('lexeme,df').eq('tenant_key', tenantKey).eq('corpus', CORPUS).in('lexeme', lexemes);
  const data = await rows(query, signal);
  if (data === null) return null;
  for (const row of data) {
    const count = toCount(row.df);
    if (typeof row.lexeme !== 'string' || count === null) return null;
    if (df.has(row.lexeme)) df.set(row.lexeme, df.get(row.lexeme)! + count);
  }
  return df;
}

/**
 * df and N of one tenant (scopeKey only) over its chunks corpus, every chunking profile and language summed. Never throws: statistics
 * that are not ready, a read error or an aborted read give `unavailable`.
 */
export async function readCommonTermStats(
  client: CommonTermStatsClient,
  tenantKey: string,
  lexemes: readonly string[],
  signal?: AbortSignal,
): Promise<CommonTermStats> {
  try {
    if (!(await lexstatsReadiness(client, tenantKey, Date.now(), signal)).ready) return UNAVAILABLE;
    const unique = [...new Set(lexemes.filter(isCommonTermCandidate))].slice(0, MAX_LEXEMES);
    const [chunks, df] = await Promise.all([readCorpusChunks(client, tenantKey, signal), readDf(client, tenantKey, unique, signal)]);
    if (chunks === null || df === null || chunks <= 0 || signal?.aborted) return UNAVAILABLE;
    return { status: 'ready', chunks, df };
  } catch {
    return UNAVAILABLE;
  }
}

/**
 * One request's reader: readiness and N are read once, the df of a lexeme once, whichever variant or leg asks first. Every answer is
 * kept for the request only.
 */
export function createCommonTermReader(
  client: CommonTermStatsClient,
  tenantKey: string,
): (lexemes: readonly string[], signal?: AbortSignal) => Promise<CommonTermStats> {
  let base: Promise<CommonTermStats> | null = null;
  const df = new Map<string, Promise<Map<string, number> | null>>();
  return async (lexemes, signal) => {
    base ??= readCommonTermStats(client, tenantKey, [], signal);
    const first = await base;
    if (first.status !== 'ready') return UNAVAILABLE;
    const wanted = [...new Set(lexemes.filter(isCommonTermCandidate))].slice(0, MAX_LEXEMES);
    const missing = wanted.filter((lexeme) => !df.has(lexeme));
    if (missing.length > 0) {
      const pending = readDf(client, tenantKey, missing, signal).catch(() => null);
      for (const lexeme of missing) df.set(lexeme, pending);
    }
    const merged = new Map<string, number>();
    for (const lexeme of wanted) {
      const answer = await df.get(lexeme)!;
      if (answer === null || signal?.aborted) return UNAVAILABLE;
      merged.set(lexeme, answer.get(lexeme) ?? 0);
    }
    return { status: 'ready', chunks: first.chunks, df: merged };
  };
}

/**
 * The pure drop rule. A token is dropped when it is a candidate, not in keepForms, and its share is above params.share; when fewer than
 * params.keep tokens would remain, the rarest dropped tokens come back (ties by position). Order is kept; the list is never empty.
 */
export function selectCommonTermDrops(
  tokens: readonly string[],
  stats: CommonTermStats,
  params: CommonTermParams,
  keepForms: ReadonlySet<string>,
): CommonTermSelection {
  if (stats.status !== 'ready') return { tokens: [...tokens], outcome: 'unavailable', dropped: 0 };
  if (stats.chunks < params.minChunks) return { tokens: [...tokens], outcome: 'small_corpus', dropped: 0 };
  const shareOf = (token: string): number => (stats.df.get(token) ?? 0) / stats.chunks;
  const drop = new Set<number>();
  tokens.forEach((token, index) => {
    if (isCommonTermCandidate(token) && !keepForms.has(token) && shareOf(token) > params.share) drop.add(index);
  });
  const floor = Math.min(Math.max(1, params.keep), tokens.length);
  if (tokens.length - drop.size < floor) {
    const rarestFirst = [...drop].sort((a, b) => shareOf(tokens[a]!) - shareOf(tokens[b]!) || a - b);
    for (const index of rarestFirst) {
      if (tokens.length - drop.size >= floor) break;
      drop.delete(index);
    }
  }
  const kept = tokens.filter((_token, index) => !drop.has(index));
  return { tokens: kept, outcome: drop.size > 0 ? 'dropped' : 'kept', dropped: drop.size };
}
