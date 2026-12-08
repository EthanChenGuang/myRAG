/** Fired by the workspace switcher after the user picks a different workspace; the chat page then starts a new chat. */
export const WORKSPACE_SWITCHED_EVENT = 'myrag:workspace_switched';

/**
 * A chat belongs to the workspace it was created in. After an explicit switch the open chat of the previous workspace must not
 * take the next turn: its save would PATCH that chat (no create in the new workspace) while the new workspace's list showed it.
 * Returns whether the event was sent (only when the workspace changed).
 */
export function announceWorkspaceSwitch(previous: string | null, next: string | null, target?: EventTarget): boolean {
  if (previous === next) return false;
  const dispatcher = target ?? (typeof window !== 'undefined' ? window : undefined);
  dispatcher?.dispatchEvent(new CustomEvent(WORKSPACE_SWITCHED_EVENT, { detail: { workspace: next } }));
  return Boolean(dispatcher);
}
