export const CHATS_CACHE_KEY = 'myrag_sidebar_chats';

export interface CachedChat {
  id: string;
  title: string;
  pinned?: boolean;
  updated_at?: string;
  folder_id?: string | null;
}

interface CacheEntry {
  workspace: string;
  chats: CachedChat[];
}

/** The list workspace as a cache key: an organization id, `personal`, or `single` in single-tenant mode. */
function workspaceKey(workspace: string | null | undefined): string {
  if (workspace === undefined) return 'single';
  return workspace === null ? 'personal' : `org:${workspace}`;
}

/** The cached sidebar list of this workspace, or null (missing, another workspace, an old unkeyed entry, unreadable). */
export function readChatsCache(storage: Storage, workspace: string | null | undefined): CachedChat[] | null {
  try {
    const raw = storage.getItem(CHATS_CACHE_KEY);
    if (!raw) return null;
    const entry = JSON.parse(raw) as Partial<CacheEntry> | null;
    if (!entry || Array.isArray(entry) || entry.workspace !== workspaceKey(workspace) || !Array.isArray(entry.chats)) return null;
    const chats = entry.chats.filter((chat) => typeof chat?.id === 'string' && typeof chat?.title === 'string');
    return chats.length > 0 ? chats : null;
  } catch {
    return null;
  }
}

/** Stores the list's metadata (no messages) under the workspace it was fetched for. */
export function writeChatsCache(storage: Storage, workspace: string | null | undefined, chats: readonly CachedChat[]): void {
  if (chats.length === 0) return;
  try {
    const entry: CacheEntry = {
      workspace: workspaceKey(workspace),
      chats: chats.slice(0, 20).map((chat) => ({
        id: chat.id,
        title: chat.title,
        pinned: chat.pinned,
        updated_at: chat.updated_at,
        folder_id: chat.folder_id,
      })),
    };
    storage.setItem(CHATS_CACHE_KEY, JSON.stringify(entry));
  } catch {
    try {
      storage.removeItem(CHATS_CACHE_KEY);
    } catch {
      // storage unavailable: nothing to clear
    }
  }
}

/** Removes the cached list unless it belongs to `options.keep`, the workspace now selected; an unreadable entry is removed too. */
export function clearChatsCache(storage: Storage, options?: { keep: string | null | undefined }): void {
  try {
    if (options) {
      const raw = storage.getItem(CHATS_CACHE_KEY);
      const entry = raw ? (JSON.parse(raw) as Partial<CacheEntry> | null) : null;
      if (entry && !Array.isArray(entry) && entry.workspace === workspaceKey(options.keep)) return;
    }
    storage.removeItem(CHATS_CACHE_KEY);
  } catch {
    try {
      storage.removeItem(CHATS_CACHE_KEY);
    } catch {
      // storage unavailable: nothing to clear
    }
  }
}
