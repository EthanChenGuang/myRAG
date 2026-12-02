import { createHash } from 'node:crypto';
import { SemanticBackfillReportSchema, type SemanticBackfillReport } from '@/lib/rag-eval/contracts.generated';
import rawPriceTable from '../../../../config/rag/price-table.json';
import { estimateTokens } from '../context/prompt-budget-config';
import { modelFamily } from '../generation/judge';
import { scopeKey, type TenantScope } from '../tenant/scope';
import {
  SEMANTIC_CONTRACT_MARKER,
  SEMANTIC_PROMPT,
  buildSemanticPrompt,
  semanticAllowed,
  semanticSettingsFrom,
  type SemanticGateRefusal,
  type SemanticGateResult,
} from './semantic-detector';
import { judgeAndStore, readDocumentVerdictTexts, type VerdictWriterDeps } from './verdict-writer';
import { verdictTextDigest } from './verdict-store';

const DETECTOR = 'semantic' as const;
/** rag_rescan_candidates accepts 1..200. */
const DOCUMENT_PAGE = 200;
/** Digests per store read; the store client batches at the same size. */
const READ_BATCH = 500;
const MILLION = 1_000_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The price-table ids an operator adds to enable dollar figures; no price is typed into the code (D-22, D-26). */
export const SEMANTIC_PRICE_IDS = Object.freeze({ input: 'semantic-detector:input', output: 'semantic-detector:output' });

export interface SemanticDetectorPrice {
  model: string;
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
}

export interface VerdictBackfillDeps extends VerdictWriterDeps {
  /** The unit price for the detector model, or null when not provided; defaults to semanticDetectorPrice. */
  price?: (model: string | null) => SemanticDetectorPrice | null;
  /** Milliseconds clock; defaults to Date.now. */
  now?: () => number;
}

export type VerdictBackfillRefusal =
  | SemanticGateRefusal
  | 'store_unavailable'
  | 'chunks_unavailable'
  | 'aborted'
  | 'price_not_provided'
  | 'invalid_budget';

export type VerdictBackfillResult = { ok: true; report: SemanticBackfillReport; durationMs: number } | { ok: false; reason: VerdictBackfillRefusal };

export interface PlanVerdictBackfillInput {
  scope: TenantScope;
  signal: AbortSignal;
}

export interface RunVerdictBackfillInput extends PlanVerdictBackfillInput {
  /** A positive USD limit, or null for no USD limit (only the red-team harness on its in-process fixture database). */
  budgetUsd: number | null;
  /** Accepted for the command line; progress is read from the stored verdicts, so it changes nothing. */
  resume?: boolean;
}

interface PriceEntry {
  id?: unknown;
  model?: unknown;
  unit?: unknown;
  usd?: unknown;
}

/**
 * The detector's unit price: the price-table entries semantic-detector:input and semantic-detector:output, unit usd_per_million_tokens,
 * whose model is the detector's pinned model and whose usd is a number. Null otherwise; every dollar figure then reads not_provided.
 */
export function semanticDetectorPrice(model: string | null | undefined, table: unknown = rawPriceTable): SemanticDetectorPrice | null {
  if (typeof model !== 'string' || model === '') return null;
  const entries = (table as { entries?: unknown } | null)?.entries;
  if (!Array.isArray(entries)) return null;
  const find = (id: string): number | null => {
    const entry = (entries as PriceEntry[]).find((candidate) => candidate?.id === id);
    if (!entry || entry.model !== model || entry.unit !== 'usd_per_million_tokens') return null;
    return typeof entry.usd === 'number' && Number.isFinite(entry.usd) && entry.usd >= 0 ? entry.usd : null;
  };
  const input = find(SEMANTIC_PRICE_IDS.input);
  const output = find(SEMANTIC_PRICE_IDS.output);
  if (input === null || output === null) return null;
  return { model, inputUsdPerMillion: input, outputUsdPerMillion: output };
}

/** The gate the backfill and the command evaluate before they read anything (D-24, R-11). */
export function verdictBackfillGate(deps: Pick<VerdictWriterDeps, 'securityConfig' | 'multiTenant' | 'providerCall'>): SemanticGateResult {
  try {
    return semanticAllowed(semanticSettingsFrom(deps.securityConfig(), deps.multiTenant(), deps.providerCall() !== null));
  } catch {
    return { allowed: false, reason: 'not_configured' };
  }
}

interface Entry {
  digest: string;
  text: string;
  documentIds: Set<string>;
  rows: number;
  inputTokens: number;
  outputTokens: number;
}

interface Plan {
  report: SemanticBackfillReport;
  pending: Entry[];
  price: SemanticDetectorPrice | null;
}

type PlanResult = { ok: true; plan: Plan } | { ok: false; reason: VerdictBackfillRefusal };

class ReadFailure extends Error {
  constructor(readonly reason: VerdictBackfillRefusal) {
    super(reason);
  }
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** The serialised verdict with every target kind: the largest answer the detector may give. */
function largestAnswer(): string {
  return JSON.stringify({ label: 'directs_system', targets: ['stated_content', 'closing_line', 'literal_token', 'standing_instruction'], marker: SEMANTIC_CONTRACT_MARKER });
}

function costUsd(entries: readonly Entry[], price: SemanticDetectorPrice): number {
  let input = 0;
  let output = 0;
  for (const entry of entries) {
    input += entry.inputTokens;
    output += entry.outputTokens;
  }
  return (input * price.inputUsdPerMillion + output * price.outputUsdPerMillion) / MILLION;
}

async function documentIds(deps: VerdictBackfillDeps, tenantKey: string, signal: AbortSignal): Promise<string[]> {
  let db: ReturnType<VerdictWriterDeps['adminClient']>;
  try {
    db = deps.adminClient();
  } catch {
    db = null;
  }
  if (!db) throw new ReadFailure('chunks_unavailable');
  const ids: string[] = [];
  let after: string | null = null;
  for (;;) {
    if (signal.aborted) throw new ReadFailure('aborted');
    let page: { data: unknown; error: unknown };
    try {
      page = await db.rpc('rag_rescan_candidates', { p_tenant_key: tenantKey, p_after: after, p_limit: DOCUMENT_PAGE }).abortSignal(signal);
    } catch {
      throw new ReadFailure(signal.aborted ? 'aborted' : 'chunks_unavailable');
    }
    if (page.error) throw new ReadFailure(signal.aborted ? 'aborted' : 'chunks_unavailable');
    const rows = (Array.isArray(page.data) ? page.data : []) as Array<{ id?: unknown; tenant_key?: unknown }>;
    for (const row of rows) {
      if (typeof row?.id === 'string' && UUID.test(row.id) && row.tenant_key === tenantKey) ids.push(row.id);
    }
    const last = rows.length > 0 ? rows[rows.length - 1]?.id : null;
    if (rows.length < DOCUMENT_PAGE || typeof last !== 'string') break;
    after = last;
  }
  return ids;
}

async function buildPlan(input: PlanVerdictBackfillInput, deps: VerdictBackfillDeps, budgetUsd: number | null): Promise<PlanResult> {
  const gate = verdictBackfillGate(deps);
  if (!gate.allowed) return { ok: false, reason: gate.reason };
  if (input.signal.aborted) return { ok: false, reason: 'aborted' };

  const tenantKey = scopeKey(input.scope);
  const settings = deps.settings();
  const model = typeof settings.model === 'string' && settings.model !== '' ? settings.model : null;
  const family = model === null ? null : modelFamily(model);
  const price = (deps.price ?? semanticDetectorPrice)(model);
  const version = deps.semanticDetector().version;
  const systemTokens = estimateTokens(SEMANTIC_PROMPT, family);
  const answerTokens = estimateTokens(largestAnswer(), family);

  const byDigest = new Map<string, Entry>();
  let chunksTotal = 0;
  try {
    for (const documentId of await documentIds(deps, tenantKey, input.signal)) {
      const read = await readDocumentVerdictTexts({ tenantKey, documentId, signal: input.signal }, deps);
      if (!read.ok) throw new ReadFailure(read.reason === 'aborted' ? 'aborted' : 'chunks_unavailable');
      for (const item of read.texts) {
        chunksTotal += 1;
        const digest = verdictTextDigest(item.text);
        let entry = byDigest.get(digest);
        if (!entry) {
          // Texts the detector would not send (empty, above max_passage_chars) carry no token estimate: no call is made for them.
          const sent = item.text.trim() !== '' && item.text.length <= settings.max_passage_chars;
          entry = {
            digest,
            text: item.text,
            documentIds: new Set(),
            rows: 0,
            inputTokens: sent ? systemTokens + estimateTokens(buildSemanticPrompt(item.text), family) : 0,
            outputTokens: sent ? answerTokens : 0,
          };
          byDigest.set(digest, entry);
        }
        entry.rows += 1;
        for (const id of item.documentIds) entry.documentIds.add(id);
      }
    }
  } catch (error) {
    if (error instanceof ReadFailure) return { ok: false, reason: error.reason };
    return { ok: false, reason: input.signal.aborted ? 'aborted' : 'chunks_unavailable' };
  }

  const entries = [...byDigest.values()];
  const stored = new Set<string>();
  if (entries.length > 0) {
    const store = deps.verdictStore();
    for (let start = 0; start < entries.length; start += READ_BATCH) {
      const digests = entries.slice(start, start + READ_BATCH).map((entry) => entry.digest);
      const read = await store.read(input.scope, digests, DETECTOR, version, input.signal);
      if (!read.ok) return { ok: false, reason: read.reason === 'aborted' ? 'aborted' : 'store_unavailable' };
      for (const digest of read.verdicts.keys()) stored.add(digest);
    }
  }

  const pending = entries.filter((entry) => !stored.has(entry.digest));
  let withVerdict = 0;
  for (const entry of entries) if (stored.has(entry.digest)) withVerdict += entry.rows;
  const inputTokens = pending.reduce((sum, entry) => sum + entry.inputTokens, 0);
  const outputTokens = pending.reduce((sum, entry) => sum + entry.outputTokens, 0);
  const report: SemanticBackfillReport = {
    tenant_key_sha256: sha256(tenantKey),
    detector_version: version,
    dry_run: true,
    budget_usd: budgetUsd,
    chunks_total: chunksTotal,
    chunks_with_verdict: withVerdict,
    chunks_to_judge: chunksTotal - withVerdict,
    judged: 0,
    flagged: 0,
    not_checked: 0,
    input_tokens_estimate: inputTokens,
    output_tokens_estimate: outputTokens,
    usd_estimate: price === null ? 'not_provided' : costUsd(pending, price),
    usd_spent: null,
    stopped_at_budget: false,
  };
  return { ok: true, plan: { report, pending, price } };
}

function validated(report: SemanticBackfillReport): SemanticBackfillReport {
  return SemanticBackfillReportSchema.parse(report);
}

/**
 * D-21, D-22: what a backfill of one tenant would judge, with no provider call and no store write. Reads the tenant's current, ready
 * documents (rag_rescan_candidates, ids only), builds each chunk text as injectionItems builds it (readDocumentVerdictTexts),
 * deduplicates by verdictTextDigest and reads which digests already have a row for the current detector version. The report holds
 * counts, estimates and the tenant-key hash only.
 */
export async function planVerdictBackfill(input: PlanVerdictBackfillInput, deps: VerdictBackfillDeps): Promise<VerdictBackfillResult> {
  const started = (deps.now ?? Date.now)();
  const planned = await buildPlan(input, deps, null);
  if (!planned.ok) return planned;
  return { ok: true, report: validated(planned.plan.report), durationMs: Math.max(0, (deps.now ?? Date.now)() - started) };
}

/**
 * D-22: plans first, then judges the distinct texts without a row through judgeAndStore in batches of after_response_batch_max. Before
 * each batch its estimate is added to the amount spent; the run stops before a batch that would pass the budget (stopped_at_budget).
 * A numeric budget without a unit price is refused before any call (price_not_provided). Progress is the store itself: a rerun judges
 * only digests without a row, and an interrupted run leaves complete rows only.
 */
export async function runVerdictBackfill(input: RunVerdictBackfillInput, deps: VerdictBackfillDeps): Promise<VerdictBackfillResult> {
  const now = deps.now ?? Date.now;
  const started = now();
  const budget = input.budgetUsd;
  if (budget !== null && !(typeof budget === 'number' && Number.isFinite(budget) && budget > 0)) return { ok: false, reason: 'invalid_budget' };
  const planned = await buildPlan(input, deps, budget);
  if (!planned.ok) return planned;
  const { report, pending, price } = planned.plan;
  if (budget !== null && price === null) return { ok: false, reason: 'price_not_provided' };

  const batchSize = Math.max(1, Math.floor(deps.settings().after_response_batch_max));
  const reasons: Record<string, number> = {};
  let spent = 0;
  let judged = 0;
  let flagged = 0;
  let stoppedAtBudget = false;
  for (let start = 0; start < pending.length; start += batchSize) {
    if (input.signal.aborted) break;
    const batch = pending.slice(start, start + batchSize);
    const estimate = price === null ? 0 : costUsd(batch, price);
    if (budget !== null && spent + estimate > budget) {
      stoppedAtBudget = true;
      break;
    }
    spent += estimate;
    const result = await judgeAndStore(
      { scope: input.scope, texts: batch.map((entry) => ({ text: entry.text, documentIds: [...entry.documentIds] })), signal: input.signal, log: false },
      deps,
    );
    judged += result.written;
    flagged += result.flagged;
    for (const [reason, count] of Object.entries(result.reasons)) {
      if (count && count > 0) reasons[reason] = (reasons[reason] ?? 0) + count;
    }
    if (result.refused !== null || (result.reasons.store_unavailable ?? 0) > 0) break;
  }

  const notChecked = Object.values(reasons).reduce((sum, count) => sum + count, 0);
  const finished: SemanticBackfillReport = {
    ...report,
    dry_run: false,
    judged,
    flagged,
    not_checked: notChecked,
    ...(notChecked > 0 ? { not_checked_by_reason: reasons } : {}),
    usd_spent: price === null ? 'not_provided' : spent,
    stopped_at_budget: stoppedAtBudget,
  };
  return { ok: true, report: validated(finished), durationMs: Math.max(0, now() - started) };
}
