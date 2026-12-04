import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import { describe, expect, test, vi } from 'vitest';
import { rehypeCitationGlue } from '@/lib/chat/citation-glue';
import { renderCitationMarkers } from '@/lib/chat/citation-markers';

vi.mock('@/components/providers/auth-provider', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/components/theme-provider', () => ({ useTheme: () => ({ theme: 'light', resolvedTheme: 'light' }) }));
vi.mock('@/components/providers/text-size-provider', () => ({ useTextSize: () => ({ textSize: 'default' }) }));
vi.mock('@/components/providers/font-provider', () => ({ useFont: () => ({ fontFamily: 'inter' }) }));
vi.mock('@/components/providers/artifact-provider', () => ({ useArtifact: () => ({ openArtifact: () => {} }) }));
vi.mock('@/components/providers/model-provider', () => ({ useModel: () => ({ selectedModel: 'test/model' }) }));
vi.mock('@/components/providers/language-provider', () => ({
  useLanguage: () => ({ language: 'it', setLanguage: () => {}, t: (key: string) => key }),
}));
vi.mock('@/components/ui/use-toast', () => ({ useToast: () => ({ toast: () => {} }) }));
vi.mock('@/components/ui/markdown', async () => {
  const { default: Markdown } = await import('react-markdown');
  return {
    Markdown: ({ children, components, rehypePlugins }: { children?: string; components?: Record<string, unknown>; rehypePlugins?: unknown }) =>
      createElement(Markdown as never, { components, rehypePlugins }, children),
  };
});
vi.mock('@/components/providers/sources-provider', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/providers/sources-provider')>();
  return {
    ...actual,
    useSources: () => ({ sources: [], setSources: () => {}, isSourcesOpen: false, trackedSetIsSourcesOpen: () => {}, hasAvailableSources: false }),
  };
});

const { ChatMessage } = await import('@/components/ui/chat-message');

const CITATIONS = [
  { n: 1, alias: 'S1' },
  { n: 2, alias: 'S2' },
  { n: 3, alias: 'S3' },
];

function md(text: string, glue = true): string {
  const markdown = renderCitationMarkers(text, { citations: CITATIONS, phase: 'final' });
  return renderToStaticMarkup(
    createElement(ReactMarkdown, {
      rehypePlugins: glue ? [rehypeCitationGlue] : [],
      components: { a: ({ href, children }) => createElement('sup', { 'data-chip': href }, children) },
      children: markdown,
    }),
  );
}

const GLUE_OPEN = '<span class="whitespace-nowrap" data-citation-glue="true">';

describe('rehypeCitationGlue', () => {
  test('a chip group is glued to the word before it', () => {
    const html = md('Il farmaco ha un range di [S1][S2][S3] legame proteico.');
    expect(html).toBe(
      `<p>Il farmaco ha un range ${GLUE_OPEN}di<sup data-chip="#cite-S1">1</sup>` +
        '<sup data-chip="#cite-S2">2</sup><sup data-chip="#cite-S3">3</sup></span> legame proteico.</p>',
    );
  });

  test('a single chip at the end of a sentence keeps the word and the full stop on its line', () => {
    expect(md('Il legame proteico è alto [S2].')).toBe(
      `<p>Il legame proteico è ${GLUE_OPEN}alto<sup data-chip="#cite-S2">2</sup>.</span></p>`,
    );
  });

  test('a group ending a sentence keeps the word, every chip and the full stop together', () => {
    expect(md('Dose massima [S1][S2][S3]. Altro testo.')).toContain(
      `${GLUE_OPEN}massima<sup data-chip="#cite-S1">1</sup><sup data-chip="#cite-S2">2</sup><sup data-chip="#cite-S3">3</sup>.</span> Altro testo.`,
    );
  });

  test('a group with no word before it and no punctuation after it is left unwrapped', () => {
    expect(md('Valore **molto alto** [S1][S2] e altro')).not.toContain('data-citation-glue');
  });

  test('a whitespace-free inline element before the chip is glued whole; a longer one is left alone', () => {
    expect(md('Valore **12 mg** e **alto**[S1]')).toContain(`${GLUE_OPEN}<strong>alto</strong><sup data-chip="#cite-S1">1</sup></span>`);
    expect(md('Valore **molto alto**[S1]')).toBe('<p>Valore <strong>molto alto</strong><sup data-chip="#cite-S1">1</sup></p>');
  });

  test('chips inside list items and emphasis are glued too; code is never touched', () => {
    expect(md('- voce uno [S1]')).toContain(`${GLUE_OPEN}uno<sup data-chip="#cite-S1">1</sup></span>`);
    expect(md('Usa `x [S1]` qui')).toContain('<code>x [S1]</code>');
  });

  test('text without citation links is unchanged by the plugin', () => {
    const text = 'Testo con [un link](https://example.com) e niente citazioni.';
    expect(md(text, true)).toBe(md(text, false));
  });
});

describe('ChatMessage glues citation chips only for citation-aware answers', () => {
  const render = (text: string, metadata: Record<string, unknown>) =>
    renderToStaticMarkup(
      createElement(ChatMessage as never, {
        message: { id: 'm-glue', role: 'assistant', parts: [], content: [{ type: 'text', text }], metadata },
        isLastMessage: false,
      }) as ReactNode as never,
    );
  const citation = (n: number, alias: string) => ({
    n,
    alias,
    chunkIds: [`c${n}`],
    documentId: `doc-${n}`,
    documentName: `Doc ${n}`,
    documentVersion: 1,
    page: null,
    quote: `Quote ${n}`,
    quoteHash: 'b'.repeat(64),
    sectionPath: null,
    strategy: 'chunk-alias',
  });

  test('a citation-aware answer keeps the chip group with the word before it and every chip label', () => {
    const html = render('Ha un range di [S1][S2][S3] legame proteico.', {
      answerId: '7d4a2c8e-1f3b-4c5d-9e6f-0a1b2c3d4e5f',
      citationStrategy: 'chunk-alias',
      citations: [citation(1, 'S1'), citation(2, 'S2'), citation(3, 'S3')],
    });
    expect(html).toMatch(/<span class="whitespace-nowrap" data-citation-glue="true">di(?:<sup[^>]*><button[^>]*data-citation-chip="\d"[^>]*>\d<\/button><\/sup>){3}<\/span> legame/);
    for (const n of [1, 2, 3]) expect(html).toMatch(new RegExp(`data-citation-chip="${n}"[^>]*aria-label="[^"]+${n}"`));
  });

  test('an answer without citation metadata gets no glue span', () => {
    const html = render('Ha un range di legame proteico [docs](https://example.com/x).', { ragTraceId: 'trace-1' });
    expect(html).not.toContain('data-citation-glue');
  });
});
