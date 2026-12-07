import type { ReferenceRuleSet } from '@/lib/rag-eval/contracts.generated';
import { rpcRows, type RpcClient } from '../backend/supabase-rpc';
import { loadRagConfig } from '../config';
import { getRagDeps } from '../deps';
import type { ReferencePatternEntry, ReferenceRuleSetInput } from './rules';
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
  if (!row) return { ok: false, reason: 'unavailable' };
  return { ok: true, item: storedOf(row), changed: row.changed === true };
}

/** Deletes the tenant's rule set; answers the deleted version. */
export async function deleteReferenceRules(input: ReferenceAdminInput): Promise<DeleteReferenceRulesResult> {
  const deleted = await call('rag_reference_rule_set_delete', adminArgs(input), input.signal);
  if (!deleted.ok) return deleted;
  const value = deleted.rows[0];
  const version = typeof value === 'object' && value !== null ? count(Object.values(value)[0]) : count(value);
  return { ok: true, version };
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
