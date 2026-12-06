import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';

vi.mock('@/components/providers/auth-provider', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/components/theme-provider', () => ({ useTheme: () => ({ theme: 'light', resolvedTheme: 'light' }) }));
vi.mock('@/components/ui/theme-toggle', () => ({ ThemeToggle: () => null }));
vi.mock('@/components/providers/text-size-provider', () => ({ useTextSize: () => ({ textSize: 'default' }) }));
vi.mock('@/components/providers/font-provider', () => ({ useFont: () => ({ fontFamily: 'inter' }) }));
vi.mock('@/components/providers/artifact-provider', () => ({ useArtifact: () => ({ openArtifact: () => {} }) }));
vi.mock('@/components/providers/model-provider', () => ({ useModel: () => ({ selectedModel: 'test/model' }) }));
vi.mock('@/components/providers/language-provider', () => ({
  useLanguage: () => ({ language: 'en', setLanguage: () => {}, t: (key: string) => ({ searchingStatus: 'Searching the knowledge base…', answeringStatus: 'Thinking…' } as Record<string, string>)[key] ?? key }),
}));
vi.mock('@/components/ui/use-toast', () => ({ useToast: () => ({ toast: () => {} }) }));
vi.mock('@/components/providers/sources-provider', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/providers/sources-provider')>();
  return {
    ...actual,
    useSources: () => ({ sources: [], setSources: () => {}, isSourcesOpen: false, trackedSetIsSourcesOpen: () => {}, hasAvailableSources: false }),
  };
});

const { ChatMessage } = await import('@/components/ui/chat-message');

// The page's two in-flight placeholders: 'thinking' from send until the response opens, then 'streaming' until text.
function render(message: Record<string, unknown>, props: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(
    createElement(ChatMessage as never, { message: { role: 'assistant', parts: [], ...message }, isLastMessage: true, ...props }) as ReactNode as never,
  );
}

const INDICATOR = 'class="chat-thinking" role="status" aria-live="polite"';

describe('waiting indicator between send and the first answer text', () => {
  test('shows while the request is submitted and no response has opened', () => {
    const html = render({ id: 'thinking', content: '' }, { isThinking: true });
    expect(html).toContain(INDICATOR);
    expect(html).toContain('data-phase="searching"');
    expect(html).toContain('Searching the knowledge base…');
  });

  test('stays while the response is open but has no text yet, now as the answering phase', () => {
    const html = render({ id: 'streaming', content: '' });
    expect(html).toContain(INDICATOR);
    expect(html).toContain('data-phase="answering"');
    expect(html).toContain('Thinking…');
    expect(html).not.toContain('Searching the knowledge base…');
    expect(render({ id: 'streaming', content: [{ type: 'text', text: '' }] })).toContain(INDICATOR);
  });

  test('stays when only sources or source images arrived before the text', () => {
    const html = render({
      id: 'streaming',
      content: [
        { type: 'source_images', source_images: [{ name: 'a', size: 0, type: 'image/jpeg', url: 'https://example.test/a.jpg' }] },
        { type: 'text', text: '' },
      ],
    });
    expect(html).toContain(INDICATOR);
  });

  test('is replaced by the first text part', () => {
    const html = render({ id: 'streaming', content: [{ type: 'text', text: 'The' }] });
    expect(html).not.toContain(INDICATOR);
    expect(html).toContain('The');
  });

  test('never shows on a finished answer, a refusal or an older message', () => {
    expect(render({ id: 'm-1', content: 'Information not available.' })).not.toContain(INDICATOR);
    expect(render({ id: 'm-2', content: '' })).not.toContain(INDICATOR);
    expect(render({ id: 'streaming', content: '' }, { isLastMessage: false })).not.toContain(INDICATOR);
  });
});
