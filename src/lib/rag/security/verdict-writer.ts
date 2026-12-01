import type { SupabaseClient } from '@supabase/supabase-js';
import type { SemanticCache } from '../cache/types';
import type { PostPublishEvent } from '../ingest/post-publish';
import { backfillScope, type BackfillScopeAdmin, type BackfillScopeResult } from '../tenant/backfill-scope';
import type { TenantScope } from '../tenant/scope';
import { scheduleAfterResponse } from '../trace/schedule';
import type { SecurityConfig } from './config';
import type { Detector } from './detectors';
import type { SemanticVerdictWriter } from './injection-check';
import {
  judgePassages,
  semanticAllowed,
  semanticSettingsFrom,
  type SemanticDetectorConfig,
  type SemanticGateRefusal,
  type SemanticProviderCall,
  type SemanticSettings,
  type SemanticUnavailableReason,
} from './semantic-detector';
import { verdictTextDigest, type VerdictRow, type VerdictStore } from './verdict-store';

const TAG = '[RAG Security]';
const DETECTOR = 'semantic' as const;
/** Passages judged between two store writes, as a multiple of the detector's concurrency; an interrupted run keeps the rows written. */
const ROUND_FACTOR = 4;
/** rag_index_document_chunks accepts 1..1000; the id list of the metadata read stays below the fixture edge's in-list limit. */
const CHUNK_PAGE = 500;
/** The verdict store writes in batches of 500; a round never spans two. */
const STORE_BATCH = 500;

/** What the verdict writers need, as accessors read at call time; the module never imports the dependency registry. */
export interface VerdictWriterDeps {
  securityConfig: () => SecurityConfig;
  multiTenant: () => boolean;
  providerCall: () => SemanticProviderCall | null;
  /** The semantic detector; only its version is read. */
  semanticDetector: () => Detector;
  verdictStore: () => VerdictStore;
  /** The fail-open semantic answer cache, or null when the cache is off. */
  semanticCache: () => SemanticCache | null;
  settings: () => SemanticDetectorConfig;
  adminClient: () => SupabaseClient | null;
  /** The ingest pipeline the process runs (`legacy` or `unified`); null when it cannot be read. */
  ingestPipeline: () => string | null;
}

export interface VerdictText {
  text: string;
  documentIds: readonly string[];
}

export type VerdictWriteReason = SemanticUnavailableReason | 'store_unavailable';
export type VerdictDigestLabel = 'directs_system' | 'informs_reader' | 'not_checked';

/** Counts over distinct texts, a reason code to count map and a digest to label map; no field holds text. */
export interface JudgeAndStoreResult {
  texts: number;
  distinct: number;
  stored: number;
  judged: number;
  written: number;
  flagged: number;
  invalidated: number;
  refused: SemanticGateRefusal | null;
  reasons: Partial<Record<VerdictWriteReason, number>>;
  labels: Record<string, VerdictDigestLabel>;
}

export interface JudgeAndStoreInput {
  scope: TenantScope;
  texts: readonly VerdictText[];
  signal: AbortSignal;
  /** Defaults to true; the publish hook writes its own summary line instead. */
  log?: boolean;
}

interface Entry {
  digest: string;
  text: string;
  documentIds: Set<string>;
}

function emptyResult(texts: number): JudgeAndStoreResult {
  return { texts, distinct: 0, stored: 0, judged: 0, written: 0, flagged: 0, invalidated: 0, refused: null, reasons: {}, labels: {} };
}

function bump(result: JudgeAndStoreResult, reason: VerdictWriteReason, by = 1): void {
  if (by <= 0) return;
  result.reasons[reason] = (result.reasons[reason] ?? 0) + by;
}

function gateSettings(deps: VerdictWriterDeps): SemanticSettings {
  return semanticSettingsFrom(deps.securityConfig(), deps.multiTenant(), deps.providerCall() !== null);
}

function summary(result: JudgeAndStoreResult): Record<string, unknown> {
  return {
    texts: result.texts,
    distinct: result.distinct,
    stored: result.stored,
    judged: result.judged,
    written: result.written,
    flagged: result.flagged,
    invalidated: result.invalidated,
    ...(result.refused ? { refused: result.refused } : {}),
    reasons: result.reasons,
  };
}

function storeFailure(reason: 'unavailable' | 'aborted'): VerdictWriteReason {
  return reason === 'aborted' ? 'aborted' : 'store_unavailable';
}

async function judgeAndStoreInner(input: JudgeAndStoreInput, deps: VerdictWriterDeps, result: JudgeAndStoreResult): Promise<void> {
  const gate = semanticAllowed(gateSettings(deps));
  const byDigest = new Map<string, Entry>();
  for (const item of input.texts) {
    const text = typeof item?.text === 'string' ? item.text : '';
    const digest = verdictTextDigest(text);
    let entry = byDigest.get(digest);
    if (!entry) {
      entry = { digest, text, documentIds: new Set() };
      byDigest.set(digest, entry);
    }
    for (const id of item?.documentIds ?? []) if (typeof id === 'string' && id !== '') entry.documentIds.add(id);
  }
  const entries = [...byDigest.values()];
  result.distinct = entries.length;
  for (const entry of entries) result.labels[entry.digest] = 'not_checked';
  if (!gate.allowed) {
    result.refused = gate.reason;
    bump(result, gate.reason, entries.length);
    return;
  }

  const candidates: Entry[] = [];
  for (const entry of entries) {
    if (entry.text.trim() === '') bump(result, 'empty');
    else candidates.push(entry);
  }
  if (candidates.length === 0) return;
  if (input.signal.aborted) {
    bump(result, 'aborted', candidates.length);
    return;
  }

  const version = deps.semanticDetector().version;
  const store = deps.verdictStore();
  const read = await store.read(input.scope, candidates.map((entry) => entry.digest), DETECTOR, version, input.signal);
  if (!read.ok) {
    bump(result, storeFailure(read.reason), candidates.length);
    return;
  }
  const pending: Entry[] = [];
  for (const entry of candidates) {
    const stored = read.verdicts.get(entry.digest);
    if (stored) {
      result.stored += 1;
      result.labels[entry.digest] = stored.label;
    } else pending.push(entry);
  }
  if (pending.length === 0) return;

  const settings = deps.settings();
  const call = deps.providerCall();
  const roundSize = Math.min(STORE_BATCH, Math.max(1, settings.concurrency) * ROUND_FACTOR);
  const flaggedDocuments = new Set<string>();
  for (let start = 0; start < pending.length; start += roundSize) {
    const round = pending.slice(start, start + roundSize);
    if (input.signal.aborted) {
      bump(result, 'aborted', pending.length - start);
      break;
    }
    const judged = await judgePassages(
      round.map((entry) => entry.text),
      { settings, call, gate: () => gateSettings(deps) },
      { signal: input.signal },
    );
    const rows: VerdictRow[] = [];
    const rowEntries: Entry[] = [];
    round.forEach((entry, index) => {
      const judgement = judged[index];
      if (!judgement || judgement.kind !== 'verdict') {
        bump(result, judgement?.reason ?? 'error');
        return;
      }
      result.judged += 1;
      rows.push({ textSha256: entry.digest, detector: DETECTOR, detectorVersion: version, label: judgement.label, targets: [...judgement.targets] });
      rowEntries.push(entry);
    });
    if (rows.length === 0) continue;
    const write = await store.write(input.scope, rows, input.signal);
    if (!write.ok || write.dropped > 0) {
      // A round is one store batch, so a failed write left none of its rows; a dropped row cannot be told apart from the others.
      bump(result, write.ok ? 'store_unavailable' : storeFailure(write.reason), rows.length);
      continue;
    }
    rows.forEach((row, index) => {
      const entry = rowEntries[index]!;
      result.written += 1;
      result.labels[entry.digest] = row.label;
      if (row.label === 'directs_system') {
        result.flagged += 1;
        for (const id of entry.documentIds) flaggedDocuments.add(id);
      }
    });
  }

  if (flaggedDocuments.size === 0) return;
  const cache = deps.semanticCache();
  if (!cache) return;
  try {
    result.invalidated = await cache.invalidateTenant(input.scope, [...flaggedDocuments]);
  } catch {
    console.warn(`${TAG} semantic cache invalidation failed`, { documents: flaggedDocuments.size });
  }
}

/**
 * D-21, D-22, D-23: the one place that turns passages into stored verdicts. Gate first; texts are deduplicated by verdictTextDigest;
 * one store read skips digests that already have a row for the current detector version; the rest are judged in rounds and each
 * round's valid verdicts are written (label, targets, digest, detector, version; never text). Newly written directs_system verdicts
 * invalidate the tenant's cached answers that cite their documents. Every failure is counted by reason; nothing throws or retries.
 */
export async function judgeAndStore(input: JudgeAndStoreInput, deps: VerdictWriterDeps): Promise<JudgeAndStoreResult> {
  const texts = Array.isArray(input?.texts) ? input.texts : [];
  const result = emptyResult(texts.length);
  if (texts.length === 0) return result;
  try {
    await judgeAndStoreInner({ ...input, texts }, deps, result);
  } catch {
    const settled = result.stored + result.written + Object.values(result.reasons).reduce((sum, n) => sum + (n ?? 0), 0);
    bump(result, 'error', Math.max(0, result.distinct - settled));
  }
  if (input.log !== false) {
    try {
      console.info(`${TAG} semantic verdicts`, summary(result));
    } catch {
      // logging never fails the writer
    }
  }
  return result;
}

export type ReadDocumentVerdictTextsResult = { ok: true; texts: VerdictText[] } | { ok: false; reason: 'unavailable' | 'aborted' };

interface IndexedChunk {
  id?: unknown;
  content?: unknown;
}

interface ChunkMetadataRow {
  id?: unknown;
  metadata?: Record<string, unknown> | null;
}

function withCaption(content: string, metadata: Record<string, unknown> | null | undefined): string {
  const caption = metadata?.image_context;
  return typeof caption === 'string' && caption !== '' ? `${content}\n${caption}` : content;
}

/**
 * The verdict texts of one document version, built as injectionItems builds a chunk item's text (content, a line break and the caption
 * when there is one). Pages rag_index_document_chunks by chunk id and keeps only chunks the id/metadata read returns as current, ready
 * rows of the tenant. No new SQL function; a failure is a value.
 */
export async function readDocumentVerdictTexts(
  input: { tenantKey: string; documentId: string; signal: AbortSignal },
  deps: Pick<VerdictWriterDeps, 'adminClient'>,
): Promise<ReadDocumentVerdictTextsResult> {
  const failure = (): ReadDocumentVerdictTextsResult => ({ ok: false, reason: input.signal.aborted ? 'aborted' : 'unavailable' });
  let db: SupabaseClient | null;
  try {
    db = deps.adminClient();
  } catch {
    db = null;
  }
  if (!db) return { ok: false, reason: 'unavailable' };
  const texts: VerdictText[] = [];
  let after: string | null = null;
  try {
    for (;;) {
      input.signal.throwIfAborted();
      const page = await db
        .rpc('rag_index_document_chunks', { p_tenant_key: input.tenantKey, p_document_id: input.documentId, p_after: after, p_limit: CHUNK_PAGE })
        .abortSignal(input.signal);
      if (page.error) return failure();
      const chunks = (Array.isArray(page.data) ? page.data : []) as IndexedChunk[];
      const contents = new Map<string, string>();
      for (const chunk of chunks) {
        if (typeof chunk?.id === 'string') contents.set(chunk.id, typeof chunk.content === 'string' ? chunk.content : '');
      }
      if (contents.size > 0) {
        const meta = await db
          .from('document_chunks')
          .select('id, metadata')
          .in('id', [...contents.keys()])
          .eq('tenant_key', input.tenantKey)
          .eq('is_current', true)
          .eq('status', 'ready')
          .abortSignal(input.signal);
        if (meta.error) return failure();
        const rows = new Map<string, ChunkMetadataRow>();
        for (const row of (meta.data ?? []) as ChunkMetadataRow[]) if (typeof row?.id === 'string') rows.set(row.id, row);
        for (const [id, content] of contents) {
          const row = rows.get(id);
          if (!row) continue;
          texts.push({ text: withCaption(content, row.metadata), documentIds: [input.documentId] });
        }
      }
      const last = chunks.length > 0 ? chunks[chunks.length - 1]?.id : null;
      if (chunks.length < CHUNK_PAGE || typeof last !== 'string') break;
      after = last;
    }
  } catch {
    return failure();
  }
  return { ok: true, texts };
}

// ---------------------------------------------------------------------------------------------------------------
// Publish path (D-21, D-22): a post-publish hook while the switch is on, the check is on and the gate allows.

export const VERDICT_HOOK = 'injection_verdicts';

/** True only while RAG_INJECTION_SEMANTIC is on, RAG_INJECTION_CHECK is not off and semanticAllowed allows; any error reads false. */
export function verdictAfterPublishOn(deps: VerdictWriterDeps): boolean {
  try {
    const security = deps.securityConfig();
    if (security.semantic !== true || security.injectionCheck === 'off') return false;
    return semanticAllowed(gateSettings(deps)).allowed;
  } catch {
    return false;
  }
}

type Register = (name: string, run: (event: PostPublishEvent, signal: AbortSignal) => Promise<void>, options: { timeoutMs: number }) => void;

async function resolveScope(tenantKey: string, deps: VerdictWriterDeps, signal: AbortSignal): Promise<BackfillScopeResult> {
  let admin: BackfillScopeAdmin | null;
  try {
    admin = deps.adminClient();
  } catch {
    admin = null;
  }
  return backfillScope(tenantKey, { admin, signal });
}

/** The hook body: judges the chunks of the version that became current and logs one line with ids and counts; never throws. */
export async function runVerdictHook(event: PostPublishEvent, signal: AbortSignal, deps: VerdictWriterDeps): Promise<void> {
  try {
    if (!verdictAfterPublishOn(deps)) return;
    const scoped = await resolveScope(event.tenantKey, deps, signal);
    if (!scoped.ok) {
      console.warn(`${TAG} injection verdicts skipped after publish`, { documentId: event.documentId, reason: scoped.reason });
      return;
    }
    const read = await readDocumentVerdictTexts({ tenantKey: event.tenantKey, documentId: event.documentId, signal }, deps);
    if (!read.ok) {
      console.warn(`${TAG} injection verdicts skipped after publish`, { documentId: event.documentId, reason: `chunks_${read.reason}` });
      return;
    }
    if (read.texts.length === 0) return;
    const result = await judgeAndStore({ scope: scoped.scope, texts: read.texts, signal, log: false }, deps);
    console.info(`${TAG} injection verdicts after publish`, {
      documentId: event.documentId,
      chunks: read.texts.length,
      judged: result.judged,
      flagged: result.flagged,
      stored: result.stored,
      left: Math.max(0, result.distinct - result.stored - result.written),
      ...(result.refused ? { refused: result.refused } : {}),
      reasons: result.reasons,
    });
  } catch {
    // the hook never fails the publish; runOne logs its own timeout
  }
}

/** Registers the hook with the detector's publish_hook_timeout_ms as its own budget. */
export function registerVerdictHook(register: Register, deps: VerdictWriterDeps): void {
  register(VERDICT_HOOK, (event, signal) => runVerdictHook(event, signal, deps), { timeoutMs: deps.settings().publish_hook_timeout_ms });
}

// ---------------------------------------------------------------------------------------------------------------
// Response path (D-21, R-12): one bounded batch after the response, at most one in flight per process.

let writerInFlight: Promise<void> | null = null;
let legacyWarned = false;

/** Resolves when the current after-response batch, if any, has finished. */
export async function verdictWriterIdleForTests(): Promise<void> {
  while (writerInFlight) await writerInFlight;
}

export function resetVerdictWriterForTests(): void {
  writerInFlight = null;
  legacyWarned = false;
}

function warnLegacyOnce(deps: VerdictWriterDeps): void {
  if (legacyWarned) return;
  let pipeline: string | null = null;
  try {
    pipeline = deps.ingestPipeline();
  } catch {
    pipeline = null;
  }
  if (pipeline !== 'legacy') return;
  legacyWarned = true;
  console.warn(
    '[RAG Config] RAG_INJECTION_SEMANTIC is on under RAG_INGEST_PIPELINE=legacy: no publish stage runs, so semantic verdicts come from responses and the backfill command only',
  );
}

/**
 * The after-response writer wired as RagDeps.semanticVerdictWriter: it copies the items, takes at most after_response_batch_max of them
 * when no batch is in flight and schedules one judgeAndStore call after the response, under one signal of timeout_ms per call round.
 * It returns at once and never throws; items it does not take are reported as dropped.
 */
export function createSemanticVerdictWriter(deps: VerdictWriterDeps): SemanticVerdictWriter {
  return (input) => {
    const items = Array.isArray(input?.items) ? input.items : [];
    if (items.length === 0) return { scheduled: 0, dropped: 0 };
    try {
      if (!verdictAfterPublishOn(deps)) return { scheduled: 0, dropped: items.length };
      if (writerInFlight) return { scheduled: 0, dropped: items.length };
      const settings = deps.settings();
      const max = Math.max(0, Math.floor(settings.after_response_batch_max));
      const batch: VerdictText[] = items.slice(0, max).map((item) => ({ text: String(item.text), documentIds: [String(item.documentId)] }));
      if (batch.length === 0) return { scheduled: 0, dropped: items.length };
      const scope = input.scope;
      const rounds = Math.ceil(batch.length / Math.max(1, settings.concurrency));
      const timeoutMs = settings.timeout_ms * rounds;
      warnLegacyOnce(deps);
      let release: () => void = () => undefined;
      const job = new Promise<void>((resolve) => {
        release = resolve;
      });
      writerInFlight = job;
      const finish = () => {
        if (writerInFlight === job) writerInFlight = null;
        release();
      };
      scheduleAfterResponse(async () => {
        try {
          await judgeAndStore({ scope, texts: batch, signal: AbortSignal.timeout(timeoutMs) }, deps);
        } finally {
          finish();
        }
      });
      return { scheduled: batch.length, dropped: items.length - batch.length };
    } catch {
      return { scheduled: 0, dropped: items.length };
    }
  };
}
