import { tenantHash } from '../lexical/stats-cli';
import type { ChunkingClassTotal, ChunkingStorageFact, ChunkingTenantTotal, ChunkingUsageGroup, PurgeCounts, PurgeEvent, PurgeScope, TenantPurge } from './purge-ops';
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

export interface PurgeReportInput {
  host: string;
  mode: string;
  scope: PurgeScope;
  tenants: TenantPurge[];
  storage: ChunkingStorageFact[] | null;
  apply: boolean;
  includeSuperseded?: boolean;
  usage?: { groups: ChunkingUsageGroup[]; classes: ChunkingClassTotal[] } | null;
}

function countsText(counts: PurgeCounts): string {
  return `documents=${counts.documents} chunks=${counts.chunks} with_vector=${counts.chunksWithVector} chunk_embeddings=${counts.chunkEmbeddings} parents=${counts.parents} table_rows=${counts.tableRows} saved_vectors=${counts.savedVectors}`;
}

/** The effect lines: what the delete triggers on document_chunks do to serving, each printed only with a count above zero. */
function effectLines(input: PurgeReportInput): string[] {
  const lines: string[] = [];
  for (const tenant of input.tenants) {
    if (tenant.scopeCentroids > 0 && tenant.before.chunks > 0) {
      lines.push(
        `${P} tenant ${tenantHash(tenant.tenantKey)} effect: scope centroids=${tenant.scopeCentroids} are all cleared by the first deleted chunk; with RAG_SCOPE_GATE on the scope gate answers unsure for this tenant until npm run rag:scope-centroids has rebuilt them`,
      );
    }
  }
  const targets = storageValue(input.storage, 'sync_targets_enabled') ?? 0;
  if (targets > 0) {
    lines.push(
      `${P} effect: vector sync targets enabled=${targets}; each purged document adds one outbox row per target, and a tenant whose outbox age passes RAG_VECTOR_SYNC_MAX_LAG_SECONDS is answered from pgvector until npm run rag:vector-sync -- drain has run`,
    );
  }
  const lexical = storageValue(input.storage, 'lexical_stats_tenants') ?? 0;
  if (lexical > 0) {
    lines.push(`${P} effect: lexical statistics tenants=${lexical}; the deleted rows are staged by the trigger and folded by this command after each tenant`);
  }
  const clusters = storageValue(input.storage, 'dup_clusters') ?? 0;
  if (clusters > 0) {
    lines.push(`${P} effect: duplicate clusters=${clusters}; clusters of deleted chunks are marked dirty until npm run rag:dup-clusters has run`);
  }
  return lines;
}

function staleClassLines(input: PurgeReportInput): string[] {
  if (input.scope.scope !== 'stale') return [];
  const lines: string[] = [];
  const purged = new Set(input.scope.classes);
  const byClass: Record<string, Record<string, number>> = {};
  for (const tenant of input.tenants) {
    for (const [cls, entry] of Object.entries(tenant.byClass)) {
      const into = byClass[cls] ?? {};
      for (const [key, value] of Object.entries(entry)) into[key] = (into[key] ?? 0) + value;
      byClass[cls] = into;
    }
  }
  for (const versionClass of NOT_CURRENT_CLASSES) {
    const members = (input.usage?.groups ?? []).filter((group) => group.versionClass === versionClass);
    const documents = input.usage?.classes.find((entry) => entry.versionClass === versionClass)?.documents ?? 0;
    const chunks = members.reduce((sum, group) => sum + group.chunks, 0);
    const withVector = members.reduce((sum, group) => sum + group.chunksWithVector, 0);
    const parents = members.reduce((sum, group) => sum + group.parents, 0);
    lines.push(
      `${P} not-current class ${versionClass} documents=${documents} chunks=${chunks} with_vector=${withVector} parents=${parents} purge=${purged.has(versionClass) ? 'yes' : 'no'} excluded=${byClass[versionClass]?.excluded ?? 0}`,
    );
  }
  const total = input.tenants.reduce(
    (sum, tenant) => {
      for (const key of Object.keys(sum) as Array<keyof PurgeCounts>) sum[key] += tenant.before[key];
      return sum;
    },
    { documents: 0, chunks: 0, chunksWithVector: 0, chunkEmbeddings: 0, parents: 0, tableRows: 0, savedVectors: 0 } as PurgeCounts,
  );
  lines.push(
    `${P} in scope: documents=${total.documents} chunks=${total.chunks} with_vector=${total.chunksWithVector} parents=${total.parents} table_rows=${total.tableRows} saved_vectors=${total.savedVectors}`,
  );
  return lines;
}

/** The purge report before any delete: host, scope, per-tenant before counts, environment counts and the effect lines. */
export function purgeReportLines(input: PurgeReportInput): string[] {
  const lines = [hostLine(input.host, input.mode)];
  if (input.scope.scope === 'profile') {
    lines.push(`${P} purge scope=profile profile=${input.scope.profileId} doc_type=${input.scope.docType} status=retired`);
  } else {
    if (input.includeSuperseded) {
      lines.push(
        `${P} warning: superseded versions are read by history retrieval (RAG_VERSION_SCOPE) and by point-in-time questions; purging them removes that history`,
      );
    }
    lines.push(`${P} purge scope=stale classes=${input.scope.classes.join(',')}`);
  }
  for (const tenant of input.tenants) lines.push(`${P} tenant ${tenantHash(tenant.tenantKey)} before: ${countsText(tenant.before)}`);
  lines.push(...staleClassLines(input));
  lines.push(`${P} vector sync targets enabled: ${storageValue(input.storage, 'sync_targets_enabled') ?? 'not available'}`);
  lines.push(`${P} lexical statistics tenants: ${storageValue(input.storage, 'lexical_stats_tenants') ?? 'not available'}`);
  lines.push(`${P} duplicate clusters: ${storageValue(input.storage, 'dup_clusters') ?? 'not available'}`);
  lines.push(...effectLines(input));
  if (!input.apply) lines.push(`${P} report only, nothing written`);
  return lines;
}

/** One line per event of the apply pass. */
export function purgeEventLines(event: PurgeEvent): string[] {
  if (event.kind === 'batch') {
    return [`${P} tenant ${tenantHash(event.tenantKey)} batch ${event.index}: documents=${event.counts.documents} chunks=${event.counts.chunks} parents=${event.counts.parents} ms=${event.ms}`];
  }
  if (event.kind === 'timeout') {
    return [
      `${P} tenant ${tenantHash(event.tenantKey)} batch ${event.index} timed out: nothing of this batch was deleted; run the same command again with a smaller --batch-size`,
    ];
  }
  if (event.kind === 'tenant_error') return [`${P} tenant ${tenantHash(event.tenantKey)} failed (${event.code ?? 'unknown'})`];
  const tenant = event.tenant;
  return [`${P} tenant ${tenantHash(tenant.tenantKey)} deleted: ${countsText(tenant.deleted)} batches=${tenant.batches} lexical_folded=${tenant.lexicalFolded}`];
}

/** The closing totals of an apply: what is left in scope. */
export function purgeAfterLines(tenants: TenantPurge[]): string[] {
  const remaining = tenants.reduce((sum, tenant) => sum + (tenant.remaining?.chunks ?? 0), 0);
  const remainingParents = tenants.reduce((sum, tenant) => sum + (tenant.remaining?.parents ?? 0), 0);
  const remainingRows = tenants.reduce(
    (sum, tenant) =>
      sum + (tenant.remaining ? tenant.remaining.chunks + tenant.remaining.parents + tenant.remaining.tableRows + tenant.remaining.savedVectors : 0),
    0,
  );
  const lines = [`${P} after: tenants=${tenants.length} chunks=${remaining} parents=${remainingParents} remaining: ${remainingRows}`];
  if (remainingRows > 0) lines.push(`${P} rows remain: run the same command again`);
  return lines;
}

/** The operator follow-up after an apply that deleted a row: REINDEX CONCURRENTLY, then VACUUM (ANALYZE), then the rebuild commands. */
export function followUpLines(storage: ChunkingStorageFact[] | null, deletedAny: boolean): string[] {
  if (!deletedAny) return [];
  const indexes = chunkIndexes(storage);
  const lines = [
    `${P} follow-up, run by the operator outside this command (neither step runs inside this command, a function or a transaction):`,
    `${P} step 6: set maintenance_work_mem for the session, then REINDEX INDEX CONCURRENTLY for each HNSW index (SHARE UPDATE EXCLUSIVE lock, reads and writes continue; needs disk for a second copy and maintenance_work_mem):`,
  ];
  if (indexes.length === 0) lines.push(`${P}   REINDEX INDEX CONCURRENTLY public.idx_document_chunks_embedding;`);
  for (const entry of indexes) lines.push(`${P}   REINDEX INDEX CONCURRENTLY public.${entry.index};`);
  lines.push(`${P}   then check that no index with the suffix _ccnew is left`);
  lines.push(`${P} step 7: VACUUM (ANALYZE) (SHARE UPDATE EXCLUSIVE lock, reads and writes continue):`);
  for (const table of ['document_chunks', 'document_parents', 'chunk_embeddings', 'rag_table_rows']) lines.push(`${P}   VACUUM (ANALYZE) public.${table};`);
  lines.push(`${P} step 8: npm run rag:chunking -- usage (the index bytes fall after step 6; the database bytes fall only after a VACUUM FULL, a separate owner decision)`);
  lines.push(`${P} step 9: npm run rag:lexstats -- check; npm run rag:scope-centroids -- --tenant <key> where the scope gate is on; npm run rag:dup-clusters where duplicate clusters are on; npm run rag:vector-sync -- drain and status where a target is enabled`);
  lines.push(`${P} guide: README_RAG_PIPELINE.md, section "Chunking profile retire and purge"`);
  return lines;
}
