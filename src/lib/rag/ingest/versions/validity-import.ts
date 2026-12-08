import type { SupabaseClient } from '@supabase/supabase-js';
import type { DeploymentMode } from '@/lib/deployment-mode';
import type { RpcClient } from '../../backend/supabase-rpc';
import type { TenantScope } from '../../tenant/scope';
import type { RunnerIo } from '../backfill/runners';
import type { ImportValidity } from './import-validity';

export const VALIDITY_MAX_ROWS = 50_000;

export interface ValidityFileRow {
  line: number;
  source: string;
  sourceKey: string;
  version: number;
  validity: ImportValidity;
}

export interface ValidityLineError {
  line: number;
  code: string;
}

export class ValidityFileError extends Error {
  constructor() {
    super('the validity file could not be read');
    this.name = 'ValidityFileError';
  }
}

export async function readValidityFile(_filePath: string, _options: { signal: AbortSignal }): Promise<{ rows: ValidityFileRow[]; errors: ValidityLineError[] }> {
  return { rows: [], errors: [] };
}

export interface PeriodVersion {
  version: number;
  createdAt: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
}

export function overlappingLineages(_lineages: ReadonlyArray<ReadonlyArray<PeriodVersion>>): number {
  return -1;
}

export interface ValidityStore {
  versions(tenantKey: string, source: string, sourceKeys: readonly string[], signal: AbortSignal): Promise<Array<Record<string, unknown>>>;
  chunkCount(tenantKey: string, documentId: string, signal: AbortSignal): Promise<number>;
}

export function adminValidityStore(_client: Pick<SupabaseClient, 'from'>): ValidityStore {
  return { versions: async () => [], chunkCount: async () => 0 };
}

export interface ValidityImportDeps {
  signal: AbortSignal;
  io: RunnerIo;
  store?: ValidityStore | null;
  rpc?: RpcClient | null;
  mode?: DeploymentMode;
  host?: string;
}

export async function runValidityImport(
  _input: { scope: TenantScope; file: string; apply: boolean },
  _deps: ValidityImportDeps,
): Promise<{ exitCode: 0 | 1 | 2 | 3 }> {
  return { exitCode: 1 };
}
