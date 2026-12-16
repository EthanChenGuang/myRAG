import { beforeEach, describe, expect, it, vi } from 'vitest';

// Plan 09-31 follow-up: a tenant switch must drop tenant A's chat list (memory and session cache) so tenant B never shows it.
vi.mock('@/lib/supabase', () => ({ supabase: {}, getSupabase: () => ({}) }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }));
vi.mock('@supabase/auth-helpers-nextjs', () => ({ createClientComponentClient: () => ({}) }));
vi.mock('@/lib/deployment-mode', () => ({ isMultiTenant: () => true, isSingleTenant: () => false, getDeploymentMode: () => 'multi-tenant' }));

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => { data.delete(key); },
    setItem: (key, value) => { data.set(key, String(value)); },
  };
}

const chat = (id: string) => ({ id, title: id, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' });
const org = (id: string) => ({ id, name: id }) as never;

describe('sidebar chat cache on a tenant switch', () => {
  let storage: Storage;

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    storage = memoryStorage();
    const local = memoryStorage();
    vi.stubGlobal('window', { sessionStorage: storage, localStorage: local });
    vi.stubGlobal('localStorage', local);
    vi.stubGlobal('sessionStorage', storage);
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) })));
  });

  it('switching from tenant A to tenant B clears A\'s list from memory and from the session cache', async () => {
    const { useOrganizationStore } = await import('@/lib/stores/organization-store');
    const { useChatStore } = await import('@/lib/chat-store');
    const { readChatsCache, writeChatsCache, CHATS_CACHE_KEY } = await import('@/lib/chat/sidebar-chats-cache');

    useOrganizationStore.setState({ allOrganizations: [org('tenant-a'), org('tenant-b')], currentOrganization: org('tenant-a'), isPersonalMode: false });
    useChatStore.setState({ chats: [chat('a-chat')] as never, filteredChats: [chat('a-chat')] as never });
    writeChatsCache(storage, 'tenant-a', [chat('a-chat')]);

    await useOrganizationStore.getState().setCurrentOrganization('tenant-b');

    expect(useChatStore.getState().chats).toEqual([]);
    expect(useChatStore.getState().filteredChats).toEqual([]);
    expect(storage.getItem(CHATS_CACHE_KEY)).toBeNull();
    expect(readChatsCache(storage, 'tenant-b')).toBeNull();
  });

  it('switching to the personal workspace clears the tenant list too', async () => {
    const { useOrganizationStore } = await import('@/lib/stores/organization-store');
    const { useChatStore } = await import('@/lib/chat-store');
    const { writeChatsCache, CHATS_CACHE_KEY } = await import('@/lib/chat/sidebar-chats-cache');

    useOrganizationStore.setState({ allOrganizations: [org('tenant-a')], currentOrganization: org('tenant-a'), isPersonalMode: false });
    useChatStore.setState({ chats: [chat('a-chat')] as never });
    writeChatsCache(storage, 'tenant-a', [chat('a-chat')]);

    await useOrganizationStore.getState().setCurrentOrganization(null);

    expect(useChatStore.getState().chats).toEqual([]);
    expect(storage.getItem(CHATS_CACHE_KEY)).toBeNull();
  });

  it('an organization refresh that keeps the same tenant leaves its list and cache alone', async () => {
    const { useOrganizationStore } = await import('@/lib/stores/organization-store');
    const { useChatStore } = await import('@/lib/chat-store');
    const { readChatsCache, writeChatsCache } = await import('@/lib/chat/sidebar-chats-cache');

    useOrganizationStore.setState({ allOrganizations: [org('tenant-b')], currentOrganization: org('tenant-b'), isPersonalMode: false });
    useChatStore.setState({ chats: [chat('b-chat')] as never });
    writeChatsCache(storage, 'tenant-b', [chat('b-chat')]);

    useOrganizationStore.setState({ currentOrganization: org('tenant-b') });

    expect(useChatStore.getState().chats.map((c) => c.id)).toEqual(['b-chat']);
    expect(readChatsCache(storage, 'tenant-b')?.map((c) => c.id)).toEqual(['b-chat']);
  });

  it('clearChatsCache keeps an entry that belongs to the workspace now selected', async () => {
    const { clearChatsCache, readChatsCache, writeChatsCache } = await import('@/lib/chat/sidebar-chats-cache');
    writeChatsCache(storage, 'tenant-b', [chat('b-chat')]);
    clearChatsCache(storage, { keep: 'tenant-b' });
    expect(readChatsCache(storage, 'tenant-b')?.map((c) => c.id)).toEqual(['b-chat']);
    clearChatsCache(storage, { keep: 'tenant-a' });
    expect(readChatsCache(storage, 'tenant-b')).toBeNull();
  });
});
