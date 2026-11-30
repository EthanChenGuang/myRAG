import type { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sourceLinksLimits } from '@/lib/rag/source-links/config';
import { createFakeObjectStore } from '../../helpers/fake-object-store';
import {
  REFUSAL_CASES,
  STORAGE_URL,
  createSourceLinksFixture,
  loadWithSourceLinksFixture,
  openRequest,
  prepareCanary,
  reasonsFor,
  seedPermitted,
} from '../../helpers/source-links-fixture';

/**
 * Plan 05.5-08 Task 2 (G-04; D-16): a signed URL from the fixture store opens before its lifetime ends and is refused one second after it,
 * the lifetime is the configured one, and an invalid limits file refuses every open the same way as any other refusal. A real provider's
 * expiry is a live verification item, not tested here.
 */

const store = createFakeObjectStore();
const fixture = createSourceLinksFixture(store);
const LIMITS_FILE = '../../../config/rag/source-links.json';
const CANARY_UNKNOWN = '00000000-0000-4000-8000-00000000dfff';
const T0 = Date.UTC(2026, 10, 30, 12, 0, 0);

type Route = { GET: (request: NextRequest, context: { params: Promise<{ id: string }> }) => Promise<Response> };

async function open(id: string, query = ''): Promise<Response> {
  const route = await loadWithSourceLinksFixture<Route>(fixture, '@/app/api/documents/[id]/original/route');
  return route.GET(openRequest(id, query), { params: Promise.resolve({ id }) });
}

let clock = T0;
const realNow = store.now;

beforeEach(() => {
  fixture.reset();
  clock = T0;
  store.now = () => clock;
  vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', 'true');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', STORAGE_URL);
  for (const method of ['log', 'info', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => {});
});

afterEach(() => {
  store.now = realNow;
  vi.doUnmock(LIMITS_FILE);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function signedPart(response: Response): string {
  return (response.headers.get('location') ?? '').split('#')[0];
}

describe.each(['single-tenant', 'multi-tenant'] as const)('signed URL lifetime (%s)', (mode) => {
  it('is accepted 119 seconds after issue and refused 121 seconds after issue', async () => {
    const id = seedPermitted(prepareCanary(fixture, mode));
    const response = await open(id, '?page=4');
    expect(response.status).toBe(302);
    const url = signedPart(response);
    clock = T0 + 119_000;
    expect(store.redeem(url)).toBe('ok');
    clock = T0 + 121_000;
    expect(store.redeem(url)).toBe('expired');
  });

  it('is exactly the configured lifetime', async () => {
    const id = seedPermitted(prepareCanary(fixture, mode));
    const response = await open(id);
    expect(response.status).toBe(302);
    const ttl = sourceLinksLimits().signedUrlTtlSeconds;
    expect(store.signCalls.map((call) => call.expiresIn)).toEqual([ttl]);
    const url = signedPart(response);
    clock = T0 + ttl * 1000 - 1000;
    expect(store.redeem(url)).toBe('ok');
    clock = T0 + ttl * 1000 + 1000;
    expect(store.redeem(url)).toBe('expired');
  });

  it('two opens of the same document give two different URLs, each with its own expiry', async () => {
    const id = seedPermitted(prepareCanary(fixture, mode));
    const first = signedPart(await open(id));
    clock = T0 + 60_000;
    const second = signedPart(await open(id));
    expect(first).not.toBe(second);
    clock = T0 + 150_000;
    expect(store.redeem(first)).toBe('expired');
    expect(store.redeem(second)).toBe('ok');
    clock = T0 + 181_000;
    expect(store.redeem(second)).toBe('expired');
  });

  it('a permitted open carries the URL only in Location, with an empty body', async () => {
    const id = seedPermitted(prepareCanary(fixture, mode));
    const response = await open(id, '?page=4');
    const url = signedPart(response);
    const token = new URL(url).searchParams.get('token') ?? '';
    expect(token.length).toBeGreaterThan(16);
    expect(await response.text()).toBe('');
    for (const [name, value] of response.headers.entries()) {
      if (name === 'location') continue;
      expect(value, name).not.toContain(token);
    }
  });
});

describe.each(['single-tenant', 'multi-tenant'] as const)('an invalid limits file (%s)', (mode) => {
  const invalidFiles: Array<[string, Record<string, unknown>]> = [
    ['a lifetime above 600 seconds', { version: 1, signed_url_ttl_seconds: 601, max_document_ids: 100, max_page: 100000 }],
    ['a lifetime below 30 seconds', { version: 1, signed_url_ttl_seconds: 29, max_document_ids: 100, max_page: 100000 }],
    ['an unknown key', { version: 1, signed_url_ttl_seconds: 120, max_document_ids: 100, max_page: 100000, extra: 1 }],
  ];

  it.each(invalidFiles)('with %s refuses the permitted open with the one 303 and no sign call', async (_label, limits) => {
    const context = prepareCanary(fixture, mode);
    const id = seedPermitted(context);
    const reference = await open(CANARY_UNKNOWN);
    expect(reference.status).toBe(303);

    vi.doMock(LIMITS_FILE, () => ({ default: limits }));
    vi.resetModules();
    const config = await import('@/lib/rag/source-links/config');
    expect(() => config.sourceLinksLimits()).toThrow(config.SourceLinksConfigError);

    store.signCalls.length = 0;
    const response = await open(id, '?page=2');
    expect(response.status).toBe(303);
    expect([...response.headers.entries()]).toEqual([...reference.headers.entries()]);
    expect(await response.text()).toBe('');
    expect(store.signCalls).toEqual([]);
  });

  it('refuses every reason of the matrix as well', async () => {
    vi.doMock(LIMITS_FILE, () => ({ default: invalidFiles[0][1] }));
    vi.resetModules();
    const config = await import('@/lib/rag/source-links/config');
    expect(() => config.sourceLinksLimits()).toThrow(config.SourceLinksConfigError);
    for (const reason of reasonsFor(mode)) {
      const request = REFUSAL_CASES[reason].arrange(prepareCanary(fixture, mode));
      const route = await loadWithSourceLinksFixture<Route>(fixture, '@/app/api/documents/[id]/original/route');
      const response = await route.GET(openRequest(request.id, '', request.headers ?? {}), { params: Promise.resolve({ id: request.id }) });
      expect(response.status, reason).toBe(303);
      expect(store.signCalls, reason).toEqual([]);
    }
  });
});
