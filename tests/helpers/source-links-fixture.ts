import { vi } from 'vitest';
import type { FakeObjectStore } from './fake-object-store';

/**
 * Phase 5.5 source links: an in-memory `documents` and `organization_members` table, the access-scope RPC, a session holder and the
 * deployment mode, with a fake object store. `loadWithSourceLinksFixture` imports a module after mocking the session, the deployment
 * mode, the admin client and the access readiness check, and installs the store on the freshly imported object-store module.
 */

export type Row = Record<string, unknown>;
type FilterOp = 'eq' | 'neq' | 'in' | 'is' | 'not_is' | 'overlaps';
export type Filter = [op: FilterOp, column: string, value: unknown];

export const STORAGE_URL = 'https://project-ref.storage.test';

export interface SourceLinksFixtureState {
  mode: 'single-tenant' | 'multi-tenant';
  access: 'on' | 'off';
  /** The session user id, or null for no session. */
  session: string | null;
  /** When set, the session lookup throws. */
  sessionThrows: boolean;
  /** User ids that are access admins of the tenant. */
  accessAdmins: string[];
  /** Access group ids per user. */
  groups: Map<string, string[]>;
  /** Tables whose reads answer an error. */
  failTables: Set<string>;
  /** RPC names that answer an error. */
  failRpc: Set<string>;
  tables: { documents: Row[]; organization_members: Row[] } & Record<string, Row[]>;
}

export interface SeedDocument {
  id: string;
  tenantKey: string;
  lineageId?: string;
  version?: number;
  isCurrent?: boolean;
  status?: string;
  accessGroups?: string[];
  /** The stored original key; null for none. Defaults to `<tenantKey>/<lineageId>/<version>/original.<extension>`. */
  originalPath?: string | null;
  extension?: string;
  /** Whether the object exists in the store (default true when there is a key). */
  stored?: boolean;
}

export interface SourceLinksFixture {
  state: SourceLinksFixtureState;
  admin: { from(table: string): unknown; rpc(fn: string, args?: Row): unknown };
  /** Every table read, in order. */
  reads: Array<{ table: string; columns: string; filters: Filter[] }>;
  rpcCalls: string[];
  store: FakeObjectStore;
  seedDocument(doc: SeedDocument): Row;
  addMember(organizationId: string, userId: string, role?: string): void;
  reset(): void;
}

const DEFAULTS: Record<string, unknown> = {
  is_current: true,
  status: 'ready',
  access_groups: ['all'],
  version: 1,
};

function read(row: Row, column: string): unknown {
  if (column === 'lineage_id') return row.lineage_id ?? row.id;
  return column in row ? row[column] : DEFAULTS[column];
}

function matches(row: Row, filters: Filter[]): boolean {
  return filters.every(([op, column, value]) => {
    const actual = read(row, column);
    if (op === 'in') return (value as unknown[]).includes(actual);
    if (op === 'is') return (actual ?? null) === value;
    if (op === 'not_is') return (actual ?? null) !== value;
    if (op === 'neq') return actual !== value;
    if (op === 'overlaps') return Array.isArray(actual) && actual.some((key) => (value as unknown[]).includes(key));
    return actual === value;
  });
}

function project(row: Row, columns: string): Row {
  if (columns === '*') return { ...row };
  const out: Row = {};
  for (const column of columns.split(',').map((name) => name.trim())) out[column] = read(row, column);
  return out;
}

function emptyState(): SourceLinksFixtureState {
  return {
    mode: 'single-tenant',
    access: 'off',
    session: null,
    sessionThrows: false,
    accessAdmins: [],
    groups: new Map(),
    failTables: new Set(),
    failRpc: new Set(),
    tables: { documents: [], organization_members: [] },
  };
}

export function createSourceLinksFixture(store: FakeObjectStore): SourceLinksFixture {
  const fixture = {
    state: emptyState(),
    reads: [] as SourceLinksFixture['reads'],
    rpcCalls: [] as string[],
    store,
  } as SourceLinksFixture;

  function table(name: string) {
    const filters: Filter[] = [];
    let columns = '*';
    const run = () => {
      fixture.reads.push({ table: name, columns, filters: [...filters] });
      if (fixture.state.failTables.has(name)) return { data: null, error: { code: 'XX000', message: 'down' } };
      const rows = fixture.state.tables[name] ?? [];
      return { data: rows.filter((row) => matches(row, filters)).map((row) => project(row, columns)), error: null };
    };
    const builder: Record<string, unknown> = {
      select(cols = '*') {
        columns = cols;
        return builder;
      },
      abortSignal: () => builder,
      eq(column: string, value: unknown) {
        filters.push(['eq', column, value]);
        return builder;
      },
      neq(column: string, value: unknown) {
        filters.push(['neq', column, value]);
        return builder;
      },
      in(column: string, value: unknown[]) {
        filters.push(['in', column, value]);
        return builder;
      },
      is(column: string, value: unknown) {
        filters.push(['is', column, value]);
        return builder;
      },
      not(column: string, operator: string, value: unknown) {
        if (operator !== 'is') throw new Error(`fixture: unsupported not operator ${operator}`);
        filters.push(['not_is', column, value]);
        return builder;
      },
      overlaps(column: string, value: string[]) {
        filters.push(['overlaps', column, value]);
        return builder;
      },
      maybeSingle: async () => {
        const result = run();
        return { data: Array.isArray(result.data) ? (result.data[0] ?? null) : null, error: result.error };
      },
      then: (ok: (value: unknown) => unknown, bad?: (reason: unknown) => unknown) => Promise.resolve().then(run).then(ok, bad),
    };
    return builder;
  }

  function rpc(fn: string, args: Row = {}) {
    fixture.rpcCalls.push(fn);
    const respond = () => {
      if (fixture.state.failRpc.has(fn)) return { data: null, error: { code: 'XX000', message: 'down' } };
      if (fn === 'rag_resolve_access_scope') {
        const userId = String(args.p_user_id);
        const groups = fixture.state.groups.get(userId) ?? [];
        return {
          data: [{ is_admin: fixture.state.accessAdmins.includes(userId), group_ids: groups, effective_keys: ['all', ...groups.map((id) => `g:${id}`)] }],
          error: null,
        };
      }
      return { data: [], error: null };
    };
    const request = {
      abortSignal: () => request,
      then: (ok: (value: unknown) => unknown, bad?: (reason: unknown) => unknown) => Promise.resolve().then(respond).then(ok, bad),
    };
    return request;
  }

  fixture.admin = { from: table, rpc };

  fixture.seedDocument = (doc) => {
    const lineageId = doc.lineageId ?? doc.id;
    const version = doc.version ?? 1;
    const key =
      doc.originalPath === undefined ? `${doc.tenantKey}/${lineageId}/${version}/original.${doc.extension ?? 'pdf'}` : doc.originalPath;
    const row: Row = {
      id: doc.id,
      tenant_key: doc.tenantKey,
      lineage_id: lineageId,
      version,
      is_current: doc.isCurrent ?? true,
      status: doc.status ?? 'ready',
      access_groups: doc.accessGroups ?? ['all'],
      original_path: key,
    };
    fixture.state.tables.documents.push(row);
    if (key !== null && (doc.stored ?? true)) store.objects.set(key, { bytes: new Uint8Array([37, 80, 68, 70]), contentType: 'application/octet-stream' });
    return row;
  };

  fixture.addMember = (organizationId, userId, role = 'member') => {
    fixture.state.tables.organization_members.push({ organization_id: organizationId, user_id: userId, role });
  };

  fixture.reset = () => {
    fixture.state = emptyState();
    fixture.reads.length = 0;
    fixture.rpcCalls.length = 0;
    store.objects.clear();
    store.calls.length = 0;
    store.signCalls.length = 0;
    store.heal();
  };

  return fixture;
}

/**
 * Imports `path` with the fixture behind the session, the deployment mode, the admin client and access readiness, and installs the
 * fixture's store and deps on the fresh module graph.
 */
export async function loadWithSourceLinksFixture<T>(fixture: SourceLinksFixture, path: string): Promise<T> {
  vi.resetModules();
  vi.doMock('@/lib/deployment-mode', () => ({
    getDeploymentMode: () => fixture.state.mode,
    isMultiTenant: () => fixture.state.mode === 'multi-tenant',
    isSingleTenant: () => fixture.state.mode === 'single-tenant',
  }));
  vi.doMock('@/lib/supabase/server', () => ({
    createClient: async () => ({
      auth: {
        getUser: async () => {
          if (fixture.state.sessionThrows) throw new Error('auth down');
          return { data: { user: fixture.state.session ? { id: fixture.state.session } : null }, error: null };
        },
      },
    }),
  }));
  vi.doMock('@/lib/supabase', () => ({ getSupabaseAdmin: () => fixture.admin, supabaseAdmin: fixture.admin }));
  vi.doMock('@/lib/rag/tenant/access-startup', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/rag/tenant/access-startup')>()),
    accessReadyForResolve: async () => true,
  }));
  const { setRagDepsForTests } = await import('@/lib/rag/deps');
  setRagDepsForTests({ adminClient: () => fixture.admin as never, ragEnv: () => ({ RAG_DOC_ACCESS_GROUPS: fixture.state.access }) });
  const { setObjectStoreForTests } = await import('@/lib/rag/ingest/object-store');
  setObjectStoreForTests(fixture.store);
  return (await import(path)) as T;
}
