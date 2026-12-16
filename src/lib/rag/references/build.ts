import { createHash } from 'node:crypto';
import { canonicalJson } from '../v2/config-hash';
import type { LoadedReferenceRules } from './load';
import { matchReferences, matchUnitPatterns, type MatchedReference, type ReferenceMatchError, type ReferenceMatchOptions } from './match';
import { referenceKeysParams, type ReferenceKeysParams } from './params';
import { normalizeDocumentKey, unitPathElement, type ReferenceRuleSetInput } from './rules';

/**
 * Reference keys of one document version (CAP-07, D-12, D-39, D-48): the units each chunk holds, from its stored section path, and the
 * units its text cites, capped. Tenant patterns run only in the pattern worker of plan 09-08 (lane ingest, build deadline). No chunk row
 * is written here and nothing here logs; the caller writes the rows to the key store through rag_write_reference_keys.
 */

/** Enters every stamp: a change of the rules below makes every document's keys stale for the rebuild. */
export const REFERENCE_BUILDER_VERSION = 1;

/** The worker's input caps per call (plan 09-08): elements for unit patterns, texts for reference patterns. */
const UNIT_ELEMENTS_PER_CALL = 20_000;
const REFERENCE_INPUTS_PER_CALL = 1_000;

export interface ReferenceBuildChunk {
  id: string;
  sectionPath: readonly string[];
  content: string;
}

export type ReferenceKeyRole = 'holds' | 'cites';

export interface ReferenceKeyRow {
  chunkId: string;
  role: ReferenceKeyRole;
  ordinal: number;
  docKey: string;
  unitPath: string[];
}

export interface ReferenceBuildCounts {
  chunks: number;
  chunks_with_unit_path: number;
  chunks_without_unit_path: number;
  path_conflicts: number;
  document_key_missing: number;
  held: number;
  held_capped: number;
  cited: number;
  cited_capped: number;
  cited_self: number;
  cited_ambiguous: number;
  cited_no_document: number;
  doc_only: number;
}

export type ReferenceBuildOutcome =
  | { kind: 'built'; rows: ReferenceKeyRow[]; counts: ReferenceBuildCounts; truncated: number }
  | { kind: 'timeout' }
  | { kind: 'no_rules' };

export type LoadedReferenceRuleSet = Extract<LoadedReferenceRules, { kind: 'rules' }>;

export type DocumentNameResolution = { kind: 'key'; docKey: string } | { kind: 'ambiguous' };
export type DocumentNameResolver = (name: string) => DocumentNameResolution;

/** A matcher answer other than ok or timeout (a refused pattern, a failed worker, an input above the caps). */
export class ReferenceBuildError extends Error {
  readonly code: ReferenceMatchError;

  constructor(code: ReferenceMatchError) {
    super(`[Ingest] reference key build failed (${code})`);
    this.name = 'ReferenceBuildError';
    this.code = code;
  }
}

export interface ReferenceMatchers {
  matchUnitPatterns: typeof matchUnitPatterns;
  matchReferences: typeof matchReferences;
}

const DEFAULT_MATCHERS: ReferenceMatchers = { matchUnitPatterns, matchReferences };

/** The unit a path element names, as the unit matcher answered it; marker null when the captured value normalized to nothing. */
export interface ElementUnit {
  level: string;
  marker: string | null;
}

export interface AssembleReferenceKeysInput {
  documentKey: string | null;
  /** The template levels in order (the loaded rule set's `levels`). */
  levels: readonly string[];
  chunks: readonly ReferenceBuildChunk[];
  /** Per chunk (same order), the units its path elements name, in path order; free-text elements are absent. */
  units: ReadonlyArray<ReadonlyArray<ElementUnit>>;
  /** Reference matches over the chunk texts; `inputIndex` is the chunk's position. */
  references?: readonly MatchedReference[];
  /** Spans the reference matcher dropped for an empty unit path (a document name without a unit). */
  referencesDropped?: number;
  names?: DocumentNameResolver;
  params?: Pick<ReferenceKeysParams, 'maxHeldKeysPerChunk' | 'maxCitedKeysPerChunk'>;
}

function emptyCounts(chunks: number): ReferenceBuildCounts {
  return {
    chunks,
    chunks_with_unit_path: 0,
    chunks_without_unit_path: 0,
    path_conflicts: 0,
    document_key_missing: 0,
    held: 0,
    held_capped: 0,
    cited: 0,
    cited_capped: 0,
    cited_self: 0,
    cited_ambiguous: 0,
    cited_no_document: 0,
    doc_only: 0,
  };
}

const keyIdentity = (docKey: string, unitPath: readonly string[]): string => `${docKey}\u0000${unitPath.join('\u0000')}`;

/** The held unit path of one chunk: null without a unit, 'conflict' when a level is named twice. */
function heldPath(levels: readonly string[], units: ReadonlyArray<ElementUnit>): string[] | 'conflict' | null {
  const markers = new Map<string, string>();
  for (const unit of units) {
    if (unit.marker === null || !levels.includes(unit.level)) continue;
    if (markers.has(unit.level)) return 'conflict';
    markers.set(unit.level, unit.marker);
  }
  const path: string[] = [];
  for (const level of levels) {
    const marker = markers.get(level);
    if (marker === undefined) continue;
    const element = unitPathElement(level, marker);
    if (element) path.push(element);
  }
  return path.length > 0 ? path : null;
}

/** Pure: the held (and cited) key rows of one document from the matcher answers, with the counts of what was left out. */
export function assembleReferenceKeys(input: AssembleReferenceKeysInput): { rows: ReferenceKeyRow[]; counts: ReferenceBuildCounts; truncated: number } {
  const params = input.params ?? referenceKeysParams();
  const counts = emptyCounts(input.chunks.length);
  if (input.documentKey === null) counts.document_key_missing = 1;
  const rows: ReferenceKeyRow[] = [];
  const heldByChunk = new Map<number, Set<string>>();

  input.chunks.forEach((chunk, index) => {
    const path = heldPath(input.levels, input.units[index] ?? []);
    if (path === 'conflict') {
      counts.path_conflicts += 1;
      return;
    }
    if (path === null) {
      counts.chunks_without_unit_path += 1;
      return;
    }
    counts.chunks_with_unit_path += 1;
    if (input.documentKey === null) return;
    const held = [{ docKey: input.documentKey, unitPath: path }];
    const kept = held.slice(0, params.maxHeldKeysPerChunk);
    counts.held_capped += held.length - kept.length;
    heldByChunk.set(index, new Set(kept.map((key) => keyIdentity(key.docKey, key.unitPath))));
    kept.forEach((key, ordinal) => rows.push({ chunkId: chunk.id, role: 'holds', ordinal, docKey: key.docKey, unitPath: key.unitPath }));
  });
  counts.held = rows.length;

  counts.doc_only = input.referencesDropped ?? 0;
  const names = input.names ?? createDocumentNameResolver({});
  const cited = new Map<number, Set<string>>();
  const ordered = [...(input.references ?? [])].sort((a, b) => a.inputIndex - b.inputIndex || a.start - b.start);
  for (const reference of ordered) {
    const chunk = input.chunks[reference.inputIndex];
    if (!chunk || reference.unitPath.length === 0) continue;
    let docKey: string;
    if (reference.docName !== null) {
      const resolved = names(reference.docName);
      if (resolved.kind === 'ambiguous') {
        counts.cited_ambiguous += 1;
        continue;
      }
      docKey = resolved.docKey;
    } else if (input.documentKey !== null) {
      docKey = input.documentKey;
    } else {
      counts.cited_no_document += 1;
      continue;
    }
    const identity = keyIdentity(docKey, reference.unitPath);
    const seen = cited.get(reference.inputIndex) ?? new Set<string>();
    if (seen.has(identity)) continue;
    if (heldByChunk.get(reference.inputIndex)?.has(identity)) {
      counts.cited_self += 1;
      continue;
    }
    if (seen.size >= params.maxCitedKeysPerChunk) {
      counts.cited_capped += 1;
      continue;
    }
    rows.push({ chunkId: chunk.id, role: 'cites', ordinal: seen.size, docKey, unitPath: [...reference.unitPath] });
    seen.add(identity);
    cited.set(reference.inputIndex, seen);
    counts.cited += 1;
  }
  return { rows, counts, truncated: counts.held_capped + counts.cited_capped };
}

/**
 * The document a cited name points to (D-39, one hop): an imported alias with exactly one key gives that key (two or more: ambiguous);
 * else a terminology variant with exactly one canonical gives the canonical, through the same alias step or as the key itself (two or
 * more canonicals: ambiguous); else the normalized name itself. Pure.
 */
export function createDocumentNameResolver(input: {
  aliases?: ReadonlyMap<string, readonly string[]> | null;
  terminology?: ReadonlyMap<string, readonly string[]> | null;
}): DocumentNameResolver {
  const viaAlias = (name: string): DocumentNameResolution | null => {
    const keys = [...new Set((input.aliases?.get(name) ?? []).map((key) => normalizeDocumentKey(key)).filter((key): key is string => key !== null))];
    if (keys.length === 0) return null;
    return keys.length === 1 ? { kind: 'key', docKey: keys[0]! } : { kind: 'ambiguous' };
  };
  return (raw: string): DocumentNameResolution => {
    const name = normalizeDocumentKey(raw);
    if (name === null) return { kind: 'ambiguous' };
    const alias = viaAlias(name);
    if (alias) return alias;
    const canonicals = [...new Set((input.terminology?.get(name) ?? []).map((value) => normalizeDocumentKey(value)).filter((value): value is string => value !== null))];
    if (canonicals.length > 1) return { kind: 'ambiguous' };
    if (canonicals.length === 1) return viaAlias(canonicals[0]!) ?? { kind: 'key', docKey: canonicals[0]! };
    return { kind: 'key', docKey: name };
  };
}

function patternCount(rules: ReferenceRuleSetInput, list: 'unit_patterns' | 'reference_patterns'): number {
  return Array.isArray(rules?.[list]) ? rules[list].length : 0;
}

export interface BuildReferenceKeysInput {
  /** The document's own key, normalized; null when the document has none. */
  documentKey: string | null;
  chunks: readonly ReferenceBuildChunk[];
  loaded: LoadedReferenceRuleSet;
  names?: DocumentNameResolver;
  signal: AbortSignal;
  /** Test seam; defaults to the worker matchers of plan 09-08. */
  match?: ReferenceMatchers;
}

/**
 * The key rows of one document: distinct path elements through matchUnitPatterns and chunk texts through matchReferences, lane ingest,
 * deadline build_deadline_ms, one call per batch of the worker's input caps. A rule set without patterns makes no worker call (no_rules);
 * any timeout makes the outcome timeout; an error answer throws ReferenceBuildError.
 */
export async function buildReferenceKeys(input: BuildReferenceKeysInput): Promise<ReferenceBuildOutcome> {
  input.signal.throwIfAborted();
  const rules = input.loaded.rules;
  const unitPatterns = patternCount(rules, 'unit_patterns');
  const referencePatterns = patternCount(rules, 'reference_patterns');
  if (unitPatterns === 0 && referencePatterns === 0) return { kind: 'no_rules' };
  const match = input.match ?? DEFAULT_MATCHERS;
  const params = referenceKeysParams();
  const options: ReferenceMatchOptions = { lane: 'ingest', signal: input.signal, deadlineMs: params.buildDeadlineMs };

  const unitOf = new Map<string, ElementUnit>();
  if (unitPatterns > 0) {
    const elements = [...new Set(input.chunks.flatMap((chunk) => chunk.sectionPath).filter((element) => typeof element === 'string' && element.length > 0))];
    for (let start = 0; start < elements.length; start += UNIT_ELEMENTS_PER_CALL) {
      const batch = elements.slice(start, start + UNIT_ELEMENTS_PER_CALL);
      const verdict = await match.matchUnitPatterns(rules, batch, options);
      if (verdict.kind === 'timeout') return { kind: 'timeout' };
      if (verdict.kind === 'error') throw new ReferenceBuildError(verdict.error);
      for (const unit of verdict.units) {
        const element = batch[unit.inputIndex];
        if (element !== undefined) unitOf.set(element, { level: unit.level, marker: unit.marker });
      }
    }
  }

  const references: MatchedReference[] = [];
  let dropped = 0;
  if (referencePatterns > 0) {
    for (let start = 0; start < input.chunks.length; start += REFERENCE_INPUTS_PER_CALL) {
      const batch = input.chunks.slice(start, start + REFERENCE_INPUTS_PER_CALL);
      const verdict = await match.matchReferences(
        rules,
        batch.map((chunk) => chunk.content),
        options,
      );
      if (verdict.kind === 'timeout') return { kind: 'timeout' };
      if (verdict.kind === 'error') throw new ReferenceBuildError(verdict.error);
      dropped += verdict.dropped;
      for (const reference of verdict.references) references.push({ ...reference, inputIndex: reference.inputIndex + start });
    }
  }

  const units = input.chunks.map((chunk) => chunk.sectionPath.map((element) => unitOf.get(element)).filter((unit): unit is ElementUnit => unit !== undefined));
  const assembled = assembleReferenceKeys({
    documentKey: input.documentKey,
    levels: input.loaded.levels,
    chunks: input.chunks,
    units,
    references,
    referencesDropped: dropped,
    names: input.names ?? createDocumentNameResolver({ aliases: input.loaded.aliases ?? null }),
    params,
  });
  return { kind: 'built', ...assembled };
}

function sha256(value: unknown): string {
  return createHash('sha256').update(canonicalJson(value), 'utf8').digest('hex');
}

/** The tenant part of every document stamp: builder version, rule set, aliases, terminology map and numbers file. Digests only. */
export function tenantReferenceStamp(input: { version: number; rulesDigest: string; aliasesDigest: string; terminologyVersion: string; paramsVersion: string }): string {
  return sha256({
    builder: REFERENCE_BUILDER_VERSION,
    rule_set_version: input.version,
    rules_digest: input.rulesDigest,
    aliases_digest: input.aliasesDigest,
    terminology_version: input.terminologyVersion,
    params_version: input.paramsVersion,
  });
}

/** The stamp written with one document's keys: the tenant stamp and the document's own normalized key (empty for none). */
export function documentReferenceStamp(tenantStamp: string, documentKey: string | null): string {
  return sha256({ tenant: tenantStamp, doc_key: documentKey ?? '' });
}
