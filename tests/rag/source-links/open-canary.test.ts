import type { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { verifyVoiceToken } from '@/lib/rag/tenant/voice-token';
import { createFakeObjectStore } from '../../helpers/fake-object-store';
import {
  CANARY,
  PLACEHOLDER_INTERNAL_KEY,
  PLACEHOLDER_VOICE_SECRET,
  REFUSAL_CASES,
  REFUSAL_REASONS,
  STORAGE_URL,
  createSourceLinksFixture,
  loadWithSourceLinksFixture,
  openRequest,
  prepareCanary,
  reasonsFor,
  seedPermitted,
  voiceScopeTokenFor,
  type CanaryMode,
  type RefusalReason,
} from '../../helpers/source-links-fixture';

/**
 * Plan 05.5-08 Task 1 (G-03; D-06, D-13, D-14, D-15): every refusal reason of the open route, in each mode it applies to, answers the
 * same 303 and creates no signed URL. The permitted cases live in this file too, so a route that refuses everything cannot pass.
 */

const store = createFakeObjectStore();
const fixture = createSourceLinksFixture(store);

type Route = { GET: (request: NextRequest, context: { params: Promise<{ id: string }> }) => Promise<Response> };

async function open(id: string, query = '', headers: Record<string, string> = {}): Promise<Response> {
  const route = await loadWithSourceLinksFixture<Route>(fixture, '@/app/api/documents/[id]/original/route');
  return route.GET(openRequest(id, query, headers), { params: Promise.resolve({ id }) });
}

interface ResponseTuple {
  status: number;
  location: string | null;
  cacheControl: string | null;
  headers: Array<[string, string]>;
  body: string;
}

async function tuple(response: Response): Promise<ResponseTuple> {
  return {
    status: response.status,
    location: response.headers.get('location'),
    cacheControl: response.headers.get('cache-control'),
    headers: [...response.headers.entries()].sort(([a], [b]) => a.localeCompare(b)),
    body: await response.text(),
  };
}

const REFUSAL: Omit<ResponseTuple, 'headers'> = {
  status: 303,
  location: 'http://app.test/source-unavailable',
  cacheControl: 'private, no-store',
  body: '',
};

async function refuse(mode: CanaryMode, reason: RefusalReason, query = '?page=2'): Promise<ResponseTuple> {
  const context = prepareCanary(fixture, mode);
  const request = REFUSAL_CASES[reason].arrange(context);
  return tuple(await open(request.id, query, request.headers));
}

beforeEach(() => {
  fixture.reset();
  vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', 'true');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', STORAGE_URL);
  vi.stubEnv('RAG_VOICE_TOKEN_SECRET', PLACEHOLDER_VOICE_SECRET);
  vi.stubEnv('MYRAG_INTERNAL_API_KEY', PLACEHOLDER_INTERNAL_KEY);
  for (const method of ['log', 'info', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('the refusal reason list', () => {
  it('maps every listed reason to exactly one case', () => {
    expect(Object.keys(REFUSAL_CASES).sort()).toEqual([...REFUSAL_REASONS].sort());
    expect(new Set(REFUSAL_REASONS).size).toBe(REFUSAL_REASONS.length);
  });

  it('runs eighteen reasons in single-tenant mode and nineteen in multi-tenant mode', () => {
    expect(reasonsFor('single-tenant')).toHaveLength(18);
    expect(reasonsFor('multi-tenant')).toHaveLength(19);
    expect(reasonsFor('single-tenant')).not.toContain('membership_lookup_failed');
    expect(REFUSAL_CASES.membership_lookup_failed.modes).toEqual(['multi-tenant']);
  });

  it('the voice scope token of the voice case is a valid token, so the refusal is not a token check', () => {
    const token = voiceScopeTokenFor('s:default', null, null);
    expect(verifyVoiceToken(token, { secret: PLACEHOLDER_VOICE_SECRET }).ok).toBe(true);
  });
});

describe.each(['single-tenant', 'multi-tenant'] as const)('GET /api/documents/[id]/original canary (%s)', (mode) => {
  it.each(reasonsFor(mode))('refuses %s with the one 303 and signs nothing', async (reason) => {
    const result = await refuse(mode, reason);
    expect({ status: result.status, location: result.location, cacheControl: result.cacheControl, body: result.body }).toEqual(REFUSAL);
    expect(store.signCalls).toEqual([]);
  });

  it('answers every refusal with the same status, Location, headers and empty body', async () => {
    const results: Array<[RefusalReason, ResponseTuple]> = [];
    for (const reason of reasonsFor(mode)) results.push([reason, await refuse(mode, reason)]);
    const [, first] = results[0];
    for (const [reason, result] of results) expect(result, reason).toEqual(first);
    expect(first.headers.map(([name]) => name)).toEqual(['cache-control', 'location', 'referrer-policy', 'x-robots-tag']);
  });

  it('opens the permitted baseline document, so the matrix is not a route that refuses everything', async () => {
    const context = prepareCanary(fixture, mode);
    const id = seedPermitted(context);
    const response = await open(id, '?page=2');
    expect(response.status).toBe(302);
    expect(new URL(response.headers.get('location') ?? '').origin).toBe(STORAGE_URL);
    expect(store.signCalls).toHaveLength(1);
  });

  it('access groups: a group-one member opens group one and `all`, not group two; an access administrator opens all three', async () => {
    const arrange = () => {
      const context = prepareCanary(fixture, mode);
      fixture.state.access = 'on';
      fixture.state.groups.set(CANARY.USER_A, [CANARY.GROUP_ONE]);
      fixture.state.groups.set(CANARY.ADMIN, []);
      fixture.state.accessAdmins.push(CANARY.ADMIN);
      if (mode === 'multi-tenant') fixture.addMember(CANARY.ORG_A, CANARY.ADMIN);
      seedPermitted(context, { id: CANARY.DOC_ALL, accessGroups: ['all'] });
      seedPermitted(context, { id: CANARY.DOC_GROUP_ONE, accessGroups: [`g:${CANARY.GROUP_ONE}`] });
      seedPermitted(context, { id: CANARY.DOC_GROUP_TWO, accessGroups: [`g:${CANARY.GROUP_TWO}`] });
    };
    const expected: Array<[string, string, number]> = [
      [CANARY.USER_A, CANARY.DOC_ALL, 302],
      [CANARY.USER_A, CANARY.DOC_GROUP_ONE, 302],
      [CANARY.USER_A, CANARY.DOC_GROUP_TWO, 303],
      [CANARY.ADMIN, CANARY.DOC_ALL, 302],
      [CANARY.ADMIN, CANARY.DOC_GROUP_ONE, 302],
      [CANARY.ADMIN, CANARY.DOC_GROUP_TWO, 302],
    ];
    for (const [user, doc, status] of expected) {
      arrange();
      fixture.state.session = user;
      const response = await open(doc);
      expect(response.status, `${user} ${doc}`).toBe(status);
      expect(store.signCalls, `${user} ${doc}`).toHaveLength(status === 302 ? 1 : 0);
    }
  });

  it('a query value naming a group, an organization or a tenant changes no result', async () => {
    const claims = `?page=2&groups=g:${CANARY.GROUP_TWO}&group=${CANARY.GROUP_TWO}&organizationId=${CANARY.ORG_B}&tenantKey=o:${CANARY.ORG_B}&accessAll=true`;
    for (const reason of ['other_tenant', 'other_access_group'] as const) {
      const plain = await refuse(mode, reason);
      const claimed = await refuse(mode, reason, claims);
      expect(claimed, reason).toEqual(plain);
      expect(store.signCalls, reason).toEqual([]);
    }
    const context = prepareCanary(fixture, mode);
    const id = seedPermitted(context);
    const response = await open(id, claims);
    expect(response.status).toBe(302);
  });

  it('another tenant includes another user’s personal workspace (multi-tenant) and a non-default key (single-tenant)', async () => {
    const context = prepareCanary(fixture, mode);
    seedPermitted(context, { tenantKey: mode === 'multi-tenant' ? `u:${CANARY.USER_B}` : `u:${CANARY.USER_A}` });
    const response = await tuple(await open(CANARY.DOC));
    expect(response.status).toBe(303);
    expect(response.location).toBe(REFUSAL.location);
    expect(store.signCalls).toEqual([]);
  });

  it('a superseded version is refused although its lineage has a current, ready version, with the same notice path', async () => {
    const result = await refuse(mode, 'superseded_version');
    expect(result.location).toBe(REFUSAL.location);
    const current = await open(CANARY.DOC_CURRENT);
    expect(current.status).toBe(302);
  });

  it.each(reasonsFor(mode))('with the switch off answers 404 for %s', async (reason) => {
    vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', '');
    const result = await refuse(mode, reason);
    expect(result.status).toBe(404);
    expect(JSON.parse(result.body)).toEqual({ error: 'Not found' });
    expect(fixture.reads).toEqual([]);
    expect(store.calls).toEqual([]);
  });
});
