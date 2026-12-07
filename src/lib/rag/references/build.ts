import type { LoadedReferenceRules } from './load';
import type { MatchedReference, ReferenceMatchError, matchReferences, matchUnitPatterns } from './match';
import type { ReferenceKeysParams } from './params';

/**
 * Reference keys of one document version (CAP-07, D-12, D-39, D-48): the units each chunk holds, from its stored section path, and the
 * units its text cites, capped. Tenant patterns run only in the pattern worker of plan 09-08 (lane ingest, build deadline). No chunk row
 * is written here and nothing here logs; the caller writes the rows to the key store through rag_write_reference_keys.
 */

/** Enters every stamp: a change of the rules below makes every document's keys stale for the rebuild. */
export const REFERENCE_BUILDER_VERSION = 1;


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

export function assembleReferenceKeys(input: AssembleReferenceKeysInput): { rows: ReferenceKeyRow[]; counts: ReferenceBuildCounts; truncated: number } {
  return { rows: [], counts: emptyCounts(input.chunks.length), truncated: 0 };
}

export function createDocumentNameResolver(_input: {
  aliases?: ReadonlyMap<string, readonly string[]> | null;
  terminology?: ReadonlyMap<string, readonly string[]> | null;
}): DocumentNameResolver {
  return (name: string) => ({ kind: 'key', docKey: name });
}

export interface BuildReferenceKeysInput {
  documentKey: string | null;
  chunks: readonly ReferenceBuildChunk[];
  loaded: LoadedReferenceRuleSet;
  names?: DocumentNameResolver;
  signal: AbortSignal;
  match?: ReferenceMatchers;
}

export async function buildReferenceKeys(input: BuildReferenceKeysInput): Promise<ReferenceBuildOutcome> {
  return { kind: 'built', rows: [], counts: emptyCounts(input.chunks.length), truncated: 0 };
}

export function tenantReferenceStamp(_input: { version: number; rulesDigest: string; aliasesDigest: string; terminologyVersion: string; paramsVersion: string }): string {
  return '';
}

export function documentReferenceStamp(_tenantStamp: string, _documentKey: string | null): string {
  return '';
}
