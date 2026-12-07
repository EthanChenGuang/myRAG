import type { JobSettingsSnapshot } from '@/lib/rag-eval/contracts.generated';
import type { RpcClient } from '../../backend/supabase-rpc';
import type { TenantScope } from '../../tenant/scope';
import type { IngestConfig, IngestEnvInput } from '../config';
import { IngestStageError, type StageContext } from '../types';
import { isIsoDate, isValidWindow, normalizeVersionLabel } from './effective-dates';

/**
 * Validity supplied by an import (CAP-04, Phase 9): a manifest row, an upload or the import command names a version's effective dates
 * and label. The values are validated here, written on the version right after it begins and before any chunk (origin import, D-43
 * apply rule not consulted), and the date extraction is skipped for a run that carries a date. Values never enter a log line, a trace,
 * a stage detail or an error: those carry ids, outcome words and booleans only.
 */

/** At least one field set; dates YYYY-MM-DD; the label already trimmed. */
/** The JobSettingsSnapshot.import_validity field of plan 09-03. */
export type SnapshotImportValidity = NonNullable<JobSettingsSnapshot['import_validity']>;

export interface ImportValidity {
  effectiveFrom?: string;
  effectiveTo?: string;
  versionLabel?: string;
}

export type ImportValidityRefusal = 'validity_date_invalid' | 'validity_window_invalid' | 'validity_label_invalid';

export const IMPORT_VALIDITY_FORM_FIELDS = ['effective_from', 'effective_to', 'version_label'] as const;

const LOG = '[Ingest]';
const absent = (value: unknown): boolean => value === null || value === undefined;

/** One check for manifest rows, uploads and the import command; null and undefined count as absent, so does a blank label. */
export function validateImportValidity(raw: { effectiveFrom?: unknown; effectiveTo?: unknown; versionLabel?: unknown }):
  | { ok: true; validity: ImportValidity | null }
  | { ok: false; reason: ImportValidityRefusal } {
  const validity: ImportValidity = {};
  if (!absent(raw.effectiveFrom)) {
    if (!isIsoDate(raw.effectiveFrom)) return { ok: false, reason: 'validity_date_invalid' };
    validity.effectiveFrom = raw.effectiveFrom;
  }
  if (!absent(raw.effectiveTo)) {
    if (!isIsoDate(raw.effectiveTo)) return { ok: false, reason: 'validity_date_invalid' };
    validity.effectiveTo = raw.effectiveTo;
  }
  if (!isValidWindow(validity.effectiveFrom ?? null, validity.effectiveTo ?? null)) return { ok: false, reason: 'validity_window_invalid' };
  if (!absent(raw.versionLabel)) {
    if (typeof raw.versionLabel !== 'string') return { ok: false, reason: 'validity_label_invalid' };
    const label = normalizeVersionLabel(raw.versionLabel);
    if (label === false) return { ok: false, reason: 'validity_label_invalid' };
    if (label !== null) validity.versionLabel = label;
  }
  return { ok: true, validity: Object.keys(validity).length > 0 ? validity : null };
}

/** The effective switch of plan 09-02: RAG_IMPORT_VALIDITY=true under the unified ingest pipeline. */
export function importValidityEffective(config: IngestConfig): boolean {
  return config.importValidity;
}

/** A boolean function answer in the shapes PostgREST and the fixture edge give it (the shapes writer.isTenantAdmin accepts); null otherwise. */
function booleanAnswer(data: unknown, fn: string): boolean | null {
  if (typeof data === 'boolean') return data;
  if (Array.isArray(data) && data.length === 1) {
    const first: unknown = data[0];
    if (typeof first === 'boolean') return first;
    if (first && typeof first === 'object') {
      const value = (first as Record<string, unknown>)[fn];
      if (typeof value === 'boolean') return value;
    }
  }
  return null;
}

const hasDate = (validity: ImportValidity | undefined): boolean => validity?.effectiveFrom !== undefined || validity?.effectiveTo !== undefined;

export function importValidityRequested(_env?: IngestEnvInput): boolean {
  return false;
}

/** The extract stage skips the date extraction: the switch is effective and the run carries a date (a label alone does not count). */
export function importValidityApplies(ctx: StageContext): boolean {
  return importValidityEffective(ctx.config) && hasDate(ctx.input.importValidity);
}

/**
 * Writes the values on a version that is still being ingested: the dates through rag_set_document_effective_dates with origin import
 * (no confidence, no actor), then the label through rag_set_document_version_label. Used by file_hash_dedup and by the progressive final
 * begin; the tenant key is the run's verified scope. Any other outcome or an error fails the run with validity_write_failed.
 */
export async function writeImportValidity(
  db: RpcClient,
  tenantKey: string,
  documentId: string,
  validity: ImportValidity,
  signal: AbortSignal,
): Promise<'set' | 'kept_admin' | 'label_only'> {
  let outcome: 'set' | 'kept_admin' | 'label_only' = 'label_only';
  if (hasDate(validity)) {
    signal.throwIfAborted();
    const response = await db
      .rpc('rag_set_document_effective_dates', {
        p_document_id: documentId,
        p_tenant_key: tenantKey,
        p_from: validity.effectiveFrom ?? null,
        p_to: validity.effectiveTo ?? null,
        p_origin: 'import',
        p_confidence: null,
        p_actor: null,
      })
      .abortSignal(signal);
    signal.throwIfAborted();
    const rows: unknown = response.data;
    const first = Array.isArray(rows) ? (rows[0] as Record<string, unknown> | undefined) : undefined;
    const word = first?.outcome;
    if (response.error || (word !== 'set' && word !== 'kept_admin')) {
      console.error(`${LOG} import validity not stored`, { documentId, code: response.error?.code ?? null });
      throw new IngestStageError('file_hash_dedup', 'validity_write_failed');
    }
    outcome = word;
  }
  if (validity.versionLabel !== undefined) {
    signal.throwIfAborted();
    const response = await db
      .rpc('rag_set_document_version_label', { p_tenant_key: tenantKey, p_document_id: documentId, p_label: validity.versionLabel })
      .abortSignal(signal);
    signal.throwIfAborted();
    if (response.error || booleanAnswer(response.data, 'rag_set_document_version_label') !== true) {
      console.error(`${LOG} import version label not stored`, { documentId, code: response.error?.code ?? null });
      throw new IngestStageError('file_hash_dedup', 'validity_write_failed');
    }
  }
  return outcome;
}

/**
 * Stage hook: the version's document row exists and no chunk is written yet, so the chunk writers copy the dates. No values: nothing is
 * called, as today. Values while the switch is not effective (a job enqueued before it was turned off) fail the run with
 * validity_not_enabled: refused, never dropped and never replaced by extracted dates. A carried value is validated again first.
 */
export async function applyImportValidity(ctx: StageContext): Promise<void> {
  const carried = ctx.input.importValidity;
  if (carried === undefined || !ctx.document || !ctx.identity) return;
  if (!importValidityEffective(ctx.config)) throw new IngestStageError('file_hash_dedup', 'validity_not_enabled');
  const checked = validateImportValidity(carried);
  if (!checked.ok) throw new IngestStageError('file_hash_dedup', checked.reason);
  if (checked.validity === null) return;
  const db = ctx.deps.db();
  if (!db) throw new IngestStageError('file_hash_dedup', 'db_unavailable');
  const outcome = await writeImportValidity(db, ctx.identity.tenantKey, ctx.document.id, checked.validity, ctx.signal);
  console.log(`${LOG} import validity applied`, { documentId: ctx.document.id, outcome, label: checked.validity.versionLabel !== undefined });
}

/** The job settings snapshot field (plan 09-03, written by plan 09-20); undefined when absent or empty. Validated again at begin. */
export function importValidityFromSnapshot(value: unknown): ImportValidity | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = value as Partial<Record<keyof SnapshotImportValidity, unknown>>;
  const validity: ImportValidity = {};
  if (typeof raw.effective_from === 'string') validity.effectiveFrom = raw.effective_from;
  if (typeof raw.effective_to === 'string') validity.effectiveTo = raw.effective_to;
  if (typeof raw.version_label === 'string') validity.versionLabel = raw.version_label;
  return Object.keys(validity).length > 0 ? validity : undefined;
}

/** The inverse, for the backfill enqueue of plan 09-20: null for no values (the snapshot then omits the key). */
export function importValidityToSnapshot(value: ImportValidity | undefined): SnapshotImportValidity | null {
  if (value === undefined) return null;
  const snapshot: SnapshotImportValidity = {};
  if (value.effectiveFrom !== undefined) snapshot.effective_from = value.effectiveFrom;
  if (value.effectiveTo !== undefined) snapshot.effective_to = value.effectiveTo;
  if (value.versionLabel !== undefined) snapshot.version_label = value.versionLabel;
  return Object.keys(snapshot).length > 0 ? snapshot : null;
}

export function uploadValidityOutsideIngest(_read: (name: string) => FormDataEntryValue | null): { ok: false; status: 400; error: 'validity_not_enabled' } | null {
  return null;
}

export async function checkUploadValidity(_input: {
  scope: TenantScope;
  read: (name: string) => FormDataEntryValue | null;
  uploaderId: string;
  signal: AbortSignal;
}): Promise<{ ok: true; validity?: ImportValidity } | { ok: false; status: 400 | 403 | 503; error: string }> {
  return { ok: true };
}
