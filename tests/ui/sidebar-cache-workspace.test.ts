import { beforeEach, describe, expect, it, vi } from 'vitest';

// Finance re-verification (phones): after switching to the personal workspace and sending, the drawer listed 1-3 chats of the
// team workspace. The drawer reads a sessionStorage chat cache on open; the cache was not tied to a workspace and a stale
// fetch answer (an older request that landed after the switch) was handed back to the caller, which cached it.
const org = { currentOrganization: { id: 'team-1' } as { id: string } | null, isPersonalMode: false };
vi.mock('@/lib/supabase', () => ({ supabase: {}, getSupabase: () => ({}) }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }));
vi.mock('@supabase/auth-helpers-nextjs', () => ({ createClientComponentClient: () => ({}) }));
vi.mock('@/lib/deployment-mode', () => ({ isMultiTenant: () => true, isSingleTenant: () => false, getDeploymentMode: () => 'multi-tenant' }));
vi.mock('@/lib/stores/organization-store', () => ({ useOrganizationStore: { getState: () => org, subscribe: () => () => {} } }));

type Pending = { url: string; resolve: (chats: unknown[]) => void };
const calls: Pending[] = [];
const chat = (id: string) => ({ id, title: id, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' });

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

describe('sidebar chat cache per workspace', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    calls.length = 0;
    vi.stubGlobal('fetch', vi.fn((url: string) => new Promise((done) => {
      calls.push({ url, resolve: (chats) => done({ ok: true, status: 200, json: async () => ({ chats, pagination: { total: chats.length } }) }) });
    })));
    org.currentOrganization = { id: 'team-1' };
    org.isPersonalMode = false;
  });

  it('a cache written for one workspace is not read in another', async () => {
    const { readChatsCache, writeChatsCache } = await import('@/lib/chat/sidebar-chats-cache');
    const storage = memoryStorage();
    writeChatsCache(storage, 'team-1', [chat('t1')]);
    expect(readChatsCache(storage, 'team-1')?.map((c) => c.id)).toEqual(['t1']);
    expect(readChatsCache(storage, null)).toBeNull();
    expect(readChatsCache(storage, undefined)).toBeNull();
  });

  it('an old unkeyed cache entry is ignored', async () => {
    const { readChatsCache, CHATS_CACHE_KEY } = await import('@/lib/chat/sidebar-chats-cache');
    const storage = memoryStorage();
    storage.setItem(CHATS_CACHE_KEY, JSON.stringify([chat('legacy')]));
    expect(readChatsCache(storage, null)).toBeNull();
  });

  it('a fetch answer that lands after a newer request is not handed back to the caller', async () => {
    const { useChatStore } = await import('@/lib/chat-store');
    const first = useChatStore.getState().fetchChats('team-1');
    org.isPersonalMode = true;
    org.currentOrganization = null;
    const second = useChatStore.getState().fetchChats(null);
    calls[1].resolve([chat('mine')]);
    await second;
    calls[0].resolve([chat('team-chat')]);
    expect(await first).toBeUndefined();
    expect(useChatStore.getState().chats.map((c) => c.id)).toEqual(['mine']);
  });

  it('the sidebar reads and writes the cache only through the workspace-keyed helpers', async () => {
    const { readFileSync } = await import('node:fs');
    const sidebar = readFileSync('src/components/ui/sidebar.tsx', 'utf8');
    expect(sidebar).not.toMatch(/sessionStorage\.(getItem|setItem)\(CHATS_CACHE_KEY/);
    expect(sidebar).toContain('readChatsCache(sessionStorage, getListWorkspace())');
  });
});
