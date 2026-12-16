import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const ROOT = join(__dirname, '..', '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');

const NAME_KEYS = ['NEXT_PUBLIC_APP_NAME', 'NEXT_PUBLIC_SITE_TITLE', 'NEXT_PUBLIC_EMBED_TITLE'] as const;
const saved = Object.fromEntries(NAME_KEYS.map((k) => [k, process.env[k]]));

async function loadEnv(values: Partial<Record<(typeof NAME_KEYS)[number], string>>) {
  for (const k of NAME_KEYS) delete process.env[k];
  Object.assign(process.env, values);
  vi.resetModules();
  return import('@/lib/env');
}

afterEach(() => {
  for (const k of NAME_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  vi.resetModules();
});

describe('configured product name', () => {
  it('defaults the app name and site title to Proof', async () => {
    const mod = await loadEnv({});
    expect(mod.getAppName()).toBe('Proof');
    expect(mod.getSiteTitle()).toBe('Proof');
    expect(mod.env.NEXT_PUBLIC_APP_NAME).toBe('Proof');
    expect(mod.getEmbedTitle()).toBe('Proof Assistant');
  });

  it('uses the configured name for the title and embed title', async () => {
    const mod = await loadEnv({ NEXT_PUBLIC_APP_NAME: 'Proof Health' });
    expect(mod.getAppName()).toBe('Proof Health');
    expect(mod.getSiteTitle()).toBe('Proof Health');
    expect(mod.getEmbedTitle()).toBe('Proof Health Assistant');
  });

  it('lets the site title differ from the app name', async () => {
    const mod = await loadEnv({ NEXT_PUBLIC_APP_NAME: 'Proof Law', NEXT_PUBLIC_SITE_TITLE: 'Proof Law – Assistant' });
    expect(mod.getAppName()).toBe('Proof Law');
    expect(mod.getSiteTitle()).toBe('Proof Law – Assistant');
  });

  it('fills translated strings from the configured name', async () => {
    await loadEnv({ NEXT_PUBLIC_APP_NAME: 'Proof Finance' });
    const { en } = await import('@/translations/en');
    expect(en.whatsAppStatusDescription).toContain('Proof Finance');
    expect(en.whatsAppWorkingMessage).toContain('Proof Finance');
  });

  it('renders the header label from the configured name', () => {
    const header = read('src/components/ui/header.tsx');
    expect(header).toMatch(/useState<string>\(getAppName\(\)\)/);
  });
});

describe('no hardcoded user-visible myRAG', () => {
  const translationFiles = readdirSync(join(ROOT, 'src/translations'))
    .filter((f) => f.endsWith('.ts') || f.endsWith('.json'))
    .map((f) => `src/translations/${f}`);

  const touched = [
    'src/components/ui/header.tsx',
    'src/components/ui/whatsapp-status-modal.tsx',
    'src/components/ui/suggestion-buttons-server.tsx',
    'src/components/ui/mcp-tools-button.tsx',
    'src/components/ui/artifact-sidebar/utils/file-extractors.ts',
    'src/app/auth/page.tsx',
    'src/app/auth/verify-email/page.tsx',
    'src/app/embed/demo/page.tsx',
    'src/app/pricing-stripe/page.tsx',
    'src/lib/audio-utils.ts',
    'src/lib/whatsapp/message-converter.ts',
  ];

  it.each([...translationFiles, ...touched])('%s', (rel) => {
    const offending = read(rel)
      .split('\n')
      .filter((line) => /myRAG/.test(line))
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
      .filter((line) => !/toMyRAGMessage|myRAGMessage/.test(line));
    expect(offending).toEqual([]);
  });

  it('embed script uses the configured title and asks no myRAG questions', () => {
    const lines = read('src/app/embed/chat.js/route.ts')
      .split('\n')
      .filter((line) => /myRAG/.test(line))
      .filter((line) => !/^\s*(\/\/|\*)/.test(line))
      .filter((line) => !/window\.myRAGWidget/.test(line));
    expect(lines).toEqual([]);
  });
});
