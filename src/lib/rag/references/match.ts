import { runPatternInWorker, type WorkerPattern, type WorkerSpan } from '../identifiers/probe-worker';
import { TENANT_LINE_MATCH_WINDOW, validateTenantLinePattern } from '../patterns/tenant-line-pattern';
import { referenceKeysParams } from './params';
import { REFERENCE_DOC_GROUP, groupNamesOf, normalizeDocumentKey, normalizeMarker, parseKeyTemplate, unitPathElement, type ReferenceRuleSetInput } from './rules';
import { groupFindingsOf, patternKindOf, type ReferencePatternListName } from './validate';

/**
 * Matching of tenant reference and unit patterns (CAP-06, D-26, D-39). A tenant pattern is never matched on the calling thread: every
 * pattern is re-checked statically before every run and sent to the time-boxed worker with captureGroups. Nothing here logs.
 */

export type ReferenceMatchLane = 'ingest' | 'query';

export interface ReferenceMatchOptions {
  lane?: ReferenceMatchLane;
  signal?: AbortSignal;
  deadlineMs?: number;
}

export interface MatchedReference {
  inputIndex: number;
  /** UTF-16 offsets into the (cut) input. */
  start: number;
  end: number;
  patternId: string;
  docName: string | null;
  unitPath: string[];
}

export type ReferenceMatchError = 'too_many_inputs' | 'too_many_elements' | 'invalid_regex' | 'worker_failed';

export type ReferenceMatchVerdict =
  | { kind: 'ok'; references: MatchedReference[]; skipped: string[]; dropped: number }
  | { kind: 'timeout' }
  | { kind: 'error'; error: ReferenceMatchError };

const MAX_INPUTS_PER_CALL = 1_000;
const MAX_ELEMENTS_PER_CALL = 20_000;
const MAX_SPANS_PER_INPUT = 64;
const MIN_DEADLINE_MS = 100;
const MAX_DEADLINE_MS = 30_000;

function clampDeadline(value: number): number {
  return Math.min(MAX_DEADLINE_MS, Math.max(MIN_DEADLINE_MS, Math.floor(value)));
}

function workerLane(lane: ReferenceMatchLane): 'default' | 'query' {
  return lane === 'query' ? 'query' : 'default';
}

function deadlineFor(lane: ReferenceMatchLane, requested: number | undefined): number {
  if (typeof requested === 'number' && Number.isFinite(requested)) return clampDeadline(requested);
  const params = referenceKeysParams();
  return clampDeadline(lane === 'query' ? params.resolveDeadlineMs : params.buildDeadlineMs);
}

export function cutText(text: unknown, limit: number): string {
  const value = typeof text === 'string' ? text : '';
  if (value.length <= limit) return value;
  const last = value.charCodeAt(limit - 1);
  return value.slice(0, last >= 0xd800 && last <= 0xdbff ? limit - 1 : limit);
}

/** The static re-check of one stored pattern: entry shape, flags, the tenant-line rules and the group rules against the template. */
function recheck(list: ReferencePatternListName, entry: unknown, levels: readonly string[] | null): WorkerPattern | null {
  if (!levels || typeof entry !== 'object' || entry === null) return null;
  const { pattern, flags } = entry as { pattern?: unknown; flags?: unknown };
  if (typeof pattern !== 'string') return null;
  if (flags !== undefined && flags !== 'u' && flags !== 'iu') return null;
  const validation = validateTenantLinePattern(patternKindOf(list), pattern, (flags as string | undefined) ?? 'u');
  if (!validation.ok) return null;
  if (groupFindingsOf(list, pattern, levels).length > 0) return null;
  return { id: '', source: pattern, flags: validation.compiledFlags };
}

function prepare(
  list: ReferencePatternListName,
  rules: ReferenceRuleSetInput,
  prefix: string,
): { sent: WorkerPattern[]; skipped: string[]; levels: string[] | null } {
  const parsed = parseKeyTemplate(rules?.key_template);
  const levels = parsed.ok ? parsed.levels : null;
  const entries: unknown[] = Array.isArray(rules?.[list]) ? rules[list] : [];
  const sent: WorkerPattern[] = [];
  const skipped: string[] = [];
  entries.forEach((entry, index) => {
    const id = `${prefix}:${index}`;
    const checked = recheck(list, entry, levels);
    if (checked) sent.push({ ...checked, id });
    else skipped.push(id);
  });
  return { sent, skipped, levels };
}

function saneSpan(span: WorkerSpan, inputs: readonly string[]): boolean {
  const input = inputs[span.inputIndex];
  return (
    input !== undefined &&
    Number.isInteger(span.start) &&
    Number.isInteger(span.end) &&
    span.start >= 0 &&
    span.end > span.start &&
    span.end <= input.length
  );
}

function workerError(result: { error: 'invalid_regex' | 'worker_failed' | 'aborted' }, signal: AbortSignal | undefined): ReferenceMatchError {
  if (result.error === 'aborted') {
    signal?.throwIfAborted();
    return 'worker_failed';
  }
  return result.error;
}

/**
 * References in free text (questions on the query lane, chunk text on the ingest lane): each span becomes a normalized document name
 * (the `doc` group, or null) and a unit path in template order; a span whose path is empty after normalization is dropped and counted.
 */
export async function matchReferences(
  rules: ReferenceRuleSetInput,
  inputs: readonly string[],
  options: ReferenceMatchOptions = {},
): Promise<ReferenceMatchVerdict> {
  options.signal?.throwIfAborted();
  const lane = options.lane ?? 'ingest';
  const list = Array.isArray(inputs) ? inputs : [];
  if (list.length > MAX_INPUTS_PER_CALL) return { kind: 'error', error: 'too_many_inputs' };
  const { sent, skipped, levels } = prepare('reference_patterns', rules, 'ref');
  if (sent.length === 0 || list.length === 0 || !levels) return { kind: 'ok', references: [], skipped, dropped: 0 };

  const params = referenceKeysParams();
  const cut = list.map((text) => cutText(text, lane === 'query' ? params.maxQuestionChars : params.maxChunkTextChars));
  const result = await runPatternInWorker(
    { patterns: sent, inputs: cut, maxSpans: MAX_SPANS_PER_INPUT, captureGroups: true },
    { deadlineMs: deadlineFor(lane, options.deadlineMs), signal: options.signal, lane: workerLane(lane) },
  );
  if (result.kind === 'timeout') return { kind: 'timeout' };
  if (result.kind === 'error') return { kind: 'error', error: workerError(result, options.signal) };

  const known = new Set(sent.map((pattern) => pattern.id));
  const references: MatchedReference[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  const spans = [...result.spans].sort((a, b) => a.inputIndex - b.inputIndex || a.start - b.start);
  for (const span of spans) {
    if (!known.has(span.patternId) || !saneSpan(span, cut)) continue;
    const groups = span.groups ?? {};
    const docValue = groups[REFERENCE_DOC_GROUP];
    const docName = typeof docValue === 'string' ? normalizeDocumentKey(docValue) : null;
    const unitPath: string[] = [];
    for (const level of levels) {
      const value = groups[level];
      if (typeof value !== 'string') continue;
      const marker = normalizeMarker(value);
      const element = marker === null ? null : unitPathElement(level, marker);
      if (element) unitPath.push(element);
    }
    if (unitPath.length === 0) {
      dropped += 1;
      continue;
    }
    const identity = `${span.inputIndex}\u0000${docName ?? ''}\u0000${unitPath.join('\u0000')}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    references.push({ inputIndex: span.inputIndex, start: span.start, end: span.end, patternId: span.patternId, docName, unitPath });
  }
  return { kind: 'ok', references, skipped, dropped };
}


export interface MatchedUnit {
  inputIndex: number;
  level: string;
  /** Null when the captured value normalizes to nothing; the builder counts it as an invalid marker. */
  marker: string | null;
}

export type UnitMatchVerdict =
  | { kind: 'ok'; units: MatchedUnit[]; skipped: string[] }
  | { kind: 'timeout' }
  | { kind: 'error'; error: ReferenceMatchError };

/**
 * Units in heading-path elements: elements cut to the 200-code-unit window of the line patterns, one span per pattern and element,
 * and the first unit pattern in list order that matches an element decides its level and marker.
 */
export async function matchUnitPatterns(
  rules: ReferenceRuleSetInput,
  elements: readonly string[],
  options: ReferenceMatchOptions = {},
): Promise<UnitMatchVerdict> {
  options.signal?.throwIfAborted();
  const lane = options.lane ?? 'ingest';
  const list = Array.isArray(elements) ? elements : [];
  if (list.length > MAX_ELEMENTS_PER_CALL) return { kind: 'error', error: 'too_many_elements' };
  const { sent, skipped, levels } = prepare('unit_patterns', rules, 'unit');
  if (sent.length === 0 || list.length === 0 || !levels) return { kind: 'ok', units: [], skipped };

  const cut = list.map((element) => cutText(element, TENANT_LINE_MATCH_WINDOW));
  const result = await runPatternInWorker(
    { patterns: sent, inputs: cut, maxSpans: 1, captureGroups: true },
    { deadlineMs: deadlineFor(lane, options.deadlineMs), signal: options.signal, lane: workerLane(lane) },
  );
  if (result.kind === 'timeout') return { kind: 'timeout' };
  if (result.kind === 'error') return { kind: 'error', error: workerError(result, options.signal) };

  const order = new Map(sent.map((pattern, index) => [pattern.id, index]));
  const best = new Map<number, { rank: number; span: WorkerSpan }>();
  for (const span of result.spans) {
    const rank = order.get(span.patternId);
    if (rank === undefined || !saneSpan(span, cut)) continue;
    const previous = best.get(span.inputIndex);
    if (!previous || rank < previous.rank) best.set(span.inputIndex, { rank, span });
  }
  const units: MatchedUnit[] = [];
  for (const [inputIndex, { span }] of [...best.entries()].sort((a, b) => a[0] - b[0])) {
    const groups = span.groups ?? {};
    const level = levels.find((name) => typeof groups[name] === 'string') ?? groupLevelOf(sent[order.get(span.patternId) ?? 0].source, levels);
    if (!level) continue;
    const value = groups[level];
    units.push({ inputIndex, level, marker: typeof value === 'string' ? normalizeMarker(value) : null });
  }
  return { kind: 'ok', units, skipped };
}

function groupLevelOf(source: string, levels: readonly string[]): string | undefined {
  return groupNamesOf(source).find((name) => levels.includes(name));
}
