import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const memory = vi.hoisted(() => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
    key: (i: number) => Array.from(data.keys())[i] ?? null,
    get length() {
      return data.size;
    },
  };
  (globalThis as { localStorage?: unknown }).localStorage = storage;
  return { data, multiTenant: true };
});

vi.mock('@/lib/deployment-mode', () => ({
  isMultiTenant: () => memory.multiTenant,
  isSingleTenant: () => !memory.multiTenant,
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: 'user-a' } } } }) },
  }),
}));

import { useOrganizationStore, type Organization } from '@/lib/stores/organization-store';
import { refreshOrganizationsForBoundUser } from '@/lib/hooks/use-organization';

const KEY = 'organization-storage';

function org(id: string, name: string, isPersonal = false): Organization {
  return {
    id,
    name,
    slug: id,
    owner_id: 'owner',
    is_personal: isPersonal,
    subscription_tier: 'free',
    storage_limit_bytes: 0,
    max_documents: 0,
    max_monthly_messages: 0,
    max_team_members: 5,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

const team1 = org('00000000-0000-4000-8000-000000000001', 'Team One');
const team2 = org('00000000-0000-4000-8000-000000000002', 'Team Two');
const project = org('00000000-0000-4000-8000-000000000003', 'Own Project', true);

interface Server {
  orgs: Organization[];
  preferences?: Record<string, unknown> | 'error';
  personalDocuments?: unknown[] | 'error';
}

function serve(server: Server) {
  const calls: Array<{ url: string; method: string; body?: string }> = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    calls.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined });
    if (url === '/api/organizations') {
      return new Response(JSON.stringify({ all: server.orgs }), { status: 200 });
    }
    if (url.startsWith('/api/user/preferences')) {
      if (method !== 'GET') return new Response('{}', { status: 200 });
      if (server.preferences === 'error') return new Response('{"error":"x"}', { status: 500 });
      return new Response(JSON.stringify(server.preferences ?? {}), { status: 200 });
    }
    if (url.startsWith('/api/documents')) {
      if (server.personalDocuments === 'error') return new Response('{"error":"x"}', { status: 500 });
      return new Response(JSON.stringify({ documents: server.personalDocuments ?? [] }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

function documentCalls(calls: Array<{ url: string }>) {
  return calls.filter((c) => c.url.startsWith('/api/documents'));
}

beforeEach(() => {
  memory.data.clear();
  memory.multiTenant = true;
  useOrganizationStore.getState().bindUser(null);
  useOrganizationStore.getState().bindUser('user-a');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('default workspace for a user without a saved choice', () => {
  it('opens the team workspace when the personal workspace has no documents', async () => {
    const calls = serve({ orgs: [team1], personalDocuments: [] });
    await refreshOrganizationsForBoundUser();
    const s = useOrganizationStore.getState();
    expect(s.isPersonalMode).toBe(false);
    expect(s.currentOrganization?.id).toBe(team1.id);
    const docCall = documentCalls(calls)[0];
    expect(docCall?.url).toBe('/api/documents?organization_id=null');
  });

  it('stays in the personal workspace when it has documents', async () => {
    serve({ orgs: [team1], personalDocuments: [{ id: 'doc-1' }] });
    await refreshOrganizationsForBoundUser();
    const s = useOrganizationStore.getState();
    expect(s.isPersonalMode).toBe(true);
    expect(s.currentOrganization).toBeNull();
  });

  it('picks the first team in the existing order when there is no recent choice', async () => {
    serve({ orgs: [project, team1, team2], personalDocuments: [] });
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().currentOrganization?.id).toBe(team1.id);
  });

  it('picks the most recently used organization recorded on the server', async () => {
    const calls = serve({
      orgs: [team1, team2],
      preferences: { current_organization_id: team2.id },
      personalDocuments: [],
    });
    await refreshOrganizationsForBoundUser();
    const s = useOrganizationStore.getState();
    expect(s.isPersonalMode).toBe(false);
    expect(s.currentOrganization?.id).toBe(team2.id);
    expect(documentCalls(calls)).toHaveLength(0);
  });

  it('ignores a recorded organization the user no longer belongs to', async () => {
    serve({
      orgs: [team1],
      preferences: { current_organization_id: team2.id },
      personalDocuments: [],
    });
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().currentOrganization?.id).toBe(team1.id);
  });

  it('respects a personal workspace choice recorded on the server', async () => {
    const calls = serve({
      orgs: [team1],
      preferences: { current_organization_id: null },
      personalDocuments: [],
    });
    await refreshOrganizationsForBoundUser();
    const s = useOrganizationStore.getState();
    expect(s.isPersonalMode).toBe(true);
    expect(s.currentOrganization).toBeNull();
    expect(documentCalls(calls)).toHaveLength(0);
  });

  it('does not move a user who only has personal projects', async () => {
    const calls = serve({ orgs: [project], personalDocuments: [] });
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().isPersonalMode).toBe(true);
    expect(documentCalls(calls)).toHaveLength(0);
  });

  it('stays in the personal workspace when the document check fails', async () => {
    serve({ orgs: [team1], personalDocuments: 'error' });
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().isPersonalMode).toBe(true);
  });

  it('single-tenant mode keeps the personal default and makes no extra request', async () => {
    memory.multiTenant = false;
    const calls = serve({ orgs: [team1], personalDocuments: [] });
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().isPersonalMode).toBe(true);
    expect(calls.map((c) => c.url)).toEqual(['/api/organizations']);
  });
});

describe('a manual switch is respected and remembered', () => {
  it('switching to the personal workspace is kept on the next refresh and after a reload', async () => {
    serve({ orgs: [team1], personalDocuments: [] });
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().currentOrganization?.id).toBe(team1.id);

    const calls = serve({ orgs: [team1], personalDocuments: [] });
    await useOrganizationStore.getState().setCurrentOrganization(null);
    const patch = calls.find((c) => c.url === '/api/user/preferences' && c.method === 'PATCH');
    expect(patch && JSON.parse(patch.body ?? '{}')).toEqual({ current_organization_id: null });

    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().isPersonalMode).toBe(true);
    expect(documentCalls(calls)).toHaveLength(0);

    await useOrganizationStore.persist.rehydrate();
    useOrganizationStore.getState().bindUser('user-a');
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().isPersonalMode).toBe(true);
    expect(documentCalls(calls)).toHaveLength(0);
  });

  it('switching to another team keeps that team', async () => {
    serve({ orgs: [team1, team2], personalDocuments: [] });
    await refreshOrganizationsForBoundUser();
    await useOrganizationStore.getState().setCurrentOrganization(team2.id);
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().currentOrganization?.id).toBe(team2.id);
  });

  it('a new user does not inherit the previous user\'s choice', async () => {
    serve({ orgs: [team1], personalDocuments: [] });
    await useOrganizationStore.getState().setCurrentOrganization(null);
    useOrganizationStore.getState().bindUser('user-b');
    expect(memory.data.get(KEY) ?? '').not.toContain('"workspaceChoiceExplicit":true');
    serve({ orgs: [team1], personalDocuments: [] });
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().currentOrganization?.id).toBe(team1.id);
  });
});
