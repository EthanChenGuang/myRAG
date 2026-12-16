import type { SupabaseClient } from '@supabase/supabase-js';

// Multi-tenant folders belong to one workspace, like chats: organization_id, NULL for the personal workspace.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type WorkspaceParam = { ok: true; organizationId: string | null } | { ok: false };

// Absent, null or 'null' is the personal workspace; anything else must be an organization uuid.
export function parseWorkspaceParam(value: unknown): WorkspaceParam {
  if (value === undefined || value === null || value === '' || value === 'null') return { ok: true, organizationId: null };
  return typeof value === 'string' && UUID.test(value) ? { ok: true, organizationId: value } : { ok: false };
}

export type FolderMoveRefusal = 'folder_not_found' | 'other_workspace';

export const FOLDER_MOVE_REFUSAL_MESSAGES: Record<FolderMoveRefusal, string> = {
  folder_not_found: 'Folder not found',
  other_workspace: 'A chat can only be moved into a folder of its own workspace',
};

// A chat goes only into a folder of its own workspace.
export async function folderMoveRefusal(
  client: SupabaseClient,
  userId: string,
  folderId: string,
  chatIds: string[],
): Promise<FolderMoveRefusal | null> {
  const { data: folder, error: folderError } = await client
    .from('folders')
    .select('id, organization_id')
    .eq('id', folderId)
    .eq('user_id', userId)
    .maybeSingle();
  if (folderError) throw folderError;
  if (!folder) return 'folder_not_found';

  const { data: chats, error: chatsError } = await client
    .from('chats')
    .select('id, organization_id')
    .in('id', chatIds)
    .eq('user_id', userId);
  if (chatsError) throw chatsError;

  const workspace = folder.organization_id ?? null;
  return (chats ?? []).some((chat) => (chat.organization_id ?? null) !== workspace) ? 'other_workspace' : null;
}

interface FiledChat {
  folder_id: string | null;
  organization_id: string | null;
}

// Before folders were scoped every folder was personal, so team chats may be filed in a personal folder. Such a chat
// is listed unfiled in its own workspace (its folder is not listed there); the stored folder_id is left as it is.
export async function unfileChatsInOtherWorkspaceFolders<T extends FiledChat>(
  client: SupabaseClient,
  userId: string,
  chats: T[],
): Promise<void> {
  const folderIds = Array.from(new Set(chats.map((chat) => chat.folder_id).filter((id): id is string => Boolean(id))));
  if (folderIds.length === 0) return;

  const { data: folders, error } = await client
    .from('folders')
    .select('id, organization_id')
    .in('id', folderIds)
    .eq('user_id', userId);
  if (error) throw error;

  const folderWorkspace = new Map<string, string | null>(
    (folders ?? []).map((folder) => [folder.id as string, (folder.organization_id as string | null) ?? null]),
  );
  for (const chat of chats) {
    if (chat.folder_id && folderWorkspace.get(chat.folder_id) !== (chat.organization_id ?? null)) {
      chat.folder_id = null;
    }
  }
}
