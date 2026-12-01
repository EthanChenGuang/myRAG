import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeObjectStore } from '../../helpers/fake-object-store';
import { STORAGE_URL, createSourceLinksFixture, loadWithSourceLinksFixture } from '../../helpers/source-links-fixture';

const USER_A = '00000000-0000-4000-8000-0000000000a1';
const USER_B = '00000000-0000-4000-8000-0000000000b1';
const ORG_A = '00000000-0000-4000-8000-0000000000c1';
const ORG_B = '00000000-0000-4000-8000-0000000000c2';
const GROUP_A = '00000000-0000-4000-8000-0000000000f1';
const DOC = '00000000-0000-4000-8000-00000000d001';
const DOC_OTHER = '00000000-0000-4000-8000-00000000d002';
const UNKNOWN = '00000000-0000-4000-8000-00000000dfff';

const store = createFakeObjectStore();
const fixture = createSourceLinksFixture(store);

type Route = { GET: (request: NextRequest, context: { params: Promise<{ id: string }> }) => Promise<Response> };

async function open(id: string, query = '', origin = 'http://app.test'): Promise<Response> {
  const route = await loadWithSourceLinksFixture<Route>(fixture, '@/app/api/documents/[id]/original/route');
  return route.GET(new NextRequest(`${origin}/api/documents/${id}/original${query}`), { params: Promise.resolve({ id }) });
}

function expectRefusal(response: Response): void {
  expect(response.status).toBe(303);
  expect(response.headers.get('location')).toBe('/source-unavailable');
  expect(response.headers.get('cache-control')).toBe('private, no-store');
}

let logged: unknown[][];

beforeEach(() => {
  fixture.reset();
  vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', 'true');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', STORAGE_URL);
  logged = [];
  for (const method of ['log', 'info', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logged.push(args);
    });
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function expectNothingLeakedInLogs(...secrets: string[]): void {
  const text = JSON.stringify(logged);
  for (const secret of secrets) expect(text).not.toContain(secret);
}

describe('GET /api/documents/[id]/original', () => {
  it('WR-01: the refusal Location is same-origin relative, never built from the request host', async () => {
    fixture.state.session = null;
    const response = await open(DOC, '', 'http://forged-host.test');
    expectRefusal(response);
    expect(response.headers.get('location')).not.toContain('forged-host.test');
  });

  it('single-tenant: a permitted user opens a PDF at the asked page through a 120-second signed URL', async () => {
    fixture.state.session = USER_A;
    const row = fixture.seedDocument({ id: DOC, tenantKey: 's:default' });
    const response = await open(DOC, '?page=12');

    expect(response.status).toBe(302);
    const location = response.headers.get('location') ?? '';
    expect(new URL(location).origin).toBe(STORAGE_URL);
    expect(location.endsWith('#page=12')).toBe(true);
    expect(store.redeem(location.split('#')[0])).toBe('ok');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(response.headers.get('x-robots-tag')).toBe('noindex');
    expect(store.signCalls).toEqual([{ key: row.original_path, expiresIn: 120, download: false }]);
    expect(await response.text()).toBe('');
    expectNothingLeakedInLogs(location.split('#')[0], String(row.original_path), DOC, 's:default');
  });

  it('multi-tenant: a member of the organization opens its document', async () => {
    fixture.state.mode = 'multi-tenant';
    fixture.state.session = USER_A;
    fixture.addMember(ORG_A, USER_A);
    fixture.seedDocument({ id: DOC, tenantKey: `o:${ORG_A}` });
    const response = await open(DOC);
    expect(response.status).toBe(302);
    expect(new URL(response.headers.get('location') ?? '').origin).toBe(STORAGE_URL);
  });

  it('multi-tenant: the owner of a personal workspace opens its document', async () => {
    fixture.state.mode = 'multi-tenant';
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC, tenantKey: `u:${USER_A}` });
    const response = await open(DOC);
    expect(response.status).toBe(302);
    expect(store.signCalls).toHaveLength(1);
  });

  it('a file that is not a PDF is signed for download and gets no page fragment', async () => {
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC, tenantKey: 's:default', extension: 'docx' });
    const response = await open(DOC, '?page=3');
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).not.toContain('#');
    expect(store.signCalls).toEqual([expect.objectContaining({ expiresIn: 120, download: true })]);
  });

  it('a page that is not a valid integer is ignored', async () => {
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC, tenantKey: 's:default' });
    const response = await open(DOC, '?page=abc');
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).not.toContain('#');
  });

  it('with the switch unset the route answers 404 and reads neither the database nor the store', async () => {
    vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', '');
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC, tenantKey: 's:default' });
    store.calls.length = 0;
    const response = await open(DOC);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Not found' });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(fixture.reads).toEqual([]);
    expect(store.calls).toEqual([]);
  });

  it('without a session the route refuses and signs nothing', async () => {
    fixture.seedDocument({ id: DOC, tenantKey: 's:default' });
    const response = await open(DOC);
    expectRefusal(response);
    expect(store.signCalls).toEqual([]);
  });

  it('an unknown id gets the same refusal', async () => {
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC, tenantKey: 's:default' });
    const response = await open(UNKNOWN);
    expectRefusal(response);
    expect(store.signCalls).toEqual([]);
  });

  it('refuses another tenant, another access group, a superseded or unready version and a missing object, all alike', async () => {
    const cases: Array<() => void> = [
      () => {
        fixture.state.mode = 'multi-tenant';
        fixture.addMember(ORG_A, USER_A);
        fixture.seedDocument({ id: DOC, tenantKey: `o:${ORG_B}` });
      },
      () => {
        fixture.state.mode = 'multi-tenant';
        fixture.seedDocument({ id: DOC, tenantKey: `u:${USER_B}` });
      },
      () => {
        fixture.state.mode = 'multi-tenant';
        fixture.addMember(ORG_A, USER_A);
        fixture.seedDocument({ id: DOC, tenantKey: 's:default' });
      },
      () => {
        fixture.state.access = 'on';
        fixture.state.groups.set(USER_B, [GROUP_A]);
        fixture.seedDocument({ id: DOC, tenantKey: 's:default', accessGroups: [`g:${GROUP_A}`] });
      },
      () => fixture.seedDocument({ id: DOC, tenantKey: 's:default', isCurrent: false }),
      () => fixture.seedDocument({ id: DOC, tenantKey: 's:default', status: 'quarantined' }),
      () => fixture.seedDocument({ id: DOC, tenantKey: 's:default', status: 'pending_review' }),
      () => fixture.seedDocument({ id: DOC, tenantKey: 's:default', status: 'processing' }),
      () => fixture.seedDocument({ id: DOC, tenantKey: 's:default', originalPath: null }),
      () => fixture.seedDocument({ id: DOC, tenantKey: 's:default', originalPath: `o:${ORG_B}/${DOC}/1/original.pdf` }),
      () => fixture.seedDocument({ id: DOC, tenantKey: 's:default', stored: false }),
      () => {
        fixture.seedDocument({ id: DOC, tenantKey: 's:default' });
        fixture.state.failTables.add('documents');
      },
      () => {
        fixture.seedDocument({ id: DOC, tenantKey: 's:default' });
        fixture.state.sessionThrows = true;
      },
      () => {
        fixture.seedDocument({ id: DOC, tenantKey: 's:default' });
        store.failOn('sign');
      },
    ];
    for (const [index, arrange] of cases.entries()) {
      fixture.reset();
      fixture.state.session = USER_A;
      arrange();
      const response = await open(DOC, '?page=2');
      expectRefusal(response);
      expect(await response.text(), `case ${index}`).toBe('');
      expect(store.signCalls, `case ${index}`).toEqual([]);
    }
    expectNothingLeakedInLogs(DOC, DOC_OTHER, ORG_A, ORG_B, USER_A, USER_B, 's:default');
  });

  it('a superseded version is not redirected to the current one', async () => {
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC, tenantKey: 's:default', lineageId: DOC, version: 1, isCurrent: false });
    fixture.seedDocument({ id: DOC_OTHER, tenantKey: 's:default', lineageId: DOC, version: 2 });
    const response = await open(DOC);
    expectRefusal(response);
    expect(store.signCalls).toEqual([]);
  });

  it('takes no tenant, organization or group from the query string', async () => {
    fixture.state.mode = 'multi-tenant';
    fixture.state.session = USER_A;
    fixture.seedDocument({ id: DOC, tenantKey: `o:${ORG_B}` });
    const response = await open(DOC, `?organizationId=${ORG_B}&tenantKey=o:${ORG_B}&groups=all`);
    expectRefusal(response);
  });
});
