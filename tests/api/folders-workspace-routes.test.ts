import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeTables, fakeClient, type FakeTables } from '../helpers/fake-table-client';

// verify-finance-folders-not-workspace-scoped: in multi-tenant mode every folder showed in every workspace and a team
// chat could be filed into a personal folder. Folders belong to the workspace they were created in (organization_id,
// NULL = personal), are listed per workspace like chats, and a chat only goes into a folder of its own workspace.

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
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => fakeClient(h.db, { id: USER }),
}));

const folders = await import('@/app/api/folders/route');
const moveChats = await import('@/app/api/folders/move-chats/route');
const chats = await import('@/app/api/chats/route');

function seed() {
  h.db = createFakeTables({
    folders: [
      { id: 'f-personal', user_id: USER, organization_id: null, name: 'Personal folder', created_at: '2026-12-01' },
      { id: 'f-team', user_id: USER, organization_id: TEAM, name: 'Team folder', created_at: '2026-12-02' },
    ],
    chats: [
      { id: 'c-team-1', user_id: USER, organization_id: TEAM, folder_id: 'f-personal', title: 'Filed before folders were scoped', updated_at: '2026-12-03' },
      { id: 'c-team-2', user_id: USER, organization_id: TEAM, folder_id: 'f-team', title: 'In a team folder', updated_at: '2026-12-02' },
      { id: 'c-team-3', user_id: USER, organization_id: TEAM, folder_id: null, title: 'Unfiled team chat', updated_at: '2026-12-01' },
      { id: 'c-personal', user_id: USER, organization_id: null, folder_id: 'f-personal', title: 'Personal chat', updated_at: '2026-12-04' },
    ],
  });
}

function get(url: string) {
  return new NextRequest(new URL(url, 'http://localhost'));
}

function post(url: string, body: unknown) {
  return new NextRequest(new URL(url, 'http://localhost'), {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  });
}

async function folderIds(url: string) {
  const res = await folders.GET(get(url));
  expect(res.status).toBe(200);
  const body = await res.json();
  return (body.folders as Array<{ id: string }>).map((f) => f.id).sort();
}

beforeEach(() => {
  h.multiTenant = true;
  seed();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('GET /api/folders lists the requested workspace', () => {
  it('personal workspace: only folders without an organization', async () => {
    expect(await folderIds('/api/folders?organization_id=null')).toEqual(['f-personal']);
    expect(await folderIds('/api/folders')).toEqual(['f-personal']);
  });

  it('team workspace: only that organization\'s folders', async () => {
    expect(await folderIds(`/api/folders?organization_id=${TEAM}`)).toEqual(['f-team']);
  });

  it('refuses an organization id that is not a uuid', async () => {
    const res = await folders.GET(get('/api/folders?organization_id=not-a-uuid'));
    expect(res.status).toBe(400);
  });

  it('single-tenant lists every folder of the user, as before', async () => {
    h.multiTenant = false;
    expect(await folderIds(`/api/folders?organization_id=${TEAM}`)).toEqual(['f-personal', 'f-team']);
  });
});

describe('POST /api/folders creates the folder in the requested workspace', () => {
  it('team workspace', async () => {
    const res = await folders.POST(post('/api/folders', { name: 'Quarter close', organization_id: TEAM }));
    expect(res.status).toBe(200);
    const { folder } = await res.json();
    expect(folder.organization_id).toBe(TEAM);
  });

  it('personal workspace when no organization is given', async () => {
    const res = await folders.POST(post('/api/folders', { name: 'Drafts' }));
    const { folder } = await res.json();
    expect(folder.organization_id ?? null).toBeNull();
  });

  it('single-tenant writes no organization', async () => {
    h.multiTenant = false;
    const res = await folders.POST(post('/api/folders', { name: 'Drafts', organization_id: TEAM }));
    const { folder } = await res.json();
    expect('organization_id' in folder).toBe(false);
  });
});

describe('POST /api/folders/move-chats keeps chats in their workspace', () => {
  it('refuses to file a team chat into a personal folder', async () => {
    const res = await moveChats.POST(post('/api/folders/move-chats', { chatIds: ['c-team-3'], folderId: 'f-personal' }));
    expect(res.status).toBe(409);
    expect(h.db.rpcCalls).toEqual([]);
  });

  it('files a team chat into a folder of the same team', async () => {
    const res = await moveChats.POST(post('/api/folders/move-chats', { chatIds: ['c-team-3'], folderId: 'f-team' }));
    expect(res.status).toBe(200);
    expect(h.db.rpcCalls).toEqual([{ name: 'move_chats_to_folder', args: { chat_ids: ['c-team-3'], target_folder_id: 'f-team' } }]);
  });

  it('taking chats out of a folder needs no workspace check', async () => {
    const res = await moveChats.POST(post('/api/folders/move-chats', { chatIds: ['c-team-1'], folderId: null }));
    expect(res.status).toBe(200);
    expect(h.db.rpcCalls).toHaveLength(1);
  });

  it('single-tenant moves without the check, as before', async () => {
    h.multiTenant = false;
    const res = await moveChats.POST(post('/api/folders/move-chats', { chatIds: ['c-team-3'], folderId: 'f-personal' }));
    expect(res.status).toBe(200);
    expect(h.db.rpcCalls).toHaveLength(1);
  });
});

describe('GET /api/chats reports a chat filed in another workspace\'s folder as unfiled', () => {
  async function listed(url: string) {
    const res = await chats.GET(get(url));
    expect(res.status).toBe(200);
    const body = await res.json();
    return Object.fromEntries((body.chats as Array<{ id: string; folder_id: string | null }>).map((c) => [c.id, c.folder_id]));
  }

  it('team workspace: the chat in a personal folder shows unfiled, the team folder keeps its chat', async () => {
    expect(await listed(`/api/chats?organization_id=${TEAM}`)).toEqual({
      'c-team-1': null,
      'c-team-2': 'f-team',
      'c-team-3': null,
    });
  });

  it('personal workspace keeps its own filing', async () => {
    expect(await listed('/api/chats?organization_id=null')).toEqual({ 'c-personal': 'f-personal' });
  });

  it('single-tenant returns folder ids as stored', async () => {
    h.multiTenant = false;
    expect(await listed(`/api/chats?organization_id=${TEAM}`)).toEqual({
      'c-team-1': 'f-personal',
      'c-team-2': 'f-team',
      'c-team-3': null,
    });
  });
});
