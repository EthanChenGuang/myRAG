import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// verify-finance-workspace-switch-stale-chats: after a switch from a team workspace to the personal one, the refresh
// that follows a sent message loaded the team's chats into the sidebar. The chat list must only ever hold the chats of
// the workspace selected in the switcher.

const mode = { multiTenant: true };

vi.mock('@/lib/deployment-mode', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/deployment-mode')>()),
  isMultiTenant: () => mode.multiTenant,
  isSingleTenant: () => !mode.multiTenant,
}));
vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@supabase/auth-helpers-nextjs', () => ({ createClientComponentClient: () => ({}) }));

const { useChatStore } = await import('@/lib/chat-store');
const { useOrganizationStore } = await import('@/lib/stores/organization-store');

const TEAM = '22222222-2222-4222-8222-222222222222';
const personalChat = { id: 'p-1', title: 'Personal question', updated_at: '2026-12-07T10:00:00Z', organization_id: null };
const teamChats = [
  { id: 't-1', title: 'Team question one', updated_at: '2026-12-07T09:00:00Z', organization_id: TEAM },
  { id: 't-2', title: 'Team question two', updated_at: '2026-12-07T08:00:00Z', organization_id: TEAM },
];

function selectTeam() {
  useOrganizationStore.setState({ isPersonalMode: false, currentOrganization: { id: TEAM } } as never);
}

function selectPersonal() {
  useOrganizationStore.setState({ isPersonalMode: true, currentOrganization: null } as never);
}

function answer(chats: unknown[]) {
  return { ok: true, status: 200, json: async () => ({ chats, pagination: { page: 1, limit: 50, total: chats.length, totalPages: 1 } }) };
}

function requestedWorkspace(fetchMock: ReturnType<typeof vi.fn>): string | null {
  const url = new URL(String(fetchMock.mock.calls[0][0]), 'http://localhost');
  return url.searchParams.get('organization_id');
}

describe('sidebar chat list stays in the selected workspace', () => {
  beforeEach(() => {
    mode.multiTenant = true;
    useChatStore.setState({ chats: [personalChat] as never, filteredChats: [], searchQuery: '', error: null });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    selectPersonal();
  });

  it('a refresh carrying the previous workspace id does not replace the personal list', async () => {
    selectPersonal();
    const fetchMock = vi.fn(async () => answer(teamChats));
    vi.stubGlobal('fetch', fetchMock);

    await useChatStore.getState().fetchChats(TEAM);

    expect(useChatStore.getState().chats.map((c) => c.id)).toEqual(['p-1']);
  });

  it('a list that arrives after the user switched workspace is dropped', async () => {
    selectTeam();
    let release: (_value: unknown) => void = () => {};
    const fetchMock = vi.fn(() => new Promise((resolve) => { release = resolve; }));
    vi.stubGlobal('fetch', fetchMock);

    const pending = useChatStore.getState().fetchChats(TEAM);
    selectPersonal();
    release(answer(teamChats));
    const returned = await pending;

    // The switch clears the team list; the late team answer must not bring it back
    expect(useChatStore.getState().chats).toEqual([]);
    expect(returned).toBeUndefined();
  });

  it('a refresh without an explicit workspace loads the workspace selected now', async () => {
    selectTeam();
    const fetchMock = vi.fn(async () => answer(teamChats));
    vi.stubGlobal('fetch', fetchMock);

    await useChatStore.getState().fetchChats();

    expect(requestedWorkspace(fetchMock)).toBe(TEAM);
    expect(useChatStore.getState().chats.map((c) => c.id)).toEqual(['t-1', 't-2']);
  });

  it('the personal workspace still loads its own list', async () => {
    selectPersonal();
    const fetchMock = vi.fn(async () => answer([personalChat, { ...personalChat, id: 'p-2' }]));
    vi.stubGlobal('fetch', fetchMock);

    await useChatStore.getState().fetchChats(null);

    expect(requestedWorkspace(fetchMock)).toBe('null');
    expect(useChatStore.getState().chats.map((c) => c.id)).toEqual(['p-1', 'p-2']);
  });

  it('single-tenant sends no workspace and keeps the list it gets', async () => {
    mode.multiTenant = false;
    const fetchMock = vi.fn(async () => answer([personalChat, { ...personalChat, id: 'p-3' }]));
    vi.stubGlobal('fetch', fetchMock);

    await useChatStore.getState().fetchChats();

    expect(requestedWorkspace(fetchMock)).toBeNull();
    expect(useChatStore.getState().chats.map((c) => c.id)).toEqual(['p-1', 'p-3']);
  });
});

describe('sidebar refresh after chat events', () => {
  const sidebar = readFileSync(path.resolve(__dirname, '../../src/components/ui/sidebar.tsx'), 'utf8');

  it('the debounced refresh reads the workspace when it runs, not the one of an earlier render', () => {
    const start = sidebar.indexOf('const debouncedFetch = useCallback(');
    const end = sidebar.indexOf('// Optimized event listener effect', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = sidebar.slice(start, end);
    expect(body).not.toMatch(/fetchChats\(orgId\)/);
    expect(body).toMatch(/await fetchChats\(\)/);
  });
});
