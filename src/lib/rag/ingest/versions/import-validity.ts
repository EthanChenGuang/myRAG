import type { RpcClient } from '../../backend/supabase-rpc';
import type { TenantScope } from '../../tenant/scope';
import type { IngestConfig, IngestEnvInput } from '../config';
import type { StageContext } from '../types';

export interface ImportValidity {
  effectiveFrom?: string;
  effectiveTo?: string;
  versionLabel?: string;
}

export type ImportValidityRefusal = 'validity_date_invalid' | 'validity_window_invalid' | 'validity_label_invalid';

export const IMPORT_VALIDITY_FORM_FIELDS = ['effective_from', 'effective_to', 'version_label'] as const;

export function validateImportValidity(_raw: { effectiveFrom?: unknown; effectiveTo?: unknown; versionLabel?: unknown }):
  | { ok: true; validity: ImportValidity | null }
  | { ok: false; reason: ImportValidityRefusal } {
  return { ok: true, validity: null };
}

export function importValidityEffective(_config: IngestConfig): boolean {
  return false;
}

export function importValidityRequested(_env?: IngestEnvInput): boolean {
  return false;
}

export function importValidityApplies(_ctx: StageContext): boolean {
  return false;
}

export async function writeImportValidity(
  _db: RpcClient,
  _tenantKey: string,
  _documentId: string,
  _validity: ImportValidity,
  _signal: AbortSignal,
): Promise<'set' | 'kept_admin' | 'label_only'> {
  return 'label_only';
}

export async function applyImportValidity(_ctx: StageContext): Promise<void> {}

export function importValidityFromSnapshot(_value: unknown): ImportValidity | undefined {
  return undefined;
}

export function importValidityToSnapshot(_value: ImportValidity | undefined): { effective_from?: string; effective_to?: string; version_label?: string } | null {
  return null;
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
