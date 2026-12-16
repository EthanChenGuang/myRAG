import type { SupabaseClient } from '@supabase/supabase-js';
import type { JobSettingsSnapshot } from '@/lib/rag-eval/contracts.generated';
import type { RpcClient } from '../../backend/supabase-rpc';
import { getRagDeps } from '../../deps';
import { scopeKey, type TenantScope } from '../../tenant/scope';
import { loadIngestConfig, type IngestConfig, type IngestEnvInput } from '../config';
import { getIngestDeps } from '../deps';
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

/**
 * The requested flag (W-B1): RAG_IMPORT_VALIDITY read as true the way loadIngestConfig's parseFlag reads it (trimmed, lower-cased),
 * whatever RAG_INGEST_PIPELINE says. Logs nothing; the [RAG Config] warning stays loadIngestConfig's.
 */
export function importValidityRequested(env: IngestEnvInput = getIngestDeps().ingestEnv()): boolean {
  return (env.RAG_IMPORT_VALIDITY ?? '').trim().toLowerCase() === 'true';
}

/** The extract stage skips the date extraction: the switch is effective and the run carries a date (a label alone does not count). */
export function importValidityApplies(ctx: StageContext): boolean {
  return importValidityEffective(ctx.config) && (hasDate(ctx.input.importValidity) || ctx.state.traceFacts?.validity === 'import');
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
  if (carried === undefined) {
    await carryImportValidity(ctx);
    return;
  }
  if (!ctx.document || !ctx.identity) return;
  if (!importValidityEffective(ctx.config)) throw new IngestStageError('file_hash_dedup', 'validity_not_enabled');
  const checked = validateImportValidity(carried);
  if (!checked.ok) throw new IngestStageError('file_hash_dedup', checked.reason);
  if (checked.validity === null) return;
  const db = ctx.deps.db();
  if (!db) throw new IngestStageError('file_hash_dedup', 'db_unavailable');
  const outcome = await writeImportValidity(db, ctx.identity.tenantKey, ctx.document.id, checked.validity, ctx.signal);
  console.log(`${LOG} import validity applied`, { documentId: ctx.document.id, outcome, label: checked.validity.versionLabel !== undefined });
}

type CarryRow = Record<string, unknown>;

function carriedDate(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === 'string' && isIsoDate(value.slice(0, 10))) return value.slice(0, 10);
  return undefined;
}

/**
 * D-48 (09-GATES.md, "A new version of unchanged bytes"): a run that starts a new version of the same lineage (an admin type change or a
 * re-parse rebuild, both carrying the type-change state) and carries no validity of its own takes the dates and the label of the version it
 * replaces, when that version's origin is import and its file hash is present and equal to the new version's. Written with origin import
 * before any chunk; the trace fact it sets makes the extract stage skip the extraction. The switch off, another origin, a missing or
 * different file hash copy nothing. A read error fails the run as a write error does.
 */
export async function carryImportValidity(ctx: StageContext): Promise<void> {
  if (!importValidityEffective(ctx.config) || !ctx.state.typeChange || !ctx.document || !ctx.identity) return;
  const document = ctx.document;
  const identity = ctx.identity;
  let replaced: CarryRow | undefined;
  try {
    ctx.signal.throwIfAborted();
    const client = getRagDeps().adminClient() as Pick<SupabaseClient, 'from'> | null;
    if (!client) throw new Error('admin client unavailable');
    const { data, error } = await client
      .from('documents')
      .select('id, file_sha256, effective_from, effective_to, effective_dates_origin, version_label')
      .eq('tenant_key', identity.tenantKey)
      .eq('lineage_id', document.lineageId)
      .eq('is_current', true)
      .eq('status', 'ready')
      .abortSignal(ctx.signal);
    ctx.signal.throwIfAborted();
    if (error || !Array.isArray(data)) throw new Error('lookup failed');
    replaced = (data as CarryRow[]).find((row) => row.id !== document.id);
  } catch (error) {
    if (ctx.signal.aborted) throw error;
    console.error(`${LOG} import validity carry lookup failed`, { documentId: document.id });
    throw new IngestStageError('file_hash_dedup', 'validity_write_failed');
  }
  if (!replaced || replaced.effective_dates_origin !== 'import') return;
  if (typeof replaced.file_sha256 !== 'string' || replaced.file_sha256 !== identity.fileSha256) return;
  const validity: ImportValidity = {};
  const from = carriedDate(replaced.effective_from);
  const to = carriedDate(replaced.effective_to);
  if (from !== undefined) validity.effectiveFrom = from;
  if (to !== undefined) validity.effectiveTo = to;
  if (typeof replaced.version_label === 'string' && replaced.version_label !== '') validity.versionLabel = replaced.version_label;
  if (!hasDate(validity)) return;
  const db = ctx.deps.db();
  if (!db) throw new IngestStageError('file_hash_dedup', 'db_unavailable');
  await writeImportValidity(db, identity.tenantKey, document.id, validity, ctx.signal);
  ctx.state.traceFacts = { ...ctx.state.traceFacts, validity: 'import' };
  console.log(`${LOG} import validity carried`, { documentId: document.id, from: replaced.id });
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

export type UploadValidityRefusal = { ok: false; status: 400 | 403 | 503; error: string };

/**
 * For a request the unified pipeline does not ingest (legacy pipeline, temporary or non-RAG upload). Keyed on the requested flag, never the
 * effective one (W-B1): under the legacy pipeline the effective flag is false while the operator asked for the switch, so the fields are
 * refused, not dropped (the attribute precedent attributes_not_enabled). Not requested: null and nothing is read, as today.
 */
export function uploadValidityOutsideIngest(read: (name: string) => FormDataEntryValue | null): { ok: false; status: 400; error: 'validity_not_enabled' } | null {
  if (!importValidityRequested()) return null;
  const present = IMPORT_VALIDITY_FORM_FIELDS.some((name) => read(name) !== null);
  if (!present) return null;
  console.warn(`${LOG} upload validity refused`, { reason: 'validity_not_enabled' });
  return { ok: false, status: 400, error: 'validity_not_enabled' };
}

/** A form entry as a string, or a sentinel for a non-string entry (a file) that the field's own check then refuses. */
function formText(value: FormDataEntryValue | null): unknown {
  if (value === null) return undefined;
  return typeof value === 'string' ? value : { file: true };
}

function refuse(status: 400 | 403 | 503, error: string): UploadValidityRefusal {
  console.warn(`${LOG} upload validity refused`, { reason: error });
  return { ok: false, status, error };
}

/**
 * The upload routes' check (D-38, plan 09-21). Switch not effective: ok before reading any field. Otherwise the three fields are read and
 * validated (400 with the refusal word); with values present the uploader must be an admin of the upload's own tenant
 * (rag_is_tenant_admin with the scope's tenant key; 403 otherwise, 503 when the lookup fails, never an allow). The tenant and the uploader
 * come from the route's verified session and scope, never from the form.
 */
export async function checkUploadValidity(input: {
  scope: TenantScope;
  read: (name: string) => FormDataEntryValue | null;
  uploaderId: string;
  signal: AbortSignal;
}): Promise<{ ok: true; validity?: ImportValidity } | UploadValidityRefusal> {
  const deps = getIngestDeps();
  if (!importValidityEffective(loadIngestConfig(deps.ingestEnv()))) return { ok: true };
  const checked = validateImportValidity({
    effectiveFrom: formText(input.read('effective_from')),
    effectiveTo: formText(input.read('effective_to')),
    versionLabel: formText(input.read('version_label')),
  });
  if (!checked.ok) return refuse(400, checked.reason);
  if (checked.validity === null) return { ok: true };
  const db = deps.db();
  if (!db) return refuse(503, 'validity_unavailable');
  let admin: boolean | null = null;
  try {
    input.signal.throwIfAborted();
    const response = await db.rpc('rag_is_tenant_admin', { p_user: input.uploaderId, p_tenant_key: scopeKey(input.scope) }).abortSignal(input.signal);
    input.signal.throwIfAborted();
    admin = response.error ? null : booleanAnswer(response.data, 'rag_is_tenant_admin');
  } catch {
    admin = null;
  }
  if (admin === null) return refuse(503, 'validity_unavailable');
  if (!admin) return refuse(403, 'validity_not_admin');
  return { ok: true, validity: checked.validity };
}
