import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';

/**
 * Phase 5.5 D-04: with NEXT_PUBLIC_RAG_SOURCE_LINKS unset, the sources panel, the citation entries and an assistant message
 * that ends with a Source line render exactly the committed baselines (gate G-01). Synthetic names and text only.
 */
const panel = vi.hoisted(() => ({ sources: [] as unknown[] }));

vi.mock('@/components/providers/auth-provider', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/components/theme-provider', () => ({ useTheme: () => ({ theme: 'light', resolvedTheme: 'light' }) }));
vi.mock('@/components/providers/text-size-provider', () => ({ useTextSize: () => ({ textSize: 'default' }) }));
vi.mock('@/components/providers/font-provider', () => ({ useFont: () => ({ fontFamily: 'inter' }) }));
vi.mock('@/components/providers/artifact-provider', () => ({ useArtifact: () => ({ openArtifact: () => {} }) }));
vi.mock('@/components/providers/model-provider', () => ({ useModel: () => ({ selectedModel: 'test/model' }) }));
vi.mock('@/components/providers/language-provider', () => ({
  useLanguage: () => ({ language: 'en', setLanguage: () => {}, t: (key: string) => key }),
}));
vi.mock('@/components/ui/use-toast', () => ({ useToast: () => ({ toast: () => {} }) }));
vi.mock('@/components/ui/markdown', async () => {
  const { default: ReactMarkdown } = await import('react-markdown');
  return {
    Markdown: ({ children, components }: { children?: string; components?: Record<string, unknown> }) =>
      createElement(ReactMarkdown as never, { components }, children),
  };
});
vi.mock('framer-motion', async () => {
  const React = await import('react');
  const strip = (props: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(props).filter(([key]) => !['initial', 'animate', 'exit'].includes(key)));
  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
    motion: new Proxy(
      {},
      {
        get: (_target, tag: string) =>
          React.forwardRef<HTMLElement, Record<string, unknown>>(function Motion(props, ref) {
            return React.createElement(tag, { ...strip(props), ref });
          }),
      },
    ),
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

const HASH = 'c'.repeat(64);
const SNAPSHOTS = './__snapshots__';

function record(n: number, documentId: string, extra: Record<string, unknown> = {}) {
  return {
    n,
    alias: `S${n}`,
    chunkIds: [`chunk-${n}`],
    documentId,
    documentName: `Doc ${documentId}.pdf`,
    documentVersion: 1,
    page: null,
    quote: `The lumen dial rests after notch ${n}.`,
    quoteHash: HASH,
    sectionPath: null,
    strategy: 'chunk-alias',
    ...extra,
  };
}

const previousLinks = process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS;
const previousShow = process.env.NEXT_PUBLIC_SHOW_SOURCES_ENABLED;

beforeAll(() => {
  delete process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS;
});

afterAll(() => {
  if (previousLinks === undefined) delete process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS;
  else process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS = previousLinks;
  if (previousShow === undefined) delete process.env.NEXT_PUBLIC_SHOW_SOURCES_ENABLED;
  else process.env.NEXT_PUBLIC_SHOW_SOURCES_ENABLED = previousShow;
});

describe('source links unset: markup equals the baselines recorded before Phase 5.5 (D-04)', () => {
  test('the sources panel with document cards, a web source and a tool link', async () => {
    const { SourcesSidebar } = await import('@/components/ui/sources-sidebar');
    const paged = { type: 'document', title: 'Doc gamma.pdf', documentId: 'doc-gamma', provider: 'Document Database', page: 12 };
    const sources = [
      {
        title: 'Doc alpha.pdf',
        type: 'document',
        documentId: 'doc-alpha',
        provider: 'Document Database',
        uploadedAt: '2025-03-01T12:00:00Z',
        content: 'The lumen dial turns three notches before it rests.',
      },
      { title: 'Doc beta.pdf', type: 'document', documentId: 'doc-beta', provider: 'Document Database', withdrawn: true },
      paged,
      { title: 'Quill page', type: 'web', url: 'https://example.com/quill', provider: 'Exa' },
      { title: 'Relay tool', type: 'tool_link', url: 'https://example.com/relay', provider: 'Relay', toolName: 'relay_lookup' },
    ];
    panel.sources = sources;
    const html = renderToStaticMarkup(createElement(SourcesSidebar as never, { sources }));
    expect(html).toContain('Doc gamma.pdf');
    expect(html).not.toContain('/api/documents/');
    await expect(html).toMatchFileSnapshot(`${SNAPSHOTS}/source-links.panel-baseline.html`);
  });

  test('citation entries: current with page and section, unavailable, withdrawn', async () => {
    const { citationSourcesFor } = await import('@/components/providers/sources-provider');
    const { CitationSourceEntry } = await import('@/components/ui/sources-sidebar');
    const entries = citationSourcesFor(
      {
        citations: [
          record(1, 'doc-alpha', { page: 4, sectionPath: ['Part one', 'Dial'] }),
          record(2, 'doc-beta'),
          record(3, 'doc-delta'),
        ],
      },
      { 'doc-alpha': 'current', 'doc-beta': 'unavailable', 'doc-delta': 'withdrawn' },
      [],
      'msg-1',
    );
    expect(entries.filter((entry) => entry.citation)).toHaveLength(3);
    const html = entries
      .filter((entry) => entry.citation)
      .map((source) => renderToStaticMarkup(createElement(CitationSourceEntry, { source, language: 'en' })))
      .join('\n');
    expect(html).toContain('p. 4');
    await expect(html).toMatchFileSnapshot(`${SNAPSHOTS}/source-links.citation-baseline.html`);
  });

  test('an assistant message ending with a Source line, inline sources on and off', async () => {
    const message = {
      id: 'm-1',
      role: 'assistant',
      parts: [],
      content: [
        { type: 'text', text: 'The lumen dial rests after three notches.\n\n**Source:** Doc alpha.pdf' },
        {
          type: 'metadata',
          usedDocuments: [
            { type: 'document', id: 'doc-alpha', name: 'Doc alpha.pdf', filename: 'Doc alpha.pdf', created_at: '2026-01-01T00:00:00.000Z', similarity: 0.9 },
          ],
        },
      ],
    };
    const renderWith = async (show: 'true' | 'false') => {
      process.env.NEXT_PUBLIC_SHOW_SOURCES_ENABLED = show;
      vi.resetModules();
      const { ChatMessage } = await import('@/components/ui/chat-message');
      return renderToStaticMarkup(createElement(ChatMessage as never, { message, isLastMessage: false }) as ReactNode as never);
    };
    const on = await renderWith('true');
    const off = await renderWith('false');
    expect(on).toContain('Doc alpha.pdf');
    expect(on).not.toBe(off);
    await expect(`<!-- NEXT_PUBLIC_SHOW_SOURCES_ENABLED=true -->\n${on}\n<!-- NEXT_PUBLIC_SHOW_SOURCES_ENABLED=false -->\n${off}\n`).toMatchFileSnapshot(
      `${SNAPSHOTS}/source-links.answer-baseline.html`,
    );
  });
});
