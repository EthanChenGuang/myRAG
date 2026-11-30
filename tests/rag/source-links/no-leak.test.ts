import { inspect } from 'node:util';
import type { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sourceFileHref } from '@/lib/source-links/href';
import { createFakeObjectStore } from '../../helpers/fake-object-store';
import {
  CANARY,
  PLACEHOLDER_INTERNAL_KEY,
  PLACEHOLDER_VOICE_SECRET,
  REFUSAL_CASES,
  STORAGE_URL,
  availabilityRequest,
  canaryKey,
  createSourceLinksFixture,
  loadWithSourceLinksFixture,
  openRequest,
  prepareCanary,
  reasonsFor,
  seedPermitted,
  type CanaryContext,
  type CanaryMode,
} from '../../helpers/source-links-fixture';

/**
 * Plan 05.5-08 Task 2 (G-05; D-24): across a permitted open and the whole refusal matrix of both routes, in both modes, no console argument
 * carries the file name, an object key or a signing token; no `[Source Links]` line carries a document id, a lineage id, a tenant key or
 * an organization id; and no refusal response carries the document id, the file name, the object key or the tenant key.
 */

const store = createFakeObjectStore();
const fixture = createSourceLinksFixture(store);

type OpenRoute = { GET: (request: NextRequest, context: { params: Promise<{ id: string }> }) => Promise<Response> };
type AvailabilityRoute = { POST: (request: NextRequest) => Promise<Response> };

let lines: string[][];

function captured(value: unknown): string {
  return typeof value === 'string' ? value : inspect(value, { depth: 8, breakLength: Infinity });
}

beforeEach(() => {
  fixture.reset();
  lines = [];
  vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', 'true');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', STORAGE_URL);
  vi.stubEnv('RAG_VOICE_TOKEN_SECRET', PLACEHOLDER_VOICE_SECRET);
  vi.stubEnv('MYRAG_INTERNAL_API_KEY', PLACEHOLDER_INTERNAL_KEY);
  for (const method of ['log', 'info', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      lines.push(args.map(captured));
    });
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function serialise(response: Response): Promise<string> {
  const headers = [...response.headers.entries()].map(([name, value]) => `${name}: ${value}`).join('\n');
  return `${response.status} ${response.statusText}\n${headers}\n\n${await response.text()}`;
}

/** Every key the canary fixture can store for a context, so a key in a log line is caught whichever tenant prefix it has. */
function keysOf(context: CanaryContext): string[] {
  return [context.ownTenant, context.otherTenant].flatMap((tenant) =>
    [CANARY.DOC, CANARY.DOC_CURRENT].flatMap((id) => [canaryKey(tenant, id, 1), canaryKey(tenant, id, 2)]),
  );
}

function identifiers(context: CanaryContext): string[] {
  return [CANARY.DOC, CANARY.DOC_CURRENT, CANARY.UNKNOWN, context.ownTenant, context.otherTenant, CANARY.ORG_A, CANARY.ORG_B, 's:default'];
}

function expectLogsClean(context: CanaryContext, tokens: string[]): void {
  const forbiddenEverywhere = [CANARY.FILE_NAME, ...keysOf(context), 'token=', ...tokens];
  expect(lines.length).toBeGreaterThan(0);
  for (const line of lines) {
    const text = line.join(' ');
    for (const secret of forbiddenEverywhere) expect(text, `log line ${text}`).not.toContain(secret);
    if (line[0]?.startsWith('[Source Links]')) {
      for (const id of identifiers(context)) expect(text, `[Source Links] line ${text}`).not.toContain(id);
    }
  }
}

describe.each(['single-tenant', 'multi-tenant'] as const)('no leak through logs or refusals (%s)', (mode: CanaryMode) => {
  it('a permitted open logs no name, key or token, and carries the URL only in Location', async () => {
    const context = prepareCanary(fixture, mode);
    const id = seedPermitted(context);
    const route = await loadWithSourceLinksFixture<OpenRoute>(fixture, '@/app/api/documents/[id]/original/route');
    const response = await route.GET(openRequest(id, '?page=12'), { params: Promise.resolve({ id }) });
    expect(response.status).toBe(302);
    const location = response.headers.get('location') ?? '';
    const token = new URL(location).searchParams.get('token') ?? '';
    expect(token).not.toBe('');
    console.info('[Canary] marker so the capture is never empty');
    expectLogsClean(context, [token, location.split('#')[0]]);
    expect(await response.text()).toBe('');
  });

  it('the open route refusal matrix leaks nothing through logs or the response', async () => {
    let context = prepareCanary(fixture, mode);
    for (const reason of reasonsFor(mode)) {
      context = prepareCanary(fixture, mode);
      const request = REFUSAL_CASES[reason].arrange(context);
      const route = await loadWithSourceLinksFixture<OpenRoute>(fixture, '@/app/api/documents/[id]/original/route');
      const response = await route.GET(openRequest(request.id, '?page=3', request.headers ?? {}), {
        params: Promise.resolve({ id: request.id }),
      });
      expect(response.status, reason).toBe(303);
      const text = await serialise(response);
      for (const secret of [CANARY.DOC, CANARY.DOC_CURRENT, CANARY.UNKNOWN, CANARY.FILE_NAME, ...keysOf(context), context.ownTenant, context.otherTenant]) {
        expect(text, `${reason} response`).not.toContain(secret);
      }
      expect(store.signCalls, reason).toEqual([]);
    }
    expectLogsClean(context, []);
  });

  it('the availability route matrix leaks nothing through logs or the response', async () => {
    let context = prepareCanary(fixture, mode);
    for (const reason of reasonsFor(mode)) {
      if (REFUSAL_CASES[reason].availability === 'not_applicable') continue;
      context = prepareCanary(fixture, mode);
      const request = REFUSAL_CASES[reason].arrange(context);
      const route = await loadWithSourceLinksFixture<AvailabilityRoute>(fixture, '@/app/api/documents/source-links/route');
      const response = await route.POST(availabilityRequest({ documentIds: [request.id] }, request.headers ?? {}));
      const text = await serialise(response);
      for (const secret of [CANARY.DOC, CANARY.FILE_NAME, ...keysOf(context), context.ownTenant, context.otherTenant]) {
        expect(text, `${reason} response`).not.toContain(secret);
      }
    }
    console.info('[Canary] marker so the capture is never empty');
    expectLogsClean(context, []);
  });

  it('the matrix does write [Source Links] lines, so the check is not vacuous', async () => {
    for (const reason of reasonsFor(mode)) {
      const request = REFUSAL_CASES[reason].arrange(prepareCanary(fixture, mode));
      const route = await loadWithSourceLinksFixture<OpenRoute>(fixture, '@/app/api/documents/[id]/original/route');
      await route.GET(openRequest(request.id, '', request.headers ?? {}), { params: Promise.resolve({ id: request.id }) });
    }
    const sourceLinkLines = lines.filter((line) => line[0]?.startsWith('[Source Links]'));
    expect(sourceLinkLines.length).toBeGreaterThanOrEqual(reasonsFor(mode).length);
  });
});

describe('the app link', () => {
  it('for the fixture document and page 12 matches gate G-05 and names none of the fixture’s names', () => {
    const href = sourceFileHref(CANARY.DOC, 12);
    expect(href).toMatch(/^\/api\/documents\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/original(\?page=[0-9]{1,6})?$/);
    for (const name of [CANARY.FILE_NAME, 's:default', `o:${CANARY.ORG_A}`, CANARY.ORG_A, canaryKey('s:default', CANARY.DOC)]) {
      expect(href).not.toContain(name);
    }
  });
});
