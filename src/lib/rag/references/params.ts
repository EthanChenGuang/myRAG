/**
 * Numbers of tenant reference keys (D-48, N9-1 to N9-5 and the key-store caps): config/rag/reference-keys.json, checked key by key
 * against fixed bounds no higher than the SQL caps. An invalid file is a configuration error and throws.
 */
import { createHash } from 'node:crypto';
import { canonicalJson } from '@/lib/rag-eval/trace';
import rawParams from '../../../../config/rag/reference-keys.json';

export interface ReferenceKeysParams {
  schemaVersion: 1;
  refListWeight: number;
  refReserveSlots: number;
  expansionTopResults: number;
  expansionMaxUnits: number;
  expansionTokenBudget: number;
  maxHeldKeysPerChunk: number;
  maxCitedKeysPerChunk: number;
  maxDocKeyChars: number;
  maxMarkerChars: number;
  maxUnitPathElements: number;
  maxReferencesPerQuestion: number;
  maxQuestionChars: number;
  maxChunkTextChars: number;
  lookupRowsPerReference: number;
  maxAliasesPerTenant: number;
  importFileMaxBytes: number;
  resolveDeadlineMs: number;
  buildDeadlineMs: number;
}

export class ReferenceKeysConfigError extends Error {
  constructor(message: string) {
    super(`[RAG References] config/rag/reference-keys.json is invalid: ${message}`);
    this.name = 'ReferenceKeysConfigError';
  }
}

const INTEGER_BOUNDS = {
  ref_reserve_slots: [0, 10],
  expansion_top_results: [1, 10],
  expansion_max_units: [0, 10],
  expansion_token_budget: [0, 4000],
  max_held_keys_per_chunk: [1, 64],
  max_cited_keys_per_chunk: [0, 32],
  max_doc_key_chars: [1, 200],
  max_marker_chars: [1, 40],
  max_unit_path_elements: [1, 8],
  max_references_per_question: [1, 8],
  max_question_chars: [1, 8000],
  max_chunk_text_chars: [1, 65536],
  lookup_rows_per_reference: [1, 50],
  max_aliases_per_tenant: [1, 5000],
  import_file_max_bytes: [1, 8388608],
  resolve_deadline_ms: [100, 5000],
  build_deadline_ms: [100, 30000],
} as const;

type IntegerKey = keyof typeof INTEGER_BOUNDS;

const KEYS = ['schema_version', 'ref_list_weight', ...Object.keys(INTEGER_BOUNDS)];

function boundedInt(raw: Record<string, unknown>, key: IntegerKey): number {
  const value = raw[key];
  const [min, max] = INTEGER_BOUNDS[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new ReferenceKeysConfigError(`${key} must be an integer from ${min} to ${max}`);
  }
  return value;
}

/** Validates a numbers object; throws ReferenceKeysConfigError naming the first bad key. */
export function parseReferenceKeysParams(raw: unknown): ReferenceKeysParams {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new ReferenceKeysConfigError('expected an object');
  const record = raw as Record<string, unknown>;
  const extra = Object.keys(record).filter((key) => !KEYS.includes(key));
  if (extra.length > 0) throw new ReferenceKeysConfigError(`unknown key ${extra.join(', ')}`);
  const missing = KEYS.filter((key) => !(key in record));
  if (missing.length > 0) throw new ReferenceKeysConfigError(`missing key ${missing.join(', ')}`);
  if (record.schema_version !== 1) throw new ReferenceKeysConfigError('schema_version must be 1');
  const weight = record.ref_list_weight;
  if (typeof weight !== 'number' || !Number.isFinite(weight) || weight <= 0 || weight > 10) {
    throw new ReferenceKeysConfigError('ref_list_weight must be a number above 0 and at most 10');
  }
  return Object.freeze({
    schemaVersion: 1,
    refListWeight: weight,
    refReserveSlots: boundedInt(record, 'ref_reserve_slots'),
    expansionTopResults: boundedInt(record, 'expansion_top_results'),
    expansionMaxUnits: boundedInt(record, 'expansion_max_units'),
    expansionTokenBudget: boundedInt(record, 'expansion_token_budget'),
    maxHeldKeysPerChunk: boundedInt(record, 'max_held_keys_per_chunk'),
    maxCitedKeysPerChunk: boundedInt(record, 'max_cited_keys_per_chunk'),
    maxDocKeyChars: boundedInt(record, 'max_doc_key_chars'),
    maxMarkerChars: boundedInt(record, 'max_marker_chars'),
    maxUnitPathElements: boundedInt(record, 'max_unit_path_elements'),
    maxReferencesPerQuestion: boundedInt(record, 'max_references_per_question'),
    maxQuestionChars: boundedInt(record, 'max_question_chars'),
    maxChunkTextChars: boundedInt(record, 'max_chunk_text_chars'),
    lookupRowsPerReference: boundedInt(record, 'lookup_rows_per_reference'),
    maxAliasesPerTenant: boundedInt(record, 'max_aliases_per_tenant'),
    importFileMaxBytes: boundedInt(record, 'import_file_max_bytes'),
    resolveDeadlineMs: boundedInt(record, 'resolve_deadline_ms'),
    buildDeadlineMs: boundedInt(record, 'build_deadline_ms'),
  });
}

function versionOf(raw: unknown): string {
  return createHash('sha256').update(canonicalJson(raw), 'utf8').digest('hex');
}

let current: { params: ReferenceKeysParams; version: string } | null = null;

function load(): { params: ReferenceKeysParams; version: string } {
  if (!current) current = { params: parseReferenceKeysParams(rawParams), version: versionOf(rawParams) };
  return current;
}

export function referenceKeysParams(): ReferenceKeysParams {
  return load().params;
}

/** SHA-256 hex of the canonical numbers file. */
export function referenceKeysParamsVersion(): string {
  return load().version;
}

/** Test hook: replace the numbers (validated) or restore the committed file with null. */
export function setReferenceKeysParamsForTests(raw: unknown | null): void {
  current = raw === null ? null : { params: parseReferenceKeysParams(raw), version: versionOf(raw) };
}
