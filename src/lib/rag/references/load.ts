import { rpcRows, type RpcClient } from '../backend/supabase-rpc';
import { getRagDeps } from '../deps';
import { assertTenantScope, scopeKey, type TenantScope } from '../tenant/scope';
import { parseKeyTemplate, type ReferencePatternEntry, type ReferenceRuleSetInput } from './rules';
import { validateReferenceRuleSet } from './validate';

/**
 * The per-process cached read of one tenant's reference rule set (CAP-06, D-39) for the key builder and the resolve stage. The only
 * tenant input is the minted scope. Patterns are returned as text and never compiled here; a stored pattern that no longer passes the
 * static check of plan 09-08 is dropped and counted. Logs carry the rpc name, codes and counts only.
 */

export type LoadedReferenceRules =
  | { kind: 'none' }
  | { kind: 'failed' }
  | {
      kind: 'rules';
      tenantKey: string;
      rules: ReferenceRuleSetInput;
      levels: string[];
      version: number;
      rulesDigest: string;
      aliasesDigest: string;
      aliasCount: number;
      droppedPatterns: number;
      /** Only with withAliases: each normalized alias and the document keys it names (two or more: ambiguous). */
      aliases?: ReadonlyMap<string, readonly string[]>;
    };

export interface LoadReferenceRulesOptions {
  withAliases?: boolean;
  signal?: AbortSignal;
  /** The client to read with (the ingest client in the builder); the service-role client otherwise. */
  client?: RpcClient | null;
  now?: () => number;
}

const RPC = 'rag_reference_rules_for';
const LOG = '[RAG References]';
export const REFERENCE_RULES_CACHE_TTL_MS = 60_000;
export const REFERENCE_RULES_FAILURE_TTL_MS = 5_000;
export const REFERENCE_RULES_CACHE_MAX_TENANTS = 256;

interface Entry {
  value: LoadedReferenceRules;
  expiresAt: number;
}

interface TenantEntries {
  plain?: Entry;
  aliased?: Entry;
}

const cache = new Map<string, TenantEntries>();
const generations = new Map<string, number>();

const NONE: LoadedReferenceRules = Object.freeze({ kind: 'none' });
const FAILED: LoadedReferenceRules = Object.freeze({ kind: 'failed' });

/** Drops the tenant's cached rule set; a load already running for it is not cached when it finishes. */
export function invalidateReferenceRules(tenantKey: string): void {
  generations.set(tenantKey, (generations.get(tenantKey) ?? 0) + 1);
  cache.delete(tenantKey);
}

export function resetReferenceRulesCacheForTests(): void {
  cache.clear();
  generations.clear();
}

function store(tenantKey: string, withAliases: boolean, entry: Entry): void {
  const entries = cache.get(tenantKey) ?? {};
  cache.delete(tenantKey);
  cache.set(tenantKey, withAliases ? { ...entries, aliased: entry } : { ...entries, plain: entry });
  while (cache.size > REFERENCE_RULES_CACHE_MAX_TENANTS) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

function cached(tenantKey: string, withAliases: boolean, now: number): LoadedReferenceRules | null {
  const entries = cache.get(tenantKey);
  const entry = withAliases ? entries?.aliased : entries?.plain;
  if (!entries || !entry || entry.expiresAt <= now) return null;
  cache.delete(tenantKey);
  cache.set(tenantKey, entries);
  return entry.value;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function count(value: unknown): number {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

function entriesOf(value: unknown): ReferencePatternEntry[] | null {
  if (!Array.isArray(value)) return null;
  return value.map((entry) => {
    const record = (typeof entry === 'object' && entry !== null ? entry : {}) as Record<string, unknown>;
    return { name: text(record.name), pattern: text(record.pattern), flags: record.flags === 'iu' ? 'iu' : 'u' } as ReferencePatternEntry;
  });
}

const ENTRY_PATH = /^(reference_patterns|unit_patterns)\.(\d+)(?:\.|$)/;

/** The stored rules re-checked statically: bad entries dropped and counted; a bad template, attribute or list makes the load fail. */
function recheck(stored: unknown): { rules: ReferenceRuleSetInput; levels: string[]; dropped: number } | null {
  const record = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<string, unknown>;
  const reference = entriesOf(record.reference_patterns);
  const unit = entriesOf(record.unit_patterns);
  if (!reference || !unit) return null;
  const rules: ReferenceRuleSetInput = {
    key_template: text(record.key_template),
    document_key_attribute: text(record.document_key_attribute),
    reference_patterns: reference,
    unit_patterns: unit,
  };
  const parsed = parseKeyTemplate(rules.key_template);
  if (!parsed.ok) return null;
  const validation = validateReferenceRuleSet(rules);
  if (validation.ok) return { rules, levels: validation.levels, dropped: 0 };
  const bad = { reference_patterns: new Set<number>(), unit_patterns: new Set<number>() };
  for (const finding of validation.findings) {
    const match = ENTRY_PATH.exec(finding.path);
    if (!match) return null;
    bad[match[1] as keyof typeof bad].add(Number(match[2]));
  }
  const kept: ReferenceRuleSetInput = {
    ...rules,
    reference_patterns: rules.reference_patterns.filter((_, index) => !bad.reference_patterns.has(index)),
    unit_patterns: rules.unit_patterns.filter((_, index) => !bad.unit_patterns.has(index)),
  };
  return { rules: kept, levels: parsed.levels, dropped: bad.reference_patterns.size + bad.unit_patterns.size };
}

function aliasMapOf(value: unknown): Map<string, string[]> {
  const map = new Map<string, string[]>();
  if (!Array.isArray(value)) return map;
  for (const pair of value) {
    if (!Array.isArray(pair) || typeof pair[0] !== 'string' || typeof pair[1] !== 'string') continue;
    const keys = map.get(pair[0]) ?? [];
    if (!keys.includes(pair[1])) keys.push(pair[1]);
    map.set(pair[0], keys);
  }
  return map;
}

async function fetchRules(tenantKey: string, withAliases: boolean, options: LoadReferenceRulesOptions): Promise<LoadedReferenceRules> {
  const client = options.client ?? (getRagDeps().adminClient() as unknown as RpcClient | null);
  if (!client) {
    console.warn(`${LOG} rule set load failed`, { rpc: RPC, code: 'no_client' });
    return FAILED;
  }
  let request = client.rpc(RPC, { p_tenant_key: tenantKey, p_with_aliases: withAliases });
  if (options.signal) request = request.abortSignal(options.signal);
  const response = await request;
  options.signal?.throwIfAborted();
  if (response.error) {
    console.warn(`${LOG} rule set load failed`, { rpc: RPC, code: response.error.code ?? null });
    return FAILED;
  }
  const row = rpcRows(response.data)[0] as Record<string, unknown> | undefined;
  if (!row) return NONE;
  const checked = recheck(row.rules);
  if (!checked) {
    console.warn(`${LOG} stored rule set no longer valid`, { rpc: RPC, code: 'invalid_stored_rules' });
    return FAILED;
  }
  if (checked.dropped > 0) console.warn(`${LOG} stored patterns dropped`, { count: checked.dropped });
  return Object.freeze({
    kind: 'rules' as const,
    tenantKey,
    rules: checked.rules,
    levels: checked.levels,
    version: count(row.version),
    rulesDigest: text(row.rules_digest),
    aliasesDigest: text(row.aliases_digest),
    aliasCount: count(row.alias_count),
    droppedPatterns: checked.dropped,
    ...(withAliases ? { aliases: aliasMapOf(row.aliases) } : {}),
  });
}

/** The tenant's rule set from a least-recently-used map (256 tenants, 60 s; a failure is kept 5 s). An aborted signal rethrows. */
export async function loadReferenceRules(scope: TenantScope, options: LoadReferenceRulesOptions = {}): Promise<LoadedReferenceRules> {
  assertTenantScope(scope);
  options.signal?.throwIfAborted();
  const tenantKey = scopeKey(scope);
  const withAliases = options.withAliases === true;
  const now = (options.now ?? getRagDeps().now)();
  const hit = cached(tenantKey, withAliases, now);
  if (hit) return hit;
  const generation = generations.get(tenantKey) ?? 0;
  let value: LoadedReferenceRules;
  try {
    value = await fetchRules(tenantKey, withAliases, options);
  } catch (error) {
    if (options.signal?.aborted) throw error;
    console.warn(`${LOG} rule set load failed`, { rpc: RPC, error: error instanceof Error ? error.name : 'unknown' });
    value = FAILED;
  }
  const ttl = value.kind === 'failed' ? REFERENCE_RULES_FAILURE_TTL_MS : REFERENCE_RULES_CACHE_TTL_MS;
  if ((generations.get(tenantKey) ?? 0) === generation) store(tenantKey, withAliases, { value, expiresAt: now + ttl });
  return value;
}
