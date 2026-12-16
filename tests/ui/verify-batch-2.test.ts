import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '@/translations/en';
import { translations } from '@/translations';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('sign-out ends only this device session', () => {
  it('auth provider signs out with the local scope', () => {
    const src = read('src/components/providers/auth-provider.tsx');
    expect(src).toContain("supabase.auth.signOut({ scope: 'local' })");
    expect(src).not.toMatch(/auth\.signOut\(\s*\)/);
  });
});

describe('vercel.json hides the config UI in production', () => {
  it('rewrites /config-ui itself to /404, like /config and /scripts/*', () => {
    const vercel = JSON.parse(read('vercel.json')) as { rewrites: Array<{ source: string; destination: string }> };
    const sources = new Map(vercel.rewrites.map((r) => [r.source, r.destination]));
    expect(sources.get('/config-ui')).toBe('/404');
    expect(sources.get('/config-ui/(.*)')).toBe('/404');
    expect(sources.get('/config')).toBe('/404');
  });
});

describe('embed window when the embed is turned off', () => {
  it('shows the unavailable screen without a retry button for embed_disabled', () => {
    const page = read('src/app/embed/window/page.tsx');
    const errorScreen = page.slice(page.indexOf('// Error state'), page.indexOf('// Main chat interface'));
    expect(errorScreen).toContain("{error !== 'embed_disabled' && (");
  });
});

describe('accessibility of sidebar controls', () => {
  it('workspace switcher trigger announces its popup and has an accessible name', () => {
    const src = read('src/components/organization-switcher.tsx');
    const trigger = src.slice(src.indexOf('{/* Current workspace button */}'), src.indexOf('{/* Dropdown menu */}'));
    expect(trigger).toMatch(/aria-haspopup="menu"/);
    expect(trigger).toMatch(/aria-expanded=\{isOpen\}/);
    expect(trigger).toMatch(/aria-label=\{/);
  });

  it('delete-folder confirmation is a modal dialog with a labelled title', () => {
    const src = read('src/components/ui/sidebar.tsx');
    const start = src.lastIndexOf('{t(\'deleteFolder\')');
    const modal = src.slice(src.lastIndexOf('<motion.div', src.lastIndexOf('<motion.div', start) - 1), start);
    expect(modal).toMatch(/role="dialog"/);
    expect(modal).toMatch(/aria-modal="true"/);
    expect(modal).toMatch(/aria-labelledby="delete-folder-title"/);
    expect(src).toMatch(/id="delete-folder-title"/);
  });

  it('documents dashboard trigger has an accessible name in both variants (admin and read-only)', () => {
    const src = read('src/components/ui/document-dashboard.tsx');
    expect(src).toMatch(/aria-label=\{tooltip\}/);
    expect(src).toMatch(/aria-label=\{readOnly \? t\('viewDocuments'\) : t\('uploadDocument'\)\}/);
  });
});

describe('folder chat count is singular for one chat', () => {
  it('has a singular key in every language and the sidebar picks it for a count of one', () => {
    expect((en as unknown as Record<string, unknown>).chatSingular).toBe('chat');
    for (const [lang, dict] of Object.entries(translations)) {
      expect((dict as unknown as Record<string, unknown>).chatSingular, lang).toBeTruthy();
    }
    const sidebar = read('src/components/ui/sidebar.tsx');
    expect(sidebar).toContain("{chatCount} {chatCount === 1 ? t('chatSingular') : t('chats')}");
  });
});

describe('unknown shared link answers 404', () => {
  it('the shared chat segment has no loading boundary, so notFound() sets the status before streaming', () => {
    expect(existsSync(path.join(root, 'src/app/shared/[shareId]/loading.tsx'))).toBe(false);
    expect(existsSync(path.join(root, 'src/app/shared/loading.tsx'))).toBe(false);
  });
});
