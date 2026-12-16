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
  return { data, multiTenant: true, throwOnRead: false };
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

function org(id: string, name: string, isPersonal = false): Organization {
  return {
    id, name, slug: id, owner_id: 'owner', is_personal: isPersonal, subscription_tier: 'free',
    storage_limit_bytes: 0, max_documents: 0, max_monthly_messages: 0, max_team_members: 5,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
  };
}

const team1 = org('00000000-0000-4000-8000-000000000001', 'Team One');
const team2 = org('00000000-0000-4000-8000-000000000002', 'Team Two');

function serve(orgs: Organization[]) {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === '/api/organizations') return new Response(JSON.stringify({ all: orgs }), { status: 200 });
    if (url.startsWith('/api/user/preferences')) {
      return (init?.method ?? 'GET') === 'GET'
        ? new Response('{"error":"x"}', { status: 500 })
        : new Response('{}', { status: 200 });
    }
    if (url.startsWith('/api/documents')) return new Response(JSON.stringify({ documents: [] }), { status: 200 });
    return new Response('{}', { status: 404 });
  }));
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

async function signOutAndBackIn() {
  useOrganizationStore.getState().bindUser(null);
  useOrganizationStore.getState().bindUser('user-a');
  await refreshOrganizationsForBoundUser();
}

describe('last chosen workspace survives sign-out on this browser', () => {
  it('reopens the team the user picked, even when the server preference cannot be read', async () => {
    serve([team1, team2]);
    await refreshOrganizationsForBoundUser();
    await useOrganizationStore.getState().setCurrentOrganization(team2.id);
    await signOutAndBackIn();
    const s = useOrganizationStore.getState();
    expect(s.isPersonalMode).toBe(false);
    expect(s.currentOrganization?.id).toBe(team2.id);
  });

  it('reopens the personal workspace when that was the last choice', async () => {
    serve([team1, team2]);
    await refreshOrganizationsForBoundUser();
    await useOrganizationStore.getState().setCurrentOrganization(null);
    await signOutAndBackIn();
    const s = useOrganizationStore.getState();
    expect(s.isPersonalMode).toBe(true);
    expect(s.currentOrganization).toBeNull();
  });

  it('keeps the choice per user: another user on the same browser does not inherit it', async () => {
    serve([team1, team2]);
    await refreshOrganizationsForBoundUser();
    await useOrganizationStore.getState().setCurrentOrganization(team2.id);
    useOrganizationStore.getState().bindUser(null);
    useOrganizationStore.getState().bindUser('user-b');
    await refreshOrganizationsForBoundUser();
    expect(useOrganizationStore.getState().currentOrganization?.id).not.toBe(team2.id);
  });

  it('falls back to today\'s default when the remembered workspace is gone or storage throws', async () => {
    serve([team1, team2]);
    await refreshOrganizationsForBoundUser();
    await useOrganizationStore.getState().setCurrentOrganization(team2.id);
    serve([team1]);
    await signOutAndBackIn();
    expect(useOrganizationStore.getState().currentOrganization?.id).toBe(team1.id);

    const original = globalThis.localStorage;
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    try {
      serve([team1, team2]);
      await expect(useOrganizationStore.getState().setCurrentOrganization(team2.id)).resolves.toBeUndefined();
      useOrganizationStore.setState({ ownerUserId: null });
      useOrganizationStore.getState().bindUser('user-a');
      await refreshOrganizationsForBoundUser();
      expect(useOrganizationStore.getState().currentOrganization?.id).toBe(team1.id);
    } finally {
      (globalThis as { localStorage?: unknown }).localStorage = original;
    }
  });
});
