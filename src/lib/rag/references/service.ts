import type { ReferenceAlias, ReferenceRuleSet } from '@/lib/rag-eval/contracts.generated';
import { rpcRows, type RpcClient } from '../backend/supabase-rpc';
import { loadRagConfig } from '../config';
import { getRagDeps } from '../deps';
import { invalidateReferenceRules } from './load';
import { matchReferences, matchUnitPatterns } from './match';
import { normalizeDocumentKey, renderReferenceKey, type ReferencePatternEntry, type ReferenceRuleSetInput } from './rules';
import { checkReferenceRuleSet, type ReferenceRuleFinding } from './validate';

/**
 * Admin service for a tenant's reference rule set and aliases (CAP-06, D-26, D-30). The tenant key and the actor come from the route's
 * admission; the 1037 functions check the actor again. Every rule set passes checkReferenceRuleSet (static rules and the probe in the
 * worker) before the write. Only fixed failure words leave this module, never a database message, a pattern, an alias or a document
 * key; logs carry rpc names and codes only.
 */

export const REFERENCE_LIMIT_NAMES = ['reference_patterns', 'unit_patterns', 'aliases', 'rules'] as const;
export type ReferenceLimitName = (typeof REFERENCE_LIMIT_NAMES)[number];

export type ReferenceFailureDetails = Array<{ path: string; message: string }>;

export type ReferenceFailure =
  | { ok: false; reason: 'not_admin' | 'not_found' | 'unknown_attribute' | 'unavailable' }
  | { ok: false; reason: 'limit_reached'; limit: ReferenceLimitName | null }
  | { ok: false; reason: 'invalid_argument'; details: ReferenceFailureDetails }
  | { ok: false; reason: 'invalid_reference_rules'; findings: ReferenceRuleFinding[] };

export interface ReferenceAdminInput {
  /** The user the route guard verified; never a request field. */
  actorUserId: string;
  /** The workspace the guard admitted the actor for. */
  tenantKey: string;
  signal: AbortSignal;
}

export interface StoredReferenceRules {
  rules: ReferenceRuleSetInput;
  version: number;
  rulesDigest: string;
  /** Present on reads: the digest and count of the tenant's aliases. */
  aliasesDigest?: string;
  aliasCount?: number;
  createdAt: string;
  updatedAt: string;
}

export type GetReferenceRulesResult = { ok: true; item: StoredReferenceRules | null } | ReferenceFailure;
export type SaveReferenceRulesResult = { ok: true; item: StoredReferenceRules; changed: boolean } | ReferenceFailure;
export type DeleteReferenceRulesResult = { ok: true; version: number } | ReferenceFailure;

const LOG = '[RAG References]';
const SQL_WORDS = new Set(['not_admin', 'not_found', 'unknown_attribute']);

type Row = Record<string, unknown>;
type Call = { ok: true; rows: Row[] } | ReferenceFailure;

/** RAG_REFERENCE_KEYS as the effective configuration has it: true only under RAG_PIPELINE=v2 (plan 09-02). */
export function referenceKeysEnabled(): boolean {
  return loadRagConfig(getRagDeps().ragEnv()).v2.referenceKeys === true;
}

function failureOf(message: string | undefined, code: string | undefined, detail: string | undefined, pathPrefix: string): ReferenceFailure {
  const word = /^[a-z_]+/.exec(message ?? '')?.[0];
  if (word === 'limit_reached') {
    const limit = (REFERENCE_LIMIT_NAMES as readonly string[]).includes(detail ?? '') ? (detail as ReferenceLimitName) : null;
    return { ok: false, reason: 'limit_reached', limit };
  }
  if (word !== undefined && SQL_WORDS.has(word)) return { ok: false, reason: word as 'not_admin' | 'not_found' | 'unknown_attribute' };
  if (code === '22023') {
    const field = typeof detail === 'string' && /^[a-z_]{1,40}$/.test(detail) ? detail : '';
    return { ok: false, reason: 'invalid_argument', details: [{ path: `${pathPrefix}${field}`.replace(/\.$/, ''), message: 'invalid' }] };
  }
  return { ok: false, reason: 'unavailable' };
}

function serviceClient(): RpcClient | null {
  return (getRagDeps().adminClient() as unknown as RpcClient | null) ?? null;
}

async function call(rpc: string, args: Record<string, unknown>, signal: AbortSignal, pathPrefix = ''): Promise<Call> {
  const db = serviceClient();
  if (!db) return { ok: false, reason: 'unavailable' };
  try {
    signal.throwIfAborted();
    const response = await db.rpc(rpc, args).abortSignal(signal);
    signal.throwIfAborted();
    if (response.error) {
      const error = response.error as { message?: string; code?: string; details?: string };
      const failure = failureOf(error.message, error.code, error.details, pathPrefix);
      if (failure.reason === 'unavailable') console.error(`${LOG} call failed`, { rpc, code: error.code ?? null });
      return failure;
    }
    return { ok: true, rows: rpcRows(response.data) as Row[] };
  } catch (error) {
    if (signal.aborted) throw error;
    console.error(`${LOG} call failed`, { rpc, error: error instanceof Error ? error.name : 'unknown' });
    return { ok: false, reason: 'unavailable' };
  }
}

function afterWrite(tenantKey: string): void {
  invalidateReferenceRules(tenantKey);
}

function adminArgs(input: ReferenceAdminInput): Record<string, unknown> {
  return { p_actor: input.actorUserId, p_tenant_key: input.tenantKey };
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function count(value: unknown): number {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

function patternEntries(value: unknown): ReferencePatternEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is Row => typeof entry === 'object' && entry !== null)
    .map((entry) => ({ name: text(entry.name), pattern: text(entry.pattern), flags: entry.flags === 'iu' ? 'iu' : 'u' }));
}

/** The stored rules object of 1037 as the service type, field by field. */
export function storedRulesOf(value: unknown): ReferenceRuleSetInput {
  const rules = (typeof value === 'object' && value !== null ? value : {}) as Row;
  return {
    key_template: text(rules.key_template),
    document_key_attribute: text(rules.document_key_attribute),
    reference_patterns: patternEntries(rules.reference_patterns),
    unit_patterns: patternEntries(rules.unit_patterns),
  };
}

/** The contract rule set (09-03 ReferenceRuleSet) as the stored rules object (09-06, 09-08 ReferenceRuleSetInput). */
export function ruleSetInputOf(ruleSet: ReferenceRuleSet): ReferenceRuleSetInput {
  const entry = (item: ReferenceRuleSet['reference_patterns'][number]): ReferencePatternEntry => ({
    name: item.name,
    pattern: item.pattern,
    flags: item.flags ?? 'u',
  });
  return {
    key_template: ruleSet.key_template,
    document_key_attribute: ruleSet.document_key_attribute,
    reference_patterns: ruleSet.reference_patterns.map(entry),
    unit_patterns: ruleSet.unit_patterns.map(entry),
  };
}

function storedOf(row: Row): StoredReferenceRules {
  return {
    rules: storedRulesOf(row.rules),
    version: count(row.version),
    rulesDigest: text(row.rules_digest),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

/** The tenant's one rule set with its digests and alias count, or null. */
export async function getReferenceRules(input: ReferenceAdminInput): Promise<GetReferenceRulesResult> {
  const listed = await call('rag_reference_rule_sets_list', adminArgs(input), input.signal);
  if (!listed.ok) return listed;
  const row = listed.rows[0];
  if (!row) return { ok: true, item: null };
  const item = storedOf(row);
  const digests = await call('rag_reference_rules_for', { p_tenant_key: input.tenantKey, p_with_aliases: false }, input.signal);
  if (!digests.ok) return digests;
  const extra = digests.rows[0];
  item.aliasesDigest = text(extra?.aliases_digest);
  item.aliasCount = count(extra?.alias_count);
  return { ok: true, item };
}

/** Probes the rule set (static rules, then the worker probe), then writes it; equal rules answer changed = false. */
export async function saveReferenceRules(input: ReferenceAdminInput, ruleSet: ReferenceRuleSet): Promise<SaveReferenceRulesResult> {
  const rules = ruleSetInputOf(ruleSet);
  const checked = await checkReferenceRuleSet(rules, { signal: input.signal });
  if (!checked.ok) {
    return {
      ok: false,
      reason: 'invalid_reference_rules',
      findings: checked.findings.map((finding) => ({ path: finding.path ? `rule_set.${finding.path}` : 'rule_set', code: finding.code })),
    };
  }
  const written = await call('rag_reference_rule_set_upsert', { ...adminArgs(input), p_rules: rules }, input.signal, 'rule_set.');
  if (!written.ok) return written;
  const row = written.rows[0];
  afterWrite(input.tenantKey);
  if (!row) return { ok: false, reason: 'unavailable' };
  return { ok: true, item: storedOf(row), changed: row.changed === true };
}

/** Deletes the tenant's rule set; answers the deleted version. */
export async function deleteReferenceRules(input: ReferenceAdminInput): Promise<DeleteReferenceRulesResult> {
  const deleted = await call('rag_reference_rule_set_delete', adminArgs(input), input.signal);
  if (!deleted.ok) return deleted;
  afterWrite(input.tenantKey);
  const value = deleted.rows[0];
  const version = typeof value === 'object' && value !== null ? count(Object.values(value)[0]) : count(value);
  return { ok: true, version };
}

// --- Aliases ------------------------------------------------------------------------------------------------------------------------

export const REFERENCE_ALIAS_BATCH = 1_000;

export interface ReferenceAliasItem {
  alias: string;
  documentKey: string;
}

export interface ReferenceAliasCursor {
  afterAlias: string;
  afterDocumentKey: string;
}

export interface ReferenceAliasImportCounts {
  received: number;
  inserted: number;
  existing: number;
  ambiguous: number;
  storedBefore: number;
  storedAfter: number;
}

export type ListReferenceAliasesResult = { ok: true; items: ReferenceAliasItem[]; next: ReferenceAliasCursor | null } | ReferenceFailure;
export type ImportReferenceAliasesResult = { ok: true; counts: ReferenceAliasImportCounts } | ReferenceFailure;
export type DeleteReferenceAliasResult = { ok: true; deleted: number } | ReferenceFailure;

/** One keyset page of the tenant's aliases, ordered by alias then document key. */
export async function listReferenceAliases(
  input: ReferenceAdminInput,
  page: { after?: ReferenceAliasCursor | null; limit: number },
): Promise<ListReferenceAliasesResult> {
  const listed = await call(
    'rag_reference_aliases_list',
    { ...adminArgs(input), p_after_alias: page.after?.afterAlias ?? null, p_after_doc_key: page.after?.afterDocumentKey ?? null, p_limit: page.limit },
    input.signal,
  );
  if (!listed.ok) return listed;
  const items = listed.rows.map((row) => ({ alias: text(row.alias), documentKey: text(row.doc_key) }));
  const last = items[items.length - 1];
  const next = items.length >= page.limit && last ? { afterAlias: last.alias, afterDocumentKey: last.documentKey } : null;
  return { ok: true, items, next };
}

/**
 * Normalizes every row with normalizeDocumentKey, then writes in batches of at most 1,000 rows and sums the counts. A row that
 * normalizes to nothing refuses the whole import with its path; a refused batch stops the import (later batches are not sent).
 */
export async function importReferenceAliases(
  input: ReferenceAdminInput,
  rows: readonly ReferenceAlias[],
  options: { dryRun?: boolean } = {},
): Promise<ImportReferenceAliasesResult> {
  const details: ReferenceFailureDetails = [];
  const seen = new Set<string>();
  const normalized: Array<{ alias: string; doc_key: string }> = [];
  rows.forEach((row, index) => {
    const alias = normalizeDocumentKey(row.alias);
    const docKey = normalizeDocumentKey(row.document_key);
    if (alias === null) details.push({ path: `aliases.${index}.alias`, message: 'invalid' });
    if (docKey === null) details.push({ path: `aliases.${index}.document_key`, message: 'invalid' });
    if (alias === null || docKey === null) return;
    const identity = `${alias}\u0000${docKey}`;
    if (seen.has(identity)) return;
    seen.add(identity);
    normalized.push({ alias, doc_key: docKey });
  });
  if (details.length > 0) return { ok: false, reason: 'invalid_argument', details };
  const dryRun = options.dryRun === true;
  const counts: ReferenceAliasImportCounts = { received: 0, inserted: 0, existing: 0, ambiguous: 0, storedBefore: 0, storedAfter: 0 };
  try {
    for (let start = 0, first = true; start < normalized.length; start += REFERENCE_ALIAS_BATCH, first = false) {
      const batch = normalized.slice(start, start + REFERENCE_ALIAS_BATCH);
      const written = await call('rag_reference_alias_upsert', { ...adminArgs(input), p_rows: batch, p_dry_run: dryRun }, input.signal, 'aliases.');
      if (!written.ok) return written;
      const row = written.rows[0] ?? {};
      counts.received += count(row.received);
      counts.inserted += count(row.inserted);
      counts.existing += count(row.existing);
      counts.ambiguous += count(row.ambiguous);
      if (first) counts.storedBefore = count(row.stored_before);
    }
  } finally {
    if (!dryRun) afterWrite(input.tenantKey);
  }
  counts.storedAfter = counts.storedBefore + counts.inserted;
  return { ok: true, counts };
}

/** Deletes one alias pair, or every pair of an alias when no document key is given. */
export async function deleteReferenceAlias(input: ReferenceAdminInput, alias: string, documentKey?: string | null): Promise<DeleteReferenceAliasResult> {
  const aliasNorm = normalizeDocumentKey(alias);
  const docKey = documentKey === undefined || documentKey === null ? null : normalizeDocumentKey(documentKey);
  const details: ReferenceFailureDetails = [];
  if (aliasNorm === null) details.push({ path: 'alias', message: 'invalid' });
  if (documentKey !== undefined && documentKey !== null && docKey === null) details.push({ path: 'document_key', message: 'invalid' });
  if (details.length > 0 || aliasNorm === null) return { ok: false, reason: 'invalid_argument', details };
  const deleted = await call('rag_reference_alias_delete', { ...adminArgs(input), p_alias: aliasNorm, p_doc_key: docKey }, input.signal);
  if (!deleted.ok) return deleted;
  afterWrite(input.tenantKey);
  const value = deleted.rows[0];
  return { ok: true, deleted: typeof value === 'object' && value !== null ? count(Object.values(value)[0]) : count(value) };
}

// --- Tenant-data delete -------------------------------------------------------------------------------------------------------------

const TENANT_KEY = /^(s:default|[uo]:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const TENANT_DELETE_RPC = 'rag_reference_tenant_data_delete';

export type TenantReferenceDataDeleteResult =
  | { ok: true; deleted: Record<string, number> }
  | { ok: false; reason: 'invalid_tenant_key' | 'unavailable' };

/**
 * D-26, decision 5: removes a deleted organization's reference rule set and aliases (1037, service role only). Reads no switch; a
 * project without 1037 (42883, PGRST202) has nothing to delete. The tenant's cached rule set is dropped in every case.
 */
export async function deleteTenantReferenceData(
  tenantKey: string,
  options: { signal?: AbortSignal; client?: RpcClient | null } = {},
): Promise<TenantReferenceDataDeleteResult> {
  if (typeof tenantKey !== 'string' || !TENANT_KEY.test(tenantKey)) return { ok: false, reason: 'invalid_tenant_key' };
  const { signal } = options;
  try {
    const db = options.client ?? serviceClient();
    if (!db) return { ok: false, reason: 'unavailable' };
    signal?.throwIfAborted();
    let request = db.rpc(TENANT_DELETE_RPC, { p_tenant_key: tenantKey });
    if (signal) request = request.abortSignal(signal);
    const response = await request;
    if (response.error) {
      const code = (response.error as { code?: string }).code ?? null;
      if (code === '42883' || code === 'PGRST202') return { ok: true, deleted: {} };
      console.error('[RAG Tenant] reference data delete failed', { rpc: TENANT_DELETE_RPC, code });
      return { ok: false, reason: 'unavailable' };
    }
    const deleted: Record<string, number> = {};
    for (const row of rpcRows(response.data) as Row[]) {
      if (typeof row.relation === 'string') deleted[row.relation] = count(row.deleted);
    }
    return { ok: true, deleted };
  } catch (error) {
    if (signal?.aborted) throw error;
    console.error('[RAG Tenant] reference data delete failed', { rpc: TENANT_DELETE_RPC, error: error instanceof Error ? error.name : 'unknown' });
    return { ok: false, reason: 'unavailable' };
  } finally {
    invalidateReferenceRules(tenantKey);
  }
}

// --- Test -------------------------------------------------------------------------------------------------------------------------

export const REFERENCE_TEST_MAX_ENTRIES = 500;

export interface ReferenceTestReference {
  start: number;
  end: number;
  doc: string | null;
  unitPath: string[];
  key: string | null;
  patternIndex: number;
}

export interface ReferenceTestUnit {
  line: number;
  level: string;
  marker: string | null;
}

export interface ReferenceTestResult {
  references: ReferenceTestReference[];
  units: ReferenceTestUnit[];
  truncated: boolean;
  draft: boolean;
}

export type TestReferenceRulesResult = { ok: true; result: ReferenceTestResult } | ReferenceFailure;

function patternIndexOf(id: string): number {
  const index = Number(id.slice(id.indexOf(':') + 1));
  return Number.isInteger(index) ? index : -1;
}

/**
 * Matches a sample with a draft rule set (probed like a saved one) or the stored one, in the worker on the ingest lane. Nothing is
 * stored or logged; the answer carries offsets, normalized names, levels and markers, at most 500 entries per list.
 */
export async function testReferenceRules(
  input: ReferenceAdminInput,
  sample: string,
  draft?: ReferenceRuleSet | null,
): Promise<TestReferenceRulesResult> {
  let rules: ReferenceRuleSetInput;
  if (draft) {
    rules = ruleSetInputOf(draft);
    const checked = await checkReferenceRuleSet(rules, { signal: input.signal });
    if (!checked.ok) {
      return {
        ok: false,
        reason: 'invalid_reference_rules',
        findings: checked.findings.map((finding) => ({ path: finding.path ? `rule_set.${finding.path}` : 'rule_set', code: finding.code })),
      };
    }
  } else {
    const stored = await call('rag_reference_rule_sets_list', adminArgs(input), input.signal);
    if (!stored.ok) return stored;
    if (!stored.rows[0]) return { ok: false, reason: 'not_found' };
    rules = storedRulesOf(stored.rows[0].rules);
  }

  const references = await matchReferences(rules, [sample], { lane: 'ingest', signal: input.signal });
  const lines = sample.split(/\r?\n/);
  const units = await matchUnitPatterns(rules, lines, { lane: 'ingest', signal: input.signal });
  if (references.kind !== 'ok' || units.kind !== 'ok') {
    console.warn(`${LOG} reference test did not finish`, { references: references.kind, units: units.kind });
    return { ok: false, reason: 'unavailable' };
  }
  const truncated = references.references.length > REFERENCE_TEST_MAX_ENTRIES || units.units.length > REFERENCE_TEST_MAX_ENTRIES;
  return {
    ok: true,
    result: {
      references: references.references.slice(0, REFERENCE_TEST_MAX_ENTRIES).map((reference) => ({
        start: reference.start,
        end: reference.end,
        doc: reference.docName,
        unitPath: reference.unitPath,
        key: reference.docName === null ? null : renderReferenceKey(rules.key_template, reference.docName, reference.unitPath),
        patternIndex: patternIndexOf(reference.patternId),
      })),
      units: units.units.slice(0, REFERENCE_TEST_MAX_ENTRIES).map((unit) => ({ line: unit.inputIndex, level: unit.level, marker: unit.marker })),
      truncated,
      draft: Boolean(draft),
    },
  };
}

/** Fixed answers for the failure words (the statuses of tenantDataFailure); a pattern or a database message is never echoed. */
export function referenceFailureAnswer(failure: ReferenceFailure): { status: number; body: Record<string, unknown> } {
  switch (failure.reason) {
    case 'not_admin':
      return { status: 403, body: { success: false, error: 'Forbidden' } };
    case 'not_found':
      return { status: 404, body: { success: false, error: 'not_found' } };
    case 'limit_reached':
      return { status: 409, body: { success: false, error: 'limit_reached', limit: failure.limit } };
    case 'invalid_argument':
      return { status: 400, body: { success: false, error: 'Invalid request', details: failure.details } };
    case 'invalid_reference_rules':
      return {
        status: 400,
        body: { success: false, error: 'invalid_reference_rules', details: failure.findings.map((finding) => ({ path: finding.path, message: finding.code })) },
      };
    case 'unknown_attribute':
      return { status: 409, body: { success: false, error: 'unknown_attribute' } };
    default:
      return { status: 503, body: { success: false, error: 'Reference administration is unavailable' } };
  }
}
