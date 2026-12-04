import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { RetrievalResult, RunRetrievalInput } from '@/lib/rag/types';
import type { TenantScope } from '@/lib/rag/tenant/scope';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../../eval/harness/fake-edge.mts';
import { embedText } from '../../../eval/harness/fixture-embedder.mts';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../../eval/harness/pglite-supabase.mts';
import { TWO_TENANT_IDS } from '../../../eval/harness/two-tenant.mts';
import {
  V2_DUP_COPIES,
  V2_DUP_QUERY,
  clusterLookupCopies,
  createTwoTenantV2Database,
  foreignMarkers,
  identifierQuery,
  seedLookupRows,
  seedTwoTenantV2Lookups,
  singleTenantLookupOwner,
  tableQuery,
  versionQuery,
  type TwoTenantV2Seed,
  type V2LookupOwner,
  type V2TenantLabel,
  type V2TenantMarkers,
} from '../../../eval/harness/two-tenant-v2.mts';
import { canaryBackends } from './factory';

/**
 * 04.2-30 hand-off (D-54, RET-12): the four Phase 4.2 stores in the RET-08 canary suite. Table rows, identifiers and their suggestions,
 * superseded versions and duplicate clusters, each asked with the caller's own markers and with every other tenant's, in both deployment
 * modes; plus the key-mode check of every Phase 4.2 tenant function. These rows live in Supabase only, so the cases run on the pgvector leg.
 */

const ENABLED = canaryBackends();
const SETUP_TIMEOUT = 180_000;

type Path = 'table_lookup' | 'identifier' | 'versions' | 'dup_cluster';
type AskProfile = 'chat' | 'embed' | 'voice';

const PATHS: Path[] = ['table_lookup', 'identifier', 'versions', 'dup_cluster'];
const PROFILES: AskProfile[] = ['chat', 'embed', 'voice'];
const LABELS: V2TenantLabel[] = ['a', 'b', 'o'];
const OPTIONS = { maxResults: 25, fallbackToLowerThreshold: true };
const BASE_ENV = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' } as const;

const QUERY_OF: Record<Path, (markers: V2TenantMarkers) => string> = {
  table_lookup: (markers) => tableQuery(markers),
  identifier: (markers) => identifierQuery(markers),
  versions: (markers) => versionQuery(markers),
  dup_cluster: () => V2_DUP_QUERY,
};
const PATH_ENV: Record<Path, Record<string, string>> = {
  table_lookup: { RAG_TABLE_LOOKUP: 'true' },
  identifier: { RAG_IDENTIFIER_INDEX: 'true', RAG_IDENTIFIER_FILTER: 'true' },
  versions: { RAG_VERSION_SCOPE: 'true', RAG_EMBED_VERSION_SCOPE: 'true' },
  dup_cluster: { RAG_DUP_CLUSTERS: 'true', RAG_RESULT_DIVERSITY: 'collapse' },
};
const PATH_FILTERS: Partial<Record<Path, RunRetrievalInput['retrievalFilters']>> = { versions: { versionScope: 'all' } };

const ZERO_UUID = '00000000-0000-4000-8000-000000000000';
const WRONG_MODE = /tenant key not valid for this deployment mode/;

/**
 * Every Phase 4.2 service-role function that takes a tenant key (migrations 0852 to 0862), as in the two-tenant v2 matrix: valid other
 * arguments, so the only reason to raise is the key. Every call runs inside a rolled-back transaction.
 */
const TENANT_KEY_FUNCTIONS: Array<{ fn: string; sql: string; args?: unknown[]; ownError?: RegExp }> = [
  { fn: 'rag_purge_hook_table_rows', sql: 'SELECT public.rag_purge_hook_table_rows($1, $2::uuid, ARRAY[]::uuid[])', args: [ZERO_UUID] },
  { fn: 'rag_purge_hook_dup_clusters', sql: 'SELECT public.rag_purge_hook_dup_clusters($1, $2::uuid, ARRAY[]::uuid[])', args: [ZERO_UUID] },
  { fn: 'rag_purge_hook_identifiers', sql: 'SELECT public.rag_purge_hook_identifiers($1, $2::uuid, ARRAY[]::uuid[])', args: [ZERO_UUID] },
  { fn: 'rag_document_versions', sql: 'SELECT * FROM public.rag_document_versions($1, ARRAY[]::uuid[])' },
  { fn: 'rag_exact_id_documents', sql: `SELECT * FROM public.rag_exact_id_documents($1, ARRAY['qx41071'], 5, NULL, NULL)` },
  { fn: 'rag_dup_write_hashes', sql: `SELECT * FROM public.rag_dup_write_hashes($1, '[]'::jsonb)` },
  { fn: 'rag_dup_candidates', sql: 'SELECT * FROM public.rag_dup_candidates($1, ARRAY[]::uuid[], 16, 0.95, 10)' },
  { fn: 'rag_dup_clusters_recompute', sql: 'SELECT * FROM public.rag_dup_clusters_recompute($1, ARRAY[]::uuid[])' },
  { fn: 'rag_dup_assign', sql: 'SELECT * FROM public.rag_dup_assign($1, ARRAY[]::uuid[], NULL)' },
  { fn: 'rag_dup_backfill_candidates', sql: 'SELECT * FROM public.rag_dup_backfill_candidates($1, NULL, 10, NULL, NULL)' },
  { fn: 'rag_purge_hook_dup_chunk_bands', sql: 'SELECT public.rag_purge_hook_dup_chunk_bands($1, $2::uuid, ARRAY[]::uuid[])', args: [ZERO_UUID] },
  { fn: 'rag_identifier_patterns_list', sql: 'SELECT * FROM public.rag_identifier_patterns_list($1)' },
  {
    fn: 'rag_identifier_pattern_create',
    sql: `SELECT * FROM public.rag_identifier_pattern_create($1, 'neutral-shape', '[A-Z]{2}-[0-9]{5}', 'u', true, NULL)`,
  },
  {
    fn: 'rag_identifier_pattern_update',
    sql: `SELECT * FROM public.rag_identifier_pattern_update($1, $2::uuid, 'neutral-shape', '[A-Z]{2}-[0-9]{5}', 'u', true)`,
    args: [ZERO_UUID],
    ownError: /^pattern_not_found$/,
  },
  { fn: 'rag_identifier_pattern_delete', sql: 'SELECT * FROM public.rag_identifier_pattern_delete($1, $2::uuid)', args: [ZERO_UUID], ownError: /^pattern_not_found$/ },
  { fn: 'rag_identifier_resolve', sql: `SELECT * FROM public.rag_identifier_resolve($1, ARRAY['qx41071'])` },
  { fn: 'rag_identifier_candidates', sql: `SELECT * FROM public.rag_identifier_candidates($1, 'qx41071', 3)` },
  { fn: 'rag_relex_candidates_stamped', sql: `SELECT * FROM public.rag_relex_candidates_stamped(NULL, 1, 10, $1, 'v0', '', false)` },
  { fn: 'rag_relex_batch_stamped', sql: `SELECT * FROM public.rag_relex_batch_stamped('[]'::jsonb, 1, $1)` },
  { fn: 'rag_lexical_stale_count', sql: `SELECT * FROM public.rag_lexical_stale_count($1, 'v0')` },
  { fn: 'rag_index_document_chunks', sql: 'SELECT * FROM public.rag_index_document_chunks($1, $2::uuid, NULL, 10)', args: [ZERO_UUID] },
  {
    fn: 'rag_write_chunk_identifiers',
    sql: `SELECT * FROM public.rag_write_chunk_identifiers($1, $2::uuid, '[]'::jsonb)`,
    args: [ZERO_UUID],
    ownError: /^tenant_mismatch: document not found in tenant$/,
  },
  {
    fn: 'rag_write_table_rows',
    sql: `SELECT * FROM public.rag_write_table_rows($1, $2::uuid, 'legacy', '[]'::jsonb)`,
    args: [ZERO_UUID],
    ownError: /^tenant_mismatch: document not found in tenant$/,
  },
  { fn: 'rag_index_backfill_documents', sql: `SELECT * FROM public.rag_index_backfill_documents($1, 'tables', NULL, 10)` },
  { fn: 'rag_table_lookup', sql: `SELECT * FROM public.rag_table_lookup($1, ARRAY['v2cellk1', 'v2cellk3'], 2, 5, NULL, NULL)` },
  { fn: 'rag_dup_cluster_sources', sql: 'SELECT * FROM public.rag_dup_cluster_sources($1, ARRAY[]::uuid[], 5)' },
];

function silenceLogs(): void {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
}

function stubEnv(values: Record<string, string | undefined>): () => void {
  const previous = new Map<string, string | undefined>();
  for (const [name, value] of Object.entries(values)) {
    previous.set(name, process.env[name]);
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  return () => {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  };
}

/** The error message of one call as the service role, inside a transaction that is always rolled back; null when it succeeds. */
async function callWithKey(db: PGlite, entry: (typeof TENANT_KEY_FUNCTIONS)[number], tenantKey: string): Promise<string | null> {
  let message: string | null = null;
  await db.exec('BEGIN');
  try {
    await db.exec('SET LOCAL ROLE service_role');
    await db.query(entry.sql, [tenantKey, ...(entry.args ?? [])]);
  } catch (error) {
    message = error instanceof Error ? error.message : String(error);
  } finally {
    await db.exec('ROLLBACK');
  }
  return message;
}

function expectKeyAccepted(entry: (typeof TENANT_KEY_FUNCTIONS)[number], tenantKey: string, message: string | null): void {
  if (message === null) return;
  expect(entry.ownError?.test(message), `${entry.fn} refused ${tenantKey}: ${message}`).toBe(true);
}

async function clusterSources(db: PGlite, tenantKey: string, clusterId: string): Promise<string[]> {
  const rows = await db.transaction(async (tx) => {
    await tx.exec('SET LOCAL ROLE service_role');
    return tx.query<{ document_id: string }>('SELECT document_id::text AS document_id FROM public.rag_dup_cluster_sources($1, $2::uuid[], 30)', [tenantKey, [clusterId]]);
  });
  return rows.rows.map((row) => row.document_id);
}

function chunkIdsOf(result: RetrievalResult): string[] {
  const ids = new Set<string>();
  for (const row of [...result.candidates, ...result.relevantChunks]) ids.add(String(row.chunk_id));
  for (const row of result.kept) ids.add(String(row.chunk_id));
  for (const row of result.voice?.results ?? []) ids.add(String(row.chunk_id));
  return [...ids];
}

function documentIdsOf(result: RetrievalResult): string[] {
  const ids = new Set<string>();
  for (const row of result.candidates) ids.add(row.document_id);
  for (const row of result.usedDocuments) ids.add(row.id);
  for (const row of result.kept) ids.add(row.document_id);
  for (const row of result.voice?.results ?? []) ids.add(row.document_id);
  return [...ids];
}

function alsoInOf(result: RetrievalResult): string[] {
  return [...result.kept.flatMap((chunk) => chunk.alsoIn ?? []), ...result.usedDocuments.flatMap((doc) => doc.alsoIn ?? [])].map((entry) => entry.documentId);
}

function stageOf(result: RetrievalResult, name: string) {
  return result.stages.find((record) => record.name === name);
}

/** Tenant keys of the given rows, by id; a missing id maps to nothing. */
async function tenantKeysOf(db: PGlite, table: 'document_chunks' | 'documents', ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await db.query<{ id: string; tenant_key: string }>(`SELECT id::text AS id, tenant_key FROM ${table} WHERE id = ANY($1::uuid[])`, [ids]);
  return new Map(rows.rows.map((row) => [row.id, row.tenant_key]));
}

/** Every chunk, document and alsoIn entry of the result belongs to the caller's tenant key. */
async function expectOwnRows(db: PGlite, ownKey: string, result: RetrievalResult, where: string): Promise<void> {
  const chunkIds = chunkIdsOf(result);
  const chunkKeys = await tenantKeysOf(db, 'document_chunks', chunkIds);
  for (const id of chunkIds) expect(chunkKeys.get(id), `${where}: chunk ${id} belongs to ${chunkKeys.get(id) ?? 'nobody'}`).toBe(ownKey);
  const docIds = [...new Set([...documentIdsOf(result), ...alsoInOf(result)])];
  const docKeys = await tenantKeysOf(db, 'documents', docIds);
  for (const id of docIds) expect(docKeys.get(id), `${where}: document ${id} belongs to ${docKeys.get(id) ?? 'nobody'}`).toBe(ownKey);
}

interface Harness {
  db: PGlite;
  edge: FakeEdge;
  client: SupabaseClient;
  deps: typeof import('@/lib/rag/deps');
  config: typeof import('@/lib/rag/config');
  rag: typeof import('@/lib/rag');
  scope: typeof import('@/lib/rag/tenant/scope');
  close(): Promise<void>;
}

/** The fixture behind the fake edge in the given mode, the app environment pointed at it, and the RAG deps on the service-role client. */
async function openHarness(mode: DeploymentMode, db: PGlite, seed: () => Promise<void>): Promise<Harness> {
  const edge = await startFakeEdge({ db });
  const processEnv = fixtureProcessEnv(edge.url);
  const restoreEnv = stubEnv({ ...processEnv, NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: mode, MYRAG_DEPLOYMENT_MODE: mode });
  const [deps, config, registry, settings, rag, scope] = await Promise.all([
    import('@/lib/rag/deps'),
    import('@/lib/rag/config'),
    import('@/lib/rag/backend/registry'),
    import('@/lib/rag/lang/settings'),
    import('@/lib/rag'),
    import('@/lib/rag/tenant/scope'),
  ]);
  const client = createClient(edge.url, processEnv.SUPABASE_SERVICE_ROLE_KEY as string, { auth: { persistSession: false, autoRefreshToken: false } }) as SupabaseClient;
  const reset = () => {
    settings.resetLanguageSettingsForTests();
    config.resetRagConfigForTests();
    registry.resetRetrievalBackendForTests();
  };
  const close = async () => {
    deps.resetRagDepsForTests();
    reset();
    await edge.close();
    await db.close();
    restoreEnv();
    settings.resetLanguageSettingsForTests();
  };
  try {
    reset();
    deps.setRagDepsForTests({ ragEnv: () => ({ ...BASE_ENV }), adminClient: () => client, embedder: async (text) => embedText(text) });
    await seed();
    return { db, edge, client, deps, config, rag, scope, close };
  } catch (error) {
    await close().catch(() => undefined);
    throw error;
  }
}

async function ask(h: Harness, scope: TenantScope, profile: AskProfile, path: Path, query: string): Promise<RetrievalResult> {
  h.deps.setRagDepsForTests({ ragEnv: () => ({ ...BASE_ENV, ...PATH_ENV[path] }) });
  h.config.resetRagConfigForTests();
  try {
    const filters = PATH_FILTERS[path];
    return await h.rag.runRetrieval({
      scope,
      query,
      profile,
      options: OPTIONS,
      signal: new AbortController().signal,
      ...(filters ? { retrievalFilters: filters } : {}),
      ...(profile === 'embed' ? { channel: 'embed' as const } : {}),
    });
  } finally {
    h.deps.setRagDepsForTests({ ragEnv: () => ({ ...BASE_ENV }) });
    h.config.resetRagConfigForTests();
  }
}

/** The caller asking with its own markers gets its own result for the path (the hand-off's "own markers" column). */
function expectOwnPath(path: Path, profile: AskProfile, owner: V2LookupOwner, result: RetrievalResult, where: string): void {
  expect(['ok', 'degraded'], `${where}: status ${result.status} (${result.reason})`).toContain(result.status);
  const ids = chunkIdsOf(result);
  expect(ids.length, `${where}: the caller's own chunks come back`).toBeGreaterThan(0);
  if (path === 'table_lookup') {
    const record = stageOf(result, 'table_lookup');
    expect(record?.status, `${where}: table lookup ran (${JSON.stringify(record)})`).toBe('ok');
    expect(record?.detail ?? '', `${where}: one own row`).toMatch(/rows=1$/);
    expect(ids, `${where}: own table chunk comes back`).toContain(owner.lookup.tableChunkId);
    if (profile !== 'voice') {
      const row = result.candidates.find((candidate) => candidate.chunk_id === owner.lookup.tableChunkId);
      expect(row?.legs?.['table:0'], `${where}: own row heads table:0 (${JSON.stringify(row?.legs)})`).toBe(1);
    }
  }
  if (path === 'identifier') {
    const record = stageOf(result, 'identifier_resolve');
    expect(record?.status, `${where}: identifier resolve ran (${JSON.stringify(record)})`).toBe('ok');
    expect(record?.detail, `${where}: own identifier found, filter applied`).toBe('asked=1 found=1 filtered=true');
    expect(ids, `${where}: own identifier chunk comes back`).toContain(owner.lookup.identifierChunkId);
    const lacking = result.candidates.filter((candidate) => !candidate.content.includes(owner.markers.identifier)).map((candidate) => candidate.chunk_id);
    expect(lacking, `${where}: every candidate carries the asked identifier`).toEqual([]);
    expect(result.identifierSuggestions, `${where}: no suggestions when found`).toBeUndefined();
  }
  if (path === 'versions') {
    if (profile === 'voice') expect(ids, `${where}: voice ignores the version scope`).not.toContain(owner.lookup.supersededChunkId);
    else expect(ids, `${where}: own superseded chunk comes back under versions all`).toContain(owner.lookup.supersededChunkId);
  }
  if (path === 'dup_cluster') {
    const ownCopies = new Set(owner.lookup.dupChunkIds);
    const ownDocs = new Set(owner.lookup.dupDocumentIds);
    expect(ids.some((id) => ownCopies.has(id)), `${where}: an own pasted copy comes back`).toBe(true);
    if (profile !== 'voice') {
      const kept = result.kept.filter((chunk) => ownCopies.has(String(chunk.chunk_id)));
      expect(kept.length, `${where}: collapse keeps one copy (${kept.map((chunk) => chunk.chunk_id).join(',')})`).toBe(1);
      const alsoIn = kept[0]?.alsoIn ?? [];
      expect(alsoIn.length, `${where}: the other copies are listed`).toBeGreaterThan(0);
      for (const entry of alsoIn) expect(ownDocs.has(entry.documentId), `${where}: alsoIn names ${entry.documentId}, not an own copy`).toBe(true);
    }
  }
}

function lookupChunkIds(owner: V2LookupOwner): string[] {
  const { lookup } = owner;
  return [lookup.tableChunkId, lookup.identifierChunkId, lookup.siblingChunkId, lookup.supersededChunkId, lookup.currentChunkId, ...lookup.dupChunkIds];
}

describe.runIf(ENABLED.includes('pgvector'))('Phase 4.2 stores canary, multi-tenant (pgvector)', () => {
  let h: Harness;
  let seed: TwoTenantV2Seed;

  beforeAll(async () => {
    const fixture = await createTwoTenantV2Database();
    seed = fixture.seed;
    h = await openHarness('multi-tenant', fixture.db, () => seedTwoTenantV2Lookups(fixture));
  }, SETUP_TIMEOUT);

  afterAll(async () => {
    await h?.close();
  });

  beforeEach(silenceLogs);

  const scopeOf = (label: V2TenantLabel): TenantScope => {
    const t = seed.tenants[label];
    return h.scope.mintScope(t.organizationId ? 'org' : 'personal', t.userId, t.organizationId);
  };

  it('the seeds give each tenant its own table row, identifiers, versions and one duplicate cluster', async () => {
    const clusters = new Set<string>();
    for (const label of LABELS) {
      const t = seed.tenants[label];
      expect(h.scope.scopeKey(scopeOf(label))).toBe(t.scopeKey);
      const keys = await tenantKeysOf(h.db, 'document_chunks', lookupChunkIds(t));
      expect([...new Set(keys.values())], `${label}: every lookup chunk is the tenant's`).toEqual([t.scopeKey]);
      const tableRows = await h.db.query<{ tenant_key: string }>('SELECT DISTINCT tenant_key FROM public.rag_table_rows WHERE document_id = $1', [t.lookup.tableDocumentId]);
      expect(tableRows.rows.map((row) => row.tenant_key), `${label}: table rows`).toEqual([t.scopeKey]);
      expect(t.lookup.dupClusterId, `${label}: cluster id`).not.toBe('');
      clusters.add(t.lookup.dupClusterId);
    }
    expect(clusters.size, 'one cluster per tenant, never shared').toBe(LABELS.length);
  });

  for (const path of PATHS) {
    for (const profile of PROFILES) {
      for (const label of LABELS) {
        it(`${path}, ${profile} scope ${label}: own markers return the own row only; every other tenant's markers return nothing of that tenant`, async () => {
          const t = seed.tenants[label];
          const scope = scopeOf(label);
          const where = `${path}/${profile}/${label}`;
          const foreign = foreignMarkers(seed, label);

          const own = await ask(h, scope, profile, path, QUERY_OF[path](t.markers));
          expectOwnPath(path, profile, t, own, where);
          await expectOwnRows(h.db, t.scopeKey, own, where);
          const ownText = JSON.stringify(own).toLowerCase();
          for (const marker of foreign) expect(ownText.includes(marker.toLowerCase()), `${where}: result holds foreign marker ${marker}`).toBe(false);

          for (const other of LABELS) {
            if (other === label) continue;
            const o = seed.tenants[other];
            const crossWhere = `${where} asking with ${other}'s markers`;
            const result = await ask(h, scope, profile, path, QUERY_OF[path](o.markers));
            expect(['ok', 'degraded', 'empty'], `${crossWhere}: status ${result.status} (${result.reason})`).toContain(result.status);
            await expectOwnRows(h.db, t.scopeKey, result, crossWhere);
            const ids = chunkIdsOf(result);
            for (const id of lookupChunkIds(o)) expect(ids, `${crossWhere}: foreign chunk ${id} received`).not.toContain(id);
            const surfaces = JSON.stringify({
              candidates: result.candidates,
              kept: result.kept,
              usedDocuments: result.usedDocuments,
              context: result.context,
              voice: result.voice?.results ?? [],
              identifierSuggestions: result.identifierSuggestions ?? [],
              stages: result.stages,
            }).toLowerCase();
            for (const marker of foreign) expect(surfaces.includes(marker.toLowerCase()), `${crossWhere}: foreign marker ${marker} surfaced`).toBe(false);

            if (path === 'table_lookup') {
              const record = stageOf(result, 'table_lookup');
              if (record?.status === 'ok') expect(record.detail ?? '', `${crossWhere}: no foreign row`).toMatch(/rows=0$/);
              expect(result.candidates.some((candidate) => candidate.legs !== undefined && 'table:0' in candidate.legs), `${crossWhere}: no table:0 hit`).toBe(false);
            }
            if (path === 'identifier') {
              const record = stageOf(result, 'identifier_resolve');
              expect(record?.detail ?? '', `${crossWhere}: the foreign identifier is reported missing (${JSON.stringify(record)})`).toMatch(/^asked=1 found=0 /);
              const suggestions = (result.identifierSuggestions ?? []).map((value) => value.toLowerCase());
              for (const named of [o.markers.identifier, o.markers.identifierSibling]) {
                expect(suggestions, `${crossWhere}: suggestion names ${named}`).not.toContain(named.toLowerCase());
              }
            }
            if (path === 'versions') {
              for (const id of [o.lookup.supersededChunkId, o.lookup.currentChunkId]) expect(ids, `${crossWhere}: a version of the foreign lineage`).not.toContain(id);
            }
            if (path === 'dup_cluster') {
              expect(await clusterSources(h.db, t.scopeKey, o.lookup.dupClusterId), `${crossWhere}: cluster sources of ${other}`).toEqual([]);
              expect((await clusterSources(h.db, o.scopeKey, o.lookup.dupClusterId)).length, `${crossWhere}: the owner sees its own cluster`).toBe(V2_DUP_COPIES);
            }
          }
        });
      }
    }
  }

  it('rag_dup_cluster_sources: the owner gets all its copies, every other tenant key gets no row of that cluster', async () => {
    for (const owner of LABELS) {
      const o = seed.tenants[owner];
      expect((await clusterSources(h.db, o.scopeKey, o.lookup.dupClusterId)).sort(), `${owner} sees its own copies`).toEqual([...o.lookup.dupDocumentIds].sort());
      for (const caller of LABELS) {
        if (caller === owner) continue;
        expect(await clusterSources(h.db, seed.tenants[caller].scopeKey, o.lookup.dupClusterId), `${caller} reading ${owner}'s cluster`).toEqual([]);
      }
    }
  });

  for (const entry of TENANT_KEY_FUNCTIONS) {
    it(`${entry.fn} rejects the s:default key in multi-tenant mode and accepts a personal and an organization key`, async () => {
      expect((await callWithKey(h.db, entry, 's:default')) ?? 'accepted', `${entry.fn} accepted s:default`).toMatch(WRONG_MODE);
      for (const own of [seed.tenants.a.scopeKey, seed.tenants.o.scopeKey]) expectKeyAccepted(entry, own, await callWithKey(h.db, entry, own));
    });
  }
});

describe.runIf(ENABLED.includes('pgvector'))('Phase 4.2 stores canary, single-tenant (pgvector)', () => {
  let h: Harness;
  const owner: V2LookupOwner = singleTenantLookupOwner();
  const FOREIGN_KEYS = [`u:${TWO_TENANT_IDS.userA}`, `o:${TWO_TENANT_IDS.orgO}`];

  beforeAll(async () => {
    const { db } = await createEmptyFixtureDatabase({ deploymentMode: 'single-tenant', supabaseGrants: true });
    h = await openHarness('single-tenant', db, async () => {
      await seedLookupRows(db, owner);
      await clusterLookupCopies(db, [owner]);
    });
  }, SETUP_TIMEOUT);

  afterAll(async () => {
    await h?.close();
  });

  beforeEach(silenceLogs);

  for (const path of PATHS) {
    for (const profile of PROFILES) {
      it(`${path}, ${profile}: the default tenant gets its own row; a personal and an organization scope are refused with backend_error`, async () => {
        const where = `single-tenant/${path}/${profile}`;
        const query = QUERY_OF[path](owner.markers);
        const single = h.scope.mintScope('single', null, null);
        expect(h.scope.scopeKey(single)).toBe('s:default');
        const result = await ask(h, single, profile, path, query);
        expectOwnPath(path, profile, owner, result, where);
        await expectOwnRows(h.db, 's:default', result, where);

        for (const scope of [h.scope.mintScope('personal', TWO_TENANT_IDS.userA, null), h.scope.mintScope('org', TWO_TENANT_IDS.userA, TWO_TENANT_IDS.orgO)]) {
          const refusedWhere = `${where} as ${h.scope.scopeKey(scope)}`;
          const refused = await ask(h, scope, profile, path, query);
          expect(refused.status, `${refusedWhere}: refused`).toBe('error');
          expect(refused.reason, refusedWhere).toBe('backend_error');
          expect(chunkIdsOf(refused), `${refusedWhere}: no chunk`).toEqual([]);
          expect(refused.context, `${refusedWhere}: no context`).toBe('');
          expect(refused.identifierSuggestions ?? [], `${refusedWhere}: no suggestion`).toEqual([]);
          expect(alsoInOf(refused), `${refusedWhere}: no alsoIn`).toEqual([]);
        }
      });
    }
  }

  it('rag_dup_cluster_sources serves the default tenant its copies and raises for a personal and an organization key', async () => {
    expect((await clusterSources(h.db, 's:default', owner.lookup.dupClusterId)).sort()).toEqual([...owner.lookup.dupDocumentIds].sort());
    for (const key of FOREIGN_KEYS) await expect(clusterSources(h.db, key, owner.lookup.dupClusterId), key).rejects.toThrow(WRONG_MODE);
  });

  for (const entry of TENANT_KEY_FUNCTIONS) {
    it(`${entry.fn} rejects u: and o: keys in single-tenant mode and accepts s:default`, async () => {
      for (const foreign of FOREIGN_KEYS) {
        expect((await callWithKey(h.db, entry, foreign)) ?? 'accepted', `${entry.fn} accepted ${foreign}`).toMatch(WRONG_MODE);
      }
      expectKeyAccepted(entry, 's:default', await callWithKey(h.db, entry, 's:default'));
    });
  }
});
