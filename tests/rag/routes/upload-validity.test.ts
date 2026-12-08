import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient } from '@/lib/rag/backend/supabase-rpc';
import type { IngestInput } from '@/lib/rag/ingest';

/**
 * CAP-04 (D-38, plan 09-21): effective_from, effective_to and version_label on /api/upload (process_rag=true) and /api/process-document.
 * Honoured only for an admin of the upload's own tenant and only where the unified pipeline ingests; refused before any file is stored
 * otherwise; with RAG_IMPORT_VALIDITY off none of the three fields is read. Labels and dates are neutral invented values; MARKER is a
 * label that must never reach a log line or a refusal body.
 */

const MARKER = 'marker-label-v8k';
const DOCUMENT = '11111111-1111-4111-8111-111111111111';
const USER_A = '00000000-0000-4000-8000-0000000021a1';
const ORG_O = '00000000-0000-4000-8000-0000000021c1';
const BODY = 'First neutral placeholder paragraph.\n\nSecond neutral placeholder paragraph.';
const MARKDOWN = ['# Neutral handbook', '', 'The first neutral paragraph describes a placeholder process.', '', 'The second neutral paragraph closes it.', ''].join('\n');
const FIELDS = { effective_from: '2024-01-01', effective_to: '2024-12-31', version_label: 'release b' };
const VALIDITY = { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: 'release b' };
const VALIDITY_NAMES = ['effective_from', 'effective_to', 'version_label'];

type Row = Record<string, unknown>;
type Call = { fn: string; args: Row };

let lines: string[] = [];
let formReads: string[] = [];

const routeState = {
  mode: 'single-tenant' as 'single-tenant' | 'multi-tenant',
  members: [] as Array<{ organization_id: string; user_id: string }>,
  admin: true,
  adminFails: false,
  rpcCalls: [] as Call[],
  storageUploads: 0,
};

const ingestSpy = vi.hoisted(() => vi.fn<(input: IngestInput) => Promise<unknown>>());
const submitSpy = vi.hoisted(() => vi.fn<(input: IngestInput) => Promise<unknown>>());

beforeEach(() => {
  lines = [];
  formReads = [];
  const capture = (...args: unknown[]) => void lines.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, level).mockImplementation(capture);
  const originalGet = FormData.prototype.get;
  vi.spyOn(FormData.prototype, 'get').mockImplementation(function (this: FormData, name: string) {
    formReads.push(name);
    return originalGet.call(this, name);
  });
  routeState.mode = 'single-tenant';
  routeState.members = [];
  routeState.admin = true;
  routeState.adminFails = false;
  routeState.rpcCalls = [];
  routeState.storageUploads = 0;
  ingestSpy.mockReset();
  ingestSpy.mockResolvedValue({ status: 'ready', documentId: DOCUMENT, version: 1, parserUsed: 'text', chunkCount: 2, warnings: [] });
  submitSpy.mockReset();
  submitSpy.mockResolvedValue({ jobId: '00000000-0000-4000-8000-0000000021f1', documentId: DOCUMENT, status: 'queued' });
});

afterEach(() => {
  for (const id of ['next/server', '@/lib/rag/ingest/wake', '@/lib/deployment-mode', '@/lib/supabase/server', '@/lib/supabase', '@/lib/auth/organization-handler', '@supabase/supabase-js', 'node-fetch', '@/lib/document-processor', '@/lib/rag']) {
    vi.doUnmock(id);
  }
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

function routeDb(): RpcClient {
  return {
    rpc(fn, args) {
      const a = (args ?? {}) as Row;
      routeState.rpcCalls.push({ fn, args: a });
      const response =
        fn === 'rag_is_tenant_admin'
          ? routeState.adminFails
            ? { data: null, error: { code: 'XX000', message: `connection reset ${MARKER}` } }
            : { data: routeState.admin, error: null }
          : { data: [], error: null };
      const request = { abortSignal: () => request, then: (ok: (v: unknown) => unknown, bad?: (r: unknown) => unknown) => Promise.resolve(response).then(ok, bad) };
      return request as never;
    },
  };
}

function routeAdmin() {
  return {
    from(table: string) {
      const filters: Record<string, string> = {};
      const builder = {
        eq: (column: string, value: string) => {
          filters[column] = value;
          return builder;
        },
        order: () => builder,
        limit: () => builder,
        abortSignal: () => builder,
        select: () => builder,
        insert: () => builder,
        maybeSingle: () => {
          if (table === 'organization_members') {
            const row = routeState.members.find((m) => m.organization_id === filters.organization_id && m.user_id === filters.user_id);
            return Promise.resolve({ data: row ? { organization_id: row.organization_id } : null, error: null });
          }
          return Promise.resolve({ data: table === 'admin_settings' ? { read_only_doc_dashboard: false } : null, error: null });
        },
        single: () => Promise.resolve({ data: { id: 'doc' }, error: null }),
        then: (ok: (value: unknown) => unknown, bad?: (reason: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(ok, bad),
      };
      return builder;
    },
    storage: {
      from: () => ({
        upload: async () => {
          routeState.storageUploads += 1;
          return { data: {}, error: null };
        },
        getPublicUrl: () => ({ data: { publicUrl: 'http://127.0.0.1/placeholder' } }),
      }),
    },
  };
}

async function loadRoute(route: 'process-document' | 'upload', env: { pipeline: string; validity?: string; async?: boolean }) {
  vi.resetModules();
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key-placeholder');
  vi.stubEnv('LLAMA_CLOUD_API_KEY', 'test-llama-key-placeholder');
  vi.stubEnv('RAG_INGEST_PIPELINE', env.pipeline);
  if (env.validity === undefined) vi.stubEnv('RAG_IMPORT_VALIDITY', undefined as unknown as string);
  else vi.stubEnv('RAG_IMPORT_VALIDITY', env.validity);
  vi.stubEnv('RAG_DOC_ATTRIBUTES', 'false');
  vi.stubEnv('RAG_SCOPE_TAGS', 'false');
  vi.stubEnv('RAG_INGEST_ASYNC', env.async ? 'on' : 'off');
  vi.stubEnv('RAG_SUPERSESSION_DETECT', 'off');
  vi.stubEnv('RAG_SIDECAR_URL', 'http://127.0.0.1:9199');
  vi.stubEnv('RAG_SIDECAR_SECRET', 'wake-sidecar-secret-placeholder-00');
  vi.doMock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), after: (task: () => unknown) => void task() }));
  vi.doMock('@/lib/rag/ingest/wake', () => ({ scheduleIngestWake: () => undefined }));
  vi.doMock('@/lib/deployment-mode', () => ({
    getDeploymentMode: () => routeState.mode,
    isMultiTenant: () => routeState.mode === 'multi-tenant',
    isSingleTenant: () => routeState.mode === 'single-tenant',
  }));
  vi.doMock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: USER_A } }, error: null }) } }) }));
  vi.doMock('@/lib/supabase', () => ({ supabaseAdmin: routeAdmin(), getSupabaseAdmin: () => routeAdmin(), getSupabase: () => ({}) }));
  vi.doMock('@/lib/auth/organization-handler', () => ({
    verifyUserOrganizationAccess: async (userId: string, organizationId: string) => ({
      hasAccess: routeState.members.some((member) => member.user_id === userId && member.organization_id === organizationId),
    }),
  }));
  vi.doMock('@supabase/supabase-js', () => ({ createClient: () => routeAdmin() }));
  vi.doMock('node-fetch', () => ({
    default: async (url: string) => {
      const json = (body: unknown) => ({ ok: true, status: 200, statusText: 'OK', json: async () => body, text: async () => '' });
      if (url.endsWith('/parsing/upload')) return json({ id: 'job-1', status: 'PENDING' });
      if (url.endsWith('/result/markdown')) return json({ markdown: 'Neutral placeholder body.', metadata: { total_pages: 1 }, chunks: ['Neutral placeholder body.'] });
      return json({ status: 'SUCCESS' });
    },
  }));
  vi.doMock('@/lib/document-processor', () => ({ processImageDocument: async () => 'legacy-doc' }));
  vi.doMock('@/lib/rag', async (importOriginal) => {
    const original = await importOriginal<typeof import('@/lib/rag')>();
    return {
      ...original,
      embedText: async () => [0.1, 0.2],
      ingest: (input: IngestInput) => ingestSpy(input),
      submitIngest: (input: IngestInput) => submitSpy(input),
    };
  });
  const { setRagDepsForTests } = await import('@/lib/rag/deps');
  setRagDepsForTests({ adminClient: () => routeAdmin() as never });
  const { setIngestDepsForTests } = await import('@/lib/rag/ingest/deps');
  setIngestDepsForTests({ db: () => routeDb() });
  const module = route === 'upload' ? await import('@/app/api/upload/route') : await import('@/app/api/process-document/route');
  return module.POST as unknown as (req: Request) => Promise<Response>;
}

function documentForm(fields: Record<string, string> = {}): Request {
  const form = new FormData();
  form.append('file', new File([BODY], 'notes.txt', { type: 'text/plain' }));
  form.append('isTemporary', fields.isTemporary ?? 'false');
  for (const [key, value] of Object.entries(fields)) if (key !== 'isTemporary') form.append(key, value);
  return new Request('http://localhost/api/process-document', { method: 'POST', body: form });
}

function imageForm(fields: Record<string, string> = {}, files = 1, processRag = true): Request {
  const form = new FormData();
  for (let i = 0; i < files; i += 1) {
    form.append('files', new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, i])], `figure-${i}.png`, { type: 'image/png' }));
  }
  if (processRag) form.append('process_rag', 'true');
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  return new Request('http://localhost/api/upload', { method: 'POST', body: form });
}

const formFor = (route: 'process-document' | 'upload', fields: Record<string, string> = {}) => (route === 'upload' ? imageForm(fields) : documentForm(fields));
const routeInputs = (): IngestInput[] => [...ingestSpy.mock.calls, ...submitSpy.mock.calls].map((call) => call[0] as IngestInput);
const adminLookups = () => routeState.rpcCalls.filter((call) => call.fn === 'rag_is_tenant_admin');
const validityReads = () => formReads.filter((name) => VALIDITY_NAMES.includes(name));
const ON = { pipeline: 'unified', validity: 'true' };

/** Status and body with the per-request values (a fresh storage path, timing) masked, so two runs of one request compare equal. */
async function answerOf(response: Response) {
  const text = await response.text();
  return { status: response.status, body: text.replace(/[0-9a-f-]{36}|\d{10,}|_[a-z0-9]{6}\.png|\d{4}-\d\d-\d\dT[\d:.]+Z/g, '#') };
}

async function settle(count: number) {
  await vi.waitFor(() => expect(routeInputs().length).toBe(count));
}

describe('the barrel', () => {
  it('exports the validity checker from @/lib/rag', async () => {
    const barrel = await import('@/lib/rag');
    expect(typeof barrel.checkUploadValidity).toBe('function');
    expect(typeof barrel.uploadValidityOutsideIngest).toBe('function');
    expect(typeof barrel.validateImportValidity).toBe('function');
  });
});

describe('/api/upload: an admin image upload with the three fields', () => {
  it('puts importValidity on every image input after one admin lookup with the session user and the scope tenant', async () => {
    const POST = await loadRoute('upload', ON);
    const response = await POST(imageForm(FIELDS, 2));
    expect([200, 202]).toContain(response.status);
    await settle(2);
    expect(routeInputs().map((input) => input.importValidity)).toEqual([VALIDITY, VALIDITY]);
    expect(adminLookups().map((call) => call.args)).toEqual([{ p_user: USER_A, p_tenant_key: 's:default' }]);
  });

  it('the captured value, handed to the real ingest(), is stored with origin import before the first chunk write', async () => {
    const POST = await loadRoute('upload', ON);
    await POST(imageForm(FIELDS));
    await settle(1);
    const captured = routeInputs()[0]!;
    for (const id of ['@/lib/rag']) vi.doUnmock(id);
    vi.resetModules();
    const fakes = await import('../../helpers/ingest-fakes');
    const { db, calls } = fakes.fakeIngestDb({
      answers: {
        rag_set_document_effective_dates: (args: Row) => [{ document_id: args.p_document_id, outcome: 'set', chunks_updated: 0 }],
        rag_set_document_version_label: () => true as unknown as Row[],
      },
    });
    fakes.installIngestDeps({ db, env: { RAG_INGEST_PIPELINE: 'unified', RAG_IMPORT_VALIDITY: 'true' } });
    try {
      const { ingest } = await import('@/lib/rag/ingest');
      const { mintScope, scopeKey } = await import('@/lib/rag/tenant/scope');
      // Scopes are minted per module instance; the route's single-tenant scope is minted again in the fresh one.
      expect(scopeKey(captured.scope)).toBe('s:default');
      // The image bytes need the captioning model; the text body stands in for them, with the route's scope and value unchanged.
      const result = await ingest({
        scope: mintScope('single', null, null),
        source: 'config_upload',
        sourceKey: 'root/neutral.md',
        text: MARKDOWN,
        filename: 'neutral.md',
        mimeType: 'text/markdown',
        signal: new AbortController().signal,
        importValidity: captured.importValidity,
      } as IngestInput);
      expect(result, JSON.stringify(result)).toMatchObject({ status: 'ready' });
    } finally {
      fakes.uninstallIngestDeps();
    }
    const fns = (calls as Call[]).map((call) => call.fn);
    const dates = (calls as Call[]).filter((call) => call.fn === 'rag_set_document_effective_dates');
    expect(dates).toHaveLength(1);
    expect(dates[0]?.args).toMatchObject({ p_origin: 'import' });
    expect(fns.indexOf('rag_set_document_effective_dates')).toBeLessThan(fns.indexOf('rag_write_chunks'));
  });
});

describe.each(['process-document', 'upload'] as const)('%s', (route) => {
  it.each([
    ['unset, unified', { pipeline: 'unified' }],
    ['false, unified', { pipeline: 'unified', validity: 'false' }],
    ['unset, legacy', { pipeline: 'legacy' }],
    ['false, legacy', { pipeline: 'legacy', validity: 'false' }],
  ])('switch off (%s): the fields are not read and the request answers as without them', async (_label, env) => {
    let POST = await loadRoute(route, env);
    const unified = env.pipeline === 'unified';
    const plain = await answerOf(await POST(formFor(route)));
    if (unified) await settle(1);
    const plainRpc = routeState.rpcCalls.map((call) => call.fn);
    POST = await loadRoute(route, env);
    formReads = [];
    routeState.rpcCalls = [];
    const withFields = await answerOf(await POST(formFor(route, { ...FIELDS, version_label: MARKER })));
    expect(withFields).toEqual(plain);
    if (unified) await settle(2);
    for (const input of routeInputs()) expect(input).not.toHaveProperty('importValidity');
    expect(adminLookups()).toEqual([]);
    expect(routeState.rpcCalls.map((call) => call.fn)).toEqual(plainRpc);
    expect(validityReads()).toEqual([]);
    expect(lines.join('\n')).not.toContain(MARKER);
  });

  it('switch on, a request without the fields: no admin lookup and no importValidity key', async () => {
    const POST = await loadRoute(route, ON);
    expect((await POST(formFor(route))).status).toBe(200);
    await settle(1);
    expect(routeInputs()[0]).not.toHaveProperty('importValidity');
    expect(adminLookups()).toEqual([]);
  });

  it('a member who is not an admin: 403 validity_not_admin, nothing stored or ingested', async () => {
    routeState.admin = false;
    const POST = await loadRoute(route, ON);
    const response = await POST(formFor(route, { ...FIELDS, version_label: MARKER }));
    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body).toEqual({ success: false, error: 'validity_not_admin' });
    expect(routeState.storageUploads).toBe(0);
    expect(routeInputs()).toEqual([]);
    expect(lines.join('\n')).not.toContain(MARKER);
  });

  it('a failed admin lookup: 503 validity_unavailable without the database message', async () => {
    routeState.adminFails = true;
    const POST = await loadRoute(route, ON);
    const response = await POST(formFor(route, FIELDS));
    expect(response.status).toBe(503);
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({ success: false, error: 'validity_unavailable' });
    expect(text).not.toContain(MARKER);
    expect(routeState.storageUploads).toBe(0);
    expect(routeInputs()).toEqual([]);
    expect(lines.join('\n')).not.toContain(MARKER);
  });

  it.each([
    ['a reversed window', { effective_from: '2024-06-01', effective_to: '2024-05-31' }, 'validity_window_invalid'],
    ['an impossible date', { effective_from: '2024-02-30' }, 'validity_date_invalid'],
    ['a 41-character label', { version_label: 'x'.repeat(41) }, 'validity_label_invalid'],
  ])('%s: 400 before the admin lookup and before any storage', async (_label, fields, error) => {
    const POST = await loadRoute(route, ON);
    const response = await POST(formFor(route, fields));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ success: false, error });
    expect(adminLookups()).toEqual([]);
    expect(routeState.storageUploads).toBe(0);
    expect(routeInputs()).toEqual([]);
  });

  it('requested under the legacy pipeline: 400 validity_not_enabled before any storage (refused, never dropped)', async () => {
    const POST = await loadRoute(route, { pipeline: 'legacy', validity: 'true' });
    const response = await POST(formFor(route, { version_label: MARKER }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ success: false, error: 'validity_not_enabled' });
    expect(routeState.storageUploads).toBe(0);
    expect(routeInputs()).toEqual([]);
    expect(lines.join('\n')).not.toContain(MARKER);
  });
});

describe('/api/process-document: the ingest input', () => {
  it.each([false, true])('queued=%s: an admin upload carries importValidity; personal tenant key', async (asyncOn) => {
    const POST = await loadRoute('process-document', { ...ON, async: asyncOn });
    const response = await POST(documentForm(FIELDS));
    expect([200, 202]).toContain(response.status);
    expect(routeInputs()).toHaveLength(1);
    expect(routeInputs()[0]?.importValidity).toEqual(VALIDITY);
    expect(asyncOn ? submitSpy : ingestSpy).toHaveBeenCalledTimes(1);
    expect(adminLookups().map((call) => call.args)).toEqual([{ p_user: USER_A, p_tenant_key: 's:default' }]);
  });

  it('multi-tenant: an organization upload is checked against o:<org>, a personal one against u:<user>', async () => {
    routeState.mode = 'multi-tenant';
    routeState.members = [{ organization_id: ORG_O, user_id: USER_A }];
    const POST = await loadRoute('process-document', ON);
    expect((await POST(documentForm({ ...FIELDS, organization_id: ORG_O }))).status).toBe(200);
    expect((await POST(documentForm(FIELDS))).status).toBe(200);
    expect(adminLookups().map((call) => call.args.p_tenant_key)).toEqual([`o:${ORG_O}`, `u:${USER_A}`]);
    expect(routeInputs().map((input) => input.importValidity)).toEqual([VALIDITY, VALIDITY]);
  });

  it('a temporary upload with a field: 400 validity_not_enabled', async () => {
    const POST = await loadRoute('process-document', ON);
    const response = await POST(documentForm({ isTemporary: 'true', effective_from: '2024-01-01' }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ success: false, error: 'validity_not_enabled' });
    expect(routeInputs()).toEqual([]);
  });
});

describe('/api/upload: outside the unified ingest', () => {
  it('an image upload without process_rag and a field: 400 validity_not_enabled before any storage', async () => {
    const POST = await loadRoute('upload', ON);
    const response = await POST(imageForm({ effective_to: '2024-12-31' }, 1, false));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ success: false, error: 'validity_not_enabled' });
    expect(routeState.storageUploads).toBe(0);
  });
});
