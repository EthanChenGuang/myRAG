import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isAwaitingAnswerText } from '@/lib/chat/awaiting-answer-text';
import { translations, type Language } from '@/translations';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

describe('isAwaitingAnswerText', () => {
  it('waits while the answer has no text yet', () => {
    expect(isAwaitingAnswerText('')).toBe(true);
    expect(isAwaitingAnswerText('   ')).toBe(true);
    expect(isAwaitingAnswerText(undefined)).toBe(true);
    expect(isAwaitingAnswerText([{ type: 'text', text: '' }])).toBe(true);
  });

  it('keeps waiting when only sources or source images arrived before the text', () => {
    expect(
      isAwaitingAnswerText([
        { type: 'source_images', source_images: [{ url: 'https://example.test/a.png' }] },
        { type: 'text', text: '' },
      ]),
    ).toBe(true);
    expect(
      isAwaitingAnswerText([
        { type: 'text', text: '' },
        { type: 'document_reference', documents: [{ id: 'd1', name: 'Sample file' }] },
      ]),
    ).toBe(true);
  });

  it('stops as soon as answer text arrives', () => {
    expect(isAwaitingAnswerText('The')).toBe(false);
    expect(
      isAwaitingAnswerText([
        { type: 'source_images', source_images: [] },
        { type: 'text', text: 'The' },
      ]),
    ).toBe(false);
  });

  it('never covers tool calls, approvals or generated media', () => {
    expect(isAwaitingAnswerText([{ type: 'tool-call', toolName: 'webSearch' }])).toBe(false);
    expect(isAwaitingAnswerText([{ type: 'tool-result', toolName: 'webSearch' }])).toBe(false);
    expect(isAwaitingAnswerText([{ type: 'tool_approval' }])).toBe(false);
    expect(isAwaitingAnswerText([{ type: 'generated_image', image: 'x' }])).toBe(false);
    expect(isAwaitingAnswerText({ type: 'text', text: '' })).toBe(false);
  });
});

describe('searching status copy', () => {
  const languages = Object.keys(translations) as Language[];

  it('has a localized searching and answering label in every UI language', () => {
    for (const lang of languages) {
      for (const key of ['searchingStatus', 'answeringStatus']) {
        const value = (translations[lang] as Record<string, unknown>)[key];
        expect(typeof value, `${lang} ${key}`).toBe('string');
        expect((value as string).trim().length, `${lang} ${key}`).toBeGreaterThan(0);
        expect((value as string).endsWith('…'), `${lang} ${key}`).toBe(true);
      }
    }
  });

  it('translates the label instead of copying English', () => {
    const en = (translations.en as Record<string, unknown>).searchingStatus;
    for (const lang of languages.filter((l) => l !== 'en')) {
      expect((translations[lang] as Record<string, unknown>).searchingStatus, lang).not.toBe(en);
    }
    expect((translations.zh as Record<string, unknown>).searchingStatus).toBe('正在检索知识库…');
  });
});

describe('waiting indicator wiring', () => {
  const comp = read('src/components/ui/thinking-indicator.tsx');
  const msg = read('src/components/ui/chat-message.tsx');

  it('announces the searching label, then the answering label once the response opens', () => {
    expect(comp).toMatch(/role="status"/);
    expect(comp).toMatch(/phase === 'answering' \? 'answeringStatus' : 'searchingStatus'/);
    expect(msg).toMatch(/<ThinkingIndicator phase="answering" \/>/);
  });

  it('keeps the indicator on a streaming answer until its first text arrives', () => {
    expect(msg).toMatch(/import \{ isAwaitingAnswerText \} from '@\/lib\/chat\/awaiting-answer-text'/);
    expect(msg).toMatch(/const awaitingAnswerText = isAI && isLastMessage && \(isStreaming \|\| isStreamingMessage\) && isAwaitingAnswerText\(message\.content\)/);
    const topImages = msg.indexOf("key={`top-source-images-${i}`}");
    const waiting = msg.indexOf('{awaitingAnswerText && (');
    expect(topImages).toBeGreaterThan(-1);
    expect(waiting).toBeGreaterThan(topImages);
  });
});
