import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { toDBMessages, toExtendedMessage } from '@/types/chat';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

// Verify 2026-12-08 (general site): POST /api/rag/retrieval/<id>/signal answered 404 every time the sources panel opened,
// because the browser sent the source-open signal while RAG_SOURCE_OPEN_SIGNAL was off on the server.
describe('the source-open signal is sent only while the server switch is on', () => {
  it('the chat route marks a message sourceSignal only when the switch is on', () => {
    const route = read('src/app/api/chat/route.ts');
    expect(route).toMatch(/readFeedbackLoopConfig\(\)\.sourceOpenSignal\s*\?\s*\{\s*sourceSignal:\s*true/);
    expect(route).toMatch(/\.\.\.sourceSignalField/);
  });

  it('a message registers its trace for the signal only when it carries sourceSignal', () => {
    const message = read('src/components/ui/chat-message.tsx');
    expect(message).toMatch(/metadataRecord\?\.sourceSignal === true/);
    expect(message).toMatch(/if \(!messageTraceId \|\| !sourceSignalOn \|\| isGhostChat\) return;/);
  });

  it('the flag survives saving and reloading the chat', () => {
    const [saved] = toDBMessages([
      { id: 'm1', role: 'assistant', content: 'answer', metadata: { ragTraceId: 'trace-1', sourceSignal: true } } as never,
    ]);
    expect(saved.metadata).toMatchObject({ ragTraceId: 'trace-1', sourceSignal: true });
    expect(toExtendedMessage(saved).metadata).toMatchObject({ sourceSignal: true });
  });
});
