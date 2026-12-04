import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { FakeDocument, FakeElement } from './helpers/html-fake-dom';

const require = createRequire(import.meta.url);
const html = fs.readFileSync('scripts/config-ui/index.html', 'utf8');

function menuItems(listStart: string): { tab: string; href: string | null; label: string }[] {
  const start = html.indexOf(listStart);
  const end = html.indexOf('</ul>', start);
  const block = html.slice(start, end);
  return [...block.matchAll(/<a class="menu-item[^"]*"([^>]*)>([^<]*)<\/a>/g)].map((m) => ({
    tab: /data-tab="([^"]+)"/.exec(m[1])?.[1] ?? '',
    href: /href="([^"]+)"/.exec(m[1])?.[1] ?? null,
    label: m[2],
  }));
}

describe('Config UI shell navigation', () => {
  const sidebar = menuItems('<ul class="sidebar-menu"');
  const drawer = menuItems('<ul class="menu menu-vertical w-full"');

  it('every sidebar and drawer tab is a link with an href to its tab, so Tab and Enter reach it', () => {
    expect(sidebar.length).toBeGreaterThan(20);
    for (const item of [...sidebar, ...drawer]) expect(item.href).toBe('#' + item.tab);
  });

  it('the drawer lists the same tabs as the sidebar, in the same order', () => {
    expect(drawer).toEqual(sidebar);
    for (const tab of ['images', 'connectors', 'web-scraper']) expect(drawer.map((i) => i.tab)).toContain(tab);
  });

  it('the active tab carries aria-current and activateTab keeps it in sync', () => {
    expect(html).toMatch(/<a class="menu-item active" href="#deployment" data-tab="deployment" aria-current="page">/);
    expect(html).toContain("item.setAttribute('aria-current', 'page');");
    expect(html).toContain("mi.removeAttribute('aria-current');");
  });

  it('both hamburger buttons are labelled and report the drawer state', () => {
    for (const cls of ['mobile-hamburger-btn', 'desktop-hamburger-btn']) {
      const tag = new RegExp(`<button[^>]*class="${cls}"[^>]*>`).exec(html)?.[0] ?? '';
      expect(tag).toContain('aria-label="Open menu"');
      expect(tag).toContain('aria-controls="mobile-drawer"');
      expect(tag).toContain('aria-expanded="false"');
    }
    expect(html).toContain("btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');");
    expect(html).toMatch(/onclick="mobileDrawer\.close\(\)" aria-label="Close menu"/);
  });

  it('a hash reload opens the tab through its menu item, so panels bound to the click initialise', () => {
    expect(html).toContain('function openTabFromHash(hash, deferClick)');
    expect(html).toContain('openTabFromHash(initialHash, true)');
  });
});

describe('Config UI shared CSS', () => {
  it('the dark-theme button text rule leaves the tone buttons and outline buttons alone', () => {
    const rule = /\[data-theme="dark"\] \.btn:not\(\.btn-primary\)[^{]*\{/.exec(html)?.[0] ?? '';
    for (const cls of ['btn-error', 'btn-warning', 'btn-success', 'btn-info', 'btn-outline']) expect(rule).toContain(`:not(.${cls})`);
  });

  it('RAG administration sections shrink below their content width at 360 px', () => {
    for (const id of ['doc-types', 'ingestion', 'quarantine', 'profiles']) {
      const tag = new RegExp(`<section id="rag-administration-${id}"[^>]*>`).exec(html)?.[0] ?? '';
      expect(tag).toContain('min-w-0');
    }
  });
});

describe('Ingestion panel labels', () => {
  const source = fs.readFileSync('scripts/config-ui/rag-panels/ingestion.js', 'utf8');
  const { ingestionLabel } = require('../../scripts/config-ui/rag-panels/ingestion.js') as {
    ingestionLabel: (key: string, locale: string, vars?: Record<string, unknown>) => string;
  };

  it('every literal key the panel renders resolves to a sentence in en, zh and it', () => {
    const keys = new Set([...source.matchAll(/ingestionLabel\('([^']+)'/g)].map((m) => m[1]).filter((key) => !key.endsWith('.')));
    expect(keys.has('action.delete')).toBe(true);
    for (const key of keys) {
      for (const locale of ['en', 'zh', 'it']) {
        const text = ingestionLabel(key, locale, { count: 1, file: 'a.pdf' });
        expect(typeof text, `${key} ${locale}`).toBe('string');
        expect(text, `${key} ${locale}`).not.toBe(key);
      }
    }
  });

  it('the unbuilt Tier bounds tab is hidden and the filename is plain wrapping text', () => {
    expect(html).toMatch(/data-ingestion-tab="tiers" aria-selected="false" hidden>/);
    expect(source).toContain("fileTd.className = 'min-w-0 break-all';");
    expect(source).not.toContain("fileBtn.className = 'btn btn-ghost btn-xs justify-start'");
  });
});

const PROFILES_HTML = (() => {
  const start = html.indexOf('<section id="rag-administration-profiles"');
  return html.slice(start, html.indexOf('</section>', start) + '</section>'.length);
})();

function loadProfiles(options: { locale?: string; confirm: boolean; activateStatus?: number }) {
  const doc = new FakeDocument();
  const holder = doc.createElement('div');
  doc.body.appendChild(holder);
  holder.innerHTML = PROFILES_HTML;
  const calls: { path: string; method: string }[] = [];
  const dialogs: Record<string, unknown>[] = [];
  const list = {
    success: true,
    active: 'profile-a',
    profiles: [
      { id: 'profile-a', status: 'active', dims: 1536, has_evidence: true, supportedLanguages: ['en'] },
      { id: 'profile-b', status: 'available', dims: 1024, has_evidence: false, supportedLanguages: ['en'] },
    ],
  };
  const context: Record<string, unknown> = {
    document: doc,
    console: { log() {}, error() {}, warn() {}, info() {}, debug() {} },
    navigator: { language: options.locale ?? 'en-US' },
    location: { origin: 'http://config.local', search: '', hash: '' },
    setTimeout,
    clearTimeout,
    ragFetch: async (path: string, init?: { method?: string }) => {
      calls.push({ path, method: init?.method ?? 'GET' });
      if (path.endsWith('/activate')) {
        const status = options.activateStatus ?? 200;
        return status === 200
          ? { ok: true, status, body: { success: true } }
          : { ok: false, status, body: { success: false, error: 'activation_refused', reason: 'no_evidence' } };
      }
      return { ok: true, status: 200, body: JSON.parse(JSON.stringify(list)) };
    },
    authMessage: () => 'Sign in first.',
    ragUiConfirmDialog: async (_doc: unknown, opts: Record<string, unknown>) => {
      dialogs.push(opts);
      if (!options.confirm) return false;
      const outcome = await (opts.onConfirm as () => Promise<{ keepOpen?: boolean; message?: string } | null>)();
      if (outcome && outcome.keepOpen) {
        opts.lastError = outcome.message;
        return false;
      }
      return true;
    },
  };
  context.window = context;
  vm.createContext(context);
  const file = 'scripts/config-ui/rag-panels/embedding-profiles.js';
  new vm.Script(fs.readFileSync(file, 'utf8'), { filename: file }).runInContext(context);
  const root = doc.getElementById('rag-administration-profiles') as FakeElement;
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  return {
    root,
    calls,
    dialogs,
    flush,
    async init() {
      (context.initEmbeddingProfilesPanel as () => void)();
      await flush();
    },
    activateButton() {
      const button = root.querySelectorAll('button').find((b) => b.getAttribute('aria-label')?.includes('profile-b'));
      if (!button) throw new Error('no activate button');
      return button;
    },
    status: () => (root.querySelector('[data-rag-profiles-status]') as FakeElement).textContent,
  };
}

describe('Embedding profiles: Activate asks first', () => {
  it('names the profile, warns about missing evidence and sends nothing when the admin keeps the current profile', async () => {
    const page = loadProfiles({ confirm: false });
    await page.init();
    page.activateButton().click();
    await page.flush();
    expect(page.dialogs).toHaveLength(1);
    expect(page.dialogs[0].title).toBe('Activate profile-b?');
    expect((page.dialogs[0].body as string[]).join(' ')).toContain('No comparison evidence');
    expect(page.dialogs[0].runningLabel).toBe('Activating…');
    expect(page.calls.filter((c) => c.method === 'POST')).toEqual([]);
  });

  it('activates only after confirmation and reports the result', async () => {
    const page = loadProfiles({ confirm: true });
    await page.init();
    page.activateButton().click();
    await page.flush();
    await page.flush();
    expect(page.calls.filter((c) => c.method === 'POST').map((c) => c.path)).toEqual(['admin/embedding-profiles/profile-b/activate']);
    expect(page.status()).toBe('profile-b is now the active embedding profile.');
  });

  it('a refusal stays in the dialog', async () => {
    const page = loadProfiles({ confirm: true, activateStatus: 409 });
    await page.init();
    page.activateButton().click();
    await page.flush();
    expect(page.dialogs[0].lastError).toBe('The server refused with no_evidence.');
  });

  it('the button and dialog read in zh', async () => {
    const page = loadProfiles({ confirm: false, locale: 'zh-CN' });
    await page.init();
    expect(page.activateButton().textContent).toBe('启用');
    page.activateButton().click();
    await page.flush();
    expect(page.dialogs[0].title).toBe('启用 profile-b？');
  });
});
