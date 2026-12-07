import { createHash } from 'node:crypto';
import type { RpcClient } from '../backend/supabase-rpc';
import { getRagDeps } from '../deps';
import { runStage, type StageSpec } from '../pipeline';
import { getTerminologyAliasMap, type TerminologyAliasMap } from '../terminology/aliases';
import type { ScopeAccessFilter } from '../tenant/access-filter';
import type { TenantScope } from '../tenant/scope';
import type { TraceCollector } from '../trace/collector';
import { loadReferenceRules, type LoadedReferenceRules, type LoadReferenceRulesOptions } from './load';
import { lookupReferences, type ReferenceLookupArgs, type ReferenceLookupFilters, type ReferenceLookupInput, type ReferenceLookupRow } from './lookup';
import { matchReferences, type ReferenceMatchOptions, type ReferenceMatchVerdict } from './match';
import { referenceKeysParams } from './params';
import type { ReferenceRuleSetInput } from './rules';

/**
 * CAP-08 (D-27, D-28, D-40, D-48): the reference_resolve stage. Tenant patterns are matched in the worker's query lane; one lookup asks
 * which chunks hold the named units under the caller's tenant, access groups and filters. "Resolved" is decided only from the rows that
 * lookup returned. The record carries counts and fixed codes only, never a spelling, name, key, marker or question text.
 */

export const REFERENCE_RULES_NONE = 'reference_rules_none';
export const REFERENCE_RESOLVE_TIMEOUT = 'reference_resolve_timeout';
export const REFERENCE_STATE_DIGEST_PREFIX = 'reference:sha256:';

/** The most document names sent for one reference (the 1040 argument limit). */
const MAX_NAMES_PER_REFERENCE = 8;
/** The matcher's own deadline stays inside the stage deadline, so a slow pattern is recorded as a worker timeout first. */
const DEADLINE_MARGIN_MS = 100;
const MIN_MATCH_DEADLINE_MS = 100;

export interface ReferenceResolveCounts {
  matched: number;
  resolved: number;
  unresolved: number;
  ambiguous: number;
  doc_only: number;
  doc_missing: number;
  capped: number;
  rows: number;
  timeouts: number;
}

/** The lookup as sent, so plan 09-15 can repeat it once with the identifier document filter. */
export interface ReferenceLookupRequest extends ReferenceLookupFilters {
  refs: ReferenceLookupInput[];
  limit: number;
}

export interface ReferenceResolveOutcome {
  /** `none`: no rule set or no reference pattern; `matched`: the matcher answered; `timeout`: the worker timed out. */
  kind: 'none' | 'matched' | 'timeout';
  rows: ReferenceLookupRow[];
  /** Null when no reference was looked up. */
  lookup: ReferenceLookupRequest | null;
  /** Per sent reference (by ref_index): whether the lookup returned at least one row for it. */
  resolvedRefs: boolean[];
  counts: ReferenceResolveCounts;
  /** reference:sha256:<64 hex> over the sorted unique (doc_key, unit_path) pairs of the rows; null without a row. */
  stateDigest: string | null;
}

export interface ReferenceResolveDeps {
  loadRules: (scope: TenantScope, options: LoadReferenceRulesOptions) => Promise<LoadedReferenceRules>;
  aliasMap: (scope: TenantScope, options: { signal?: AbortSignal }) => Promise<TerminologyAliasMap>;
  match: (rules: ReferenceRuleSetInput, inputs: readonly string[], options: ReferenceMatchOptions) => Promise<ReferenceMatchVerdict>;
  lookup: (args: ReferenceLookupArgs) => Promise<ReferenceLookupRow[]>;
  client: () => RpcClient | null;
}

const DEFAULT_DEPS: ReferenceResolveDeps = {
  loadRules: (scope, options) => loadReferenceRules(scope, options),
  aliasMap: (scope, options) => getTerminologyAliasMap(scope, options),
  match: (rules, inputs, options) => matchReferences(rules, inputs, options),
  lookup: (args) => lookupReferences(args),
  client: () => getRagDeps().adminClient() as unknown as RpcClient | null,
};

export interface ReferenceResolveArgs extends ReferenceLookupFilters {
  standalone: string;
  original: string;
  scope: TenantScope;
  access: ScopeAccessFilter;
  spec: StageSpec;
  signal: AbortSignal;
  collector: TraceCollector;
  deps?: Partial<ReferenceResolveDeps>;
}

function zeroCounts(): ReferenceResolveCounts {
  return { matched: 0, resolved: 0, unresolved: 0, ambiguous: 0, doc_only: 0, doc_missing: 0, capped: 0, rows: 0, timeouts: 0 };
}

/** Pitfall 12, G9-C-1: one digest for one set of returned keys, whatever spelling or alias named them; null for no row. */
export function referenceStateDigest(rows: readonly Pick<ReferenceLookupRow, 'doc_key' | 'unit_path'>[]): string | null {
  if (rows.length === 0) return null;
  const pairs = new Map<string, [string, string[]]>();
  for (const row of rows) {
    const pair: [string, string[]] = [row.doc_key, [...row.unit_path]];
    pairs.set(JSON.stringify(pair), pair);
  }
  const sorted = [...pairs.keys()].sort().map((key) => pairs.get(key)!);
  return `${REFERENCE_STATE_DIGEST_PREFIX}${createHash('sha256').update(JSON.stringify(sorted), 'utf8').digest('hex')}`;
}

function hasReferencePatterns(rules: ReferenceRuleSetInput): boolean {
  const list = (rules as { reference_patterns?: unknown } | null)?.reference_patterns;
  return Array.isArray(list) && list.length > 0;
}

function emptyOutcome(kind: ReferenceResolveOutcome['kind'], counts: ReferenceResolveCounts = zeroCounts()): ReferenceResolveOutcome {
  return { kind, rows: [], lookup: null, resolvedRefs: [], counts, stateDigest: null };
}

function stageCounts(value: ReferenceResolveOutcome): Record<string, number> {
  return { ...value.counts };
}

function stageDetail(value: ReferenceResolveOutcome): string | undefined {
  if (value.kind === 'none') return REFERENCE_RULES_NONE;
  if (value.kind === 'timeout') return REFERENCE_RESOLVE_TIMEOUT;
  return undefined;
}

function matchDeadline(spec: StageSpec, configured: number): number {
  const stageBound = Number.isFinite(spec.timeoutMs) ? spec.timeoutMs - DEADLINE_MARGIN_MS : configured;
  return Math.max(MIN_MATCH_DEADLINE_MS, Math.min(configured, stageBound));
}

async function resolveBody(args: ReferenceResolveArgs, deps: ReferenceResolveDeps, signal: AbortSignal): Promise<ReferenceResolveOutcome> {
  const loaded = await deps.loadRules(args.scope, { withAliases: true, signal });
  signal.throwIfAborted();
  if (loaded.kind === 'none') return emptyOutcome('none');
  if (loaded.kind === 'failed') throw new Error('[RAG References] reference rules unavailable');
  if (!hasReferencePatterns(loaded.rules)) return emptyOutcome('none');

  const params = referenceKeysParams();
  const inputs = args.standalone === args.original ? [args.standalone] : [args.standalone, args.original];
  const verdict = await deps.match(loaded.rules, inputs, {
    lane: 'query',
    signal,
    deadlineMs: matchDeadline(args.spec, params.resolveDeadlineMs),
  });
  signal.throwIfAborted();
  if (verdict.kind === 'timeout') return emptyOutcome('timeout', { ...zeroCounts(), timeouts: 1 });
  if (verdict.kind === 'error') throw new Error('[RAG References] reference matching failed');

  const counts = zeroCounts();
  counts.doc_only = verdict.dropped;
  const withName = verdict.references.filter((ref) => ref.docName !== null);
  const missing = new Set(verdict.references.filter((ref) => ref.docName === null).map((ref) => ref.unitPath.join('\u0000')));
  counts.doc_missing = missing.size;

  let aliasMap: TerminologyAliasMap | null = null;
  if (withName.length > 0) aliasMap = await deps.aliasMap(args.scope, { signal });
  signal.throwIfAborted();

  const refs: ReferenceLookupInput[] = [];
  const seen = new Set<string>();
  for (const ref of withName) {
    const docName = ref.docName as string;
    const canonicals = aliasMap?.map.get(docName) ?? [];
    const names = [docName, ...canonicals.filter((name) => name !== docName)].slice(0, MAX_NAMES_PER_REFERENCE);
    const identity = `${[...names].sort().join('\u0000')}\u0001${ref.unitPath.join('\u0000')}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    refs.push({ names, unit_path: [...ref.unitPath] });
  }
  const sent = refs.slice(0, params.maxReferencesPerQuestion);
  counts.capped = refs.length - sent.length;
  counts.matched = sent.length;
  if (sent.length === 0) return emptyOutcome('matched', counts);

  const client = deps.client();
  if (!client) throw new Error('[RAG References] no database client');
  const lookup: ReferenceLookupRequest = {
    refs: sent,
    limit: params.lookupRowsPerReference,
    ...(args.versionScope !== undefined && args.versionScope !== 'current' ? { versionScope: args.versionScope } : {}),
    ...(args.effectiveOn ? { effectiveOn: args.effectiveOn } : {}),
    ...(args.documentIds && args.documentIds.length > 0 ? { documentIds: [...args.documentIds] } : {}),
    ...(args.chunkingOverride && Object.keys(args.chunkingOverride).length > 0 ? { chunkingOverride: { ...args.chunkingOverride } } : {}),
  };
  const rows = await deps.lookup({ client, scope: args.scope, access: args.access, signal, ...lookup });
  signal.throwIfAborted();

  const resolvedRefs = sent.map((_, index) => rows.some((row) => row.ref_index === index));
  counts.resolved = resolvedRefs.filter(Boolean).length;
  counts.unresolved = sent.length - counts.resolved;
  counts.rows = rows.length;
  // Information only: an unresolved reference one of whose names is an imported alias of two or more document keys.
  const aliases = loaded.aliases;
  counts.ambiguous = aliases
    ? sent.filter((ref, index) => !resolvedRefs[index] && ref.names.some((name) => (aliases.get(name)?.length ?? 0) >= 2)).length
    : 0;
  return { kind: 'matched', rows, lookup, resolvedRefs, counts, stateDigest: referenceStateDigest(rows) };
}

/**
 * D-40: a worker timeout ends degraded with detail reference_resolve_timeout; the stage deadline or a thrown error (failed rule-set load,
 * matcher error, failed lookup) ends skipped. Returns null when the stage was skipped; the caller then reports reference:skipped.
 */
export async function runReferenceResolveStage(args: ReferenceResolveArgs): Promise<ReferenceResolveOutcome | null> {
  const deps: ReferenceResolveDeps = { ...DEFAULT_DEPS, ...(args.deps ?? {}) };
  const outcome = await runStage(args.spec, args.signal, (stageSignal) => resolveBody(args, deps, stageSignal), args.collector, {
    counts: stageCounts,
    detail: stageDetail,
    status: (value) => (value.kind === 'timeout' ? 'degraded' : 'ok'),
    candidatesOut: (value) => value.rows.length,
  });
  return outcome.skipped ? null : outcome.value;
}
