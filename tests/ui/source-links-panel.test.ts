import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

/**
 * Phase 5.5 plan 09: the link row of a document card (UI-SPEC 5.2) and of a citation entry (UI-SPEC 5.3).
 * Availability is set per case through the mocked hook; one describe runs the real hook. Synthetic names only.
 */
type Links = Record<string, { kind: 'pdf' | 'file' }>;
const hook = vi.hoisted(() => ({
  answer: {} as Links,
  calls: [] as unknown[][],
  real: false,
}));
const auth = vi.hoisted(() => ({ user: null as null | { id: string } }));
const panel = vi.hoisted(() => ({ sources: [] as unknown[] }));
const linkDouble = vi.hoisted(() => ({ on: false, props: [] as Record<string, unknown>[] }));

vi.mock('@/lib/source-links/use-source-links', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/source-links/use-source-links')>();
  return {
    ...actual,
    useSourceLinks: (ids: readonly unknown[]) => {
      hook.calls.push([...ids]);
      return hook.real ? actual.useSourceLinks(ids) : hook.answer;
    },
  };
});
vi.mock('@/components/ui/source-file-link', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui/source-file-link')>();
  return {
    ...actual,
    SourceFileLink: (props: Record<string, unknown>) => {
      if (!linkDouble.on) return (actual.SourceFileLink as (_input: unknown) => unknown)(props);
      linkDouble.props.push(props);
      return createElement('span', { 'data-link-double': 'true' });
    },
  };
});
vi.mock('@/components/providers/auth-provider', () => ({ useAuth: () => ({ user: auth.user }) }));
vi.mock('@/components/theme-provider', () => ({ useTheme: () => ({ theme: 'light', resolvedTheme: 'light' }) }));
vi.mock('@/components/providers/language-provider', () => ({ useLanguage: () => ({ language: 'en' }) }));
vi.mock('framer-motion', async () => {
  const React = await import('react');
  const strip = (props: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(props).filter(([key]) => !['initial', 'animate', 'exit'].includes(key)));
  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
    motion: {
      aside: React.forwardRef<HTMLElement, Record<string, unknown>>(function Aside(props, ref) {
        return React.createElement('aside', { ...strip(props), ref });
      }),
    },
  };
});
vi.mock('@/components/providers/sources-provider', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/providers/sources-provider')>();
  return {
    ...actual,
    useSources: () => ({
      sources: panel.sources,
      setSources: () => {},
      isSourcesOpen: true,
      trackedSetIsSourcesOpen: () => {},
      hasAvailableSources: true,
    }),
  };
});

import { citationSourcesFor, type Source } from '@/components/providers/sources-provider';
import { CitationSourceEntry, SourcesSidebar } from '@/components/ui/sources-sidebar';

const A = '0a0a0a0a-0000-4000-8000-00000000000a';
const B = '0b0b0b0b-0000-4000-8000-00000000000b';
const C = '0c0c0c0c-0000-4000-8000-00000000000c';
const HASH = 'e'.repeat(64);

function doc(id: string, title: string, extra: Partial<Source> = {}): Source {
  return { title, type: 'document', documentId: id, provider: 'Document Database', content: `Preview of ${title}`, ...extra } as Source;
}

function record(n: number, documentId: string, extra: Record<string, unknown> = {}) {
  return {
    n,
    alias: `S${n}`,
    chunkIds: [`chunk-${n}`],
    documentId,
    documentName: `Doc ${n}.pdf`,
    documentVersion: 1,
    page: null,
    quote: `The quill lever settles after notch ${n}.`,
    quoteHash: HASH,
    sectionPath: null,
    strategy: 'chunk-alias',
    ...extra,
  };
}

const renderPanel = (sources: Source[]) => {
  panel.sources = sources;
  return renderToStaticMarkup(createElement(SourcesSidebar, { sources }));
};
const renderEntry = (source: Source, fileLink?: { kind: 'pdf' | 'file' } | null) =>
  renderToStaticMarkup(createElement(CitationSourceEntry, { source, language: 'en', ...(fileLink !== undefined ? { fileLink } : {}) } as never) as ReactElement);

const fileAnchors = (html: string) => html.match(/<a\s[^>]*href="\/api\/documents\/[^"]*"[^>]*>[\s\S]*?<\/a>/g) ?? [];
const hrefOf = (anchor: string | undefined = '') => /href="([^"]*)"/.exec(anchor)?.[1] ?? null;
const textOf = (anchor: string | undefined = '') => anchor.replace(/<[^>]+>/g, '').trim();
const labelOf = (anchor: string | undefined = '') => /aria-label="([^"]*)"/.exec(anchor)?.[1] ?? null;

function cardOf(html: string, id: string): string {
  const start = html.indexOf(`data-source-id="${id}"`);
  expect(start).toBeGreaterThan(-1);
  const next = html.indexOf('data-source-item', start + 10);
  return html.slice(start, next === -1 ? undefined : next);
}

function entryOf(html: string, n: number): string {
  const start = html.indexOf(`data-citation-n="${n}"`);
  expect(start).toBeGreaterThan(-1);
  const next = html.indexOf('data-citation-n=', start + 10);
  return html.slice(start, next === -1 ? undefined : next);
}

function citations(records: ReturnType<typeof record>[], status: Record<string, string>): Source[] {
  return citationSourcesFor({ citations: records }, status as never, [], 'msg-1').filter((s) => s.citation);
}

beforeEach(() => {
  hook.answer = {};
  hook.calls = [];
  hook.real = false;
  auth.user = null;
  linkDouble.on = false;
  linkDouble.props = [];
});

describe('document card (UI-SPEC 5.2)', () => {
  const cards = [doc(A, 'Doc alpha.pdf', { page: 12 } as Partial<Source>), doc(B, 'Doc beta.pdf'), doc(C, 'Doc gamma.pdf')];

  test('availability empty: no file anchor and the markup equals the markup without the hook answering', () => {
    const html = renderPanel(cards);
    expect(fileAnchors(html)).toHaveLength(0);
    expect(html).not.toMatch(/animate-spin|aria-busy/);
    hook.answer = { 'ffffffff-0000-4000-8000-00000000000f': { kind: 'pdf' } };
    expect(renderPanel(cards)).toBe(html);
  });

  test('the hook is called once per render with the document ids of the cards', () => {
    renderPanel(cards);
    expect(hook.calls).toHaveLength(1);
    expect(hook.calls[0]).toEqual(expect.arrayContaining([A, B, C]));
  });

  test('openable pdf with page 12: one anchor to ?page=12, text Open at page 12, after Document Source and before also in', () => {
    hook.answer = { [A]: { kind: 'pdf' } };
    const withAlsoIn = [doc(A, 'Doc alpha.pdf', { page: 12, alsoIn: [{ documentId: 'doc-copy', filename: 'Doc copy.pdf' }] } as Partial<Source>)];
    const card = cardOf(renderPanel(withAlsoIn), A);
    const anchors = fileAnchors(card);
    expect(anchors).toHaveLength(1);
    expect(hrefOf(anchors[0])).toBe(`/api/documents/${A}/original?page=12`);
    expect(textOf(anchors[0])).toBe('Open at page 12');
    const linkAt = card.indexOf(anchors[0] ?? '\u0000');
    expect(card.indexOf('Document Source')).toBeLessThan(linkAt);
    expect(card.indexOf('<details')).toBeGreaterThan(linkAt);
    expect(card).toContain('<p class="mt-2"><a');
  });

  test('openable pdf without a page: Open file, no query', () => {
    hook.answer = { [B]: { kind: 'pdf' } };
    const anchors = fileAnchors(cardOf(renderPanel(cards), B));
    expect(anchors).toHaveLength(1);
    const [anchor] = anchors;
    expect(textOf(anchor)).toBe('Open file');
    expect(hrefOf(anchor)).toBe(`/api/documents/${B}/original`);
  });

  test('openable file kind with page 12: Download file, no query', () => {
    hook.answer = { [A]: { kind: 'file' } };
    const anchors = fileAnchors(cardOf(renderPanel(cards), A));
    expect(anchors).toHaveLength(1);
    const [anchor] = anchors;
    expect(textOf(anchor)).toBe('Download file');
    expect(hrefOf(anchor)).toBe(`/api/documents/${A}/original`);
  });

  test('three document sources of which one is openable: one link row in the whole list', () => {
    hook.answer = { [C]: { kind: 'pdf' } };
    const html = renderPanel(cards);
    expect(fileAnchors(html)).toHaveLength(1);
    expect(fileAnchors(cardOf(html, C))).toHaveLength(1);
  });

  test('a withdrawn document source that availability lists: no link row', () => {
    hook.answer = { [B]: { kind: 'pdf' } };
    expect(fileAnchors(renderPanel([doc(B, 'Doc beta.pdf', { withdrawn: true } as Partial<Source>)]))).toHaveLength(0);
  });

  test('a web source and a tool link: no link row, markup as before', () => {
    const others: Source[] = [
      { title: 'Quill page', type: 'web', url: 'https://example.com/quill', provider: 'Exa' } as Source,
      { title: 'Relay tool', type: 'tool_link', url: 'https://example.com/relay', provider: 'Relay', documentId: A } as unknown as Source,
    ];
    const before = renderPanel(others);
    hook.answer = { [A]: { kind: 'pdf' } };
    const after = renderPanel(others);
    expect(fileAnchors(after)).toHaveLength(0);
    expect(after).toBe(before);
  });

  test('a card that is an anchor: the row is below the card, outside it; no anchor contains another anchor', () => {
    hook.answer = { [A]: { kind: 'pdf' } };
    const html = renderPanel([doc(A, 'Doc linked.pdf', { url: 'https://example.com/linked', page: 3 } as Partial<Source>)]);
    const card = cardOf(html, A);
    expect(fileAnchors(card)).toHaveLength(1);
    expect(card).toContain('<p class="px-5 pt-2"><a');
    const outerClose = card.indexOf('</a>');
    expect(card.indexOf('/api/documents/')).toBeGreaterThan(outerClose);
    let depth = 0;
    for (const tag of html.match(/<a\s|<\/a>/g) ?? []) {
      depth += tag === '</a>' ? -1 : 1;
      expect(depth).toBeLessThanOrEqual(1);
    }
  });

  test('the id lookup is case-insensitive', () => {
    hook.answer = { [A]: { kind: 'pdf' } };
    const html = renderPanel([doc(A.toUpperCase(), 'Doc upper.pdf')]);
    expect(fileAnchors(html)).toHaveLength(1);
  });

  test('the link receives the handlers sourceOpenHandlers builds, variant row and the source title', () => {
    linkDouble.on = true;
    hook.answer = { [A]: { kind: 'pdf' } };
    renderPanel([doc(A, 'Doc alpha.pdf', { page: 12 } as Partial<Source>)]);
    expect(linkDouble.props).toHaveLength(1);
    const props = linkDouble.props[0];
    expect(props.variant).toBe('row');
    expect(props.title).toBe('Doc alpha.pdf');
    expect(props.page).toBe(12);
    expect(props.kind).toBe('pdf');
    const handlers = props.handlers as Record<string, unknown>;
    expect(typeof handlers.onClick).toBe('function');
    expect(typeof handlers.onAuxClick).toBe('function');
  });

  test('label in name (WCAG 2.5.3): the accessible name starts with the visible text', () => {
    hook.answer = { [A]: { kind: 'pdf' }, [B]: { kind: 'pdf' }, [C]: { kind: 'file' } };
    const anchors = fileAnchors(renderPanel(cards));
    expect(anchors).toHaveLength(3);
    for (const anchor of anchors) expect(labelOf(anchor)?.startsWith(textOf(anchor))).toBe(true);
    expect(labelOf(fileAnchors(cardOf(renderPanel(cards), A))[0])).toBe('Open at page 12 – Doc alpha.pdf (opens in a new tab)');
  });
});

describe('citation entry (UI-SPEC 5.3, D-05, D-21)', () => {
  const [current] = citations([record(1, A, { page: 4 })], { [A]: 'current' });
  const [noPage] = citations([record(1, A)], { [A]: 'current' });

  test('without the new prop the entry renders exactly as today', () => {
    expect(renderEntry(current, null)).toBe(renderEntry(current));
    expect(fileAnchors(renderEntry(current))).toHaveLength(0);
  });

  test('pdf with page 4: one anchor to ?page=4, Open at page 4, after the quote and before also in', () => {
    const [withAlsoIn] = citationSourcesFor({ citations: [record(1, A, { page: 4 })] }, { [A]: 'current' } as never, [], 'msg-1')
      .filter((s) => s.citation)
      .map((s) => ({ ...s, citation: { ...s.citation, alsoIn: [{ documentId: 'doc-copy', filename: 'Doc copy.pdf' }] } }) as Source);
    const html = renderEntry(withAlsoIn, { kind: 'pdf' });
    const anchors = fileAnchors(html);
    expect(anchors).toHaveLength(1);
    expect(hrefOf(anchors[0])).toBe(`/api/documents/${A}/original?page=4`);
    expect(textOf(anchors[0])).toBe('Open at page 4');
    const at = html.indexOf(anchors[0] ?? '\u0000');
    expect(html.indexOf('</blockquote>')).toBeLessThan(at);
    expect(html.indexOf('<details')).toBeGreaterThan(at);
    expect(html).toContain('<p class="mt-3"><a');
  });

  test('page null: Open file', () => {
    const anchors = fileAnchors(renderEntry(noPage, { kind: 'pdf' }));
    expect(anchors).toHaveLength(1);
    expect(textOf(anchors[0])).toBe('Open file');
  });

  test('kind file: Download file, no query', () => {
    const anchors = fileAnchors(renderEntry(current, { kind: 'file' }));
    expect(anchors).toHaveLength(1);
    const [anchor] = anchors;
    expect(textOf(anchor)).toBe('Download file');
    expect(hrefOf(anchor)).toBe(`/api/documents/${A}/original`);
  });

  test('an unavailable citation keeps the amber note and the quote, no link row', () => {
    const [unavailable] = citations([record(1, A, { page: 4 })], { [A]: 'unavailable' });
    const html = renderEntry(unavailable, { kind: 'pdf' });
    expect(html).toContain('text-amber-700');
    expect(html).toContain('notch 1.');
    expect(fileAnchors(html)).toHaveLength(0);
  });

  test('a withdrawn entry keeps the withdrawn frame, no link row', () => {
    const [withdrawn] = citations([record(1, A, { page: 4 })], { [A]: 'withdrawn' });
    const html = renderEntry(withdrawn, { kind: 'pdf' });
    expect(html).toContain('data-citation-withdrawn="true"');
    expect(fileAnchors(html)).toHaveLength(0);
  });

  test('an entry without a documentId: no link row', () => {
    const bare = { ...current, documentId: undefined } as Source;
    expect(fileAnchors(renderEntry(bare, { kind: 'pdf' }))).toHaveLength(0);
  });

  test('in the panel only the entries availability lists carry a row; an entry and a card of the same document each carry one', () => {
    hook.answer = { [A]: { kind: 'pdf' }, [C]: { kind: 'pdf' } };
    const entries = citations([record(1, A, { page: 2 }), record(2, B, { page: 3 }), record(3, C)], { [A]: 'current', [B]: 'current', [C]: 'current' });
    const html = renderPanel([...entries, doc(A, 'Doc alpha.pdf')]);
    expect(fileAnchors(entryOf(html, 1))).toHaveLength(1);
    expect(fileAnchors(entryOf(html, 2))).toHaveLength(0);
    expect(fileAnchors(entryOf(html, 3).split('data-source-item')[0])).toHaveLength(1);
    expect(fileAnchors(cardOf(html, A))).toHaveLength(1);
    expect(fileAnchors(html)).toHaveLength(3);
  });

  test('the accessible name holds the entry title and the page', () => {
    const anchors = fileAnchors(renderEntry(current, { kind: 'pdf' }));
    expect(anchors).toHaveLength(1);
    const label = labelOf(anchors[0]) ?? '';
    expect(label).toContain(current.title as string);
    expect(label).toContain('4');
    expect(label.startsWith('Open at page 4')).toBe(true);
  });
});

describe('shared chat page with the real hook (D-14)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function loadReal() {
    vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', 'true');
    vi.resetModules();
    hook.real = true;
    const sidebar = await import('@/components/ui/sources-sidebar');
    const real = await import('@/lib/source-links/use-source-links');
    const store = await import('@/lib/stores/source-links-store');
    store.useSourceLinksStore.setState({ entries: { [A]: { link: { kind: 'pdf' }, checkedAt: 1 } }, stopped: false });
    const react = await import('react');
    const server = await import('react-dom/server');
    const render = (sources: Source[]) => {
      panel.sources = sources;
      return server.renderToStaticMarkup(react.createElement(sidebar.SourcesSidebar, { sources }));
    };
    return { real, render };
  }

  test('nobody signed in: no file anchor and no id requested', async () => {
    const { real, render } = await loadReal();
    const html = render([doc(A, 'Doc alpha.pdf', { page: 12 } as Partial<Source>)]);
    expect(fileAnchors(html)).toHaveLength(0);
    expect(real.sourceLinkIdsToRequest({ enabled: true, signedIn: false, ids: [A] })).toEqual([]);
  });

  test('a signed-in viewer asks availability for the panel documents only; the row then follows availability (cases above)', async () => {
    auth.user = { id: 'viewer-1' };
    const { real, render } = await loadReal();
    render([doc(A.toUpperCase(), 'Doc alpha.pdf'), doc('not-a-uuid', 'Doc beta.pdf')]);
    expect(hook.calls.at(-1)).toEqual([A.toUpperCase(), 'not-a-uuid']);
    expect(real.sourceLinkIdsToRequest({ enabled: true, signedIn: true, ids: hook.calls.at(-1) ?? [] })).toEqual([A]);
  });
});
