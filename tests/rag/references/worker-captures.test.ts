import { describe, expect, test, vi } from 'vitest';

const recorded: Array<Record<string, unknown>> = [];

vi.mock('node:worker_threads', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:worker_threads')>();
  class RecordingWorker extends actual.Worker {
    constructor(source: string | URL, options?: import('node:worker_threads').WorkerOptions) {
      recorded.push({ ...(options?.workerData as Record<string, unknown>) });
      super(source, options);
    }
  }
  return { ...actual, default: { ...actual, Worker: RecordingWorker }, Worker: RecordingWorker };
});

const { runPatternInWorker } = await import('@/lib/rag/identifiers/probe-worker');

describe('runPatternInWorker captureGroups (D-39)', () => {
  test('without the option the worker data and the spans keep exactly today\'s keys', async () => {
    recorded.length = 0;
    const result = await runPatternInWorker({ patterns: [{ id: 'p', source: '(?<lvl>[0-9]+)', flags: 'gu' }], inputs: ['ab 12 cd 3'], maxSpans: 5 });
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(result.spans).toHaveLength(2);
    for (const span of result.spans) expect(Object.keys(span).sort()).toEqual(['end', 'inputIndex', 'patternId', 'start']);
    expect(recorded).toHaveLength(1);
    expect(Object.keys(recorded[0]).sort()).toEqual(['inputs', 'maxSpans', 'patterns']);
  });

  test('with captureGroups each span carries its matched named groups, cut to 200 code units, at most 16 names', async () => {
    const result = await runPatternInWorker({
      patterns: [{ id: 'p', source: '(?<head>[a-z]+)(?<tail>-[0-9]+)?', flags: 'gu' }],
      inputs: ['velk-12 morn'],
      captureGroups: true,
    });
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(result.spans.map((s) => s.groups)).toEqual([{ head: 'velk', tail: '-12' }, { head: 'morn' }]);
    expect(recorded.at(-1)?.captureGroups).toBe(true);

    const long = 'a'.repeat(250);
    const cut = await runPatternInWorker({ patterns: [{ id: 'q', source: '(?<run>a+)', flags: 'gu' }], inputs: [long], captureGroups: true });
    expect(cut.kind === 'ok' && cut.spans[0].groups?.run.length).toBe(200);

    const surrogate = 'a'.repeat(199) + '\u{1F600}';
    const pair = await runPatternInWorker({ patterns: [{ id: 's', source: '(?<run>.+)', flags: 'gu' }], inputs: [surrogate], captureGroups: true });
    expect(pair.kind === 'ok' && pair.spans[0].groups?.run).toBe('a'.repeat(199));

    const names = Array.from({ length: 20 }, (_, i) => `(?<g${i}>x)`).join('');
    const many = await runPatternInWorker({ patterns: [{ id: 'm', source: names, flags: 'gu' }], inputs: ['x'.repeat(20)], captureGroups: true });
    expect(many.kind === 'ok' && Object.keys(many.spans[0].groups ?? {})).toHaveLength(16);
  });
});
