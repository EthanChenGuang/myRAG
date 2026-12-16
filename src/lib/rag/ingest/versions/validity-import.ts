import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod/v3';
import type { DeploymentMode } from '@/lib/deployment-mode';
import type { RpcClient } from '../../backend/supabase-rpc';
import { scopeKey, type TenantScope } from '../../tenant/scope';
import { BACKFILL_SOURCE } from '../backfill/run';
import type { RunnerIo } from '../backfill/runners';
import { isIsoDate } from './effective-dates';
import { scheduleRedisvlInvalidation } from '../../cache/emit';
import { IngestStageError } from '../types';
import { validateImportValidity, writeImportValidity, type ImportValidity, type ImportValidityRefusal } from './import-validity';

/**
 * The rag:validity import (CAP-04, D-38): import-supplied validity for versions already stored. A JSON Lines file keyed by source key and
 * version (optional source) is validated whole by the one rule of plan 09-18, matched against the tenant's stored versions and reported with
 * counts only; with apply each version to set is written through the setter with origin import, one version a call. The file's row frame is
 * this strict local zod/v3 schema; no Pydantic contract (decided at the 09 index reconciliation). Output carries counts, line numbers,
 * code words, document ids and a tenant hash, never a key, a date or a label.
 */

export const VALIDITY_MAX_ROWS = 50_000;
export const VALIDITY_LOOKUP_BATCH = 200;
export const VALIDITY_MAX_PRINTED_ERRORS = 50;
const LOOKUP_PAGE = 1000;

const LOG = '[RAG Validity]';

export type ValidityLineCode = 'invalid_json' | 'invalid_row' | 'empty_row' | 'duplicate_key' | 'too_many_rows' | ImportValidityRefusal;

export interface ValidityLineError {
  line: number;
  code: ValidityLineCode;
}

export interface ValidityFileRow {
  line: number;
  source: string;
  sourceKey: string;
  version: number;
  validity: ImportValidity;
}

export interface ValidityFileRead {
  rows: ValidityFileRow[];
  errors: ValidityLineError[];
}

/** The file could not be opened or read: a usage error (exit 64). */
export class ValidityFileError extends Error {
  constructor() {
    super('the validity file could not be read');
    this.name = 'ValidityFileError';
  }
}

const ValidityRowSchema = z
  .object({
    source_key: z.string().min(1),
    version: z.number().int().min(1),
    source: z.string().min(1).optional(),
    effective_from: z.string().nullable().optional(),
    effective_to: z.string().nullable().optional(),
    version_label: z.string().nullable().optional(),
  })
  .strict();

/** Streams the file line by line. Blank lines are skipped; reading stops at row VALIDITY_MAX_ROWS + 1 with too_many_rows. */
export async function readValidityFile(filePath: string, options: { signal: AbortSignal }): Promise<ValidityFileRead> {
  const rows: ValidityFileRow[] = [];
  const errors: ValidityLineError[] = [];
  const seen = new Set<string>();
  let counted = 0;
  let lineNumber = 0;
  const stream = createReadStream(filePath, { encoding: 'utf8' });
  const lines = createInterface({ input: stream, crlfDelay: Infinity });
  try {
    for await (const raw of lines) {
      lineNumber += 1;
      if (lineNumber % 1000 === 0) options.signal.throwIfAborted();
      if (raw.trim() === '') continue;
      counted += 1;
      if (counted > VALIDITY_MAX_ROWS) {
        errors.push({ line: lineNumber, code: 'too_many_rows' });
        break;
      }
      let value: unknown;
      try {
        value = JSON.parse(raw);
      } catch {
        errors.push({ line: lineNumber, code: 'invalid_json' });
        continue;
      }
      const parsed = ValidityRowSchema.safeParse(value);
      if (!parsed.success) {
        errors.push({ line: lineNumber, code: 'invalid_row' });
        continue;
      }
      const checked = validateImportValidity({
        effectiveFrom: parsed.data.effective_from,
        effectiveTo: parsed.data.effective_to,
        versionLabel: parsed.data.version_label,
      });
      if (!checked.ok) {
        errors.push({ line: lineNumber, code: checked.reason });
        continue;
      }
      if (checked.validity === null) {
        errors.push({ line: lineNumber, code: 'empty_row' });
        continue;
      }
      const source = parsed.data.source ?? BACKFILL_SOURCE;
      const identity = `${source}\u0000${parsed.data.source_key}\u0000${parsed.data.version}`;
      if (seen.has(identity)) {
        errors.push({ line: lineNumber, code: 'duplicate_key' });
        continue;
      }
      seen.add(identity);
      rows.push({ line: lineNumber, source, sourceKey: parsed.data.source_key, version: parsed.data.version, validity: checked.validity });
    }
  } catch (error) {
    if (options.signal.aborted) throw error;
    throw new ValidityFileError();
  } finally {
    lines.close();
    stream.destroy();
  }
  options.signal.throwIfAborted();
  return { rows, errors };
}

// --- The registered period rule (09-GATES.md, common definitions) ---------------------------------------------------------------------

export interface PeriodVersion {
  version: number;
  /** YYYY-MM-DD; the start of an undated version. */
  createdAt: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
}

function dayBefore(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

/**
 * Whether the periods of one lineage overlap. A version starts at effective_from or its creation date, and ends at effective_to, or the
 * day before its successor starts, or is open. Bounds are inclusive, so two periods sharing a day overlap. A successor that starts before
 * its predecessor leaves the predecessor an empty period: that inversion counts as an overlap.
 */
function lineageOverlaps(versions: ReadonlyArray<PeriodVersion>): boolean {
  const sorted = [...versions].sort((a, b) => a.version - b.version);
  const starts = sorted.map((item) => item.effectiveFrom ?? item.createdAt);
  const periods = sorted.map((item, index) => {
    const successor = starts[index + 1];
    const end = item.effectiveTo ?? (successor === undefined ? null : dayBefore(successor));
    return { start: starts[index] as string, end };
  });
  if (periods.some((period) => period.end !== null && period.end < period.start)) return true;
  for (let i = 0; i < periods.length; i += 1) {
    for (let j = i + 1; j < periods.length; j += 1) {
      const a = periods[i]!;
      const b = periods[j]!;
      if ((a.end === null || b.start <= a.end) && (b.end === null || a.start <= b.end)) return true;
    }
  }
  return false;
}

/** The number of lineages whose periods overlap by the registered period rule. Pure. */
export function overlappingLineages(lineages: ReadonlyArray<ReadonlyArray<PeriodVersion>>): number {
  return lineages.filter((versions) => lineageOverlaps(versions)).length;
}

// --- The document lookup ----------------------------------------------------------------------------------------------------------------

type Row = Record<string, unknown>;

export const VERSION_COLUMNS =
  'id, lineage_id, source_key, version, status, is_current, created_at, superseded_by, effective_from, effective_to, effective_dates_origin, version_label, file_sha256';

/** The reads the command makes; the default goes through the admin client, tests inject SQL. Every call carries the tenant key. */
export interface ValidityStore {
  /** Every version (any status) of the given source keys of one source in one tenant. */
  versions(tenantKey: string, source: string, sourceKeys: readonly string[], signal: AbortSignal): Promise<Row[]>;
  chunkCount(tenantKey: string, documentId: string, signal: AbortSignal): Promise<number>;
}

type LookupClient = Pick<SupabaseClient, 'from'>;

/** The default lookup: documents in batches of at most VALIDITY_LOOKUP_BATCH source keys, paged; chunks by a head count. */
export function adminValidityStore(client: LookupClient): ValidityStore {
  return {
    async versions(tenantKey, source, sourceKeys, signal) {
      const found: Row[] = [];
      for (let start = 0; start < sourceKeys.length; start += VALIDITY_LOOKUP_BATCH) {
        const batch = sourceKeys.slice(start, start + VALIDITY_LOOKUP_BATCH);
        for (let offset = 0; ; offset += LOOKUP_PAGE) {
          signal.throwIfAborted();
          const { data, error } = await client
            .from('documents')
            .select(VERSION_COLUMNS)
            .eq('tenant_key', tenantKey)
            .eq('source', source)
            .in('source_key', batch)
            .order('id', { ascending: true })
            .range(offset, offset + LOOKUP_PAGE - 1)
            .abortSignal(signal);
          if (error || !Array.isArray(data)) throw new Error(`${LOG} version lookup failed`);
          found.push(...(data as Row[]));
          if (data.length < LOOKUP_PAGE) break;
        }
      }
      return found;
    },
    async chunkCount(tenantKey, documentId, signal) {
      signal.throwIfAborted();
      const { count, error } = await client
        .from('document_chunks')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_key', tenantKey)
        .eq('document_id', documentId)
        .abortSignal(signal);
      if (error || typeof count !== 'number') throw new Error(`${LOG} chunk count failed`);
      return count;
    },
  };
}

interface StoredVersion {
  id: string;
  lineageId: string;
  sourceKey: string;
  version: number;
  status: string;
  createdAt: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  origin: string | null;
  versionLabel: string | null;
}

function dateOf(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === 'string' && isIsoDate(value.slice(0, 10))) return value.slice(0, 10);
  return null;
}

function storedVersion(row: Row): StoredVersion | null {
  const version = typeof row.version === 'string' ? Number(row.version) : row.version;
  if (typeof row.id !== 'string' || typeof row.source_key !== 'string' || typeof version !== 'number' || !Number.isInteger(version)) return null;
  return {
    id: row.id,
    lineageId: typeof row.lineage_id === 'string' ? row.lineage_id : row.id,
    sourceKey: row.source_key,
    version,
    status: typeof row.status === 'string' ? row.status : '',
    createdAt: dateOf(row.created_at) ?? '1970-01-01',
    effectiveFrom: dateOf(row.effective_from),
    effectiveTo: dateOf(row.effective_to),
    origin: typeof row.effective_dates_origin === 'string' ? row.effective_dates_origin : null,
    versionLabel: typeof row.version_label === 'string' ? row.version_label : null,
  };
}

// --- The report and the write loop --------------------------------------------------------------------------------------------------------

export interface ValidityReport {
  rowsRead: number;
  rowsValid: number;
  found: number;
  notFound: number;
  notReady: number;
  unchanged: number;
  toSet: number;
  labelOnly: number;
  keptAdmin: number;
  overlapping: number;
  chunksToUpdate: number;
  largestVersionChunks: number;
}

export interface VersionToSet {
  documentId: string;
  lineageId: string;
  version: number;
  validity: ImportValidity;
}

const hasDate = (validity: ImportValidity): boolean => validity.effectiveFrom !== undefined || validity.effectiveTo !== undefined;

/** A row with dates is unchanged when the stored dates came from an import and equal the row's; a label, when given, must equal too. */
function isUnchanged(stored: StoredVersion, validity: ImportValidity): boolean {
  if (validity.versionLabel !== undefined && stored.versionLabel !== validity.versionLabel) return false;
  if (!hasDate(validity)) return validity.versionLabel !== undefined;
  return stored.origin === 'import' && stored.effectiveFrom === (validity.effectiveFrom ?? null) && stored.effectiveTo === (validity.effectiveTo ?? null);
}

export function tenantHash(tenantKey: string): string {
  return createHash('sha256').update(tenantKey).digest('hex').slice(0, 12);
}

function databaseHost(): string {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return 'not configured';
  try {
    return new URL(raw).host || 'not configured';
  } catch {
    return 'not configured';
  }
}

/** The refusal lines of a file with errors: totals per code, then the first VALIDITY_MAX_PRINTED_ERRORS errors. Pure. */
export function errorReportLines(rowsRead: number, errors: readonly ValidityLineError[]): string[] {
  const perCode = new Map<string, number>();
  for (const error of errors) perCode.set(error.code, (perCode.get(error.code) ?? 0) + 1);
  const lines = [`${LOG} rows read: ${rowsRead}`, `${LOG} errors: ${errors.length}`];
  for (const code of [...perCode.keys()].sort()) lines.push(`${LOG}   ${code}: ${perCode.get(code)}`);
  for (const error of errors.slice(0, VALIDITY_MAX_PRINTED_ERRORS)) lines.push(`${LOG}   line ${error.line}: ${error.code}`);
  if (errors.length > VALIDITY_MAX_PRINTED_ERRORS) lines.push(`${LOG}   ... ${errors.length - VALIDITY_MAX_PRINTED_ERRORS} more`);
  lines.push(`${LOG} file refused: nothing was written`);
  return lines;
}

/** The report lines, counts only. Pure. */
export function reportLines(report: ValidityReport): string[] {
  return [
    `${LOG} rows read: ${report.rowsRead}`,
    `${LOG} rows valid: ${report.rowsValid}`,
    `${LOG} versions found: ${report.found}`,
    `${LOG} versions not found: ${report.notFound}`,
    `${LOG} versions not ready: ${report.notReady}`,
    `${LOG} versions unchanged: ${report.unchanged}`,
    `${LOG} versions to set: ${report.toSet}`,
    `${LOG} versions to set with a label only: ${report.labelOnly}`,
    `${LOG} versions kept by admin: ${report.keptAdmin}`,
    `${LOG} lineages that would overlap: ${report.overlapping}`,
    `${LOG} chunks to update: ${report.chunksToUpdate}`,
    `${LOG} largest version chunks: ${report.largestVersionChunks}`,
  ];
}

export interface ValidityImportInput {
  scope: TenantScope;
  file: string;
  apply: boolean;
}

export interface ValidityImportDeps {
  signal: AbortSignal;
  io: RunnerIo;
  /** Defaults to adminValidityStore over the RAG admin client. */
  store?: ValidityStore | null;
  /** The setter client; defaults to the ingest deps' database client. */
  rpc?: RpcClient | null;
  /** Defaults to the deployment mode of the environment. */
  mode?: DeploymentMode;
  /** Defaults to the host of NEXT_PUBLIC_SUPABASE_URL. */
  host?: string;
}

export type ValidityImportStatus = 'done' | 'failed' | 'report_only' | 'refused';

export interface ValidityImportOutcome {
  exitCode: 0 | 1 | 2 | 3;
  status: ValidityImportStatus;
  errors: ValidityLineError[];
  report: ValidityReport | null;
  toSet: VersionToSet[];
}

async function defaultStore(): Promise<ValidityStore | null> {
  const { getRagDeps } = await import('../../deps');
  try {
    const client = getRagDeps().adminClient() as LookupClient | null;
    return client ? adminValidityStore(client) : null;
  } catch {
    return null;
  }
}

/**
 * Reads and validates the file, looks up the tenant's versions and prints the report. Throws ValidityFileError for an unreadable file and
 * rethrows when the signal aborts; every other failure is an outcome with its exit code.
 */
export async function runValidityImport(input: ValidityImportInput, deps: ValidityImportDeps): Promise<ValidityImportOutcome> {
  const { io, signal } = deps;
  const tenantKey = scopeKey(input.scope);
  const read = await readValidityFile(input.file, { signal });
  const rowsRead = read.rows.length + read.errors.filter((error) => error.code !== 'too_many_rows').length;
  if (read.errors.length > 0) {
    const errors = [...read.errors].sort((a, b) => a.line - b.line);
    for (const line of errorReportLines(rowsRead, errors)) io.out(line);
    return { exitCode: 3, status: 'refused', errors, report: null, toSet: [] };
  }

  const store = deps.store === undefined ? await defaultStore() : deps.store;
  if (!store) {
    io.err(`${LOG} the database is not configured: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY`);
    return { exitCode: 1, status: 'failed', errors: [], report: null, toSet: [] };
  }

  const keysBySource = new Map<string, Set<string>>();
  for (const row of read.rows) {
    const keys = keysBySource.get(row.source) ?? new Set<string>();
    keys.add(row.sourceKey);
    keysBySource.set(row.source, keys);
  }
  const stored = new Map<string, StoredVersion>();
  const lineages = new Map<string, StoredVersion[]>();
  try {
    for (const [source, keys] of keysBySource) {
      for (const raw of await store.versions(tenantKey, source, [...keys], signal)) {
        const version = storedVersion(raw);
        if (!version) continue;
        stored.set(`${source}\u0000${version.sourceKey}\u0000${version.version}`, version);
        const list = lineages.get(version.lineageId) ?? [];
        list.push(version);
        lineages.set(version.lineageId, list);
      }
    }
  } catch (error) {
    if (signal.aborted) throw error;
    io.err(`${LOG} the version lookup failed; nothing was written`);
    return { exitCode: 1, status: 'failed', errors: [], report: null, toSet: [] };
  }

  const report: ValidityReport = {
    rowsRead,
    rowsValid: read.rows.length,
    found: 0,
    notFound: 0,
    notReady: 0,
    unchanged: 0,
    toSet: 0,
    labelOnly: 0,
    keptAdmin: 0,
    overlapping: 0,
    chunksToUpdate: 0,
    largestVersionChunks: 0,
  };
  const toSet: VersionToSet[] = [];
  const proposed = new Map<string, ImportValidity>();
  const namedLineages = new Set<string>();
  for (const row of read.rows) {
    const version = stored.get(`${row.source}\u0000${row.sourceKey}\u0000${row.version}`);
    if (!version) {
      report.notFound += 1;
      continue;
    }
    report.found += 1;
    if (version.status !== 'ready') {
      report.notReady += 1;
      continue;
    }
    namedLineages.add(version.lineageId);
    if (version.origin === 'admin') {
      report.keptAdmin += 1;
      continue;
    }
    if (hasDate(row.validity)) proposed.set(version.id, row.validity);
    if (isUnchanged(version, row.validity)) {
      report.unchanged += 1;
      continue;
    }
    report.toSet += 1;
    if (!hasDate(row.validity)) report.labelOnly += 1;
    toSet.push({ documentId: version.id, lineageId: version.lineageId, version: version.version, validity: row.validity });
  }
  toSet.sort((a, b) => (a.lineageId === b.lineageId ? a.version - b.version : a.lineageId < b.lineageId ? -1 : 1));

  report.overlapping = overlappingLineages(
    [...namedLineages].map((lineageId) =>
      (lineages.get(lineageId) ?? [])
        .filter((version) => version.status === 'ready')
        .map((version) => {
          const values = proposed.get(version.id);
          return {
            version: version.version,
            createdAt: version.createdAt,
            effectiveFrom: values ? (values.effectiveFrom ?? null) : version.effectiveFrom,
            effectiveTo: values ? (values.effectiveTo ?? null) : version.effectiveTo,
          };
        }),
    ),
  );

  try {
    for (const item of toSet) {
      if (!hasDate(item.validity)) continue;
      const chunks = await store.chunkCount(tenantKey, item.documentId, signal);
      report.chunksToUpdate += chunks;
      report.largestVersionChunks = Math.max(report.largestVersionChunks, chunks);
    }
  } catch (error) {
    if (signal.aborted) throw error;
    io.err(`${LOG} the chunk count failed; nothing was written`);
    return { exitCode: 1, status: 'failed', errors: [], report, toSet };
  }

  const mode = deps.mode ?? (await import('@/lib/deployment-mode')).getDeploymentMode();
  io.out(`${LOG} target database host: ${deps.host ?? databaseHost()} mode=${mode}`);
  io.out(`${LOG} tenant: ${tenantHash(tenantKey)}`);
  for (const line of reportLines(report)) io.out(line);

  if (!input.apply) {
    io.out(`${LOG} report only, nothing written`);
    return { exitCode: 2, status: 'report_only', errors: [], report, toSet };
  }
  const db = deps.rpc === undefined ? (await import('../deps')).getIngestDeps().db() : deps.rpc;
  if (!db) {
    io.err(`${LOG} the database is not configured: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY`);
    return { exitCode: 1, status: 'failed', errors: [], report, toSet };
  }
  const written = { set: 0, keptAdmin: 0, labelOnly: 0, failed: 0 };
  const setIds: string[] = [];
  for (const item of toSet) {
    try {
      const outcome = await writeImportValidity(db, tenantKey, item.documentId, item.validity, signal);
      if (outcome === 'set') written.set += 1;
      else if (outcome === 'kept_admin') written.keptAdmin += 1;
      else written.labelOnly += 1;
      setIds.push(item.documentId);
    } catch (error) {
      if (signal.aborted) throw error;
      written.failed += 1;
      io.err(`${LOG} version ${item.documentId} failed: ${error instanceof IngestStageError ? error.reason : 'validity_write_failed'}`);
    }
  }
  // The setter clears the pgvector cache rows in SQL; the RedisVL backend is told once for the versions written.
  scheduleRedisvlInvalidation(tenantKey, setIds);
  io.out(`${LOG} set: ${written.set}`);
  io.out(`${LOG} kept by admin: ${written.keptAdmin}`);
  io.out(`${LOG} label only: ${written.labelOnly}`);
  io.out(`${LOG} failed: ${written.failed}`);
  if (written.failed > 0) {
    io.err(`${LOG} versions already set stay set; running the same file again completes the import`);
    return { exitCode: 1, status: 'failed', errors: [], report, toSet };
  }
  return { exitCode: 0, status: 'done', errors: [], report, toSet };
}
