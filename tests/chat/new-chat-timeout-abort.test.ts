import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const page = readFileSync(path.join(root, 'src/app/page.tsx'), 'utf8');

const body = (start: string, end: string) => page.slice(page.indexOf(start), page.indexOf(end, page.indexOf(start)));

// Verify 2026-12-08 (finance, residual risk of the stop fix): "New chat" and the 90 s safety timeout reset the
// streaming state without aborting the request, so the old answer kept downloading and could land later.
describe('leaving a streaming answer aborts its request', () => {
  it('the page keeps a ref to handleStop, which aborts the request and keeps the partial answer', () => {
    expect(page).toMatch(/const handleStopRef = useLatestRef\(handleStop\);/);
    expect(body('const handleStop = useCallback', 'const handleStopRef')).toMatch(/abortControllerRef\.current\?\.abort\(\);/);
  });

  it('"New chat" stops the answer in flight before it clears the chat', () => {
    const newChat = body('const handleNewChat = useCallback', "console.log('handleNewChat completed");
    const stop = newChat.indexOf('await handleStopRef.current();');
    expect(stop).toBeGreaterThan(-1);
    expect(stop).toBeLessThan(newChat.indexOf('setMessages([]);'));
  });

  it('the 90 s safety timeout stops the request instead of only resetting the state', () => {
    const timeout = body("console.log('Starting global streaming timeout safety')", '}, 90000);');
    expect(timeout).toMatch(/void handleStopRef\.current\(\);/);
    expect(timeout).not.toMatch(/\n\s*resetStreamingState\(\);/);
  });
});
