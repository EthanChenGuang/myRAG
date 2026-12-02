import type { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeObjectStore } from '../../helpers/fake-object-store';
import {
  CANARY,
  PLACEHOLDER_INTERNAL_KEY,
  PLACEHOLDER_VOICE_SECRET,
  REFUSAL_CASES,
  STORAGE_URL,
  availabilityRequest,
  createSourceLinksFixture,
  loadWithSourceLinksFixture,
  prepareCanary,
  reasonsFor,
  seedPermitted,
  type CanaryMode,
  type RefusalReason,
} from '../../helpers/source-links-fixture';

/**
 * Plan 05.5-08 Task 1 (G-03; D-13, D-14, D-18): the availability route leaves every refused id out of its answer, answers 401 to every
 * session-less request and never signs or reads the object store. Reasons that only the open route can meet (a malformed id is a 400 here,
 * a missing object and a failed signing call are never checked) are marked `not_applicable` in the shared case table.
 */

const store = createFakeObjectStore();
const fixture = createSourceLinksFixture(store);

type Route = { POST: (request: NextRequest) => Promise<Response> };

async function ask(ids: string[], headers: Record<string, string> = {}, extra: Record<string, unknown> = {}): Promise<Response> {
  const route = await loadWithSourceLinksFixture<Route>(fixture, '@/app/api/documents/source-links/route');
  return route.POST(availabilityRequest({ documentIds: ids, ...extra }, headers));
}

async function linkIds(response: Response): Promise<string[]> {
  expect(response.status).toBe(200);
  const body = (await response.json()) as { links: Record<string, unknown> };
  expect(Object.keys(body)).toEqual(['links']);
  return Object.keys(body.links).sort();
}

function applicable(mode: CanaryMode, outcome: 'absent' | 'unauthorized'): RefusalReason[] {
  return reasonsFor(mode).filter((reason) => REFUSAL_CASES[reason].availability === outcome);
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
  expect(store.signCalls).toEqual([]);
  expect(store.calls).toEqual([]);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('the availability case table', () => {
  it('marks exactly the open-only reasons as not applicable and the session-less ones as 401', () => {
    const notApplicable = reasonsFor('multi-tenant').filter((reason) => REFUSAL_CASES[reason].availability === 'not_applicable');
    expect(notApplicable.sort()).toEqual(['malformed_id', 'object_missing', 'signing_failed']);
    expect(applicable('multi-tenant', 'unauthorized').sort()).toEqual([
      'embed_visitor_without_session',
      'no_session',
      'voice_token_without_session',
    ]);
  });
});

describe.each(['single-tenant', 'multi-tenant'] as const)('POST /api/documents/source-links canary (%s)', (mode) => {
  it.each(applicable(mode, 'absent'))('leaves the id out for %s', async (reason) => {
    const context = prepareCanary(fixture, mode);
    const request = REFUSAL_CASES[reason].arrange(context);
    expect(await linkIds(await ask([request.id], request.headers))).toEqual([]);
  });

  it.each(applicable(mode, 'unauthorized'))('answers 401 for %s and reads no document', async (reason) => {
    const context = prepareCanary(fixture, mode);
    const request = REFUSAL_CASES[reason].arrange(context);
    const response = await ask([request.id], request.headers);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Unauthorized' });
    expect(fixture.reads.filter((read) => read.table === 'documents')).toEqual([]);
  });

  it('answers the permitted baseline document, so the matrix is not a route that answers nothing', async () => {
    const context = prepareCanary(fixture, mode);
    const id = seedPermitted(context);
    expect(await linkIds(await ask([id]))).toEqual([id]);
  });

  it('a mixed batch returns exactly the permitted ids', async () => {
    const context = prepareCanary(fixture, mode);
    fixture.state.access = 'on';
    fixture.state.groups.set(CANARY.USER_A, [CANARY.GROUP_ONE]);
    if (mode === 'single-tenant') fixture.addMember(CANARY.ORG_B, CANARY.USER_A);
    const ids = {
      allowedAll: '00000000-0000-4000-8000-00000000e001',
      allowedGroup: '00000000-0000-4000-8000-00000000e002',
      otherGroup: '00000000-0000-4000-8000-00000000e003',
      otherTenant: '00000000-0000-4000-8000-00000000e004',
      superseded: '00000000-0000-4000-8000-00000000e005',
      current: '00000000-0000-4000-8000-00000000e006',
      quarantined: '00000000-0000-4000-8000-00000000e007',
      pendingReview: '00000000-0000-4000-8000-00000000e008',
      processing: '00000000-0000-4000-8000-00000000e009',
      failed: '00000000-0000-4000-8000-00000000e00a',
      deleted: '00000000-0000-4000-8000-00000000e00b',
      noOriginal: '00000000-0000-4000-8000-00000000e00c',
      outsidePrefix: '00000000-0000-4000-8000-00000000e00d',
    };
    seedPermitted(context, { id: ids.allowedAll });
    seedPermitted(context, { id: ids.allowedGroup, accessGroups: [`g:${CANARY.GROUP_ONE}`] });
    seedPermitted(context, { id: ids.otherGroup, accessGroups: [`g:${CANARY.GROUP_TWO}`] });
    seedPermitted(context, { id: ids.otherTenant, tenantKey: context.otherTenant });
    seedPermitted(context, { id: ids.superseded, lineageId: ids.superseded, version: 1, isCurrent: false });
    seedPermitted(context, { id: ids.current, lineageId: ids.superseded, version: 2 });
    seedPermitted(context, { id: ids.quarantined, status: 'quarantined' });
    seedPermitted(context, { id: ids.pendingReview, status: 'pending_review' });
    seedPermitted(context, { id: ids.processing, status: 'processing' });
    seedPermitted(context, { id: ids.failed, status: 'failed' });
    seedPermitted(context, { id: ids.deleted, status: 'deleted' });
    seedPermitted(context, { id: ids.noOriginal, originalPath: null });
    seedPermitted(context, { id: ids.outsidePrefix, originalPath: `${context.otherTenant}/${ids.outsidePrefix}/1/${CANARY.FILE_NAME}` });
    const asked = [...Object.values(ids), CANARY.UNKNOWN];
    expect(await linkIds(await ask(asked))).toEqual([ids.allowedAll, ids.allowedGroup, ids.current].sort());
  });

  it('access groups: a group-one member gets group one and `all`; an access administrator gets all three', async () => {
    const context = prepareCanary(fixture, mode);
    fixture.state.access = 'on';
    fixture.state.groups.set(CANARY.USER_A, [CANARY.GROUP_ONE]);
    fixture.state.accessAdmins.push(CANARY.ADMIN);
    if (mode === 'multi-tenant') fixture.addMember(CANARY.ORG_A, CANARY.ADMIN);
    seedPermitted(context, { id: CANARY.DOC_ALL, accessGroups: ['all'] });
    seedPermitted(context, { id: CANARY.DOC_GROUP_ONE, accessGroups: [`g:${CANARY.GROUP_ONE}`] });
    seedPermitted(context, { id: CANARY.DOC_GROUP_TWO, accessGroups: [`g:${CANARY.GROUP_TWO}`] });
    const all = [CANARY.DOC_ALL, CANARY.DOC_GROUP_ONE, CANARY.DOC_GROUP_TWO];
    expect(await linkIds(await ask(all))).toEqual([CANARY.DOC_ALL, CANARY.DOC_GROUP_ONE].sort());
    fixture.state.session = CANARY.ADMIN;
    expect(await linkIds(await ask(all))).toEqual([...all].sort());
  });

  it('a body value naming a group, an organization or a tenant changes no result', async () => {
    const context = prepareCanary(fixture, mode);
    fixture.state.access = 'on';
    fixture.state.groups.set(CANARY.USER_A, [CANARY.GROUP_ONE]);
    seedPermitted(context, { id: CANARY.DOC_ALL });
    seedPermitted(context, { id: CANARY.DOC_GROUP_TWO, accessGroups: [`g:${CANARY.GROUP_TWO}`] });
    seedPermitted(context, { id: CANARY.DOC, tenantKey: context.otherTenant });
    const asked = [CANARY.DOC_ALL, CANARY.DOC_GROUP_TWO, CANARY.DOC];
    const plain = await linkIds(await ask(asked));
    const claimed = await linkIds(
      await ask(asked, {}, {
        groups: [`g:${CANARY.GROUP_TWO}`],
        accessGroups: ['all', `g:${CANARY.GROUP_TWO}`],
        organizationId: CANARY.ORG_B,
        tenantKey: context.otherTenant,
        userId: CANARY.ADMIN,
      }),
    );
    expect(plain).toEqual([CANARY.DOC_ALL]);
    expect(claimed).toEqual(plain);
  });

  it.each(reasonsFor(mode))('with the switch off answers 404 for %s', async (reason) => {
    vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', '');
    const context = prepareCanary(fixture, mode);
    const request = REFUSAL_CASES[reason].arrange(context);
    const response = await ask([request.id], request.headers);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Not found' });
    expect(fixture.reads).toEqual([]);
  });
});
