import { createHash } from 'node:crypto';
import { SemanticDetectorVerdictSchema } from '@/lib/rag-eval/contracts.generated';
import type { RpcClient } from '../backend/supabase-rpc';
import { scopeKey, type TenantScope } from '../tenant/scope';
import type { DetectorId } from './detectors';
import type { SemanticLabel, SemanticTarget } from './semantic-detector';

const TAG = '[RAG Security]';
const BATCH = 500;
const HEX64 = /^[0-9a-f]{64}$/;
const DETECTOR_ID = /^[a-z][a-z0-9_]{0,31}$/;
const VERSION_MAX = 200;
const LABELS: ReadonlySet<string> = new Set(SemanticDetectorVerdictSchema.shape.label.options);
const TARGETS: ReadonlySet<string> = new Set(SemanticDetectorVerdictSchema.shape.targets._def.schema.element.options);

/**
 * D-21: the hex sha256 of the UTF-8 bytes of the text a verdict is about; the one digest used for write and read. It equals the digest
 * inside verdictCacheKey for the same text.
 */
export function verdictTextDigest(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/** One stored verdict: hashes, ids, a label and target kinds only. There is no text field. */
export interface VerdictRow {
  textSha256: string;
  detector: DetectorId;
  detectorVersion: string;
  label: SemanticLabel;
  targets: SemanticTarget[];
}

export interface StoredVerdict {
  label: SemanticLabel;
  targets: SemanticTarget[];
}

export type VerdictStoreFailure = 'unavailable' | 'aborted';

export type VerdictReadResult = { ok: true; verdicts: Map<string, StoredVerdict> } | { ok: false; reason: VerdictStoreFailure };

export type VerdictWriteResult =
  | { ok: true; written: number; dropped: number }
  | { ok: false; reason: VerdictStoreFailure; written: number; dropped: number };

export interface VerdictStore {
  /** Stored verdicts for the digests of one tenant, detector and version; a digest without a verdict is absent from the map. */
  read(scope: TenantScope, digests: readonly string[], detector: DetectorId, version: string, signal: AbortSignal): Promise<VerdictReadResult>;
  /** Upserts verdicts of one tenant; rows outside the contract are dropped before the call and counted. */
  write(scope: TenantScope, rows: readonly VerdictRow[], signal: AbortSignal): Promise<VerdictWriteResult>;
}

class StoreRpcError extends Error {}

async function call(db: RpcClient, fn: string, args: Record<string, unknown>, signal: AbortSignal): Promise<unknown> {
  signal.throwIfAborted();
  const response = await db.rpc(fn, args).abortSignal(signal);
  if (response.error) throw new StoreRpcError(fn);
  return response.data;
}

function validTargets(value: unknown): value is SemanticTarget[] {
  return Array.isArray(value) && value.every((target) => typeof target === 'string' && TARGETS.has(target)) && new Set(value).size === value.length;
}

function validVersion(version: unknown): version is string {
  return typeof version === 'string' && version.length >= 1 && version.length <= VERSION_MAX;
}

function validRow(row: VerdictRow): boolean {
  return (
    typeof row.textSha256 === 'string' &&
    HEX64.test(row.textSha256) &&
    typeof row.detector === 'string' &&
    DETECTOR_ID.test(row.detector) &&
    validVersion(row.detectorVersion) &&
    typeof row.label === 'string' &&
    LABELS.has(row.label) &&
    validTargets(row.targets)
  );
}

function tenantOf(scope: TenantScope): string | null {
  try {
    return scopeKey(scope);
  } catch {
    return null;
  }
}

function failureOf(signal: AbortSignal): VerdictStoreFailure {
  return signal.aborted ? 'aborted' : 'unavailable';
}

/**
 * D-21, D-23: the client of rag_injection_verdicts_read and rag_injection_verdicts_write (migration 1021). The tenant comes only from
 * scopeKey(scope); every failure is a value, never a throw. Logs carry counts and reason kinds only.
 */
export function createVerdictStore(db: RpcClient | null): VerdictStore {
  return {
    async read(scope, digests, detector, version, signal) {
      const wanted = [...new Set(digests.filter((digest) => typeof digest === 'string' && HEX64.test(digest)))];
      if (wanted.length === 0) return { ok: true, verdicts: new Map() };
      if (signal.aborted) return { ok: false, reason: 'aborted' };
      const tenant = tenantOf(scope);
      if (db === null || tenant === null || !DETECTOR_ID.test(detector) || !validVersion(version)) return { ok: false, reason: 'unavailable' };
      const asked = new Set(wanted);
      const verdicts = new Map<string, StoredVerdict>();
      try {
        for (let start = 0; start < wanted.length; start += BATCH) {
          const data = await call(
            db,
            'rag_injection_verdicts_read',
            { p_tenant_key: tenant, p_text_sha256: wanted.slice(start, start + BATCH), p_detector: detector, p_detector_version: version },
            signal,
          );
          for (const raw of Array.isArray(data) ? data : []) {
            const row = raw as { text_sha256?: unknown; label?: unknown; targets?: unknown } | null;
            if (!row || typeof row.text_sha256 !== 'string' || !asked.has(row.text_sha256)) continue;
            if (typeof row.label !== 'string' || !LABELS.has(row.label) || !validTargets(row.targets)) continue;
            verdicts.set(row.text_sha256, { label: row.label as SemanticLabel, targets: [...row.targets] });
          }
        }
      } catch {
        const reason = failureOf(signal);
        if (reason === 'unavailable') console.warn(`${TAG} verdict store read failed`, { digests: wanted.length });
        return { ok: false, reason };
      }
      return { ok: true, verdicts };
    },

    async write(scope, rows, signal) {
      const valid = rows.filter(validRow);
      const dropped = rows.length - valid.length;
      if (valid.length === 0) {
        if (dropped > 0) console.warn(`${TAG} verdict store rows dropped`, { dropped });
        return { ok: true, written: 0, dropped };
      }
      if (signal.aborted) return { ok: false, reason: 'aborted', written: 0, dropped };
      const tenant = tenantOf(scope);
      if (db === null || tenant === null) {
        console.warn(`${TAG} verdict store write failed`, { rows: valid.length, written: 0, dropped, reason: 'unavailable' });
        return { ok: false, reason: 'unavailable', written: 0, dropped };
      }
      let written = 0;
      try {
        for (let start = 0; start < valid.length; start += BATCH) {
          const batch = valid.slice(start, start + BATCH).map((row) => ({
            text_sha256: row.textSha256,
            detector: row.detector,
            detector_version: row.detectorVersion,
            label: row.label,
            targets: [...row.targets],
          }));
          const data = await call(db, 'rag_injection_verdicts_write', { p_tenant_key: tenant, p_rows: batch }, signal);
          written += typeof data === 'number' && Number.isFinite(data) ? data : batch.length;
        }
      } catch {
        const reason = failureOf(signal);
        console.warn(`${TAG} verdict store write failed`, { rows: valid.length, written, dropped, reason });
        return { ok: false, reason, written, dropped };
      }
      if (dropped > 0) console.warn(`${TAG} verdict store rows dropped`, { dropped });
      return { ok: true, written, dropped };
    },
  };
}
