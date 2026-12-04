import fs from 'node:fs';
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);

type Result = { ok?: boolean; status?: number; body?: unknown; thrown?: boolean; message?: string };
type FetchModule = {
  RAG_FETCH_LABELS: Record<'en' | 'zh' | 'it', Record<string, string>>;
  ragFetch: (path: string, init?: Record<string, unknown>) => Promise<Result>;
  ragFetchLabel: (key: string, locale?: string, vars?: Record<string, unknown>) => string | undefined;
};
type UiModule = {
  RAG_UI_LABELS: Record<'en' | 'zh' | 'it', Record<string, string>>;
  ragUiRegisterUnsaved: (key: string, isDirty: () => boolean, win?: unknown) => () => void;
  ragUiAnyDirty: () => boolean;
};

const fetchModule = () => require('../../scripts/config-ui/rag-panels/rag-fetch.js') as FetchModule;
const uiModule = () => require('../../scripts/config-ui/rag-panels/rag-ui.js') as UiModule;

function reply(status: number, body: unknown) {
  return { status, ok: status >= 200 && status < 300, json: async () => body };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('one error mapping in rag-fetch.js and rag-ui.js', () => {
  it('rag-ui.js repeats the 403, 404 and 5xx sentences of rag-fetch.js word for word in en, zh and it', () => {
    const { RAG_FETCH_LABELS } = fetchModule();
    const { RAG_UI_LABELS } = uiModule();
    for (const locale of ['en', 'zh', 'it'] as const) {
      for (const key of ['error.forbidden', 'error.off', 'error.server', 'error.workspace']) {
        expect(RAG_UI_LABELS[locale][key], `${locale} ${key}`).toBe(RAG_FETCH_LABELS[locale][key]);
      }
      expect(Object.keys(RAG_FETCH_LABELS[locale]).sort()).toEqual(Object.keys(RAG_FETCH_LABELS.en).sort());
    }
  });

  it('ragFetch gives 403 not-an-admin, 403 Forbidden the workspace sentence, 404 off and 500 a next step', async () => {
    const { ragFetch } = fetchModule();
    const cases: [number, unknown, string][] = [
      [403, { error: 'Admin access required' }, 'not an admin'],
      [403, { error: 'forbidden' }, 'not a member of this workspace'],
      [404, { error: 'Not found' }, 'not available in this deployment'],
      [500, { error: 'internal_error' }, 'Reload panel'],
      [401, {}, 'Admin sign-in required'],
    ];
    for (const [status, body, text] of cases) {
      vi.stubGlobal('fetch', async () => reply(status, body));
      const result = await ragFetch('/api/rag/admin/x');
      expect(result.ok).toBe(false);
      expect(result.message, String(status)).toContain(text);
    }
  });

  it('ragFetch resolves a network failure instead of rejecting, so no panel stays on "Loading…"', async () => {
    const { ragFetch } = fetchModule();
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    const result = await ragFetch('/api/rag/admin/x');
    expect(result).toMatchObject({ ok: false, thrown: true, status: 0, body: null });
    expect(result.message).toContain('Config UI server');
  });

  it('ragFetch aborts a request after its timeout and keeps a signal the caller passed', async () => {
    vi.useFakeTimers();
    const { ragFetch } = fetchModule();
    const seen: (AbortSignal | undefined)[] = [];
    vi.stubGlobal('fetch', (_url: string, init: { signal?: AbortSignal }) => {
      seen.push(init.signal);
      return new Promise((_, rejectFetch) => init.signal?.addEventListener('abort', () => rejectFetch(new Error('aborted'))));
    });
    const pending = ragFetch('/api/rag/admin/x');
    await vi.advanceTimersByTimeAsync(15000);
    await expect(pending).resolves.toMatchObject({ thrown: true });
    const own = new AbortController();
    const second = ragFetch('/api/rag/admin/y', { signal: own.signal });
    expect(seen[1]).toBe(own.signal);
    own.abort();
    await expect(second).resolves.toMatchObject({ thrown: true });
    vi.useRealTimers();
  });
});

describe('shared unsaved-change guard', () => {
  it('one beforeunload listener asks only while a registered panel is dirty, and unregister removes it', () => {
    const { ragUiRegisterUnsaved } = uiModule();
    const listeners: ((event: { preventDefault: () => void; returnValue?: string }) => void)[] = [];
    const win = { addEventListener: (type: string, fn: (typeof listeners)[number]) => type === 'beforeunload' && listeners.push(fn), removeEventListener() {} };
    let dirtyA = false;
    const offA = ragUiRegisterUnsaved('test-a', () => dirtyA, win);
    ragUiRegisterUnsaved('test-b', () => false, win);
    expect(listeners).toHaveLength(1);
    const fire = () => {
      const event = { prevented: false, returnValue: undefined as string | undefined, preventDefault() { this.prevented = true; } };
      listeners[0]!(event);
      return event;
    };
    expect(fire().prevented).toBe(false);
    dirtyA = true;
    expect(fire()).toMatchObject({ prevented: true, returnValue: '' });
    offA();
    expect(fire().prevented).toBe(false);
  });

  it('the panels that keep edits register with the shared guard', () => {
    for (const file of ['terminology', 'glossary', 'scope-tags', 'versions-dates', 'scope-gate', 'languages', 'translation-targets', 'rag-pipeline']) {
      const source = fs.readFileSync(`scripts/config-ui/rag-panels/${file}.js`, 'utf8');
      expect(source, file).toContain('ragUiRegisterUnsaved');
    }
  });
});

describe('shared Config UI CSS and RAG administration navigation', () => {
  const html = fs.readFileSync('scripts/config-ui/index.html', 'utf8');

  it('table headers use one colour rule at 80% base-content (DaisyUI 60% measured about 3.5:1)', () => {
    expect(html).toMatch(/\.table thead,\s*\.table tfoot \{\s*color: oklch\(var\(--bc\) \/ 0\.8\);/);
  });

  it('scroll targets land below the fixed header: scroll-padding-top matches it, every RAG card uses the same scroll-mt', () => {
    expect(html).toMatch(/html \{\s*scroll-padding-top: 104px;/);
    expect(html).toMatch(/@media \(min-width: 640px\) \{\s*html \{\s*scroll-padding-top: 72px;/);
    expect(html).not.toMatch(/id="rag-administration-[^"]+" class="[^"]*scroll-mt-24/);
  });

  it('no transition: all or transition-all is left, and reduced motion turns the menu hover shift off', () => {
    expect(html).not.toMatch(/transition:\s*all/);
    expect(html).not.toMatch(/\btransition-all\b/);
    expect(fs.readFileSync('scripts/config-ui/floating-chat-widget.js', 'utf8')).not.toMatch(/transition:\s*all/);
    const reduced = html.slice(html.indexOf('.restart-notification {\n                transition: none;') - 400);
    expect(reduced).toMatch(/\.menu-item:hover,\s*\[data-theme="dark"\] \.menu-item:hover:not\(\.active\) \{\s*transform: none;/);
  });

  it('RAG administration has a jump list of its sections that scrolls to and focuses the section heading', () => {
    const tab = html.indexOf('id="rag-administration"');
    const nav = html.indexOf('data-rag-admin-jump', tab);
    const grid = html.indexOf('<div class="grid gap-6">', tab);
    expect(nav).toBeGreaterThan(tab);
    expect(nav).toBeLessThan(grid);
    expect(html).toContain('<summary id="rag-administration-jump-title"');
    expect(html).toContain("section[id^=\"rag-administration-\"]");
    expect(html).toContain("target.focus({ preventScroll: true });");
  });
});
