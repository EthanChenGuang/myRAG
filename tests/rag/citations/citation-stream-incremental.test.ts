import { describe, expect, it } from 'vitest';
import type { LanguageModelV3StreamPart } from '@ai-sdk/provider';
import { streamText } from 'ai';
import { MockLanguageModelV3 } from 'ai/test';
import { renderCitationMarkers } from '@/lib/chat/citation-markers';
import { guardEmptyReply } from '@/lib/chat/empty-reply';
import { buildAnswerTransforms } from '@/lib/rag/generation/answer-transforms';
import { createMarkerParser } from '@/lib/rag/generation/citations/marker-parser';
import { aliasParserTransform } from '@/lib/rag/generation/citations/transforms';

/**
 * RAG_CITATIONS=true (chunk-alias) with every Phase 5.2 switch off: the transforms the chat route passes, then the
 * empty-reply guard and the UI message stream. Each model delta must reach the client before the model emits the next,
 * and the client's streaming render must never show a marker, valid or not.
 */
const PIECES = [
  "L'ondansetron si lega ",
  'alle proteine plasmatiche ',
  'tra il 70% e il 76% [S',
  '1][S9]. ',
  'Il volume di distribuzione ',
  'è di circa 140 litri [S2]',
  '.',
];
const ALIASES = new Set(['S1', 'S2']);

function gatedModel(pieces: string[]) {
  let released = 0;
  let wake: (() => void) | null = null;
  const release = () => {
    released += 1;
    wake?.();
  };
  const model = new MockLanguageModelV3({
    doStream: async () => {
      let sent = 0;
      const stream = new ReadableStream<LanguageModelV3StreamPart>({
        start(controller) {
          controller.enqueue({ type: 'stream-start', warnings: [] });
          controller.enqueue({ type: 'text-start', id: 't' });
        },
        async pull(controller) {
          while (sent >= released && sent < pieces.length) await new Promise<void>((resolve) => (wake = resolve));
          if (sent < pieces.length) {
            controller.enqueue({ type: 'text-delta', id: 't', delta: pieces[sent]! });
            sent += 1;
            return;
          }
          controller.enqueue({ type: 'text-end', id: 't' });
          controller.enqueue({
            type: 'finish',
            finishReason: { unified: 'stop', raw: 'stop' },
            usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } },
          });
          controller.close();
        },
      });
      return { stream };
    },
  });
  return { model, release };
}

const settle = async () => {
  for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
};

describe('chunk-alias citations stream token by token', () => {
  it('forwards each delta before the next one exists and keeps every marker hidden while streaming', async () => {
    const parser = createMarkerParser({ aliases: ALIASES });
    const transforms = buildAnswerTransforms({
      citationTransforms: [
        aliasParserTransform({
          feed: (id, delta) => parser.feed(id, delta),
          end: (id) => parser.end(id),
          finish: () => {},
          fail: () => {},
        }),
      ],
    });
    const gated = gatedModel(PIECES);
    const result = streamText({ model: gated.model, prompt: 'domanda', experimental_transform: transforms, onError: () => {} });
    const reader = guardEmptyReply(result.toUIMessageStream(), { route: 'chat', model: 'mock', message: () => 'empty' }).getReader();

    let text = '';
    const seen: string[] = [];
    const reading = (async () => {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        if (value.type === 'text-delta') {
          text += value.delta;
          seen.push(text);
        }
      }
    })();

    for (let i = 0; i < PIECES.length; i += 1) {
      gated.release();
      await settle();
      const sent = PIECES.slice(0, i + 1).join('');
      expect(text).toBe(sent);
      const shown = renderCitationMarkers(text, { citations: [], phase: 'streaming' });
      expect(shown).not.toMatch(/\[S/);
      expect(shown).not.toMatch(/S\d\]/);
    }
    gated.release();
    await reading;

    expect(seen.length).toBe(PIECES.length);
    const final = renderCitationMarkers(text, { citations: [{ n: 1, alias: 'S1' }, { n: 2, alias: 'S2' }], phase: 'final' });
    expect(final).toContain('[1](#cite-S1)');
    expect(final).toContain('[2](#cite-S2)');
    expect(final).not.toContain('S9');
    const parsed = parser.finish();
    expect(parsed.valid).toEqual(['S1', 'S2']);
    expect(parsed.invalidCitations).toBe(1);
  });
});
