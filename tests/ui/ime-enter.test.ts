import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isImeComposing } from '@/lib/ime-composition';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('IME composition guard', () => {
  it('treats an Enter that confirms an IME candidate as composing', () => {
    expect(isImeComposing({ key: 'Enter', keyCode: 229, nativeEvent: { isComposing: true } })).toBe(true);
    expect(isImeComposing({ key: 'Enter', keyCode: 13, nativeEvent: { isComposing: true } })).toBe(true);
  });

  it('treats the Safari keydown that ends a composition (keyCode 229, isComposing false) as composing', () => {
    expect(isImeComposing({ key: 'Enter', keyCode: 229, nativeEvent: { isComposing: false } })).toBe(true);
  });

  it('lets a plain Enter through', () => {
    expect(isImeComposing({ key: 'Enter', keyCode: 13, nativeEvent: { isComposing: false } })).toBe(false);
    expect(isImeComposing({ key: 'Enter', keyCode: 13 })).toBe(false);
  });

  const guarded: Array<[string, string]> = [
    ['src/components/ui/chat-input.tsx', 'const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {'],
    ['src/components/ui/sidebar.tsx', "onChange={(e) => onEditingTitleChange(e.target.value)}"],
    ['src/components/ui/sidebar.tsx', "onChange={(e) => onEditingNameChange(e.target.value)}"],
    ['src/components/ui/settings/tabs/WorkspaceTab.tsx', 'onChange={(e) => setEditedName(e.target.value)}'],
    ['src/components/ui/workspace-settings-modal.tsx', 'onChange={(e) => setEditedName(e.target.value)}'],
    ['src/components/organization-switcher.tsx', 'onChange={(e) => setNewPersonalName(e.target.value)}'],
    ['src/components/ui/scrapers/url-scraper.tsx', 'const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {'],
  ];

  it.each(guarded)('%s returns before acting on Enter while composing', (file, anchor) => {
    const src = read(file);
    const start = src.indexOf(anchor);
    expect(start).toBeGreaterThan(-1);
    const window = src.slice(start, src.indexOf("'Enter'", start) === -1 ? start + 600 : src.indexOf("Enter", start + anchor.length) + 10);
    expect(window).toMatch(/isImeComposing\(e\)\) return;/);
  });

  it('the embed widget ignores Enter while composing', () => {
    const src = read('src/app/embed/chat.js/route.ts');
    const handler = src.slice(src.indexOf("input.addEventListener('key"), src.indexOf('sendMessage();', src.indexOf("input.addEventListener('key")));
    expect(handler).toMatch(/e\.isComposing \|\| e\.keyCode === 229/);
  });
});
