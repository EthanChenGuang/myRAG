import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { announceWorkspaceSwitch, WORKSPACE_SWITCHED_EVENT } from '@/lib/chat/workspace-switch';

// train 100f observation (finance, Pixel 7): after switching to the personal workspace, a sent chat (200) was in no /api/chats
// list. The page kept the previous workspace's chat open, so the save PATCHed that chat instead of creating one in personal.
describe('workspace switch starts a new chat (train 100f phone observation)', () => {
  it('announces only a real change of workspace', () => {
    const target = new EventTarget();
    const seen: Array<string | null> = [];
    target.addEventListener(WORKSPACE_SWITCHED_EVENT, (event) => seen.push((event as CustomEvent).detail.workspace));
    expect(announceWorkspaceSwitch('org-eval', null, target)).toBe(true);
    expect(announceWorkspaceSwitch(null, null, target)).toBe(false);
    expect(announceWorkspaceSwitch(null, 'org-eval', target)).toBe(true);
    expect(seen).toEqual([null, 'org-eval']);
  });

  it('the switcher announces after the store switched, from the workspace it left', () => {
    const src = readFileSync('src/components/organization-switcher.tsx', 'utf8');
    const handler = src.slice(src.indexOf('const handleSwitch = async'), src.indexOf('const handleCreatePersonal'));
    expect(handler).toMatch(/const previous = isPersonalMode \? null : current\?\.id \?\? null;\s*\n\s*await setCurrentOrganization\(orgId\);\s*\n\s*announceWorkspaceSwitch\(previous, orgId\);/);
  });

  it('the chat page opens a new chat on the event when a chat is open', () => {
    const page = readFileSync('src/app/page.tsx', 'utf8');
    const block = page.slice(page.indexOf('const handleNewChatRef = useLatestRef(handleNewChat);'), page.indexOf('// Navigate to new chat when current chat is deleted'));
    expect(block).toContain('window.addEventListener(WORKSPACE_SWITCHED_EVENT, onWorkspaceSwitched)');
    expect(block).toMatch(/if \(currentChatIdRef\.current \|\| messagesRef\.current\.length > 0\) void handleNewChatRef\.current\(false\);/);
    expect(block).toContain('window.removeEventListener(WORKSPACE_SWITCHED_EVENT, onWorkspaceSwitched)');
  });
});
