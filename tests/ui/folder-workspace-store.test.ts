import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeTables, fakeClient, type FakeTables } from '../helpers/fake-table-client';

// verify-finance-folders-not-workspace-scoped: the sidebar store creates folders in the selected workspace, lists the
// selected workspace's folders and never files a chat into a folder of another workspace.

const h = vi.hoisted(() => ({
  multiTenant: true,
  db: null as unknown as FakeTables,
}));

const USER = '33333333-3333-4333-8333-333333333333';
const TEAM = '22222222-2222-4222-8222-222222222222';

vi.mock('@/lib/deployment-mode', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/deployment-mode')>()),
  isMultiTenant: () => h.multiTenant,
  isSingleTenant: () => !h.multiTenant,
}));
vi.mock('@/lib/supabase', () => ({
  supabase: new Proxy({}, { get: (_t, key) => (fakeClient(h.db, { id: USER }) as Record<string | symbol, unknown>)[key] }),
}));
vi.mock('@supabase/auth-helpers-nextjs', () => ({ createClientComponentClient: () => ({}) }));

const { useChatStore } = await import('@/lib/chat-store');
const { useOrganizationStore } = await import('@/lib/stores/organization-store');

function selectTeam() {
  useOrganizationStore.setState({ isPersonalMode: false, currentOrganization: { id: TEAM } } as never);
}

function selectPersonal() {
  useOrganizationStore.setState({ isPersonalMode: true, currentOrganization: null } as never);
}

function folderAnswer(folders: unknown[]) {
  return { ok: true, status: 200, json: async () => ({ folders }) };
}

const personalFolder = { id: 'f-personal', user_id: USER, organization_id: null, name: 'Personal folder', pinned: false };
const teamFolder = { id: 'f-team', user_id: USER, organization_id: TEAM, name: 'Team folder', pinned: false };
const teamChat = { id: 'c-team', user_id: USER, organization_id: TEAM, folder_id: null, title: 'Team chat' };

beforeEach(() => {
  h.multiTenant = true;
  h.db = createFakeTables({ folders: [{ ...personalFolder }, { ...teamFolder }], chats: [{ ...teamChat }] });
  useChatStore.setState({ chats: [{ ...teamChat }] as never, folders: [], error: null, searchQuery: '' });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  selectPersonal();
});

describe('createFolder', () => {
  it('creates the folder in the selected team workspace', async () => {
    selectTeam();
    const id = await useChatStore.getState().createFolder({ name: 'Quarter close' });
    const row = h.db.tables.folders.find((f) => f.id === id);
    expect(row?.organization_id).toBe(TEAM);
  });

  it('creates the folder in the personal workspace', async () => {
    selectPersonal();
    const id = await useChatStore.getState().createFolder({ name: 'Drafts' });
    const row = h.db.tables.folders.find((f) => f.id === id);
    expect(row).toBeDefined();
    expect(row?.organization_id ?? null).toBeNull();
  });

  it('single-tenant writes no organization, as before', async () => {
    h.multiTenant = false;
    selectTeam();
    const id = await useChatStore.getState().createFolder({ name: 'Drafts' });
    const row = h.db.tables.folders.find((f) => f.id === id);
    expect(row).toBeDefined();
    expect('organization_id' in (row as object)).toBe(false);
  });
});

describe('fetchFolders', () => {
  it('asks for the selected team workspace\'s folders', async () => {
    selectTeam();
    const fetchMock = vi.fn(async (_url: string) => folderAnswer([teamFolder]));
    vi.stubGlobal('fetch', fetchMock);
    await useChatStore.getState().fetchFolders();
    const url = new URL(String(fetchMock.mock.calls[0][0]), 'http://localhost');
    expect(url.searchParams.get('organization_id')).toBe(TEAM);
    expect(useChatStore.getState().folders.map((f) => f.id)).toEqual(['f-team']);
  });

  it('drops a folder list that arrives after a workspace switch', async () => {
    selectTeam();
    let release: (_value: unknown) => void = () => {};
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => { release = resolve; })));
    useChatStore.setState({ folders: [personalFolder] as never });
    const pending = useChatStore.getState().fetchFolders();
    selectPersonal();
    release(folderAnswer([teamFolder]));
    await pending;
    expect(useChatStore.getState().folders.map((f) => f.id)).toEqual(['f-personal']);
  });

  it('single-tenant asks /api/folders without a workspace, as before', async () => {
    h.multiTenant = false;
    const fetchMock = vi.fn(async (_url: string) => folderAnswer([personalFolder]));
    vi.stubGlobal('fetch', fetchMock);
    await useChatStore.getState().fetchFolders();
    expect(String(fetchMock.mock.calls[0][0])).toBe('/api/folders');
  });
});

describe('moveChatToFolder', () => {
  it('does not file a team chat into a personal folder', async () => {
    await useChatStore.getState().moveChatToFolder('c-team', 'f-personal');
    expect(h.db.tables.chats.find((c) => c.id === 'c-team')?.folder_id).toBeNull();
    expect(useChatStore.getState().chats.find((c) => c.id === 'c-team')?.folder_id).toBeNull();
    expect(useChatStore.getState().error).toBeTruthy();
  });

  it('files a team chat into a folder of its team', async () => {
    await useChatStore.getState().moveChatToFolder('c-team', 'f-team');
    expect(h.db.tables.chats.find((c) => c.id === 'c-team')?.folder_id).toBe('f-team');
    expect(useChatStore.getState().chats.find((c) => c.id === 'c-team')?.folder_id).toBe('f-team');
  });

  it('takes a chat out of its folder', async () => {
    h.db.tables.chats[0].folder_id = 'f-team';
    await useChatStore.getState().moveChatToFolder('c-team', null);
    expect(h.db.tables.chats.find((c) => c.id === 'c-team')?.folder_id).toBeNull();
  });
});

describe('moveChatsToFolder', () => {
  it('does not call the batch move for chats of another workspace', async () => {
    await useChatStore.getState().moveChatsToFolder(['c-team'], 'f-personal');
    expect(h.db.rpcCalls).toEqual([]);
    expect(useChatStore.getState().error).toBeTruthy();
  });
});
