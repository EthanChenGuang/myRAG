import { beforeEach, describe, expect, it, vi } from 'vitest';

// Live verification (rag-leg, multi-tenant, team workspace with 16 chats): in 4 of 6 fresh page loads the sidebar said
// "No chats available". The page fetched /api/chats with no organization_id (the API reads that as the personal
// workspace: 0 chats) next to the sidebar's team-scoped fetch, and whichever answer landed last replaced the list.
const org = { currentOrganization: { id: 'team-1' } as { id: string } | null, isPersonalMode: false };
vi.mock('@/lib/supabase', () => ({ supabase: {}, getSupabase: () => ({}) }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }));
vi.mock('@supabase/auth-helpers-nextjs', () => ({ createClientComponentClient: () => ({}) }));
vi.mock('@/lib/deployment-mode', () => ({ isMultiTenant: () => true, isSingleTenant: () => false, getDeploymentMode: () => 'multi-tenant' }));
vi.mock('@/lib/stores/organization-store', () => ({ useOrganizationStore: { getState: () => org, subscribe: () => () => {} } }));

type Pending = { url: string; resolve: (chats: unknown[]) => void };
const calls: Pending[] = [];
function stubFetch() {
  calls.length = 0;
  vi.stubGlobal('fetch', vi.fn((url: string) => new Promise((done) => {
    calls.push({ url, resolve: (chats) => done({ ok: true, status: 200, json: async () => ({ chats, pagination: { total: chats.length } }) }) });
  })));
}
const chat = (id: string) => ({ id, title: id, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' });

describe('chat list scope', () => {
  beforeEach(() => { vi.spyOn(console, 'log').mockImplementation(() => {}); vi.spyOn(console, 'error').mockImplementation(() => {}); stubFetch(); });

  it('a fetch without an explicit workspace asks for the current team in multi-tenant mode', async () => {
    const { useChatStore } = await import('@/lib/chat-store');
    const p = useChatStore.getState().fetchChats();
    expect(calls[0].url).toMatch(/organization_id=team-1/);
    calls[0].resolve([chat('a')]);
    await p;
  });

  it('an older answer that lands last does not replace the newer list', async () => {
    const { useChatStore } = await import('@/lib/chat-store');
    const first = useChatStore.getState().fetchChats('team-1');
    const second = useChatStore.getState().fetchChats('team-1');
    calls[1].resolve([chat('a'), chat('b')]);
    await second;
    calls[0].resolve([]);
    await first;
    expect(useChatStore.getState().chats.map((c) => c.id)).toEqual(['a', 'b']);
  });
});
