import {
  FingerprintImpactSchema,
  IngestFingerprintPartsSchema,
  type FingerprintImpact,
  type IngestFingerprintParts,
} from '@/lib/rag-eval/contracts.generated';
import { canonicalJson } from '@/lib/rag-eval/trace';
import { rpcRows, type RpcClient } from '../../backend/supabase-rpc';
import { parseLanguageList } from '../../../../../config/rag/validate-language-settings.cjs';
import { getLanguagePack, registryOrder } from '../../lang/registry';
import { getLanguageSettings } from '../../lang/settings';
import { loadIngestConfig, type IngestEnvInput } from '../config';
import { getIngestDeps } from '../deps';
import { expectedFingerprintFor, getSettingsClassification, ingestionKeysOf, rechunkDryRunKeys, switchesOf, type RebuildMechanism } from '../fingerprint';
import { loadProcessingProfiles } from '../profiles/load';
import { queueConfigFromProcessEnv } from '../queue-config';
import { isTenantKey } from '../writer';

export type ImpactDocType = FingerprintImpact['by_mechanism'][number]['doc_type'];

/** Every rebuild mechanism, in the order the answer lists them (D-11). */
export const REBUILD_MECHANISMS: readonly RebuildMechanism[] = ['reparse', 'rechunk', 'relex', 'reembed', 'recaption', 'retranslate', 'reindex_tables', 'reindex_identifiers', 'recluster', 'rescan'];
const DOC_TYPES: readonly ImpactDocType[] = FingerprintImpactSchema.shape.by_mechanism.element.shape.doc_type.options;
const RPC_GROUPS = 'rag_fingerprint_groups';

/** The variables whose saved values the fingerprint records (D-10): the four switches and the language set. */
const FINGERPRINT_VARIABLES = [
  'RAG_LANGUAGE_AWARE_INGEST',
  'RAG_TABLE_HEADER_REPEAT',
  'RAG_TABLE_ROW_SERIALIZATION',
  'RAG_CAPTION_LANGUAGE',
  'RAG_SUPPORTED_LANGUAGES',
  'RAG_PAGE_BOILERPLATE',
] as const;
/** Query-side, but it travels with RAG_SUPPORTED_LANGUAGES when the language set is recomputed. */
const LANGUAGE_COMPANION = 'RAG_PRIMARY_LANGUAGE';

export class FingerprintImpactError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'FingerprintImpactError';
  }
}

/** One row of rag_fingerprint_groups: current ready documents sharing a doc type, stored fingerprint and stored parts. */
export interface FingerprintGroup {
  docType: string;
  fingerprint: string | null;
  parts: unknown;
  documents: number;
}

/** One current, ready document as the rescan count reads it: its doc type and its `metadata.security_rescan` object only. */
export interface RescanStateRow {
  id: string;
  docType: string;
  rescan: unknown;
}

/** One page of rescan states in id order, after `afterId` (null for the first page), limited to one tenant when a key is given. */
export type ReadRescanStates = (input: { tenantKey: string | null; afterId: string | null; limit: number; signal?: AbortSignal }) => Promise<RescanStateRow[]>;

export interface FingerprintReadOptions {
  db?: RpcClient | null;
  /** One tenant's documents; null or absent counts every tenant (deployment-wide settings). */
  tenantKey?: string | null;
  signal?: AbortSignal;
  /** Test seam: the page reader of the rescan count (D-19, R-10); unset, one `documents` select per page on the service-role client. */
  readRescanStates?: ReadRescanStates;
}

function toCount(value: unknown): number {
  const count = typeof value === 'string' ? Number(value) : value;
  return typeof count === 'number' && Number.isInteger(count) && count >= 0 ? count : 0;
}

function asGroup(row: unknown): FingerprintGroup | null {
  if (typeof row !== 'object' || row === null) return null;
  const record = row as Record<string, unknown>;
  return {
    docType: String(record.doc_type ?? 'general'),
    fingerprint: typeof record.ingest_fingerprint === 'string' ? record.ingest_fingerprint : null,
    parts: record.parts ?? null,
    documents: toCount(record.documents),
  };
}

/** Reads the aggregated groups with the service-role client; counts only, no document id. */
export async function loadFingerprintGroups(options: FingerprintReadOptions = {}): Promise<FingerprintGroup[]> {
  const tenantKey = options.tenantKey ?? null;
  if (tenantKey !== null && !isTenantKey(tenantKey)) throw new FingerprintImpactError('invalid_tenant_key');
  const db = options.db === undefined ? (getIngestDeps().db() as RpcClient | null) : options.db;
  if (!db) throw new FingerprintImpactError('admin_client_unavailable');
  let request = db.rpc(RPC_GROUPS, { p_tenant_key: tenantKey });
  if (options.signal) request = request.abortSignal(options.signal);
  const response = await request;
  if (response.error) throw new FingerprintImpactError('rpc_failed');
  return rpcRows(response.data)
    .map(asGroup)
    .filter((group): group is FingerprintGroup => group !== null);
}

const repeatByProfile = (() => {
  let cache: Map<string, boolean> | null = null;
  return (profileId: string): boolean | null => {
    if (!cache) cache = new Map(loadProcessingProfiles().profiles.map((profile) => [profile.id, profile.chunker.repeat_table_header]));
    return cache.get(profileId) ?? null;
  };
})();

/**
 * The parts as they act on the stored output. RAG_TABLE_HEADER_REPEAT only matters through the effective header flag (D-19): `profile` on
 * a profile that already repeats headers produces the same chunks as `always`, so both compare equal. An unknown profile keeps the raw value.
 */
function effectiveView(parts: IngestFingerprintParts): string {
  const raw = parts.switches.table_header_repeat;
  const profileRepeat = repeatByProfile(parts.processing_profile_id);
  const header = raw === 'always' || profileRepeat === true ? 'repeat' : profileRepeat === false ? 'no_repeat' : raw;
  const { assumed_defaults: _assumed, ...rest } = parts;
  return canonicalJson({ ...rest, switches: { ...parts.switches, table_header_repeat: header } });
}

function pick(values: Record<string, string>, names: string[]): Record<string, string> {
  const picked: Record<string, string> = {};
  for (const name of names) if (Object.prototype.hasOwnProperty.call(values, name)) picked[name] = values[name] as string;
  return picked;
}

/** The proposed values grouped by the mechanism of their ingestion-side key; the primary language travels with the language set. */
function proposalsByMechanism(proposed: Record<string, string>): Map<RebuildMechanism, Record<string, string>> {
  const byMechanism = new Map<RebuildMechanism, string[]>();
  for (const { name, mechanism } of ingestionKeysOf(proposed)) {
    const names = byMechanism.get(mechanism) ?? [];
    names.push(name);
    if (name === 'RAG_SUPPORTED_LANGUAGES' && Object.prototype.hasOwnProperty.call(proposed, LANGUAGE_COMPANION)) names.push(LANGUAGE_COMPANION);
    byMechanism.set(mechanism, names);
  }
  const ordered = new Map<RebuildMechanism, Record<string, string>>();
  for (const mechanism of REBUILD_MECHANISMS) {
    const names = byMechanism.get(mechanism);
    if (names) ordered.set(mechanism, pick(proposed, names));
  }
  return ordered;
}

/**
 * LANG-11 (plan 07-52): removing a language is query-side. A proposed language set is compared with the languages the document was
 * processed with kept in it, so a removed language never makes a stored document look out of date (its OCR codes are not recomputed
 * without it); an added language still does.
 */
function keepStoredLanguages(values: Record<string, string>, parts: IngestFingerprintParts): Record<string, string> {
  if (!Object.prototype.hasOwnProperty.call(values, 'RAG_SUPPORTED_LANGUAGES')) return values;
  const proposed = parseLanguageList(values.RAG_SUPPORTED_LANGUAGES);
  if (proposed.length === 0) return values;
  const stored = Object.keys(parts.language_pack_versions).filter((code) => getLanguagePack(code) !== undefined);
  const missing = stored.filter((code) => !proposed.includes(code));
  if (missing.length === 0) return values;
  return { ...values, RAG_SUPPORTED_LANGUAGES: registryOrder([...proposed, ...missing]).join(',') };
}

function toDocType(value: string): ImpactDocType {
  return (DOC_TYPES as readonly string[]).includes(value) ? (value as ImpactDocType) : 'general';
}

export interface ImpactCounts {
  ingestionKeys: string[];
  mechanisms: RebuildMechanism[];
  affected: Map<RebuildMechanism, Map<ImpactDocType, number>>;
  withoutFingerprint: number;
  totalCurrent: number;
  /** Proposed keys whose effect stored parts cannot show (RAG_SECTION_RULES=on, a non-empty RAG_SECTION_OUTLINES): the count comes from the `rag:rechunk` dry run. */
  needsRechunkDryRun: string[];
}

/**
 * D-11: per mechanism and doc type, the current ready documents whose stored parts would change under the proposed values. Each mechanism is
 * evaluated with its own keys only; a change no single mechanism explains goes to the first mechanism of the proposal. Documents without a
 * fingerprint (or with unreadable parts) are counted apart and never as affected or unaffected.
 */
export function countImpact(groups: readonly FingerprintGroup[], proposed: Record<string, string>): ImpactCounts {
  const ingestionKeys = ingestionKeysOf(proposed).map((key) => key.name);
  const proposals = proposalsByMechanism(proposed);
  const mechanisms = [...proposals.keys()];
  const all = mechanisms.length > 0 ? Object.assign({}, ...proposals.values()) as Record<string, string> : {};
  const affected = new Map<RebuildMechanism, Map<ImpactDocType, number>>(
    mechanisms.map((mechanism) => [mechanism, new Map(DOC_TYPES.map((docType) => [docType, 0]))]),
  );
  let withoutFingerprint = 0;
  let totalCurrent = 0;

  for (const group of groups) {
    totalCurrent += group.documents;
    const parsed = group.fingerprint === null ? null : IngestFingerprintPartsSchema.safeParse(group.parts);
    if (!parsed || !parsed.success) {
      withoutFingerprint += group.documents;
      continue;
    }
    if (mechanisms.length === 0) continue;
    const stored = effectiveView(parsed.data);
    const docType = toDocType(group.docType);
    let explained = false;
    for (const [mechanism, values] of proposals) {
      if (effectiveView(expectedFingerprintFor(parsed.data, keepStoredLanguages(values, parsed.data)).parts) === stored) continue;
      const counts = affected.get(mechanism) as Map<ImpactDocType, number>;
      counts.set(docType, (counts.get(docType) ?? 0) + group.documents);
      explained = true;
    }
    if (!explained && effectiveView(expectedFingerprintFor(parsed.data, keepStoredLanguages(all, parsed.data)).parts) !== stored) {
      const counts = affected.get(mechanisms[0] as RebuildMechanism) as Map<ImpactDocType, number>;
      counts.set(docType, (counts.get(docType) ?? 0) + group.documents);
    }
  }
  return { ingestionKeys, mechanisms, affected, withoutFingerprint, totalCurrent, needsRechunkDryRun: rechunkDryRunKeys(proposed) };
}

/** The FingerprintImpact answer (UI-SPEC 8.1): every mechanism of the proposal with every doc type, zero included; aggregates only. */
export function impactFromGroups(groups: readonly FingerprintGroup[], proposed: Record<string, string>): FingerprintImpact {
  const counts = countImpact(groups, proposed);
  const byMechanism: FingerprintImpact['by_mechanism'] = [];
  for (const mechanism of counts.mechanisms) {
    for (const [docType, count] of counts.affected.get(mechanism) ?? []) byMechanism.push({ mechanism, doc_type: docType, affected: count });
  }
  return FingerprintImpactSchema.parse({
    ingestion_keys: counts.ingestionKeys,
    by_mechanism: byMechanism,
    without_fingerprint: counts.withoutFingerprint,
    total_current: counts.totalCurrent,
  });
}

/** The rule-set variable whose effect on stored documents the fingerprint cannot show (SEC-16): its count comes from the rescan records. */
const RULE_SET_VARIABLE = 'RAG_INJECTION_RULE_SET';
/** The rule set whose proposal is counted; going back to `base` removes checks and clears nothing. */
const COUNTED_RULE_SET = 'layer2';
export const RESCAN_STATE_PAGE_SIZE = 500;

interface DocumentStatesSelect {
  from(table: string): {
    select(columns: string): DocumentStatesQuery;
  };
}

interface DocumentStatesQuery extends PromiseLike<{ data: unknown; error: unknown }> {
  eq(column: string, value: unknown): DocumentStatesQuery;
  not(column: string, operator: string, value: unknown): DocumentStatesQuery;
  gt(column: string, value: unknown): DocumentStatesQuery;
  order(column: string, options: { ascending: boolean }): DocumentStatesQuery;
  limit(count: number): DocumentStatesQuery;
  abortSignal(signal: AbortSignal): DocumentStatesQuery;
}

/** The predicate of rag_rescan_candidates (current, ready, tenant key and lineage id present), read page by page in id order. */
function defaultRescanStates(db: RpcClient): ReadRescanStates {
  return async ({ tenantKey, afterId, limit, signal }) => {
    const client = db as unknown as Partial<DocumentStatesSelect>;
    if (typeof client.from !== 'function') throw new FingerprintImpactError('admin_client_unavailable');
    let query = client
      .from('documents')
      .select('id, doc_type, security_rescan:metadata->security_rescan')
      .eq('is_current', true)
      .eq('status', 'ready')
      .not('tenant_key', 'is', null)
      .not('lineage_id', 'is', null);
    if (tenantKey !== null) query = query.eq('tenant_key', tenantKey);
    if (afterId !== null) query = query.gt('id', afterId);
    query = query.order('id', { ascending: true }).limit(limit);
    if (signal) query = query.abortSignal(signal);
    const response = await query;
    if (response.error) throw new FingerprintImpactError('rescan_states_failed');
    return (Array.isArray(response.data) ? response.data : []).flatMap((row): RescanStateRow[] => {
      if (row === null || typeof row !== 'object') return [];
      const record = row as Record<string, unknown>;
      if (typeof record.id !== 'string') return [];
      return [{ id: record.id, docType: String(record.doc_type ?? 'general'), rescan: record.security_rescan ?? null }];
    });
  };
}

/**
 * D-19 as adjusted by R-10: per doc type, the current, ready documents without a clean injection-rules record under the key the proposed
 * rule set gives. Only the doc type and the `injection_rules` entry are kept; a failed read is an error, never a count of zero.
 */
async function countRescanDue(ruleSet: string, options: FingerprintReadOptions): Promise<Map<ImpactDocType, number>> {
  const tenantKey = options.tenantKey ?? null;
  if (tenantKey !== null && !isTenantKey(tenantKey)) throw new FingerprintImpactError('invalid_tenant_key');
  let read = options.readRescanStates;
  if (!read) {
    const db = options.db === undefined ? (getIngestDeps().db() as RpcClient | null) : options.db;
    if (!db) throw new FingerprintImpactError('admin_client_unavailable');
    read = defaultRescanStates(db);
  }
  const { injectionRulesCheckKey, isRecordedClean } = await import('../../security/rescan');
  const key = injectionRulesCheckKey(ruleSet);
  const counts = new Map<ImpactDocType, number>(DOC_TYPES.map((docType) => [docType, 0]));
  let afterId: string | null = null;
  for (;;) {
    let page: RescanStateRow[];
    try {
      page = await read({ tenantKey, afterId, limit: RESCAN_STATE_PAGE_SIZE, ...(options.signal ? { signal: options.signal } : {}) });
    } catch (error) {
      if (error instanceof FingerprintImpactError) throw error;
      throw new FingerprintImpactError('rescan_states_failed');
    }
    for (const row of page) {
      const entry = row.rescan !== null && typeof row.rescan === 'object' && !Array.isArray(row.rescan) ? { injection_rules: (row.rescan as Record<string, unknown>).injection_rules } : null;
      if (isRecordedClean(entry, 'injection_rules', key)) continue;
      const docType = toDocType(row.docType);
      counts.set(docType, (counts.get(docType) ?? 0) + 1);
    }
    if (page.length < RESCAN_STATE_PAGE_SIZE) break;
    const last = page[page.length - 1]?.id ?? null;
    if (last === null || last === afterId) break;
    afterId = last;
  }
  return counts;
}

/** POST /api/rag/admin/ingest-fingerprint/impact: how many stored documents the proposed values would leave on previous settings. */
export async function computeFingerprintImpact(proposed: Record<string, string>, options: FingerprintReadOptions = {}): Promise<FingerprintImpact> {
  const impact = impactFromGroups(await loadFingerprintGroups(options), proposed);
  if (!Object.prototype.hasOwnProperty.call(proposed, RULE_SET_VARIABLE) || String(proposed[RULE_SET_VARIABLE]).trim() !== COUNTED_RULE_SET) return impact;
  const due = await countRescanDue(COUNTED_RULE_SET, options);
  return FingerprintImpactSchema.parse({
    ...impact,
    by_mechanism: impact.by_mechanism.map((row) =>
      row.mechanism === 'rescan' ? { ...row, affected: Math.max(row.affected, due.get(row.doc_type) ?? 0) } : row,
    ),
  });
}

/** A setting the impact route accepts: a classified RAG_* variable of the env manifest (D-09). */
export function isSettingName(name: string): boolean {
  return getSettingsClassification().entries.some((entry) => entry.name === name);
}

/** The saved values of the variables the fingerprint records, as the running app reads them. */
export function savedFingerprintValues(env: IngestEnvInput = process.env as IngestEnvInput): Record<string, string> {
  const switches = switchesOf(loadIngestConfig(env));
  const languages = getLanguageSettings();
  const values: Record<string, string> = {
    RAG_LANGUAGE_AWARE_INGEST: switches.language_aware_ingest,
    RAG_TABLE_HEADER_REPEAT: switches.table_header_repeat,
    RAG_TABLE_ROW_SERIALIZATION: switches.table_row_serialization,
    RAG_CAPTION_LANGUAGE: switches.caption_language,
    RAG_SUPPORTED_LANGUAGES: languages.configured ? languages.languages.join(',') : '',
    RAG_PAGE_BOILERPLATE: loadIngestConfig(env).pageBoilerplate,
  };
  if (languages.configured && languages.primary) values[LANGUAGE_COMPANION] = languages.primary;
  return values;
}

export type RebuildStart = 'ui' | 'cli' | 'needs_async';

/** Fixed commands, built from mechanism names only and never from request input. */
export const MECHANISM_COMMANDS: Readonly<Record<RebuildMechanism, string>> = Object.freeze({
  reparse: 'npm run rag:rebuild -- start --mechanism reparse',
  rechunk: 'npm run rag:rebuild -- start --mechanism rechunk',
  relex: 'npm run rag:relex',
  reembed: 'npm run rag:rebuild -- start --mechanism reembed',
  recaption: 'npm run rag:rebuild -- start --mechanism recaption',
  retranslate: 'npm run rag:translate',
  reindex_tables: 'npm run rag:table-rows',
  reindex_identifiers: 'npm run rag:identifiers',
  recluster: 'npm run rag:dup-clusters',
  rescan: 'npm run rag:rebuild -- rescan',
});

export const BACKFILL_COMMAND = 'npm run rag:fingerprint -- backfill';

/**
 * How each rebuild starts (UI-SPEC finding 5, D-11): rechunk builds a chunking profile through the rebuild route; reparse needs the queue
 * (RAG_INGEST_ASYNC=on); re-embed, relex, recaption (the plan 03.2-33 recaption job, which calls the vision model per picture), retranslate
 * and the security rescan are commands.
 */
export function startOf(mechanism: RebuildMechanism, ingestAsync: boolean): RebuildStart {
  switch (mechanism) {
    case 'rechunk':
      return 'ui';
    case 'reparse':
      return ingestAsync ? 'ui' : 'needs_async';
    default:
      return 'cli';
  }
}

export interface PendingRebuild {
  mechanism: RebuildMechanism;
  affected: number;
  by_doc_type: Record<ImpactDocType, number>;
  start: RebuildStart;
  command: string;
}

export interface FingerprintCoverage {
  pending: PendingRebuild[];
  without_fingerprint: { count: number; command: string };
  total_current: number;
}

/** The saved values the coverage compares against: the variables the fingerprint records and the primary language. */
export function coverageProposal(saved: Record<string, string>): Record<string, string> {
  return pick(saved, [...FINGERPRINT_VARIABLES, LANGUAGE_COMPANION]);
}

/** GET /api/rag/admin/ingest-fingerprint: documents left on previous settings per mechanism, under the saved values. */
export function coverageFromGroups(
  groups: readonly FingerprintGroup[],
  saved: Record<string, string>,
  ingestAsync: boolean,
): FingerprintCoverage {
  const counts = countImpact(groups, coverageProposal(saved));
  const pending = REBUILD_MECHANISMS.map((mechanism): PendingRebuild => {
    const byDocType = Object.fromEntries(DOC_TYPES.map((docType) => [docType, counts.affected.get(mechanism)?.get(docType) ?? 0])) as Record<
      ImpactDocType,
      number
    >;
    return {
      mechanism,
      affected: Object.values(byDocType).reduce((sum, value) => sum + value, 0),
      by_doc_type: byDocType,
      start: startOf(mechanism, ingestAsync),
      command: MECHANISM_COMMANDS[mechanism],
    };
  });
  return {
    pending,
    without_fingerprint: { count: counts.withoutFingerprint, command: BACKFILL_COMMAND },
    total_current: counts.totalCurrent,
  };
}

export async function computeFingerprintCoverage(
  options: FingerprintReadOptions & { saved?: Record<string, string>; ingestAsync?: boolean } = {},
): Promise<FingerprintCoverage> {
  const groups = await loadFingerprintGroups(options);
  const ingestAsync = options.ingestAsync ?? queueConfigFromProcessEnv().ingestAsync;
  return coverageFromGroups(groups, options.saved ?? savedFingerprintValues(), ingestAsync);
}
