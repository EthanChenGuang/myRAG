import { createHash } from 'node:crypto';
import type { RpcClient } from '../backend/supabase-rpc';
import type { TerminologyAliasMap } from '../terminology/aliases';
import { assertTenantScope, scopeKey, type TenantScope } from '../tenant/scope';
import { canonicalJson } from '../v2/config-hash';
import { documentReferenceStamp, REFERENCE_BUILDER_VERSION, tenantReferenceStamp, type LoadedReferenceRuleSet } from './build';
import type { LoadedReferenceRules } from './load';

/**
 * CAP-07 (D-26, D-30): the report and the batched rebuild behind `rag:reference-keys -- rebuild`. One tenant per run, bound to the
 * verified scope; documents are listed by keyset from the key-state read of plan 09-07 and rebuilt through the write-stage indexer of
 * plan 09-12 from their stored section paths and text. Nothing here parses, embeds or writes a chunk or document row. Output carries
 * counts, document ids and fixed words only.
 */

export const DEFAULT_REFERENCE_REBUILD_BATCH_SIZE = 50;
export const MAX_REFERENCE_REBUILD_BATCH_SIZE = 500;
/** Documents per key-state listing page (the SQL cap). */
export const REFERENCE_REBUILD_LISTING_PAGE = 1_000;
/** The stamp of a document whose keys were cleared because its tenant has no usable rule set; only this command writes it. */
export const NO_RULES_STAMP = createHash('sha256')
  .update(canonicalJson({ label: 'reference-keys-no-rules', builder: REFERENCE_BUILDER_VERSION }), 'utf8')
  .digest('hex');

const LISTING_RPC = 'rag_reference_key_state_for';
const LOG = '[RAG Reference Keys]';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A failed read; carries a code and the RPC error code only, never a database message. */
export class ReferenceRebuildError extends Error {
  readonly code: string;
  readonly rpcCode: string | null;

  constructor(code: string, rpcCode: string | null = null) {
    super(`${LOG} ${code}${rpcCode ? ` (${rpcCode})` : ''}`);
    this.name = 'ReferenceRebuildError';
    this.code = code;
    this.rpcCode = rpcCode;
  }
}

export interface ReferenceRebuildIo {
  out(line: string): void;
  err(line: string): void;
}

export interface ReferenceRebuildDeps {
  loadRules?: (scope: TenantScope, options: { signal: AbortSignal; client: RpcClient }) => Promise<LoadedReferenceRules>;
  loadTerminology?: (scope: TenantScope, options: { signal: AbortSignal; client: RpcClient }) => Promise<TerminologyAliasMap>;
  readDocumentKeys?: (db: RpcClient, tenantKey: string, documentIds: readonly string[], attributeName: string, signal: AbortSignal) => Promise<Map<string, string | null>>;
  /** The per-document indexer; defaults to indexDocumentForLookup. */
  indexDocument?: typeof import('../ingest/write-indexers').indexDocumentForLookup;
}

export interface PlanReferenceRebuildInput {
  db: RpcClient;
  /** A verified scope (backfillScope); every read is bound to its tenant key. */
  scope: TenantScope;
  all?: boolean;
  resumeAfter?: string | null;
  signal?: AbortSignal;
  deps?: ReferenceRebuildDeps;
}

export interface ReferenceRebuildPlan {
  tenantKey: string;
  ruleSet: boolean;
  all: boolean;
  resumeAfter: string | null;
  documents: number;
  current: number;
  superseded: number;
  stale: number;
  upToDate: number;
  withoutDocumentKey: number;
  /** The ids the run writes, in listing order: the stale ones, or with --all every listed one (with a rule set) or every one with a state row (without). */
  targets: string[];
  /** Upper bound of worker time for the targets: targets x 2 x build deadline, 0 without a rule set. */
  workerBoundSeconds: number;
  buildDeadlineMs: number;
  /** Carried to the run so the indexer writes the same stamps the plan compared with. */
  rules: LoadedReferenceRuleSet | null;
  terminology: TerminologyAliasMap | null;
  documentKeys: Map<string, string | null>;
}

interface ListedState {
  documentId: string;
  isCurrent: boolean;
  stamp: string | null;
}

function patternCount(rules: LoadedReferenceRuleSet): number {
  return rules.rules.unit_patterns.length + rules.rules.reference_patterns.length;
}

async function listPage(db: RpcClient, tenantKey: string, after: string | null, signal: AbortSignal): Promise<ListedState[]> {
  signal.throwIfAborted();
  const response = await db.rpc(LISTING_RPC, { p_tenant_key: tenantKey, p_after: after, p_limit: REFERENCE_REBUILD_LISTING_PAGE }).abortSignal(signal);
  signal.throwIfAborted();
  if (response.error) throw new ReferenceRebuildError(`rpc_failed:${LISTING_RPC}`, response.error.code ?? null);
  const listed: ListedState[] = [];
  for (const row of (response.data ?? []) as Array<Record<string, unknown>>) {
    if (typeof row.document_id !== 'string') throw new ReferenceRebuildError(`bad_response:${LISTING_RPC}`);
    listed.push({ documentId: row.document_id, isCurrent: row.is_current === true, stamp: typeof row.stamp === 'string' ? row.stamp : null });
  }
  return listed;
}

async function defaultLoadRules(scope: TenantScope, options: { signal: AbortSignal; client: RpcClient }): Promise<LoadedReferenceRules> {
  const { invalidateReferenceRules, loadReferenceRules } = await import('./load');
  invalidateReferenceRules(scopeKey(scope));
  return loadReferenceRules(scope, { withAliases: true, signal: options.signal, client: options.client });
}

async function defaultLoadTerminology(scope: TenantScope, options: { signal: AbortSignal; client: RpcClient }): Promise<TerminologyAliasMap> {
  const { getTerminologyAliasMap } = await import('../terminology/aliases');
  return getTerminologyAliasMap(scope, { signal: options.signal, client: options.client });
}

async function defaultReadDocumentKeys(
  db: RpcClient,
  tenantKey: string,
  documentIds: readonly string[],
  attributeName: string,
  signal: AbortSignal,
): Promise<Map<string, string | null>> {
  const { readReferenceDocumentKeys } = await import('../ingest/write-indexers');
  return readReferenceDocumentKeys(db, tenantKey, documentIds, attributeName, signal);
}

/**
 * D-30: the report of a rebuild. Loads the tenant's rule data once, pages the key-state listing from the cursor and compares each stored
 * stamp with documentReferenceStamp(tenantReferenceStamp(...), document key), the stamp the indexer writes. Without a usable rule set
 * (none, or no pattern left) the expected stamp of a document with a state row is NO_RULES_STAMP and a document without one is up to
 * date. Writes nothing.
 */
export async function planReferenceRebuild(input: PlanReferenceRebuildInput): Promise<ReferenceRebuildPlan> {
  assertTenantScope(input.scope);
  const signal = input.signal ?? new AbortController().signal;
  const tenantKey = scopeKey(input.scope).toLowerCase();
  const resumeAfter = input.resumeAfter?.toLowerCase() ?? null;
  if (resumeAfter !== null && !UUID.test(resumeAfter)) throw new ReferenceRebuildError('invalid_resume_after');
  const deps = input.deps ?? {};
  const { referenceKeysParams, referenceKeysParamsVersion } = await import('./params');
  const buildDeadlineMs = referenceKeysParams().buildDeadlineMs;

  const loaded = await (deps.loadRules ?? defaultLoadRules)(input.scope, { signal, client: input.db });
  if (loaded.kind === 'failed') throw new ReferenceRebuildError('rules_unavailable');
  const rules = loaded.kind === 'rules' && patternCount(loaded) > 0 ? loaded : null;

  let terminology: TerminologyAliasMap | null = null;
  let tenantStamp: string | null = null;
  if (rules) {
    try {
      terminology = await (deps.loadTerminology ?? defaultLoadTerminology)(input.scope, { signal, client: input.db });
    } catch (error) {
      if (signal.aborted) throw error;
      throw new ReferenceRebuildError('terminology_unavailable');
    }
    tenantStamp = tenantReferenceStamp({
      version: rules.version,
      rulesDigest: rules.rulesDigest,
      aliasesDigest: rules.aliasesDigest,
      terminologyVersion: terminology.version,
      paramsVersion: referenceKeysParamsVersion(),
    });
  }

  const plan: ReferenceRebuildPlan = {
    tenantKey,
    ruleSet: rules !== null,
    all: input.all === true,
    resumeAfter,
    documents: 0,
    current: 0,
    superseded: 0,
    stale: 0,
    upToDate: 0,
    withoutDocumentKey: 0,
    targets: [],
    workerBoundSeconds: 0,
    buildDeadlineMs,
    rules,
    terminology,
    documentKeys: new Map(),
  };

  const readKeys = deps.readDocumentKeys ?? defaultReadDocumentKeys;
  let after = resumeAfter;
  for (;;) {
    const page = await listPage(input.db, tenantKey, after, signal);
    if (page.length === 0) break;
    let keys: Map<string, string | null> | null = null;
    if (rules) {
      try {
        keys = await readKeys(
          input.db,
          tenantKey,
          page.map((listed) => listed.documentId),
          rules.rules.document_key_attribute,
          signal,
        );
      } catch (error) {
        if (signal.aborted) throw error;
        throw new ReferenceRebuildError('document_keys_unavailable');
      }
    }
    for (const listed of page) {
      plan.documents += 1;
      if (listed.isCurrent) plan.current += 1;
      else plan.superseded += 1;
      let stale: boolean;
      if (rules && tenantStamp !== null && keys) {
        const documentKey = keys.get(listed.documentId) ?? null;
        plan.documentKeys.set(listed.documentId, documentKey);
        if (documentKey === null) plan.withoutDocumentKey += 1;
        stale = listed.stamp === null || listed.stamp !== documentReferenceStamp(tenantStamp, documentKey);
        if (stale || plan.all) plan.targets.push(listed.documentId);
      } else {
        stale = listed.stamp !== null && listed.stamp !== NO_RULES_STAMP;
        if (stale || (plan.all && listed.stamp !== null)) plan.targets.push(listed.documentId);
      }
      if (stale) plan.stale += 1;
      else plan.upToDate += 1;
    }
    if (page.length < REFERENCE_REBUILD_LISTING_PAGE) break;
    after = page[page.length - 1]?.documentId ?? after;
  }
  plan.workerBoundSeconds = rules ? (plan.targets.length * 2 * buildDeadlineMs) / 1000 : 0;
  return plan;
}

/** The report lines of a plan (D-30): the tenant as a hash, counts and fixed words only. */
export function referenceRebuildReportLines(plan: ReferenceRebuildPlan, tenantHashValue: string): string[] {
  return [
    `${LOG} tenant ${tenantHashValue} rebuild report${plan.resumeAfter ? ` (after ${plan.resumeAfter})` : ''}`,
    `${LOG} rule set ${plan.ruleSet ? 'present' : 'absent'}`,
    `${LOG} documents ${plan.documents} (current ${plan.current}, superseded ${plan.superseded})`,
    `${LOG} stale ${plan.stale}`,
    `${LOG} up to date ${plan.upToDate}`,
    `${LOG} without document key ${plan.withoutDocumentKey}`,
    `${LOG} to rebuild ${plan.targets.length} (${plan.all ? 'every listed document, --all' : 'stale documents'})`,
    `${LOG} worker time bound ${plan.workerBoundSeconds} s (to rebuild ${plan.ruleSet ? plan.targets.length : 0} x 2 x build deadline ${plan.buildDeadlineMs} ms)`,
  ];
}

export interface RunReferenceRebuildInput {
  db: RpcClient;
  scope: TenantScope;
  plan: ReferenceRebuildPlan;
  batchSize?: number;
  /** The operator's interrupt: checked before each document, never inside one. */
  signal?: AbortSignal;
  io: ReferenceRebuildIo;
  tenantHash: string;
  deps?: ReferenceRebuildDeps;
}

export const EXIT_REFERENCE_REBUILD_INTERRUPTED = 130;

interface BatchTotals {
  rebuilt: number;
  held: number;
  cited: number;
  citedCapped: number;
  withoutDocumentKey: number;
  timeouts: number;
  failed: number;
}

const emptyTotals = (): BatchTotals => ({ rebuilt: 0, held: 0, cited: 0, citedCapped: 0, withoutDocumentKey: 0, timeouts: 0, failed: 0 });

function addTotals(into: BatchTotals, from: BatchTotals): void {
  for (const key of Object.keys(into) as Array<keyof BatchTotals>) into[key] += from[key];
}

/**
 * CAP-07: rebuilds the plan's targets in batches of documents. With a rule set each document goes through indexDocumentForLookup with
 * references only, fed the rule data, terminology map and document key the plan compared with; without one each document gets one
 * writer call with no rows and NO_RULES_STAMP, which removes its keys. A document that fails or times out is counted, stays stale and
 * the run continues; the result is 1 then. The operator's signal is checked before each document, never inside one (130 with the cursor
 * of the last finished batch). Never touches a chunk or document row.
 */
export async function runReferenceRebuild(input: RunReferenceRebuildInput): Promise<number> {
  assertTenantScope(input.scope);
  const tenantKey = scopeKey(input.scope).toLowerCase();
  if (tenantKey !== input.plan.tenantKey) throw new ReferenceRebuildError('tenant_mismatch');
  const batchSize = input.batchSize ?? DEFAULT_REFERENCE_REBUILD_BATCH_SIZE;
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > MAX_REFERENCE_REBUILD_BATCH_SIZE) throw new ReferenceRebuildError('invalid_batch_size');
  const operator = input.signal ?? new AbortController().signal;
  // A document's writer calls are never cut by the operator's interrupt; the worker deadline still bounds each call.
  const inner = new AbortController().signal;
  const { createIngestWriter } = await import('../ingest/writer');
  const writer = createIngestWriter({ db: input.db, scope: input.scope, signal: inner });
  const indexDocument = input.deps?.indexDocument ?? (await import('../ingest/write-indexers')).indexDocumentForLookup;
  const { plan } = input;
  const rules = plan.rules;
  const terminology = plan.terminology;
  const totals = emptyTotals();
  let cursor: string | null = plan.resumeAfter;
  let batch = 0;

  const interrupted = (): number => {
    input.io.err(
      cursor
        ? `${LOG} tenant ${input.tenantHash} interrupted; resume with --resume-after ${cursor}`
        : `${LOG} tenant ${input.tenantHash} interrupted before the first batch finished; run the same command again`,
    );
    return EXIT_REFERENCE_REBUILD_INTERRUPTED;
  };

  for (let start = 0; start < plan.targets.length; start += batchSize) {
    const ids = plan.targets.slice(start, start + batchSize);
    const current = emptyTotals();
    for (const documentId of ids) {
      if (operator.aborted) return interrupted();
      if (!rules) {
        try {
          await writer.writeReferenceKeys!(documentId, { stamp: NO_RULES_STAMP, rows: [], first: true, last: true, truncated: 0 });
          current.rebuilt += 1;
        } catch (error) {
          current.failed += 1;
          const rpcCode = (error as { code?: unknown } | null)?.code;
          console.warn(`${LOG} key clear failed`, { documentId, error: error instanceof Error ? error.name : 'unknown', code: typeof rpcCode === 'string' ? rpcCode : null });
        }
        continue;
      }
      const documentKey = plan.documentKeys.get(documentId) ?? null;
      const report = await indexDocument({
        writer,
        scope: input.scope,
        documentId,
        tables: false,
        identifiers: false,
        references: true,
        signal: inner,
        loadReferenceRules: async () => rules,
        ...(terminology ? { loadTerminologyAliases: async () => terminology } : {}),
        loadDocumentKey: async () => documentKey,
      });
      if (report.warnings.includes('reference_patterns_timeout')) current.timeouts += 1;
      else if (report.warnings.includes('index_references_failed') || report.references === null) current.failed += 1;
      else {
        current.rebuilt += 1;
        const counts = report.references.counts;
        if (counts) {
          current.held += counts.held;
          current.cited += counts.cited;
          current.citedCapped += counts.cited_capped;
        }
        if (documentKey === null) current.withoutDocumentKey += 1;
      }
    }
    batch += 1;
    cursor = ids[ids.length - 1] ?? cursor;
    addTotals(totals, current);
    input.io.out(
      `${LOG} tenant ${input.tenantHash} batch ${batch}: documents ${current.rebuilt}, held ${current.held}, cited ${current.cited}, timeouts ${current.timeouts}, failed ${current.failed}, cursor ${cursor}`,
    );
  }
  input.io.out(
    `${LOG} tenant ${input.tenantHash} done: documents rebuilt ${totals.rebuilt}, held ${totals.held}, cited ${totals.cited}, cited capped ${totals.citedCapped}, without document key ${totals.withoutDocumentKey}, timeouts ${totals.timeouts}, failed ${totals.failed}`,
  );
  return totals.failed === 0 && totals.timeouts === 0 ? 0 : 1;
}
