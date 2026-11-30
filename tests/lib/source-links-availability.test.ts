import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const authState: { user: { id: string } | null; calls: number } = { user: null, calls: 0 };
vi.mock('@/components/providers/auth-provider', () => ({
  useAuth: () => {
    authState.calls += 1;
    return { user: authState.user };
  },
}));

const ids = (n: number, start = 0) =>
  Array.from({ length: n }, (_, i) => `00000000-0000-4000-8000-${(start + i).toString(16).padStart(12, '0')}`);
const [ID1, ID2, ID3] = ids(3);
const URL_PATH = '/api/documents/source-links';

type FetchCall = { url: string; init: RequestInit; ids: string[] };

function jsonResponse(status: number, body: unknown): Response {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function fakeFetch(answer: (call: FetchCall) => Response | Promise<Response>) {
  const calls: FetchCall[] = [];
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const call = { url, init: init ?? {}, ids: (JSON.parse(String(init?.body)) as { documentIds: string[] }).documentIds };
    calls.push(call);
    return answer(call);
  });
  return { fn, calls };
}

const allPdf = (call: FetchCall) => jsonResponse(200, { links: Object.fromEntries(call.ids.map((id) => [id, { kind: 'pdf' }])) });

async function load(enabled: boolean) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', enabled ? 'true' : 'false');
  const store = await import('@/lib/stores/source-links-store');
  const hook = await import('@/lib/source-links/use-source-links');
  return { ...store, ...hook };
}

async function settle(ms = 50) {
  await vi.advanceTimersByTimeAsync(ms);
  await vi.advanceTimersByTimeAsync(0);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  authState.user = null;
  authState.calls = 0;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('requestSourceLinks', () => {
  test('with the switch off returns false and never calls fetch', async () => {
    const m = await load(false);
    const f = fakeFetch(allPdf);
    expect(m.requestSourceLinks([ID1, ID2], { fetch: f.fn })).toBe(false);
    await settle(1000);
    expect(f.fn).toHaveBeenCalledTimes(0);
  });

  test('ids asked within 50 ms travel in one POST, once each, lower-case', async () => {
    const m = await load(true);
    const f = fakeFetch(allPdf);
    expect(m.requestSourceLinks([ID1.toUpperCase()], { fetch: f.fn })).toBe(true);
    await vi.advanceTimersByTimeAsync(20);
    m.requestSourceLinks([ID2, ID1], { fetch: f.fn });
    await vi.advanceTimersByTimeAsync(20);
    m.requestSourceLinks([ID3, ID2], { fetch: f.fn });
    expect(f.fn).toHaveBeenCalledTimes(0);
    await settle();
    expect(f.calls).toHaveLength(1);
    const [call] = f.calls;
    expect(call.url).toBe(URL_PATH);
    expect(call.init.method).toBe('POST');
    expect(call.init.credentials).toBe('same-origin');
    expect(call.init.cache).toBe('no-store');
    expect(JSON.parse(String(call.init.body))).toEqual({ documentIds: [ID1, ID2, ID3] });
  });

  test('150 distinct ids produce two requests of 100 and 50', async () => {
    const m = await load(true);
    const f = fakeFetch(allPdf);
    m.requestSourceLinks(ids(150), { fetch: f.fn });
    await settle();
    expect(f.calls.map((c) => c.ids.length)).toEqual([100, 50]);
    expect(new Set(f.calls.flatMap((c) => c.ids)).size).toBe(150);
  });

  test('an id that is not a UUID is never sent', async () => {
    const m = await load(true);
    const f = fakeFetch(allPdf);
    m.requestSourceLinks(['doc-1', '', ID1, 42 as unknown as string, `${ID2}x`], { fetch: f.fn });
    await settle();
    expect(f.calls.map((c) => c.ids)).toEqual([[ID1]]);
    m.requestSourceLinks(['doc-1'], { fetch: f.fn });
    await settle();
    expect(f.calls).toHaveLength(1);
  });

  test('a 200 answer marks the listed id openable with its kind and the others not', async () => {
    const m = await load(true);
    const f = fakeFetch(() => jsonResponse(200, { links: { [ID1]: { kind: 'pdf' }, [ID2]: { kind: 'file' } } }));
    m.requestSourceLinks([ID1, ID2, ID3], { fetch: f.fn });
    await settle();
    const state = m.useSourceLinksStore.getState();
    expect(state.entries[ID1].link).toEqual({ kind: 'pdf' });
    expect(state.entries[ID2].link).toEqual({ kind: 'file' });
    expect(state.entries[ID3].link).toBeNull();
    expect(m.selectOpenable(state, [ID1, ID2, ID3])).toEqual({ [ID1]: { kind: 'pdf' }, [ID2]: { kind: 'file' } });
  });

  test.each([
    ['not json', 'not json'],
    ['links missing', { other: 1 }],
    ['links an array', { links: [ID1] }],
    ['bad kind', { links: { [ID1]: { kind: 'exe' } } }],
  ])('a malformed 200 body (%s) marks nothing openable and throws nothing', async (_label, body) => {
    const m = await load(true);
    const f = fakeFetch(() => jsonResponse(200, body));
    m.requestSourceLinks([ID1], { fetch: f.fn });
    await settle();
    expect(m.selectOpenable(m.useSourceLinksStore.getState(), [ID1])).toEqual({});
  });

  test('an id answered less than five minutes ago is not sent again; after five minutes it is', async () => {
    const m = await load(true);
    const f = fakeFetch(allPdf);
    m.requestSourceLinks([ID1], { fetch: f.fn });
    await settle();
    expect(f.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(4 * 60_000);
    m.requestSourceLinks([ID1], { fetch: f.fn });
    await settle();
    expect(f.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(60_000);
    m.requestSourceLinks([ID1], { fetch: f.fn });
    await settle();
    expect(f.calls).toHaveLength(2);
  });

  test('an id whose request is in flight is not sent a second time', async () => {
    const m = await load(true);
    let release: (r: Response) => void = () => {};
    const f = fakeFetch(() => new Promise<Response>((resolve) => { release = resolve; }));
    m.requestSourceLinks([ID1], { fetch: f.fn });
    await settle();
    expect(f.calls).toHaveLength(1);
    m.requestSourceLinks([ID1, ID2], { fetch: f.fn });
    await settle();
    expect(f.calls.map((c) => c.ids)).toEqual([[ID1], [ID2]]);
    release(jsonResponse(200, { links: {} }));
    await settle(0);
  });

  test.each([401, 404])('after a %i answer no further request is sent in the page session', async (status) => {
    const m = await load(true);
    const f = fakeFetch(() => jsonResponse(status, { error: 'x' }));
    m.requestSourceLinks([ID1], { fetch: f.fn });
    await settle();
    expect(m.useSourceLinksStore.getState().stopped).toBe(true);
    expect(m.requestSourceLinks([ID2], { fetch: f.fn })).toBe(false);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    m.requestSourceLinks([ID1, ID3], { fetch: f.fn });
    await settle();
    expect(f.calls).toHaveLength(1);
  });

  test('a network error marks nothing openable, throws nothing, and pauses the ids for 60 seconds', async () => {
    const m = await load(true);
    let fail = true;
    const f = fakeFetch((call) => {
      if (fail) throw new TypeError('network');
      return allPdf(call);
    });
    m.requestSourceLinks([ID1], { fetch: f.fn });
    await settle();
    expect(m.selectOpenable(m.useSourceLinksStore.getState(), [ID1])).toEqual({});
    fail = false;
    await vi.advanceTimersByTimeAsync(30_000);
    m.requestSourceLinks([ID1], { fetch: f.fn });
    await settle();
    expect(f.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(30_000);
    m.requestSourceLinks([ID1], { fetch: f.fn });
    await settle();
    expect(f.calls).toHaveLength(2);
    expect(m.selectOpenable(m.useSourceLinksStore.getState(), [ID1])).toEqual({ [ID1]: { kind: 'pdf' } });
  });

  test('selectOpenable returns only openable entries among the ids, keyed by lower-case id', async () => {
    const m = await load(true);
    const state = {
      entries: { [ID1]: { link: { kind: 'pdf' as const }, checkedAt: 0 }, [ID2]: { link: null, checkedAt: 0 }, [ID3]: { link: { kind: 'file' as const }, checkedAt: 0 } },
      stopped: false,
    };
    expect(m.selectOpenable(state, [ID1.toUpperCase(), ID2, 'nope'])).toEqual({ [ID1]: { kind: 'pdf' } });
  });
});

describe('sourceLinkIdsToRequest', () => {
  test('returns nothing when disabled or nobody is signed in', async () => {
    const m = await load(true);
    expect(m.sourceLinkIdsToRequest({ enabled: false, signedIn: true, ids: [ID1] })).toEqual([]);
    expect(m.sourceLinkIdsToRequest({ enabled: true, signedIn: false, ids: [ID1] })).toEqual([]);
  });
  test('otherwise returns the valid ids once each, lower-case, in a stable order', async () => {
    const m = await load(true);
    const a = m.sourceLinkIdsToRequest({ enabled: true, signedIn: true, ids: [ID3, ID1.toUpperCase(), 'x', ID1, ID2] });
    const b = m.sourceLinkIdsToRequest({ enabled: true, signedIn: true, ids: [ID2, ID1, ID3] });
    expect(a).toEqual([ID1, ID2, ID3]);
    expect(b).toEqual(a);
  });
  test('two arrays with the same ids give the same request key', async () => {
    const m = await load(true);
    expect(m.sourceLinkRequestKey([ID2, ID1])).toBe(m.sourceLinkRequestKey([ID1.toUpperCase(), ID2, ID2]));
    expect(m.sourceLinkRequestKey([ID1])).not.toBe(m.sourceLinkRequestKey([ID2]));
  });
});

describe('useSourceLinks', () => {

  async function render(m: Awaited<ReturnType<typeof load>>, documentIds: string[]) {
    const seen: unknown[] = [];
    const Component = () => {
      seen.push(m.useSourceLinks(documentIds));
      return createElement('span', null, Object.keys(seen[seen.length - 1] as object).join(','));
    };
    const html = renderToStaticMarkup(createElement(Component));
    return { html, value: seen[0] };
  }

  test('with the switch off it calls no other hook and returns one frozen empty object', async () => {
    const m = await load(false);
    const first = await render(m, [ID1]);
    const second = await render(m, [ID2]);
    expect(authState.calls).toBe(0);
    expect(first.html).toBe('<span></span>');
    expect(first.value).toEqual({});
    expect(Object.isFrozen(first.value)).toBe(true);
    expect(second.value).toBe(first.value);
  });

  test('with the switch on and nobody signed in it returns the empty object even with openable entries', async () => {
    const m = await load(true);
    m.useSourceLinksStore.setState({ entries: { [ID1]: { link: { kind: 'pdf' }, checkedAt: Date.now() } }, stopped: false });
    const out = await render(m, [ID1]);
    expect(authState.calls).toBeGreaterThan(0);
    expect(out.html).toBe('<span></span>');
    expect(out.value).toEqual({});
    expect(Object.isFrozen(out.value)).toBe(true);
  });

  test('with the switch on and a user signed in it returns the openable entries', async () => {
    const m = await load(true);
    authState.user = { id: 'u' };
    m.useSourceLinksStore.setState({
      entries: { [ID1]: { link: { kind: 'pdf' }, checkedAt: Date.now() }, [ID2]: { link: null, checkedAt: Date.now() } },
      stopped: false,
    });
    const out = await render(m, [ID1, ID2]);
    expect(out.html).toBe(`<span>${ID1}</span>`);
    expect(out.value).toEqual({ [ID1]: { kind: 'pdf' } });
  });
});
