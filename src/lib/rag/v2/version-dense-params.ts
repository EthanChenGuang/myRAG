/**
 * Plan 09-34, numbers N34-1 and N34-2 of the query-time dense scoring of superseded versions: config/rag/version-scope-dense.json,
 * checked key by key against fixed bounds. An invalid file is a configuration error and throws. The numbers do not join the hash.
 */
import rawParams from '../../../../config/rag/version-scope-dense.json';

export interface VersionDenseParams {
  schemaVersion: 1;
  /** N34-1: texts embedded for one request, at most. */
  maxTextsPerRequest: number;
  /** N34-2: one scoring attempt ends after this many milliseconds, and never later than the search stage budget. */
  deadlineMs: number;
}

export class VersionDenseConfigError extends Error {
  constructor(message: string) {
    super(`config/rag/version-scope-dense.json is invalid: ${message}`);
    this.name = 'VersionDenseConfigError';
  }
}

const INTEGER_BOUNDS = {
  max_texts_per_request: [1, 500],
  deadline_ms: [100, 10000],
} as const;

type IntegerKey = keyof typeof INTEGER_BOUNDS;

const KEYS = ['schema_version', ...Object.keys(INTEGER_BOUNDS)];

function boundedInt(raw: Record<string, unknown>, key: IntegerKey): number {
  const value = raw[key];
  const [min, max] = INTEGER_BOUNDS[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new VersionDenseConfigError(`${key} must be an integer from ${min} to ${max}`);
  }
  return value;
}

/** Validates a numbers object; throws VersionDenseConfigError naming the first bad key. */
export function parseVersionDenseParams(raw: unknown): VersionDenseParams {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new VersionDenseConfigError('expected an object');
  const record = raw as Record<string, unknown>;
  const extra = Object.keys(record).filter((key) => !KEYS.includes(key));
  if (extra.length > 0) throw new VersionDenseConfigError(`unknown key ${extra.join(', ')}`);
  const missing = KEYS.filter((key) => !(key in record));
  if (missing.length > 0) throw new VersionDenseConfigError(`missing key ${missing.join(', ')}`);
  if (record.schema_version !== 1) throw new VersionDenseConfigError('schema_version must be 1');
  return Object.freeze({
    schemaVersion: 1,
    maxTextsPerRequest: boundedInt(record, 'max_texts_per_request'),
    deadlineMs: boundedInt(record, 'deadline_ms'),
  });
}

let current: VersionDenseParams | null = null;

export function versionDenseParams(): VersionDenseParams {
  if (!current) current = parseVersionDenseParams(rawParams);
  return current;
}

/** Test hook: replace the numbers (validated) or restore the committed file with null. */
export function setVersionDenseParamsForTests(raw: unknown | null): void {
  current = raw === null ? null : parseVersionDenseParams(raw);
}
