import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const page = readFileSync(path.join(root, 'src/app/page.tsx'), 'utf8');

const loadStop = () => import('@/lib/chat/chat-request-stop');

const FIRST = 'data: {"type":"text-delta","delta":"Partial answer. "}\n\n';
const REST = 'data: {"type":"text-delta","delta":"The rest of the answer that must never arrive."}\n\ndata: [DONE]\n\n';

let server: Server | null = null;

async function startServer(handler: (_req: IncomingMessage, _res: ServerResponse) => void): Promise<string> {
  server = createServer(handler);
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server!.address() as AddressInfo).port}/api/chat`;
}

afterEach(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server!.close(() => resolve()));
    server = null;
  }
});

describe('Stop generating aborts the in-flight chat request', () => {
  it('aborts a streaming answer: the read rejects with AbortError and the rest of the answer never arrives', async () => {
    const { abortChatRequest } = await loadStop();
    let closedByClient: () => void = () => {};
    const clientClosed = new Promise<void>((resolve) => { closedByClient = resolve; });
    const url = await startServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(FIRST);
      const later = setTimeout(() => res.end(REST), 1500);
      res.on('close', () => { clearTimeout(later); closedByClient(); });
    });

    const ref = { current: new AbortController() as AbortController | null };
    const response = await fetch(url, { method: 'POST', signal: ref.current!.signal });
    const reader = response.body!.getReader();
    const first = await reader.read();
    expect(new TextDecoder().decode(first.value)).toContain('Partial answer.');

    expect(abortChatRequest(ref)).toBe(true);
    expect(ref.current).toBeNull();
    await expect(reader.read()).rejects.toMatchObject({ name: 'AbortError' });
    await clientClosed;
  });

  it('aborts while the knowledge base is searched (no response yet): the fetch rejects with AbortError', async () => {
    const { abortChatRequest } = await loadStop();
    const url = await startServer((_req, res) => {
      const later = setTimeout(() => res.end(FIRST + REST), 1500);
      res.on('close', () => clearTimeout(later));
    });

    const ref = { current: new AbortController() as AbortController | null };
    const pending = fetch(url, { method: 'POST', signal: ref.current!.signal });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(abortChatRequest(ref)).toBe(true);
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('does nothing when no request is in flight', async () => {
    const { abortChatRequest } = await loadStop();
    const ref = { current: null as AbortController | null };
    expect(abortChatRequest(ref)).toBe(false);
    expect(ref.current).toBeNull();
  });
});

describe('page wiring of Stop', () => {
  const stopStart = page.indexOf('const handleStop = useCallback(');
  const handleStop = page.slice(stopStart, page.indexOf('\n  }, [', stopStart));
  const submitStart = page.indexOf('const handleSubmit = async (e: ExtendedFormEvent) => {');
  const loopStart = page.indexOf('// Start reading the stream', submitStart);
  const readLoop = page.slice(loopStart, page.indexOf('textCommits.flush();', loopStart));

  it('handleStop aborts the request before anything else can return or clear the controller', () => {
    expect(stopStart, 'handleStop not found').toBeGreaterThan(-1);
    const abortAt = handleStop.indexOf('abortChatRequest(abortControllerRef)');
    expect(abortAt, 'handleStop must abort the in-flight /api/chat request').toBeGreaterThan(-1);
    const firstReturn = handleStop.indexOf('return;');
    if (firstReturn > -1) expect(abortAt, 'the abort must run before any early return').toBeLessThan(firstReturn);
    expect(abortAt, 'the abort must run before resetStreamingState clears the controller').toBeLessThan(
      handleStop.indexOf('resetStreamingState()'),
    );
  });

  it('the chat fetch is tied to the request controller that Stop aborts', () => {
    const fetchAt = page.indexOf("await fetch('/api/chat', {", submitStart);
    const fetchCall = page.slice(fetchAt, page.indexOf('});', fetchAt));
    expect(fetchCall).toMatch(/signal: requestController\.signal/);
    expect(page.slice(submitStart, fetchAt)).toMatch(/abortControllerRef\.current = requestController;/);
  });

  it('a stopped stream is not finalized into a full answer after Stop', () => {
    expect(loopStart, 'read loop not found').toBeGreaterThan(-1);
    expect(readLoop).toMatch(/while \(!streamClosed && !requestController\.signal\.aborted\)/);
    expect(readLoop, 'pending text commits must be dropped once stopped').toMatch(/textCommits\.cancel\(\)/);
    expect(readLoop, 'a stopped read must leave through the AbortError branch, not the finalization').toMatch(
      /if \(requestController\.signal\.aborted\) \{[\s\S]*?throw /,
    );
  });
});
