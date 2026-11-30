import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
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
  /** The display file name kept on the row (`file_name`); omitted when unset. */
  fileName?: string;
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
      ...(doc.fileName === undefined ? {} : { file_name: doc.fileName }),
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

/** Placeholder secrets for the session-less request shapes; never real values. */
export const PLACEHOLDER_VOICE_SECRET = 'placeholder-voice-token-secret-0123456789abcdef';
export const PLACEHOLDER_INTERNAL_KEY = 'placeholder-internal-api-key';

/**
 * A voice scope token in the format of `mintVoiceToken`, signed with `PLACEHOLDER_VOICE_SECRET`, for a tenant key and the user it names.
 * Used to show that a valid voice token is not a session for the source-link routes.
 */
export function voiceScopeTokenFor(tenantKey: string, userId: string | null, organizationId: string | null, nowMs = Date.now()): string {
  const iat = Math.floor(nowMs / 1000);
  const payload = { v: 1, tk: tenantKey, uid: userId, oid: organizationId, iat, exp: iat + 3600, aud: 'voice-rag' };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto.createHmac('sha256', PLACEHOLDER_VOICE_SECRET).update(payloadB64, 'utf8').digest('base64url');
  return `${payloadB64}.${signature}`;
}

/** The headers the voice agent sends to `/api/internal/voice-rag`: the internal API key and the scope token. */
export function voiceAgentHeaders(token: string): Record<string, string> {
  return { 'x-api-key': PLACEHOLDER_INTERNAL_KEY, 'x-rag-scope-token': token };
}

/** The headers of a request made from a third-party page that embeds the chat widget; it carries no session cookie. */
export function embedVisitorHeaders(): Record<string, string> {
  return {
    origin: 'https://embedding-site.test',
    referer: 'https://embedding-site.test/page-with-widget',
    'sec-fetch-site': 'cross-site',
    'sec-fetch-dest': 'iframe',
  };
}

/** A GET request for the open route with optional extra headers. */
export function openRequest(id: string, query = '', headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`http://app.test/api/documents/${id}/original${query}`, { headers });
}

/** A POST request for the availability route with a JSON body and optional extra headers. */
export function availabilityRequest(body: unknown, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest('http://app.test/api/documents/source-links', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

/** Makes the organization membership lookup fail as an outage does (multi-tenant mode only reads it). */
export function failMembershipLookup(fixture: SourceLinksFixture): void {
  fixture.state.failTables.add('organization_members');
}

/** Makes the access-scope RPC fail as an outage does. */
export function failAccessLookup(fixture: SourceLinksFixture): void {
  fixture.state.failRpc.add('rag_resolve_access_scope');
}

/** Neutral synthetic ids and names of the Phase 5.5 canaries (plan 05.5-08). */
export const CANARY = {
  USER_A: '00000000-0000-4000-8000-0000000000a1',
  USER_B: '00000000-0000-4000-8000-0000000000b1',
  ADMIN: '00000000-0000-4000-8000-0000000000e1',
  ORG_A: '00000000-0000-4000-8000-0000000000c1',
  ORG_B: '00000000-0000-4000-8000-0000000000c2',
  GROUP_ONE: '00000000-0000-4000-8000-0000000000f1',
  GROUP_TWO: '00000000-0000-4000-8000-0000000000f2',
  DOC: '00000000-0000-4000-8000-00000000d001',
  DOC_CURRENT: '00000000-0000-4000-8000-00000000d002',
  DOC_ALL: '00000000-0000-4000-8000-00000000d003',
  DOC_GROUP_ONE: '00000000-0000-4000-8000-00000000d004',
  DOC_GROUP_TWO: '00000000-0000-4000-8000-00000000d005',
  UNKNOWN: '00000000-0000-4000-8000-00000000dfff',
  MALFORMED: 'not-a-document-id',
  /** A distinctive synthetic file name, so that a leak of it cannot hide among other strings. */
  FILE_NAME: 'zq-canary-ledger-7f3k.pdf',
} as const;

export type CanaryMode = 'single-tenant' | 'multi-tenant';

/**
 * The refusal reasons of plan 05.5-08's first truth. Eighteen apply to both modes; the failed membership lookup applies to multi-tenant
 * mode only, because `resolveTenantScope` does no membership lookup in single-tenant mode.
 */
export const REFUSAL_REASONS = [
  'unknown_id',
  'malformed_id',
  'other_tenant',
  'other_access_group',
  'no_session',
  'voice_token_without_session',
  'embed_visitor_without_session',
  'superseded_version',
  'quarantined_version',
  'pending_review_version',
  'processing_version',
  'failed_version',
  'deleted_version',
  'no_stored_original',
  'key_outside_tenant_prefix',
  'object_missing',
  'access_lookup_failed',
  'signing_failed',
  'membership_lookup_failed',
] as const;

export type RefusalReason = (typeof REFUSAL_REASONS)[number];

/** How the availability route answers a reason: the id is left out, the request is refused with 401, or the reason does not apply. */
export type AvailabilityOutcome = 'absent' | 'unauthorized' | 'not_applicable';

export interface CanaryContext {
  fixture: SourceLinksFixture;
  mode: CanaryMode;
  /** The tenant key the signed-in USER_A belongs to in this mode. */
  ownTenant: string;
  /** A tenant key USER_A does not belong to in this mode. */
  otherTenant: string;
}

export interface CanaryRequest {
  id: string;
  headers?: Record<string, string>;
}

export interface RefusalCase {
  modes: readonly CanaryMode[];
  availability: AvailabilityOutcome;
  /** Arranges the fixture on top of `prepareCanary` and names the id to ask for. */
  arrange(context: CanaryContext): CanaryRequest;
}

export const BOTH_MODES: readonly CanaryMode[] = ['single-tenant', 'multi-tenant'];

/** The canary object key of a document: inside the tenant prefix and ending with the distinctive file name. */
export function canaryKey(tenantKey: string, documentId: string, version = 1): string {
  return `${tenantKey}/${documentId}/${version}/${CANARY.FILE_NAME}`;
}

function seedCanary(context: CanaryContext, extra: Partial<SeedDocument> = {}): void {
  const id = extra.id ?? CANARY.DOC;
  const tenantKey = extra.tenantKey ?? context.ownTenant;
  context.fixture.seedDocument({
    id,
    tenantKey,
    fileName: CANARY.FILE_NAME,
    ...(extra.originalPath === undefined ? { originalPath: canaryKey(tenantKey, extra.lineageId ?? id, extra.version ?? 1) } : {}),
    ...extra,
  });
}

function seedWithStatus(status: string): RefusalCase['arrange'] {
  return (context) => {
    seedCanary(context, { status });
    return { id: CANARY.DOC };
  };
}

/** One case per refusal reason; `tests/rag/source-links/open-canary.test.ts` checks that the keys equal `REFUSAL_REASONS`. */
export const REFUSAL_CASES: Record<RefusalReason, RefusalCase> = {
  unknown_id: {
    modes: BOTH_MODES,
    availability: 'absent',
    arrange: (context) => {
      seedCanary(context);
      return { id: CANARY.UNKNOWN };
    },
  },
  malformed_id: {
    modes: BOTH_MODES,
    availability: 'not_applicable',
    arrange: (context) => {
      seedCanary(context);
      return { id: CANARY.MALFORMED };
    },
  },
  other_tenant: {
    modes: BOTH_MODES,
    availability: 'absent',
    arrange: (context) => {
      if (context.mode === 'single-tenant') context.fixture.addMember(CANARY.ORG_B, CANARY.USER_A);
      else context.fixture.addMember(CANARY.ORG_B, CANARY.USER_B);
      seedCanary(context, { tenantKey: context.otherTenant });
      return { id: CANARY.DOC };
    },
  },
  other_access_group: {
    modes: BOTH_MODES,
    availability: 'absent',
    arrange: (context) => {
      context.fixture.state.access = 'on';
      context.fixture.state.groups.set(CANARY.USER_A, [CANARY.GROUP_ONE]);
      seedCanary(context, { accessGroups: [`g:${CANARY.GROUP_TWO}`] });
      return { id: CANARY.DOC };
    },
  },
  no_session: {
    modes: BOTH_MODES,
    availability: 'unauthorized',
    arrange: (context) => {
      context.fixture.state.session = null;
      seedCanary(context);
      return { id: CANARY.DOC };
    },
  },
  voice_token_without_session: {
    modes: BOTH_MODES,
    availability: 'unauthorized',
    arrange: (context) => {
      context.fixture.state.session = null;
      seedCanary(context);
      const token = voiceScopeTokenFor(context.ownTenant, null, context.mode === 'multi-tenant' ? CANARY.ORG_A : null);
      return { id: CANARY.DOC, headers: voiceAgentHeaders(token) };
    },
  },
  embed_visitor_without_session: {
    modes: BOTH_MODES,
    availability: 'unauthorized',
    arrange: (context) => {
      context.fixture.state.session = null;
      vi.stubEnv('RAG_EMBED_TENANT', context.mode === 'multi-tenant' ? context.ownTenant : '');
      seedCanary(context, { accessGroups: ['all'] });
      return { id: CANARY.DOC, headers: embedVisitorHeaders() };
    },
  },
  superseded_version: {
    modes: BOTH_MODES,
    availability: 'absent',
    arrange: (context) => {
      seedCanary(context, { lineageId: CANARY.DOC, version: 1, isCurrent: false });
      seedCanary(context, { id: CANARY.DOC_CURRENT, lineageId: CANARY.DOC, version: 2 });
      return { id: CANARY.DOC };
    },
  },
  quarantined_version: { modes: BOTH_MODES, availability: 'absent', arrange: seedWithStatus('quarantined') },
  pending_review_version: { modes: BOTH_MODES, availability: 'absent', arrange: seedWithStatus('pending_review') },
  processing_version: { modes: BOTH_MODES, availability: 'absent', arrange: seedWithStatus('processing') },
  failed_version: { modes: BOTH_MODES, availability: 'absent', arrange: seedWithStatus('failed') },
  deleted_version: { modes: BOTH_MODES, availability: 'absent', arrange: seedWithStatus('deleted') },
  no_stored_original: {
    modes: BOTH_MODES,
    availability: 'absent',
    arrange: (context) => {
      seedCanary(context, { originalPath: null });
      return { id: CANARY.DOC };
    },
  },
  key_outside_tenant_prefix: {
    modes: BOTH_MODES,
    availability: 'absent',
    arrange: (context) => {
      seedCanary(context, { originalPath: canaryKey(context.otherTenant, CANARY.DOC) });
      return { id: CANARY.DOC };
    },
  },
  object_missing: {
    modes: BOTH_MODES,
    availability: 'not_applicable',
    arrange: (context) => {
      seedCanary(context, { stored: false });
      return { id: CANARY.DOC };
    },
  },
  access_lookup_failed: {
    modes: BOTH_MODES,
    availability: 'absent',
    arrange: (context) => {
      context.fixture.state.access = 'on';
      context.fixture.state.groups.set(CANARY.USER_A, [CANARY.GROUP_ONE]);
      failAccessLookup(context.fixture);
      seedCanary(context, { accessGroups: ['all'] });
      return { id: CANARY.DOC };
    },
  },
  signing_failed: {
    modes: BOTH_MODES,
    availability: 'not_applicable',
    arrange: (context) => {
      seedCanary(context);
      context.fixture.store.failOn('sign');
      return { id: CANARY.DOC };
    },
  },
  membership_lookup_failed: {
    modes: ['multi-tenant'],
    availability: 'absent',
    arrange: (context) => {
      failMembershipLookup(context.fixture);
      seedCanary(context);
      return { id: CANARY.DOC };
    },
  },
};

/** The reasons that apply to a mode, in list order. */
export function reasonsFor(mode: CanaryMode): RefusalReason[] {
  return REFUSAL_REASONS.filter((reason) => REFUSAL_CASES[reason].modes.includes(mode));
}

/** Resets the fixture to the permitted baseline of a mode: USER_A signed in and, in multi-tenant mode, a member of ORG_A. */
export function prepareCanary(fixture: SourceLinksFixture, mode: CanaryMode): CanaryContext {
  fixture.reset();
  fixture.state.mode = mode;
  fixture.state.session = CANARY.USER_A;
  if (mode === 'multi-tenant') fixture.addMember(CANARY.ORG_A, CANARY.USER_A);
  return {
    fixture,
    mode,
    ownTenant: mode === 'multi-tenant' ? `o:${CANARY.ORG_A}` : 's:default',
    otherTenant: `o:${CANARY.ORG_B}`,
  };
}

/** Seeds the permitted canary document (current, ready, labelled `all`, stored inside the tenant prefix) and returns its id. */
export function seedPermitted(context: CanaryContext, extra: Partial<SeedDocument> = {}): string {
  seedCanary(context, extra);
  return extra.id ?? CANARY.DOC;
}
