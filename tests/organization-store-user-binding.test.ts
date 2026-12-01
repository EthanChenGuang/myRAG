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
  return { data, storage, session: { user: { id: 'user-a' } } as { user: { id: string } } | null };
});

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: memory.session } }) },
  }),
}));

import { useOrganizationStore, type Organization } from '@/lib/stores/organization-store';
import { refreshOrganizationsForBoundUser } from '@/lib/hooks/use-organization';
import { syncOrganizationsWithAuth } from '@/lib/organization-auth-sync';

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

function seed(state: Record<string, unknown>) {
  memory.data.set(KEY, JSON.stringify({ state, version: 0 }));
}

function respondWith(byUser: Record<string, Organization[]>) {
  const fetchMock = vi.fn(async () => {
    const uid = memory.session?.user.id ?? '';
    return new Response(JSON.stringify({ all: byUser[uid] ?? [] }), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const orgA = org('00000000-0000-4000-8000-00000000000a', 'Team A');
const orgA2 = org('00000000-0000-4000-8000-0000000000a2', 'New Team');
const orgB = org('00000000-0000-4000-8000-00000000000b', 'Team B');

beforeEach(async () => {
  memory.data.clear();
  memory.session = { user: { id: 'user-a' } };
  useOrganizationStore.setState({
    ownerUserId: null,
    currentOrganization: null,
    allOrganizations: [],
    teamOrganizations: [],
    personalOrganizations: [],
    isPersonalMode: true,
    isLoading: false,
    error: null,
  });
  memory.data.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('organization store is bound to the signed-in user', () => {
  it('a persisted non-empty list is refreshed on mount and shows a new membership', async () => {
    seed({
      ownerUserId: 'user-a',
      isPersonalMode: false,
      currentOrganization: orgA,
      allOrganizations: [orgA],
      teamOrganizations: [orgA],
      personalOrganizations: [],
    });
    await useOrganizationStore.persist.rehydrate();
    useOrganizationStore.getState().bindUser('user-a');
    // cached list still renders first
    expect(useOrganizationStore.getState().allOrganizations.map((o) => o.id)).toEqual([orgA.id]);

    const fetchMock = respondWith({ 'user-a': [orgA, orgA2] });
    await refreshOrganizationsForBoundUser();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const s = useOrganizationStore.getState();
    expect(s.teamOrganizations.map((o) => o.id)).toEqual([orgA.id, orgA2.id]);
    expect(s.currentOrganization?.id).toBe(orgA.id);
  });

  it('drops a persisted current organization that is not in the fresh list', async () => {
    seed({
      ownerUserId: 'user-a',
      isPersonalMode: false,
      currentOrganization: orgA,
      allOrganizations: [orgA],
      teamOrganizations: [orgA],
      personalOrganizations: [],
    });
    await useOrganizationStore.persist.rehydrate();
    useOrganizationStore.getState().bindUser('user-a');
    respondWith({ 'user-a': [orgA2] });
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().currentOrganization?.id).toBe(orgA2.id);
    expect(useOrganizationStore.getState().allOrganizations.map((o) => o.id)).toEqual([orgA2.id]);
  });

  it('user B never sees the organizations persisted for user A', async () => {
    seed({
      ownerUserId: 'user-a',
      isPersonalMode: false,
      currentOrganization: orgA,
      allOrganizations: [orgA],
      teamOrganizations: [orgA],
      personalOrganizations: [],
    });
    await useOrganizationStore.persist.rehydrate();

    memory.session = { user: { id: 'user-b' } };
    useOrganizationStore.getState().bindUser('user-b');
    const after = useOrganizationStore.getState();
    expect(after.allOrganizations).toEqual([]);
    expect(after.teamOrganizations).toEqual([]);
    expect(after.currentOrganization).toBeNull();
    expect(memory.data.get(KEY) ?? '').not.toContain(orgA.id);

    respondWith({ 'user-a': [orgA], 'user-b': [orgB] });
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().allOrganizations.map((o) => o.id)).toEqual([orgB.id]);
  });

  it('a legacy persisted list without an owner is not shown to the next user', async () => {
    seed({
      isPersonalMode: false,
      currentOrganization: orgA,
      allOrganizations: [orgA],
      teamOrganizations: [orgA],
      personalOrganizations: [],
    });
    await useOrganizationStore.persist.rehydrate();
    useOrganizationStore.getState().bindUser('user-b');
    expect(useOrganizationStore.getState().allOrganizations).toEqual([]);
    expect(useOrganizationStore.getState().currentOrganization).toBeNull();
  });

  it('a response for user A that lands after the switch to user B is discarded', async () => {
    useOrganizationStore.getState().bindUser('user-a');
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        await gate;
        return new Response(JSON.stringify({ all: [orgA] }), { status: 200 });
      }),
    );
    const pending = refreshOrganizationsForBoundUser();
    await Promise.resolve();
    await Promise.resolve();
    memory.session = { user: { id: 'user-b' } };
    useOrganizationStore.getState().bindUser('user-b');
    release();
    await pending;
    expect(useOrganizationStore.getState().allOrganizations).toEqual([]);
    expect(useOrganizationStore.getState().ownerUserId).toBe('user-b');
  });

  it('sign-out clears the store and the persisted copy', async () => {
    useOrganizationStore.getState().bindUser('user-a');
    respondWith({ 'user-a': [orgA] });
    await refreshOrganizationsForBoundUser();
    expect(memory.data.get(KEY) ?? '').toContain(orgA.id);

    useOrganizationStore.getState().bindUser(null);
    const s = useOrganizationStore.getState();
    expect(s.allOrganizations).toEqual([]);
    expect(s.currentOrganization).toBeNull();
    expect(s.ownerUserId).toBeNull();
    expect(memory.data.get(KEY) ?? '').not.toContain(orgA.id);
    expect(refreshOrganizationsForBoundUser()).toBeUndefined();
  });

  it('a session that arrives after mount (OAuth redirect) still fetches the organizations', async () => {
    const fetchMock = respondWith({ 'user-a': [orgA] });
    memory.session = null;
    // initial session check: no session yet
    await syncOrganizationsWithAuth(null, { multiTenant: true });
    // switcher mounts while signed out
    await refreshOrganizationsForBoundUser();
    expect(fetchMock).not.toHaveBeenCalled();

    // SIGNED_IN arrives
    memory.session = { user: { id: 'user-a' } };
    await syncOrganizationsWithAuth('user-a', { multiTenant: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(useOrganizationStore.getState().teamOrganizations.map((o) => o.id)).toEqual([orgA.id]);
  });

  it('a bound user is fetched even when getSession has not restored the session yet', async () => {
    const fetchMock = respondWith({ '': [orgA] });
    memory.session = null;
    await syncOrganizationsWithAuth('user-a', { multiTenant: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(useOrganizationStore.getState().allOrganizations.map((o) => o.id)).toEqual([orgA.id]);
  });

  it('auth sync and the switcher mount share one request', async () => {
    const fetchMock = respondWith({ 'user-a': [orgA] });
    const a = syncOrganizationsWithAuth('user-a', { multiTenant: true });
    const b = refreshOrganizationsForBoundUser();
    await Promise.all([a, b]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('single-tenant mode binds the user without calling the organizations API', async () => {
    const fetchMock = respondWith({ 'user-a': [orgA] });
    expect(syncOrganizationsWithAuth('user-a', { multiTenant: false })).toBeUndefined();
    expect(useOrganizationStore.getState().ownerUserId).toBe('user-a');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
