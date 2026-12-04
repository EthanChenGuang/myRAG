import { describe, expect, it } from 'vitest';
import { withFirstTokenTiming, type FirstTokenTiming } from '@/lib/chat/first-token-timer';
import { chatTextDebugEnabled } from '@/lib/chat/debug-log';

function source<T>(chunks: T[]): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

async function drain<T>(stream: ReadableStream<T>): Promise<T[]> {
  const out: T[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out;
    out.push(value);
  }
}

describe('withFirstTokenTiming', () => {
  it('reports the first text delta once, numbers only, and passes every chunk through unchanged', async () => {
    const chunks = [
      { type: 'start' },
      { type: 'text-start', id: 't' },
      { type: 'text-delta', id: 't', delta: 'a' },
      { type: 'text-delta', id: 't', delta: 'b' },
      { type: 'finish' },
    ];
    const clock = [3600];
    const timings: FirstTokenTiming[] = [];
    const out = await drain(
      withFirstTokenTiming(source(chunks), {
        requestStartedAt: 1000,
        modelStartedAt: 3100,
        retrievalMs: 2075,
        now: () => clock[0],
        onFirstToken: (timing) => timings.push(timing),
      }),
    );
    expect(out).toEqual(chunks);
    expect(timings).toEqual([{ requestToFirstTokenMs: 2600, modelToFirstTokenMs: 500, retrievalMs: 2075, preModelMs: 2100 }]);
  });

  it('never reports when no text arrives and survives a throwing callback', async () => {
    let calls = 0;
    const out = await drain(
      withFirstTokenTiming(source([{ type: 'start' }, { type: 'finish' }]), {
        requestStartedAt: 0,
        modelStartedAt: 0,
        retrievalMs: 0,
        onFirstToken: () => {
          calls += 1;
        },
      }),
    );
    expect(out).toHaveLength(2);
    expect(calls).toBe(0);
    const thrown = await drain(
      withFirstTokenTiming(source([{ type: 'reasoning-delta' }, { type: 'text-delta' }]), {
        requestStartedAt: 0,
        modelStartedAt: 0,
        retrievalMs: 0,
        onFirstToken: () => {
          throw new Error('x');
        },
      }),
    );
    expect(thrown).toHaveLength(2);
  });
});

describe('chatTextDebugEnabled', () => {
  it('is on only in development', () => {
    expect(chatTextDebugEnabled('development')).toBe(true);
    expect(chatTextDebugEnabled('production')).toBe(false);
    expect(chatTextDebugEnabled('test')).toBe(false);
    expect(chatTextDebugEnabled(undefined)).toBe(false);
  });
});
