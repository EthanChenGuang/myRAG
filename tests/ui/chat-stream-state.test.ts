import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const page = readFileSync(path.join(root, 'src/app/page.tsx'), 'utf8');

describe('streaming state after a stream ends', () => {
  const start = page.indexOf('const commitStreamingMessage = () => {');
  const commit = page.slice(start, page.indexOf('\n        };', start));
  const updater = commit.slice(commit.indexOf('setMessages('));

  it('commits the streaming message without setState inside the setMessages updater', () => {
    expect(start).toBeGreaterThan(-1);
    expect(updater).toMatch(/setMessages\(prevMessages => prevMessages\.map\(/);
    // React runs the updater lazily at render, after the end-of-stream setIsStreaming(false);
    // a setIsStreaming(true) in it left the composer stuck on "Stop generating".
    expect(updater).not.toMatch(/setIsStreaming|setStreamingMessage/);
  });

  it('never flips the streaming flag back on from a streaming commit', () => {
    expect(commit).not.toMatch(/setIsStreaming\(true\)/);
  });
});

describe('waiting indicator phases and failures', () => {
  it('swaps the thinking placeholder for the streaming one as soon as the response opens', () => {
    const open = page.indexOf('// Start reading the stream');
    const before = page.slice(page.lastIndexOf('const handleSseEvent', open), open);
    // The server answers only after retrieval, so this commit moves the indicator from "searching" to "answering".
    expect(before).toMatch(/\n\s*commitStreamingMessage\(\);\s*\n/);
  });

  it('clears the indicator and reports a failed request that was not aborted', () => {
    const start = page.indexOf("console.error('Error in form submit:', error);");
    const branch = page.slice(start, page.indexOf('setIsGeneratingImage(false);', start));
    expect(start).toBeGreaterThan(-1);
    expect(branch).toMatch(/toast\(\{ title: t\('error'\), description: t\('answerFailed'\), variant: 'destructive' \}\)/);
    expect(branch).toMatch(/msg\.id !== 'thinking' && !\(msg\.id === 'streaming' && isBlankContent\(msg\.content\)\)/);
  });
});
