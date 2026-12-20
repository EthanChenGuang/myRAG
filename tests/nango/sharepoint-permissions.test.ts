import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TWO_TENANT_IDS } from '../../eval/harness/two-tenant.mts';
import { createNangoMemoryAdmin, type Row } from '../helpers/nango-memory-admin';
import { permissionCalls, permissionsPath, startFakeGraph, type FakeGraph } from '../helpers/fake-graph';
import type { AccessServiceDeps, ApplyConnectorAccessInput, ConnectorAccessResult, ConnectorPrincipal, TenantScope } from '@/lib/rag';

const processDocumentWithMetadata = vi.hoisted(() => vi.fn(async (_name: string, _content: Buffer, options: { sourceFileId: string }) => `doc-${options.sourceFileId}`));
const state = vi.hoisted(() => ({ admin: null as unknown }));

vi.mock('@/lib/nango/source-alerts', () => ({ raiseSourceAlert: vi.fn(async () => 'connection_status' as const) }));
vi.mock('@/lib/supabase', () => ({ getSupabaseAdmin: () => state.admin }));
vi.mock('@/lib/nango/client', () => ({
  getNango: () => {
    throw new Error('no Nango call expected');
  },
}));
vi.mock('@/lib/nango/document-adapter', () => ({ nangoPipeline: () => 'unified', processDocumentWithMetadata }));
vi.mock('@/lib/rag', async () => {
  const ingestScope = await vi.importActual<typeof import('@/lib/rag/tenant/ingest-scope')>('@/lib/rag/tenant/ingest-scope');
  const scopeModule = await vi.importActual<typeof import('@/lib/rag/tenant/scope')>('@/lib/rag/tenant/scope');
  return {
    CONNECTOR_MAX_PRINCIPALS: 5000,
    applyConnectorAccess: vi.fn(async () => {
      throw new Error('tests pass applyAccess');
    }),
    matchConnectorMembers: vi.fn(async () => {
      throw new Error('tests pass matchMembers');
    }),
    nangoOwnerScope: (input: { ownerUserId: string | null | undefined }) =>
      ingestScope.nangoOwnerScope({ ownerUserId: input.ownerUserId, deploymentMode: 'multi-tenant' }),
    scopeKey: scopeModule.scopeKey,
    softDeleteLineage: vi.fn(async (_scope: unknown, lineageId: string) => ({ ok: true, outcome: 'deleted', lineageId, jobId: null })),
    removeDocumentObjects: vi.fn(async () => undefined),
    queueConfigFromProcessEnv: () => ({ ingestAsync: false }),
    isPurgeTombstoned: vi.fn(async () => ({ ok: true, tombstoned: false })),
  };
});

import { syncSourcePermissions, type SyncSourcePermissionsInput } from '@/lib/nango/permission-sync';
import { isRestrictedPermissionList, mapSharePointPermissions, readItemPermissions } from '@/lib/nango/sharepoint/permissions';
import { MAX_PERMISSION_RECHECKS, PERMISSION_RETRY_BASE_MS, syncSharePointConnection, type SharePointSyncHooks } from '@/lib/nango/sharepoint/sync';
import { logger } from '@/lib/logger';

const OWNER = TWO_TENANT_IDS.userA;
const OWNER_MEMBER = '00000000-0000-4000-8000-0000000000a1';
const MEMBER = '00000000-0000-4000-8000-0000000000a2';
const GROUP_KNOWN = '00000000-0000-4000-8000-0000000000c1';
const ACCESS_GROUP = '00000000-0000-4000-8000-0000000000b1';
const SITE_GROUP_ACCESS = '00000000-0000-4000-8000-0000000000b3';
const DOCUMENT = '00000000-0000-4000-8000-0000000000d1';
const SCOPE = { mode: 'single', kind: 'single' } as unknown as TenantScope;
const ACCESS = { db: () => null, signal: new AbortController().signal } as AccessServiceDeps;
const DRIVE = 'drive-a';
const ROW_ID = '00000000-0000-4000-8000-00000000e026';
const CONNECTION = 'conn-sp-perm';
const START = `/v1.0/drives/${DRIVE}/root/delta`;
const STORED = `${START}?token=delta-0001`;

const MEMBERS: Record<string, string> = { 'owner@example.org': OWNER_MEMBER, 'member-1@example.org': MEMBER };
const GROUP_MAP: Record<string, string> = { [GROUP_KNOWN]: ACCESS_GROUP, [`site-group:${DRIVE}:3`]: SITE_GROUP_ACCESS };

const matchMembers = vi.fn(async (_scope: TenantScope, addresses: readonly string[]) => addresses.map((address) => MEMBERS[address] ?? null));

/** Mirrors rag_connector_apply_access (0925): every principal must map or the document falls back to its owner. */
function fakeApply(options: { anyoneRule?: boolean } = {}) {
  const inputs: ApplyConnectorAccessInput[] = [];
  const apply = vi.fn(async (_scope: TenantScope, input: ApplyConnectorAccessInput): Promise<ConnectorAccessResult> => {
    inputs.push(input);
    const owner = [`u:${input.ownerId}`];
    if (input.status === 'source_error') return { keys: owner, failClosed: true, reason: 'source_error' };
    const keys = new Set<string>();
    for (const principal of input.principals as ConnectorPrincipal[]) {
      if (principal.kind === 'user') {
        if (!principal.memberId) return { keys: owner, failClosed: true, reason: 'unmapped_source' };
        keys.add(`u:${principal.memberId}`);
      } else if (principal.kind === 'group') {
        const group = GROUP_MAP[principal.id];
        if (!group) return { keys: owner, failClosed: true, reason: 'unmapped_source' };
        keys.add(`g:${group}`);
      } else if (principal.kind === 'anyone') {
        if (!options.anyoneRule) return { keys: owner, failClosed: true, reason: 'unmapped_source' };
        keys.add('all');
      } else {
        return { keys: owner, failClosed: true, reason: 'unmapped_source' };
      }
    }
    if (keys.has('all')) return { keys: ['all'], failClosed: false, reason: 'source_mapped' };
    if (keys.size === 0) return { keys: owner, failClosed: false, reason: 'owner_only' };
    return { keys: [...keys].sort(), failClosed: false, reason: 'source_mapped' };
  });
  return { apply, inputs };
}

let graph: FakeGraph | undefined;

beforeEach(() => {
  matchMembers.mockClear();
  processDocumentWithMetadata.mockClear();
  for (const method of ['warn', 'error', 'log', 'debug', 'info'] as const) vi.spyOn(console, method).mockImplementation(() => {});
});

afterEach(async () => {
  const running = graph;
  graph = undefined;
  await running?.close();
  state.admin = null;
  vi.restoreAllMocks();
});

async function apply(itemId: string, options: { anyoneRule?: boolean; provider?: 'sharepoint-online' | 'one-drive' } = {}) {
  graph ??= await startFakeGraph('item-permissions');
  const { apply: applyAccess, inputs } = fakeApply(options);
  const input: SyncSourcePermissionsInput = {
    provider: options.provider ?? 'sharepoint-online',
    connectionId: CONNECTION,
    fileId: itemId,
    documentId: DOCUMENT,
    ownerUserId: OWNER_MEMBER,
    scope: SCOPE,
    graph: { transport: graph.transport(), driveId: DRIVE },
  };
  const summary = await syncSourcePermissions(input, { access: ACCESS, matchMembers, applyAccess });
  const result = await applyAccess.mock.results[applyAccess.mock.results.length - 1].value;
  return { summary, inputs, keys: (result as ConnectorAccessResult).keys };
}

describe('SharePoint item permissions to access groups (D-23)', () => {
  it('maps two grantedToV2 users and a mapped group to exactly those access groups', async () => {
    const { summary, inputs, keys } = await apply('item-mapped');
    expect(keys).toEqual([`g:${ACCESS_GROUP}`, `u:${MEMBER}`, `u:${OWNER_MEMBER}`].sort());
    expect(inputs).toHaveLength(1);
    expect(inputs[0]).toMatchObject({ provider: 'sharepoint-online', status: 'ok', documentId: DOCUMENT, ownerId: OWNER_MEMBER });
    expect(summary).toMatchObject({ failClosed: false, reason: 'source_mapped', sourceError: null });
    expect(summary.counts).toMatchObject({ user: 2, group: 1, unresolved: 0 });
    expect(permissionCalls(graph!).map((call) => call.pathAndQuery)).toEqual([permissionsPath(DRIVE, 'item-mapped')]);
  });

  it('works the same for a OneDrive connection', async () => {
    const { keys, summary } = await apply('item-mapped', { provider: 'one-drive' });
    expect(summary.failClosed).toBe(false);
    expect(keys).toContain(`g:${ACCESS_GROUP}`);
  });

  it('an unmapped group leaves the document to its owner and admins, never the whole tenant', async () => {
    const { keys, summary } = await apply('item-unmapped');
    expect(keys).toEqual([`u:${OWNER_MEMBER}`]);
    expect(keys).not.toContain('all');
    expect(summary).toMatchObject({ failClosed: true, reason: 'unmapped_source' });
  });

  it('a user outside the tenant, or one without an address, fails closed', async () => {
    for (const itemId of ['item-unknown-user', 'item-no-address']) {
      const { keys, summary } = await apply(itemId);
      expect(keys).toEqual([`u:${OWNER_MEMBER}`]);
      expect(summary.failClosed).toBe(true);
    }
    graph!.calls.length = 0;
    const { inputs, summary } = await apply('item-no-address');
    expect(summary.counts.unresolved).toBe(1);
    expect(inputs[0].principals).toContainEqual({ kind: 'user', memberId: null });
  });

  it('maps inherited permissions (inheritedFrom set) like direct ones', async () => {
    const { keys, summary } = await apply('item-inherited');
    expect(summary.failClosed).toBe(false);
    expect(keys).toEqual([`g:${ACCESS_GROUP}`, `u:${MEMBER}`, `u:${OWNER_MEMBER}`].sort());
  });

  it('names a site group by its drive so it maps through the connector map only for that drive', async () => {
    const { keys, inputs } = await apply('item-site-group');
    expect(inputs[0].principals).toContainEqual({ kind: 'group', id: `site-group:${DRIVE}:3` });
    expect(keys).toContain(`g:${SITE_GROUP_ACCESS}`);
  });

  it('prefers grantedToV2 and falls back to the deprecated grantedTo', async () => {
    const { keys } = await apply('item-legacy');
    expect(keys).toEqual([`u:${MEMBER}`, `u:${OWNER_MEMBER}`].sort());
    const principals = mapSharePointPermissions(
      [{ roles: ['read'], grantedToV2: { group: { id: GROUP_KNOWN } }, grantedTo: { user: { email: 'member-1@example.org' } } }],
      DRIVE,
    );
    expect(principals).toEqual([{ kind: 'group', id: GROUP_KNOWN }]);
  });

  it('an anonymous link maps only while the anyone sharing rule is on; an organization link always fails closed', async () => {
    expect((await apply('item-link-anonymous')).summary.failClosed).toBe(true);
    expect((await apply('item-link-anonymous', { anyoneRule: true })).keys).toEqual(['all']);
    const organization = await apply('item-link-organization', { anyoneRule: true });
    expect(organization.keys).toEqual([`u:${OWNER_MEMBER}`]);
    expect(organization.inputs[0].principals).not.toContainEqual({ kind: 'anyone' });
  });

  it('a specific-people link maps to its identities', async () => {
    const { keys, summary } = await apply('item-link-users');
    expect(summary.failClosed).toBe(false);
    expect(keys).toEqual([`u:${MEMBER}`, `u:${OWNER_MEMBER}`].sort());
  });

  it('pages @odata.nextLink and maps every page', async () => {
    const { keys } = await apply('item-paged');
    expect(keys).toEqual([`g:${ACCESS_GROUP}`, `u:${OWNER_MEMBER}`].sort());
    expect(permissionCalls(graph!)).toHaveLength(2);
  });

  it('a failed read or a cut-short page set fails closed and logs the item id only', async () => {
    const error = vi.spyOn(logger, 'error');
    const failing = await apply('item-failing');
    expect(failing.summary).toMatchObject({ failClosed: true, reason: 'source_error', sourceError: 'fetch_failed' });
    expect(failing.inputs.at(-1)).toMatchObject({ status: 'source_error', principals: [] });
    const endless = await apply('item-endless');
    expect(endless.summary).toMatchObject({ failClosed: true, sourceError: 'incomplete' });
    expect(endless.keys).toEqual([`u:${OWNER_MEMBER}`]);
    const logged = JSON.stringify(error.mock.calls);
    expect(logged).not.toMatch(/example\.org|perm-000|00000000-0000-4000-8000-0000000000c1/);
  });

  it('a list without an owner entry is the non-owner caller\'s partial view and fails closed as restricted', async () => {
    const { summary, keys } = await apply('item-restricted');
    expect(summary).toMatchObject({ failClosed: true, reason: 'source_error', sourceError: 'restricted' });
    expect(keys).toEqual([`u:${OWNER_MEMBER}`]);
    expect(isRestrictedPermissionList([{ roles: ['owner'] }])).toBe(false);
    expect(isRestrictedPermissionList([])).toBe(true);
  });

  it('refuses an item id that is not a Graph id before any request', async () => {
    graph = await startFakeGraph('item-permissions');
    await expect(readItemPermissions(graph.transport(), DRIVE, '../other')).rejects.toMatchObject({ kind: 'malformed' });
    expect(graph.calls).toHaveLength(0);
  });
});

const connectionRow = (): Row => ({
  id: ROW_ID,
  connection_id: CONNECTION,
  user_id: OWNER,
  provider: 'sharepoint-online',
  deletion_mode: null,
  metadata: { source_scope: { sites: [], drives: [{ id: DRIVE, name: 'Library A' }], folders: [] } },
});

const etag = (suffix: string) => `"{00000000-0000-0000-0000-0000000000${suffix}},1"`;

const item = (id: string, tag: string): Row => ({
  id,
  name: `${id}.txt`,
  eTag: etag(tag),
  lastModifiedDateTime: '2026-03-01T00:00:00Z',
  file: { mimeType: 'text/plain' },
  parentReference: { driveId: DRIVE, id: 'item-root', siteId: 'site-a' },
});

const NOW = Date.parse('2026-12-17T12:00:00Z');
const hoursAgo = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

const record = (fileId: string, tag: string, checkedAt: string | null = hoursAgo(1)): Row => ({
  id: `rec-${fileId}`,
  user_id: OWNER,
  connection_id: CONNECTION,
  provider: 'sharepoint-online',
  file_id: fileId,
  file_name: `${fileId}.txt`,
  document_id: `doc-${fileId}`,
  status: 'completed',
  metadata: { drive_id: DRIVE, etag: etag(tag), ...(checkedAt ? { permissions_checked_at: checkedAt } : {}) },
});

function syncHooks(applyAccess: ReturnType<typeof fakeApply>['apply'], overrides: Partial<SharePointSyncHooks> = {}): SharePointSyncHooks {
  return {
    ...overrides,
    markSourceSeen: overrides.markSourceSeen ?? vi.fn(async () => undefined),
    isSupportedFile: (name: string) => /\.txt$/i.test(name),
    ownerOnlyLabel: (userId: string) => [`u:${userId.toLowerCase()}`],
    processDocument: processDocumentWithMetadata as unknown as SharePointSyncHooks['processDocument'],
    fetchContent: vi.fn(async () => Buffer.from('neutral text')),
    syncPermissions: overrides.syncPermissions ?? (async (_admin, input, stats) => {
      const summary = await syncSourcePermissions(
        { provider: input.provider, connectionId: input.connectionId, fileId: input.fileId, documentId: input.documentId, ownerUserId: OWNER_MEMBER, scope: SCOPE, graph: { transport: input.transport, driveId: input.driveId, signal: input.signal } },
        { access: ACCESS, matchMembers, applyAccess },
      );
      if (summary.failClosed) stats.failClosed++;
      return summary;
    }),
  };
}

async function runSync(changes: Row[], records: Row[], overrides: Partial<SharePointSyncHooks> = {}) {
  await graph?.close();
  graph = await startFakeGraph('item-permissions');
  graph.respondOnce(STORED, { status: 200, body: { '@odata.deltaLink': `https://graph.microsoft.com${START}?token=delta-0002`, value: changes } });
  const memory = createNangoMemoryAdmin(
    {
      nango_connections: [connectionRow()],
      nango_sync_records: records,
      rag_source_delta_tokens: [{ connection_id: ROW_ID, feed: 'graph_delta', feed_key: DRIVE, delta_link: STORED, next_link: null }],
    },
    { storeWrites: true },
  );
  state.admin = memory.admin;
  const access = fakeApply();
  const result = await syncSharePointConnection(CONNECTION, memory.admin as never, syncHooks(access.apply, overrides), { transport: graph.transport(), now: () => NOW });
  return { result, inputs: access.inputs, memory, access };
}

describe('SharePoint sync applies item permissions (D-23)', () => {
  it('ingests a new file owner-only, then replaces its label with the mapped groups', async () => {
    const { result, inputs } = await runSync([item('item-mapped', 'a1')], []);
    expect(result.processed).toBe(1);
    const options = (processDocumentWithMetadata.mock.calls[0] as unknown as [string, Buffer, Row])[2];
    expect(options.accessKeys).toEqual([`u:${OWNER.toLowerCase()}`]);
    expect(inputs).toHaveLength(1);
    expect(inputs[0]).toMatchObject({ documentId: 'doc-item-mapped', status: 'ok' });
    expect(result.failClosed).toBe(0);
    expect(result.committedDrives).toEqual([DRIVE]);
  });

  it('re-reads a file whose eTag changed and does not re-read one whose eTag is unchanged', async () => {
    const { result, inputs } = await runSync(
      [item('item-mapped', 'a2'), item('item-unmapped', 'b1')],
      [record('item-mapped', 'a1'), record('item-unmapped', 'b1')],
    );
    expect(result.processed).toBe(1);
    expect(result.skipped).toBe(1);
    expect(permissionCalls(graph!).map((call) => call.pathAndQuery)).toEqual([permissionsPath(DRIVE, 'item-mapped')]);
    expect(inputs.map((input) => input.documentId)).toEqual(['doc-item-mapped']);
  });

  it('counts a restricted (non-owner) read under permissionsRestricted and keeps the document closed', async () => {
    const { result, inputs } = await runSync([item('item-restricted', 'c1'), item('item-mapped', 'c2')], []);
    expect(result.permissionsRestricted).toBe(1);
    expect(result.failClosed).toBe(1);
    expect(result.processed).toBe(2);
    expect(inputs.find((input) => input.documentId === 'doc-item-restricted')).toMatchObject({ status: 'source_error', principals: [] });
  });

  it('a failed permission read fails closed without failing the file', async () => {
    const { result } = await runSync([item('item-failing', 'd1')], []);
    expect(result.processed).toBe(1);
    expect(result.failClosed).toBe(1);
    expect(result.permissionsRestricted).toBe(0);
  });

  it('never sends Prefer: deltashowsharingchanges', async () => {
    await runSync([item('item-mapped', 'e1')], []);
    expect(graph!.calls.length).toBeGreaterThan(0);
    expect(graph!.calls.every((call) => !call.hasPrefer)).toBe(true);
    expect(graph!.calls.every((call) => !/deltashowsharingchanges/i.test(call.pathAndQuery))).toBe(true);
  });
});

const recordMetadata = (memory: ReturnType<typeof createNangoMemoryAdmin>, fileId: string) =>
  memory.tables.nango_sync_records.find((row) => row.file_id === fileId)!.metadata as Row;

describe('SharePoint permission recheck of unchanged items (D-20, review HR-01, MR-01, LR-01, LR-02)', () => {
  it('re-reads an unchanged item whose last read is stale and narrows it after a revoke at the source', async () => {
    const { inputs, memory, result } = await runSync([item('item-mapped', 'f1')], [record('item-mapped', 'f1', hoursAgo(30))]);
    expect(result.skipped).toBe(1);
    expect(processDocumentWithMetadata).not.toHaveBeenCalled();
    expect(inputs.map((input) => input.documentId)).toEqual(['doc-item-mapped']);
    expect(recordMetadata(memory, 'item-mapped')).toMatchObject({ etag: etag('f1'), permissions_checked_at: new Date(NOW).toISOString(), access: { reason: 'source_mapped' } });

    await graph!.close();
    graph = await startFakeGraph('item-permissions');
    graph.respondOnce(permissionsPath(DRIVE, 'item-mapped'), {
      status: 200,
      body: { value: [{ id: 'perm-00001', roles: ['owner'], grantedToV2: { user: { id: 'u-1', email: 'owner@example.org' } } }] },
    });
    const { apply: applyAccess } = fakeApply();
    const hooks = syncHooks(applyAccess);
    const memory2 = createNangoMemoryAdmin(
      {
        nango_connections: [connectionRow()],
        nango_sync_records: [record('item-mapped', 'f1', hoursAgo(25))],
        rag_source_delta_tokens: [{ connection_id: ROW_ID, feed: 'graph_delta', feed_key: DRIVE, delta_link: STORED, next_link: null }],
      },
      { storeWrites: true },
    );
    graph.respondOnce(STORED, { status: 200, body: { '@odata.deltaLink': `https://graph.microsoft.com${START}?token=delta-0003`, value: [] } });
    await syncSharePointConnection(CONNECTION, memory2.admin as never, hooks, { transport: graph.transport(), now: () => NOW });
    const keys = (await applyAccess.mock.results[0].value) as ConnectorAccessResult;
    expect(keys.keys).toEqual([`u:${OWNER_MEMBER}`]);
    expect(keys.reason).toBe('source_mapped');
  });

  it('narrows an unchanged item after its group mapping is removed', async () => {
    const saved = GROUP_MAP[GROUP_KNOWN];
    delete GROUP_MAP[GROUP_KNOWN];
    try {
      const { access, inputs } = await runSync([], [record('item-mapped', 'g1', null)]);
      expect(inputs).toHaveLength(1);
      const outcome = (await access.apply.mock.results[0].value) as ConnectorAccessResult;
      expect(outcome).toMatchObject({ keys: [`u:${OWNER_MEMBER}`], failClosed: true, reason: 'unmapped_source' });
    } finally {
      GROUP_MAP[GROUP_KNOWN] = saved;
    }
  });

  it('does not re-read an unchanged item read within the interval', async () => {
    const { inputs } = await runSync([item('item-mapped', 'h1')], [record('item-mapped', 'h1', hoursAgo(23))]);
    expect(inputs).toHaveLength(0);
    expect(permissionCalls(graph!)).toHaveLength(0);
  });

  it('a failed read on ingest keeps no read time, so the next run retries it (MR-01)', async () => {
    const { memory } = await runSync([item('item-failing', 'i1')], []);
    const metadata = recordMetadata(memory, 'item-failing');
    expect(metadata.permissions_checked_at).toBeNull();
    expect(metadata.access).toMatchObject({ sourceError: 'fetch_failed', failClosed: true });

    graph!.respondOnce(`${START}?token=delta-0002`, { status: 200, body: { '@odata.deltaLink': `https://graph.microsoft.com${START}?token=delta-0003`, value: [] } });
    graph!.calls.length = 0;
    const { apply: applyAccess, inputs } = fakeApply();
    await syncSharePointConnection(CONNECTION, memory.admin as never, syncHooks(applyAccess), { transport: graph!.transport(), now: () => NOW + 60_000 });
    expect(permissionCalls(graph!)).toHaveLength(0);
    expect(recordMetadata(memory, 'item-failing')).toMatchObject({ permissions_checked_at: null, permissions_failures: 1 });

    graph!.respondOnce(`${START}?token=delta-0003`, { status: 200, body: { '@odata.deltaLink': `https://graph.microsoft.com${START}?token=delta-0004`, value: [] } });
    await syncSharePointConnection(CONNECTION, memory.admin as never, syncHooks(applyAccess), { transport: graph!.transport(), now: () => NOW + PERMISSION_RETRY_BASE_MS });
    expect(permissionCalls(graph!).map((call) => call.pathAndQuery)).toEqual([permissionsPath(DRIVE, 'item-failing')]);
    expect(recordMetadata(memory, 'item-failing')).toMatchObject({ permissions_checked_at: null, permissions_failures: 2 });
    expect(inputs.map((input) => input.documentId)).toEqual(['doc-item-failing']);
  });

  it('reads at most MAX_PERMISSION_RECHECKS unchanged items per run, oldest read first', async () => {
    const records = Array.from({ length: MAX_PERMISSION_RECHECKS + 5 }, (_, index) => record(`item-bulk-${String(index).padStart(3, '0')}`, 'j1', hoursAgo(48 + index)));
    await runSync([], records);
    const calls = permissionCalls(graph!);
    expect(calls).toHaveLength(MAX_PERMISSION_RECHECKS);
    expect(calls[0].pathAndQuery).toBe(permissionsPath(DRIVE, `item-bulk-${String(MAX_PERMISSION_RECHECKS + 4).padStart(3, '0')}`));
  });

  it('records that never get a read time cannot starve a stale revoked share (RR-01)', async () => {
    const failing = Array.from({ length: MAX_PERMISSION_RECHECKS + 5 }, (_, index) => record(`item-gone-${String(index).padStart(3, '0')}`, 'm1', null));
    const { memory } = await runSync([], [...failing, record('item-mapped', 'm2', hoursAgo(30))]);
    expect(permissionCalls(graph!)).toHaveLength(MAX_PERMISSION_RECHECKS);
    expect(permissionCalls(graph!).some((call) => call.pathAndQuery === permissionsPath(DRIVE, 'item-mapped'))).toBe(false);
    expect(recordMetadata(memory, 'item-gone-000')).toMatchObject({ permissions_checked_at: null, permissions_failures: 1, permissions_attempted_at: new Date(NOW).toISOString() });

    // Next run: the 404 items wait out their backoff, the never-tried rest go first, then the stale share, whose revoke lands.
    graph!.calls.length = 0;
    graph!.respondOnce(`${START}?token=delta-0002`, { status: 200, body: { '@odata.deltaLink': `https://graph.microsoft.com${START}?token=delta-0003`, value: [] } });
    graph!.respondOnce(permissionsPath(DRIVE, 'item-mapped'), {
      status: 200,
      body: { value: [{ id: 'perm-00001', roles: ['owner'], grantedToV2: { user: { id: 'u-1', email: 'owner@example.org' } } }] },
    });
    const { apply: applyAccess, inputs } = fakeApply();
    await syncSharePointConnection(CONNECTION, memory.admin as never, syncHooks(applyAccess), { transport: graph!.transport(), now: () => NOW + 60_000 });
    expect(permissionCalls(graph!)).toHaveLength(6);
    const revoked = inputs.findIndex((input) => input.documentId === 'doc-item-mapped');
    expect(revoked).toBeGreaterThanOrEqual(0);
    expect(((await applyAccess.mock.results[revoked].value) as ConnectorAccessResult).keys).toEqual([`u:${OWNER_MEMBER}`]);
    expect(recordMetadata(memory, 'item-mapped')).toMatchObject({ permissions_checked_at: new Date(NOW + 60_000).toISOString(), etag: etag('m2') });
  });

  it('a hook that throws or returns null still records the attempt, so the record moves behind the others (RR-01)', async () => {
    const throwing = vi.fn(async () => {
      throw new Error('neutral failure');
    });
    const { memory } = await runSync([], [record('item-a', 'n1', null)], { syncPermissions: throwing });
    expect(recordMetadata(memory, 'item-a')).toMatchObject({ permissions_attempted_at: new Date(NOW).toISOString(), permissions_failures: 1 });
    const { memory: memory2 } = await runSync([], [record('item-b', 'n2', null)], { syncPermissions: vi.fn(async () => null) });
    expect(recordMetadata(memory2, 'item-b')).toMatchObject({ permissions_checked_at: new Date(NOW).toISOString(), permissions_failures: 0 });
  });

  it('starts no recheck within the deadline margin and cuts reads at the deadline (RR-02)', async () => {
    let clock = NOW;
    const slow = vi.fn(async (_admin: unknown, input: { signal?: AbortSignal }) => {
      clock += 46_000;
      expect(input.signal).toBeDefined();
      return null;
    });
    const records = [record('item-a', 'p1', null), record('item-b', 'p2', null)];
    graph = await startFakeGraph('item-permissions');
    graph.respondOnce(STORED, { status: 200, body: { '@odata.deltaLink': `https://graph.microsoft.com${START}?token=delta-0002`, value: [] } });
    const memory = createNangoMemoryAdmin(
      { nango_connections: [connectionRow()], nango_sync_records: records, rag_source_delta_tokens: [{ connection_id: ROW_ID, feed: 'graph_delta', feed_key: DRIVE, delta_link: STORED, next_link: null }] },
      { storeWrites: true },
    );
    const { apply: applyAccess } = fakeApply();
    await syncSharePointConnection(CONNECTION, memory.admin as never, syncHooks(applyAccess, { syncPermissions: slow as unknown as SharePointSyncHooks['syncPermissions'] }), { transport: graph.transport(), now: () => clock });
    expect(slow).toHaveBeenCalledTimes(1);
  });

  it('merges the recheck into the row as it is now, not the snapshot of the run start (RR-03)', async () => {
    let admin: ReturnType<typeof createNangoMemoryAdmin> | null = null;
    const hook = vi.fn(async () => {
      const row = admin!.tables.nango_sync_records.find((entry) => entry.file_id === 'item-a')!;
      row.metadata = { ...(row.metadata as Row), etag: etag('q9') };
      return null;
    });
    graph = await startFakeGraph('item-permissions');
    graph.respondOnce(STORED, { status: 200, body: { '@odata.deltaLink': `https://graph.microsoft.com${START}?token=delta-0002`, value: [] } });
    admin = createNangoMemoryAdmin(
      { nango_connections: [connectionRow()], nango_sync_records: [record('item-a', 'q1', null)], rag_source_delta_tokens: [{ connection_id: ROW_ID, feed: 'graph_delta', feed_key: DRIVE, delta_link: STORED, next_link: null }] },
      { storeWrites: true },
    );
    const { apply: applyAccess } = fakeApply();
    await syncSharePointConnection(CONNECTION, admin.admin as never, syncHooks(applyAccess, { syncPermissions: hook }), { transport: graph.transport(), now: () => NOW });
    expect(recordMetadata(admin, 'item-a')).toMatchObject({ etag: etag('q9'), permissions_checked_at: new Date(NOW).toISOString() });
  });

  it('runs the permission step once per file when the record update fails after it (LR-02)', async () => {
    const markSourceSeen = vi.fn(async () => {
      throw new Error('neutral failure');
    });
    const { inputs, result } = await runSync([item('item-mapped', 'k2')], [record('item-mapped', 'k1')], { markSourceSeen });
    expect(result.failed).toBe(1);
    expect(inputs).toHaveLength(1);
    expect(permissionCalls(graph!)).toHaveLength(1);
  });
});

describe('SharePoint permission mapping review fixes (MR-02, LR-03)', () => {
  it('classifies an identity with group and siteUser facets as the group', async () => {
    const { inputs, keys } = await apply('item-group-facets');
    expect(inputs[0].principals).toContainEqual({ kind: 'group', id: GROUP_KNOWN });
    expect(inputs[0].principals.filter((principal) => principal.kind === 'user')).toHaveLength(1);
    expect(keys).toEqual([`g:${ACCESS_GROUP}`, `u:${OWNER_MEMBER}`].sort());
  });

  it('an entry without a read-or-higher role is unresolved and fails closed', async () => {
    const { keys, summary } = await apply('item-no-role');
    expect(summary.counts.unresolved).toBe(1);
    expect(keys).toEqual([`u:${OWNER_MEMBER}`]);
    expect(mapSharePointPermissions([{ roles: ['custom-role'], grantedToV2: { group: { id: GROUP_KNOWN } } }], DRIVE)).toEqual([{ kind: 'unresolved' }]);
  });
});
