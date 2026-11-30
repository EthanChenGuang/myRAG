import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeObjectStore } from '../../helpers/fake-object-store';
import { STORAGE_URL, createSourceLinksFixture, loadWithSourceLinksFixture } from '../../helpers/source-links-fixture';

const USER_A = '00000000-0000-4000-8000-0000000000a1';
const USER_B = '00000000-0000-4000-8000-0000000000b1';
const ORG_A = '00000000-0000-4000-8000-0000000000c1';
const ORG_B = '00000000-0000-4000-8000-0000000000c2';
const GROUP_ONE = '00000000-0000-4000-8000-0000000000f1';
const GROUP_TWO = '00000000-0000-4000-8000-0000000000f2';
const DOC_1 = '00000000-0000-4000-8000-00000000d001';
const DOC_2 = '00000000-0000-4000-8000-00000000d002';
const DOC_3 = '00000000-0000-4000-8000-00000000d003';
const DOC_4 = '00000000-0000-4000-8000-00000000d004';
const DOC_A = '00000000-0000-4000-8000-00000000da01';
const DOC_B = '00000000-0000-4000-8000-00000000db01';
const DOC_C = '00000000-0000-4000-8000-00000000dc01';
const UNKNOWN = '00000000-0000-4000-8000-00000000dfff';

const store = createFakeObjectStore();
const fixture = createSourceLinksFixture(store);

type Route = { POST: (request: NextRequest) => Promise<Response> };

let logged: unknown[][];
let warnings: unknown[][];

async function ask(body: unknown, raw = false): Promise<Response> {
  const route = await loadWithSourceLinksFixture<Route>(fixture, '@/app/api/documents/source-links/route');
  return route.POST(
    new NextRequest('http://app.test/api/documents/source-links', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: raw ? (body as string) : JSON.stringify(body),
    }),
  );
}

async function links(response: Response): Promise<Record<string, unknown>> {
  expect(response.status).toBe(200);
  const body = (await response.json()) as { links: Record<string, unknown> };
  expect(Object.keys(body)).toEqual(['links']);
  return body.links;
}

beforeEach(() => {
  fixture.reset();
  vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', 'true');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', STORAGE_URL);
  logged = [];
  warnings = [];
  for (const method of ['log', 'info', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logged.push(args);
      if (method === 'warn') warnings.push(args);
    });
  }
});

afterEach(() => {
  // D-18: the availability route never touches the object store.
  expect(store.calls).toEqual([]);
  expect(store.signCalls).toEqual([]);
  vi.doUnmock('@/lib/rag/source-links/config');
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /api/documents/source-links', () => {
  it('with the switch unset answers 404 and reads no table', async () => {
    vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', '');
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC_1, tenantKey: 's:default' });
    const response = await ask({ documentIds: [DOC_1] });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Not found' });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(fixture.reads).toEqual([]);
  });

  it('without a session answers 401', async () => {
    fixture.seedDocument({ id: DOC_1, tenantKey: 's:default' });
    const response = await ask({ documentIds: [DOC_1] });
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Unauthorized' });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(fixture.reads).toEqual([]);
  });

  it('a session lookup that throws answers 401', async () => {
    fixture.state.sessionThrows = true;
    const response = await ask({ documentIds: [DOC_1] });
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('an invalid body answers 400 in the validateRequest shape', async () => {
    fixture.state.session = USER_A;
    const tooMany = Array.from({ length: 101 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    const bodies: Array<[unknown, boolean]> = [
      ['{not json', true],
      [{}, false],
      [{ documentIds: [] }, false],
      [{ documentIds: tooMany }, false],
      [{ documentIds: [DOC_1, 'not-a-uuid'] }, false],
      [{ documentIds: [42] }, false],
      [{ documentIds: DOC_1 }, false],
    ];
    for (const [body, raw] of bodies) {
      const response = await ask(body, raw);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      const json = (await response.json()) as Record<string, unknown>;
      expect(json.success).toBe(false);
      expect(typeof json.error).toBe('string');
      expect(json.details).toBeDefined();
    }
    expect(fixture.reads).toEqual([]);
  });

  it('accepts exactly 100 ids (the configured limit)', async () => {
    fixture.state.session = USER_A;
    const hundred = Array.from({ length: 100 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    expect(await links(await ask({ documentIds: hundred }))).toEqual({});
  });

  it('single-tenant: of five ids only the current, ready one with an original is returned, as pdf', async () => {
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC_1, tenantKey: 's:default' });
    fixture.seedDocument({ id: DOC_2, tenantKey: 's:default', isCurrent: false });
    fixture.seedDocument({ id: DOC_3, tenantKey: 's:default', status: 'quarantined' });
    fixture.seedDocument({ id: DOC_4, tenantKey: 's:default', originalPath: null });
    const response = await ask({ documentIds: [DOC_1, DOC_2, DOC_3, DOC_4, UNKNOWN] });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await links(response)).toEqual({ [DOC_1]: { kind: 'pdf' } });
    const text = JSON.stringify(logged);
    for (const secret of [DOC_1, DOC_2, 's:default', 'original.pdf']) expect(text).not.toContain(secret);
  });

  it('pending_review, processing and failed versions are absent', async () => {
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC_1, tenantKey: 's:default', status: 'pending_review' });
    fixture.seedDocument({ id: DOC_2, tenantKey: 's:default', status: 'processing' });
    fixture.seedDocument({ id: DOC_3, tenantKey: 's:default', status: 'failed' });
    expect(await links(await ask({ documentIds: [DOC_1, DOC_2, DOC_3] }))).toEqual({});
  });

  it('a .docx original gives kind file', async () => {
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC_1, tenantKey: 's:default', extension: 'docx' });
    expect(await links(await ask({ documentIds: [DOC_1] }))).toEqual({ [DOC_1]: { kind: 'file' } });
  });

  it('multi-tenant: a member of A gets only the id of A, not of B or of another personal workspace', async () => {
    fixture.state.mode = 'multi-tenant';
    fixture.state.session = USER_A;
    fixture.addMember(ORG_A, USER_A);
    fixture.addMember(ORG_B, USER_B);
    fixture.seedDocument({ id: DOC_A, tenantKey: `o:${ORG_A}` });
    fixture.seedDocument({ id: DOC_B, tenantKey: `o:${ORG_B}` });
    fixture.seedDocument({ id: DOC_C, tenantKey: `u:${USER_B}` });
    const response = await ask({ documentIds: [DOC_A, DOC_B, DOC_C] });
    expect(await links(response)).toEqual({ [DOC_A]: { kind: 'pdf' } });
    const text = JSON.stringify(logged);
    for (const secret of [DOC_B, DOC_C, ORG_A, ORG_B, USER_B]) expect(text).not.toContain(secret);
  });

  it('multi-tenant: the owner of a personal workspace gets its document; a single-tenant key is absent', async () => {
    fixture.state.mode = 'multi-tenant';
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC_1, tenantKey: `u:${USER_A}` });
    fixture.seedDocument({ id: DOC_2, tenantKey: 's:default' });
    expect(await links(await ask({ documentIds: [DOC_1, DOC_2] }))).toEqual({ [DOC_1]: { kind: 'pdf' } });
  });

  it('single-tenant: a key of the other deployment mode is absent', async () => {
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC_1, tenantKey: `o:${ORG_A}` });
    expect(await links(await ask({ documentIds: [DOC_1] }))).toEqual({});
  });

  for (const mode of ['single-tenant', 'multi-tenant'] as const) {
    it(`${mode}, access groups on: a member of group one gets group one and all, not group two; an access admin gets all three`, async () => {
      const tenantKey = mode === 'single-tenant' ? 's:default' : `o:${ORG_A}`;
      const arrange = (session: string) => {
        fixture.reset();
        fixture.state.mode = mode;
        fixture.state.access = 'on';
        fixture.state.session = session;
        fixture.state.groups.set(USER_A, [GROUP_ONE]);
        fixture.state.accessAdmins = [USER_B];
        if (mode === 'multi-tenant') {
          fixture.addMember(ORG_A, USER_A);
          fixture.addMember(ORG_A, USER_B);
        }
        fixture.seedDocument({ id: DOC_1, tenantKey, accessGroups: [`g:${GROUP_ONE}`] });
        fixture.seedDocument({ id: DOC_2, tenantKey, accessGroups: ['all'] });
        fixture.seedDocument({ id: DOC_3, tenantKey, accessGroups: [`g:${GROUP_TWO}`] });
      };
      arrange(USER_A);
      expect(await links(await ask({ documentIds: [DOC_1, DOC_2, DOC_3] }))).toEqual({
        [DOC_1]: { kind: 'pdf' },
        [DOC_2]: { kind: 'pdf' },
      });
      arrange(USER_B);
      expect(await links(await ask({ documentIds: [DOC_1, DOC_2, DOC_3] }))).toEqual({
        [DOC_1]: { kind: 'pdf' },
        [DOC_2]: { kind: 'pdf' },
        [DOC_3]: { kind: 'pdf' },
      });
    });

    it(`${mode}, access groups off: every document of the tenant is returned whatever its label`, async () => {
      const tenantKey = mode === 'single-tenant' ? 's:default' : `o:${ORG_A}`;
      fixture.state.mode = mode;
      fixture.state.session = USER_A;
      if (mode === 'multi-tenant') fixture.addMember(ORG_A, USER_A);
      fixture.seedDocument({ id: DOC_1, tenantKey, accessGroups: [`g:${GROUP_ONE}`] });
      fixture.seedDocument({ id: DOC_3, tenantKey, accessGroups: [`g:${GROUP_TWO}`] });
      expect(await links(await ask({ documentIds: [DOC_1, DOC_3] }))).toEqual({
        [DOC_1]: { kind: 'pdf' },
        [DOC_3]: { kind: 'pdf' },
      });
    });
  }

  it('upper-case ids come back as lower-case keys and a duplicate is answered once', async () => {
    fixture.state.session = USER_A;
    const id = '00000000-0000-4000-8000-00000000dabc';
    fixture.seedDocument({ id, tenantKey: 's:default' });
    const result = await links(await ask({ documentIds: [id.toUpperCase(), id, id.toUpperCase()] }));
    expect(result).toEqual({ [id]: { kind: 'pdf' } });
    const inFilter = fixture.reads.find((entry) => entry.table === 'documents')?.filters.find(([op]) => op === 'in');
    expect(inFilter?.[2]).toEqual([id]);
  });

  it('takes no tenant, organization or group from the body', async () => {
    fixture.state.mode = 'multi-tenant';
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC_B, tenantKey: `o:${ORG_B}` });
    expect(
      await links(await ask({ documentIds: [DOC_B], organizationId: ORG_B, tenantKey: `o:${ORG_B}`, groups: ['all'] })),
    ).toEqual({});
  });

  it('a failed documents read answers 200 with empty links', async () => {
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC_1, tenantKey: 's:default' });
    fixture.state.failTables.add('documents');
    expect(await links(await ask({ documentIds: [DOC_1] }))).toEqual({});
  });

  it('an invalid limits file answers 200 with empty links and one [Source Links] warning', async () => {
    vi.doMock('@/lib/rag/source-links/config', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/lib/rag/source-links/config')>()),
      sourceLinksLimits: () => {
        throw new Error('[Source Links] config/rag/source-links.json is invalid: test');
      },
    }));
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC_1, tenantKey: 's:default' });
    const response = await ask({ documentIds: [DOC_1] });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await links(response)).toEqual({});
    expect(warnings).toHaveLength(1);
    expect(String(warnings[0][0])).toContain('[Source Links]');
    expect(fixture.reads).toEqual([]);
  });
});
