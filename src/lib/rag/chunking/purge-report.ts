import { tenantHash } from '../lexical/stats-cli';
import type { ChunkingClassTotal, ChunkingStorageFact, ChunkingTenantTotal, ChunkingUsageGroup } from './purge-ops';
import type { ChunkingRetireCheck } from './profile-ops';

// Report lines of rag:chunking usage, retire and purge. Pure functions: counts, ids, class names, codes and tenant-key hashes only, never a
// raw tenant key, a hold reason or stored text.

const P = '[RAG Chunking]';

/** The classes of not-current versions, in report order; the default stale purge deletes `failed` only. */
export const NOT_CURRENT_CLASSES = ['failed', 'superseded', 'in_flight', 'held', 'deleted', 'other'] as const;

export interface RegistryProfile {
  id: string;
  docType: string;
  status: string;
  held: boolean;
  blockers: string[];
}

export interface UsageReportInput {
  groups: ChunkingUsageGroup[];
  classes: ChunkingClassTotal[];
  tenants: ChunkingTenantTotal[];
  registry: RegistryProfile[];
  storage: ChunkingStorageFact[] | null;
  storageError?: string | null;
}

function day(value: string | null): string {
  if (!value) return 'none';
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? (match[1] as string) : 'none';
}

function pairKey(id: string, docType: string): string {
  return `${id}\u0000${docType}`;
}

/** Inactive: a non-legacy profile whose registry row for the row's doc type is not active, or that has no registry row. */
function isInactive(group: { profileId: string; docType: string }, registry: Map<string, RegistryProfile>): boolean {
  if (group.profileId === 'legacy') return false;
  const row = registry.get(pairKey(group.profileId, group.docType));
  return row === undefined || row.status !== 'active';
}

export function storageValue(storage: ChunkingStorageFact[] | null, kind: string): number | null {
  if (!storage) return null;
  const fact = storage.find((entry) => entry.kind === kind);
  return fact ? fact.value : null;
}

/** HNSW indexes on document_chunks, as `<index>` names with their bytes. */
export function chunkIndexes(storage: ChunkingStorageFact[] | null): Array<{ table: string; index: string; bytes: number }> {
  return (storage ?? [])
    .filter((fact) => fact.kind === 'hnsw_index')
    .map((fact) => {
      const [table, ...rest] = fact.name.split('.');
      return { table: table ?? '', index: rest.join('.'), bytes: fact.value };
    });
}

/** The usage report: per profile, per class of not-current versions, the five totals, then the environment counts. */
export function usageLines(input: UsageReportInput): string[] {
  const lines: string[] = [];
  const registry = new Map(input.registry.map((row) => [pairKey(row.id, row.docType), row]));

  for (const tenant of input.tenants) {
    lines.push(`${P} tenant ${tenantHash(tenant.tenantKey)} documents=${tenant.documents} chunks=${tenant.chunks} parents=${tenant.parents}`);
  }

  const profiles = new Map<string, { id: string; docType: string; tenants: Set<string>; documents: number; chunks: number; withVector: number; parents: number }>();
  for (const row of input.registry) profiles.set(pairKey(row.id, row.docType), { id: row.id, docType: row.docType, tenants: new Set(), documents: 0, chunks: 0, withVector: 0, parents: 0 });
  for (const group of input.groups) {
    const key = pairKey(group.profileId, group.docType);
    const entry = profiles.get(key) ?? { id: group.profileId, docType: group.docType, tenants: new Set<string>(), documents: 0, chunks: 0, withVector: 0, parents: 0 };
    for (const tenant of group.tenants) entry.tenants.add(tenant);
    entry.documents += group.documents;
    entry.chunks += group.chunks;
    entry.withVector += group.chunksWithVector;
    entry.parents += group.parents;
    profiles.set(key, entry);
  }
  const ordered = [...profiles.entries()]
    .sort(([left], [right]) => {
      const [leftId = '', leftType = ''] = left.split('\u0000');
      const [rightId = '', rightType = ''] = right.split('\u0000');
      return `${leftType}\u0000${leftId}` < `${rightType}\u0000${rightId}` ? -1 : 1;
    })
    .map(([, entry]) => entry);
  for (const entry of ordered) {
    const row = registry.get(pairKey(entry.id, entry.docType));
    const blockers = row ? (row.blockers.length > 0 ? row.blockers.join(',') : 'none') : 'unregistered';
    lines.push(
      `${P} profile ${entry.id} doc_type=${entry.docType} status=${row?.status ?? 'unregistered'} hold=${row?.held ? 'yes' : 'no'} retire_blockers=${blockers} tenants=${entry.tenants.size} documents=${entry.documents} chunks=${entry.chunks} with_vector=${entry.withVector} parents=${entry.parents}`,
    );
  }

  for (const versionClass of NOT_CURRENT_CLASSES) {
    const members = input.groups.filter((group) => group.versionClass === versionClass);
    const total = input.classes.find((entry) => entry.versionClass === versionClass);
    const chunks = members.reduce((sum, group) => sum + group.chunks, 0);
    const withVector = members.reduce((sum, group) => sum + group.chunksWithVector, 0);
    const parents = members.reduce((sum, group) => sum + group.parents, 0);
    lines.push(
      `${P} not-current class ${versionClass} documents=${total?.documents ?? 0} chunks=${chunks} with_vector=${withVector} parents=${parents} oldest=${day(total?.oldestCreatedAt ?? null)} default_purge=${versionClass === 'failed' ? 'yes' : 'no'}`,
    );
  }

  const inactive = input.groups.filter((group) => isInactive(group, registry));
  const inactivePairs = new Set(inactive.filter((group) => group.chunks > 0).map((group) => pairKey(group.profileId, group.docType)));
  const inactiveRows = inactive.reduce((sum, group) => sum + group.chunks, 0);
  const notCurrent = input.groups.filter((group) => group.versionClass !== 'current');
  const notCurrentRows = notCurrent.reduce((sum, group) => sum + group.chunks, 0);
  const notCurrentVector = notCurrent.reduce((sum, group) => sum + group.chunksWithVector, 0);
  const overlap = inactive.filter((group) => group.versionClass !== 'current').reduce((sum, group) => sum + group.chunks, 0);
  const inactiveParents = inactive.reduce((sum, group) => sum + group.parents, 0);
  lines.push(`${P} inactive profile rows: profiles=${inactivePairs.size} rows=${inactiveRows}`);
  lines.push(`${P} not-current rows: ${notCurrentRows} with vector=${notCurrentVector} overlap=${overlap}`);
  lines.push(`${P} parents of inactive profiles: ${inactiveParents}`);

  if (input.storage === null) {
    lines.push(`${P} storage: not available (${input.storageError ?? 'unknown'})`);
    lines.push(`${P} vector index bytes: not available`);
    lines.push(`${P} database bytes: not available`);
    return lines;
  }
  const indexes = chunkIndexes(input.storage).filter((entry) => entry.table === 'document_chunks');
  for (const entry of indexes) lines.push(`${P} vector index ${entry.index} bytes=${entry.bytes}`);
  lines.push(`${P} vector index bytes: ${indexes.reduce((sum, entry) => sum + entry.bytes, 0)}`);
  lines.push(`${P} database bytes: ${storageValue(input.storage, 'database') ?? 'not available'}`);
  lines.push(`${P} vector sync targets enabled: ${storageValue(input.storage, 'sync_targets_enabled') ?? 0}`);
  lines.push(`${P} lexical statistics tenants: ${storageValue(input.storage, 'lexical_stats_tenants') ?? 0}`);
  lines.push(`${P} duplicate clusters: ${storageValue(input.storage, 'dup_clusters') ?? 0}`);
  return lines;
}

export interface ProfileRows {
  tenants: number;
  documents: number;
  chunks: number;
  withVector: number;
  parents: number;
}

/** The rows of one (profile, doc type) summed over the usage groups. */
export function profileRows(groups: ChunkingUsageGroup[], profileId: string, docType: string): ProfileRows {
  const wanted = pairKey(profileId, docType);
  const members = groups.filter((group) => pairKey(group.profileId, group.docType) === wanted);
  const tenants = new Set<string>();
  for (const group of members) for (const tenant of group.tenants) tenants.add(tenant);
  return {
    tenants: tenants.size,
    documents: members.reduce((sum, group) => sum + group.documents, 0),
    chunks: members.reduce((sum, group) => sum + group.chunks, 0),
    withVector: members.reduce((sum, group) => sum + group.chunksWithVector, 0),
    parents: members.reduce((sum, group) => sum + group.parents, 0),
  };
}

export function hostLine(host: string, mode: string): string {
  return `${P} target database host: ${host} mode=${mode}`;
}

export function retireStatusLine(check: ChunkingRetireCheck, status: string): string {
  return `${P} retire ${check.profileId} doc_type=${check.docType} status=${status} decision=${check.decision} running_build_runs=${check.runningBuildRuns} hold=${check.held ? 'yes' : 'no'}`;
}

/** The retire report before any write: status, blockers, warnings, the comparison-arm note and the rows the profile holds. */
export function retireReportLines(check: ChunkingRetireCheck, rows: ProfileRows | null): string[] {
  const lines = [
    retireStatusLine(check, check.status),
    `${P} retire blockers: ${check.blockers.length > 0 ? check.blockers.join(',') : 'none'}`,
    `${P} retire warnings: ${check.warnings.length > 0 ? check.warnings.join(',') : 'none'}`,
    `${P} note: comparison arms leave no record; hold a profile an arm still reads`,
  ];
  if (rows) {
    lines.push(`${P} rows of this profile: tenants=${rows.tenants} documents=${rows.documents} chunks=${rows.chunks} with_vector=${rows.withVector} parents=${rows.parents}`);
  }
  return lines;
}

/** After a retire: what is left to purge and the command that purges it. */
export function retireAfterLines(check: ChunkingRetireCheck, rows: ProfileRows | null): string[] {
  if (!rows) return [];
  return [
    `${P} rows left to purge: chunks=${rows.chunks} parents=${rows.parents}`,
    `${P} next: npm run rag:chunking -- purge --profile ${check.profileId} --doc-type ${check.docType} --tenant <key> | --all-tenants`,
  ];
}
