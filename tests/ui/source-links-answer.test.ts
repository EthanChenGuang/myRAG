import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';

/** Phase 5.5 (05.5-10, D-22, UI-SPEC 5.4): the document name of a Source line links its file. Synthetic names only. */
const availability = vi.hoisted(() => ({ value: {} as Record<string, { kind: 'pdf' | 'file' }>, calls: [] as unknown[][] }));

vi.mock('@/components/providers/auth-provider', () => ({ useAuth: () => ({ user: { id: 'u-1' } }) }));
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
    useSources: () => ({ sources: [], setSources: () => {}, isSourcesOpen: false, trackedSetIsSourcesOpen: () => {}, hasAvailableSources: true }),
  };
});
vi.mock('@/lib/source-links/use-source-links', () => ({
  useSourceLinks: (ids: unknown[]) => {
    availability.calls.push(ids);
    return availability.value;
  },
}));

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const HREF_A = `/api/documents/${A}/original?page=7`;

interface Doc {
  id: string;
  name: string;
  page?: number;
}

function message(text: string, docs: Doc[] = [{ id: A, name: 'Doc alpha.pdf', page: 7 }], extra: Record<string, unknown> = {}) {
  return {
    id: 'm-1',
    role: 'assistant',
    parts: [],
    content: [
      { type: 'text', text },
      { type: 'metadata', usedDocuments: docs.map((d) => ({ type: 'document', filename: d.name, similarity: 0.9, ...d })) },
    ],
    ...extra,
  };
}

async function render(
  msg: Record<string, unknown>,
  opts: { links?: string; show?: string; available?: Record<string, { kind: 'pdf' | 'file' }>; props?: Record<string, unknown> } = {},
) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', opts.links ?? 'true');
  vi.stubEnv('NEXT_PUBLIC_SHOW_SOURCES_ENABLED', opts.show ?? 'true');
  availability.value = opts.available ?? { [A]: { kind: 'pdf' } };
  const { ChatMessage } = await import('@/components/ui/chat-message');
  return renderToStaticMarkup(createElement(ChatMessage as never, { message: msg, isLastMessage: false, ...opts.props }) as ReactNode as never);
}

function textOf(html: string): string {
  return html.replace(/<[^>]*>/g, '');
}

function anchors(html: string): string[] {
  return html.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? [];
}

const LINE = 'The lumen dial rests after three notches.\n\n**Source:** Doc alpha.pdf';

afterEach(() => {
  vi.unstubAllEnvs();
  availability.calls = [];
});

describe('Source line link, switch on (D-22)', () => {
  test('a finished answer links the single matching openable PDF at its page; the text is unchanged', async () => {
    const html = await render(message(LINE));
    const link = anchors(html).find((a) => a.includes('/api/documents/'));
    expect(link).toBeDefined();
    expect(link).toContain(`href="${HREF_A}"`);
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
    expect(textOf(link!)).toBe('Doc alpha.pdf');
    const plain = await render(message(LINE), { available: {} });
    expect(textOf(html)).toBe(textOf(plain));
  });

  test('the accessible name of the anchor contains its visible text', async () => {
    const html = await render(message(LINE));
    const link = anchors(html).find((a) => a.includes('/api/documents/'))!;
    const label = /aria-label="([^"]*)"/.exec(link)?.[1] ?? '';
    expect(label).toContain(textOf(link));
  });

  test('the anchor class sets no truncation, nowrap or width', async () => {
    const html = await render(message(LINE));
    const link = anchors(html).find((a) => a.includes('/api/documents/'))!;
    const cls = /class="([^"]*)"/.exec(link)?.[1] ?? '';
    expect(cls).not.toMatch(/(^|\s)(truncate|whitespace-nowrap|w-\S+|max-w-\S+)(\s|$)/);
  });

  test('empty availability: no /api/documents/ href', async () => {
    const html = await render(message(LINE), { available: {} });
    expect(html).not.toContain('/api/documents/');
    expect(html).toContain('Doc alpha.pdf');
  });

  test('a name two documents of the message share stays plain, also when only one is available', async () => {
    const docs = [
      { id: A, name: 'Doc alpha.pdf', page: 7 },
      { id: B, name: 'Doc alpha.pdf' },
    ];
    const html = await render(message(LINE, docs), { available: { [A]: { kind: 'pdf' } } });
    expect(html).not.toContain('/api/documents/');
  });

  test('a name in inline code or in a fenced block stays plain', async () => {
    const inline = await render(message('The lumen dial rests.\n\n**Source:** `Doc alpha.pdf`'));
    expect(inline).not.toContain('/api/documents/');
    const fenced = await render(message('The lumen dial rests.\n\n```\n**Source:** Doc alpha.pdf\n```'));
    expect(fenced).not.toContain('/api/documents/');
  });

  test('a streaming answer stays plain; the same message finished is a link', async () => {
    const streaming = await render(message(LINE), { props: { isStreaming: true } });
    expect(streaming).not.toContain('/api/documents/');
    const finished = await render(message(LINE), { props: { isStreaming: false } });
    expect(finished).toContain(HREF_A);
  });

  test('NEXT_PUBLIC_SHOW_SOURCES_ENABLED other than true hides the line and renders no link', async () => {
    const html = await render(message(LINE), { show: 'false' });
    expect(html).not.toContain('/api/documents/');
    expect(html).not.toContain('Doc alpha.pdf');
  });

  test('a model-written #source-file- link for a document that is not linkable renders its text without an anchor', async () => {
    const text = `The lumen dial rests after three notches [Doc beta.pdf](#source-file-${B}).`;
    const html = await render(message(text, [{ id: B, name: 'Doc beta.pdf' }]), { available: {} });
    expect(html).toContain('Doc beta.pdf');
    expect(html).not.toContain('#source-file-');
    expect(anchors(html).some((a) => textOf(a) === 'Doc beta.pdf')).toBe(false);
  });

  test('a user message is never rewritten', async () => {
    const html = await render(message(LINE, undefined, { role: 'user' }));
    expect(html).not.toContain('/api/documents/');
  });
});

describe('Source line link, switch off (D-04)', () => {
  test('a model-written #source-file- link renders as the anchor it is today', async () => {
    const text = `The lumen dial rests after three notches [Doc beta.pdf](#source-file-${B}).`;
    const html = await render(message(text, [{ id: B, name: 'Doc beta.pdf' }]), { links: '' });
    expect(anchors(html).some((a) => a.includes(`href="#source-file-${B}"`) && textOf(a) === 'Doc beta.pdf')).toBe(true);
  });

  test('no /api/documents/ href is rendered whatever availability says', async () => {
    const html = await render(message(LINE), { links: '', available: { [A]: { kind: 'pdf' } } });
    expect(html).not.toContain('/api/documents/');
    expect(html).toContain('Doc alpha.pdf');
  });
});
