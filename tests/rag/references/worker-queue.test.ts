import { afterEach, describe, expect, test, vi } from 'vitest';

vi.mock('@/lib/rag/identifiers/probe-worker', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/identifiers/probe-worker')>();
  return { ...actual, runPatternInWorker: vi.fn(actual.runPatternInWorker) };
});

const worker = await import('@/lib/rag/identifiers/probe-worker');
const { runPatternInWorker, setPatternWorkerFactoryForTests, patternWorkerQueueState } = worker;
const { matchReferences, matchUnitPatterns } = await import('@/lib/rag/references/match');
const { referenceKeysParams } = await import('@/lib/rag/references/params');

type Listener = (...args: never[]) => void;

class HeldWorker {
  readonly listeners = new Map<string, Listener>();
  constructor(readonly options: { workerData?: unknown }) {}
  once(event: string, listener: Listener): this {
    this.listeners.set(event, listener);
    return this;
  }
  terminate(): Promise<number> {
    return Promise.resolve(0);
  }
  finish(): void {
    (this.listeners.get('message') as ((value: unknown) => void) | undefined)?.({ kind: 'ok', elapsedMs: 0, spans: [], counts: {}, alphanumeric: {} });
  }
}

const started: HeldWorker[] = [];
const factory = vi.fn((_source: string, options: { workerData?: unknown }) => {
  const held = new HeldWorker(options);
  started.push(held);
  return held;
});

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
const REQUEST = { patterns: [{ id: 'p', source: 'x', flags: 'gu' }], inputs: ['x'] };

afterEach(() => {
  setPatternWorkerFactoryForTests(null);
  factory.mockClear();
  started.length = 0;
  vi.mocked(runPatternInWorker).mockClear();
});

describe('worker lanes and the abortable queue (D-39)', () => {
  test('the query lane is not starved by a full default lane, and each lane queues on its own', async () => {
    setPatternWorkerFactoryForTests(factory);
    const held = Array.from({ length: 4 }, () => runPatternInWorker(REQUEST));
    await flush();
    const fifth = runPatternInWorker(REQUEST);
    await flush();
    expect(patternWorkerQueueState()).toEqual({ default: { active: 4, waiting: 1 }, query: { active: 0, waiting: 0 } });
    const queryA = runPatternInWorker(REQUEST, { lane: 'query' });
    const queryB = runPatternInWorker(REQUEST, { lane: 'query' });
    await flush();
    expect(factory).toHaveBeenCalledTimes(6);
    const queryC = runPatternInWorker(REQUEST, { lane: 'query' });
    await flush();
    expect(patternWorkerQueueState()).toEqual({ default: { active: 4, waiting: 1 }, query: { active: 2, waiting: 1 } });

    started[0].finish();
    await flush();
    expect(patternWorkerQueueState().default).toEqual({ active: 4, waiting: 0 });
    for (const w of [...started]) w.finish();
    await flush();
    for (const w of [...started]) w.finish();
    await Promise.all([...held, fifth, queryA, queryB, queryC]);
    expect(patternWorkerQueueState()).toEqual({ default: { active: 0, waiting: 0 }, query: { active: 0, waiting: 0 } });
    expect(factory).toHaveBeenCalledTimes(8);
  });

  test.each(['default', 'query'] as const)('a waiter whose signal aborts leaves the %s queue and starts no worker', async (lane) => {
    setPatternWorkerFactoryForTests(factory);
    const size = lane === 'query' ? 2 : 4;
    const held = Array.from({ length: size }, () => runPatternInWorker(REQUEST, { lane }));
    await flush();
    const controller = new AbortController();
    const waiter = runPatternInWorker(REQUEST, { lane, signal: controller.signal });
    await flush();
    expect(patternWorkerQueueState()[lane].waiting).toBe(1);
    controller.abort();
    expect(await waiter).toEqual({ kind: 'error', error: 'aborted' });
    expect(patternWorkerQueueState()[lane].waiting).toBe(0);
    expect(factory).toHaveBeenCalledTimes(size);
    for (const w of started) w.finish();
    await Promise.all(held);
    expect(patternWorkerQueueState()[lane]).toEqual({ active: 0, waiting: 0 });
    expect(factory).toHaveBeenCalledTimes(size);
  });

  test('an already aborted signal returns before it queues', async () => {
    setPatternWorkerFactoryForTests(factory);
    const controller = new AbortController();
    controller.abort();
    expect(await runPatternInWorker(REQUEST, { signal: controller.signal })).toEqual({ kind: 'error', error: 'aborted' });
    expect(factory).not.toHaveBeenCalled();
  });
});

const RULES = {
  key_template: '{doc}/{part}',
  document_key_attribute: 'doc_code',
  reference_patterns: [
    { name: 'cite', pattern: '(?<doc>Zorvex [A-Z]+) part (?<part>[0-9][0-9.]*)' },
    { name: 'bare', pattern: 'velk (?<part>[0-9][0-9.]*)' },
  ],
  unit_patterns: [{ name: 'head', pattern: '^Part (?<part>[0-9]+)' }],
};

describe('matchUnitPatterns', () => {
  test('matches anchored unit patterns per element, with markers normalized', async () => {
    const result = await matchUnitPatterns(RULES, ['Part 3 Scope', 'Overview', 'Part 4']);
    expect(result).toEqual({
      kind: 'ok',
      units: [
        { inputIndex: 0, level: 'part', marker: '3' },
        { inputIndex: 2, level: 'part', marker: '4' },
      ],
      skipped: [],
    });
    const call = vi.mocked(runPatternInWorker).mock.calls[0];
    expect(call[0]).toMatchObject({ maxSpans: 1, captureGroups: true });
  });

  test('a marker that normalizes to nothing gives a null marker; long elements match within 200 code units', async () => {
    const rules = { ...RULES, unit_patterns: [{ name: 'head', pattern: '^Part (?<part>[-_]+)' }] };
    const result = await matchUnitPatterns(rules, ['Part --']);
    expect(result).toEqual({ kind: 'ok', units: [{ inputIndex: 0, level: 'part', marker: null }], skipped: [] });

    const late = await matchUnitPatterns({ ...RULES, unit_patterns: [{ name: 'tail', pattern: '^x+(?<part>[0-9]+)' }] }, [`${'x'.repeat(199)}7`, `${'x'.repeat(200)}7`]);
    expect(late).toEqual({ kind: 'ok', units: [{ inputIndex: 0, level: 'part', marker: '7' }], skipped: [] });
  });

  test('the first unit pattern in list order decides', async () => {
    const rules = {
      ...RULES,
      key_template: '{doc}/{part}/{item}',
      unit_patterns: [
        { name: 'a', pattern: '^Part (?<part>[0-9]+)' },
        { name: 'b', pattern: '^Part (?<item>[0-9]+)' },
      ],
    };
    const result = await matchUnitPatterns(rules, ['Part 5']);
    expect(result).toEqual({ kind: 'ok', units: [{ inputIndex: 0, level: 'part', marker: '5' }], skipped: [] });
  });
});

describe('static re-check, caps, lanes and deadlines', () => {
  test('a planted pattern that fails the static rules is skipped and the others run', async () => {
    const planted = { ...RULES, reference_patterns: [{ name: 'bad', pattern: '(?<part>[0-9]+)\\1' }, RULES.reference_patterns[1]] };
    const result = await matchReferences(planted, ['velk 9']);
    expect(result).toMatchObject({ kind: 'ok', skipped: ['ref:0'], references: [{ patternId: 'ref:1', docName: null, unitPath: ['part=9'] }] });
    const units = await matchUnitPatterns({ ...RULES, unit_patterns: [{ name: 'free', pattern: 'Part (?<part>[0-9]+)' }] }, ['Part 1']);
    expect(units).toEqual({ kind: 'ok', units: [], skipped: ['unit:0'] });
    const none = await matchReferences({ ...RULES, reference_patterns: [{ name: 'bad', pattern: '(?<part>[0-9]+)\\1' }] }, ['velk 9']);
    expect(none).toEqual({ kind: 'ok', references: [], skipped: ['ref:0'], dropped: 0 });
    expect(runPatternInWorker).toHaveBeenCalledTimes(1);
  });

  test('identical references of one input are kept once', async () => {
    const result = await matchReferences(RULES, ['velk 2 and velk 2. then velk 3']);
    expect(result.kind === 'ok' && result.references.map((r) => r.unitPath)).toEqual([['part=2'], ['part=3']]);
  });

  test('input caps refuse without a worker call', async () => {
    expect(await matchReferences(RULES, Array.from({ length: 1001 }, () => 'x'))).toEqual({ kind: 'error', error: 'too_many_inputs' });
    expect(await matchUnitPatterns(RULES, Array.from({ length: 20_001 }, () => 'x'))).toEqual({ kind: 'error', error: 'too_many_elements' });
    expect(runPatternInWorker).not.toHaveBeenCalled();
  });

  test('inputs are cut per lane and the lane picks its deadline', async () => {
    const params = referenceKeysParams();
    const big = 'q'.repeat(params.maxChunkTextChars + 10);
    await matchReferences(RULES, [big], { lane: 'query' });
    await matchReferences(RULES, [big]);
    await matchReferences(RULES, ['velk 1'], { lane: 'query', deadlineMs: 50 });
    await matchReferences(RULES, ['velk 1'], { deadlineMs: 99_999 });
    const calls = vi.mocked(runPatternInWorker).mock.calls;
    expect(calls[0][0].inputs[0]).toHaveLength(params.maxQuestionChars);
    expect(calls[0][1]).toMatchObject({ lane: 'query', deadlineMs: params.resolveDeadlineMs });
    expect(calls[1][0].inputs[0]).toHaveLength(params.maxChunkTextChars);
    expect(calls[1][1]).toMatchObject({ lane: 'default', deadlineMs: params.buildDeadlineMs });
    expect(calls[2][1]?.deadlineMs).toBe(100);
    expect(calls[3][1]?.deadlineMs).toBe(30_000);
  });

  test('a timeout is a value', async () => {
    vi.mocked(runPatternInWorker).mockResolvedValueOnce({ kind: 'timeout' });
    expect(await matchReferences(RULES, ['velk 1'], { lane: 'query' })).toEqual({ kind: 'timeout' });
    vi.mocked(runPatternInWorker).mockResolvedValueOnce({ kind: 'timeout' });
    expect(await matchUnitPatterns(RULES, ['Part 1'])).toEqual({ kind: 'timeout' });
  });
});
