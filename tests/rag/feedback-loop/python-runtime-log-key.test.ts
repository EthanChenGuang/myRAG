import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  tasks: [] as Array<() => Promise<void>>,
  writes: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/lib/rag/trace/schedule', () => ({
  scheduleAfterResponse: (task: () => Promise<void>) => {
    h.tasks.push(task);
  },
}));

vi.mock('@/lib/rag/feedback-loop/retrieval-log', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/feedback-loop/retrieval-log')>();
  return {
    ...actual,
    writeRetrievalLog: async (row: Record<string, unknown>) => {
      h.writes.push(row);
    },
  };
});

import { buildRetrievalLogRow, type BuildRetrievalLogRowInput } from '@/lib/rag/feedback-loop/retrieval-log';
import { failure } from '@/lib/rag/pipeline';
import { createTraceCollector, type TraceCollector } from '@/lib/rag/trace/collector';
import type { LangfuseConfig } from '@/lib/rag/trace/config';
import { finishTrace } from '@/lib/rag/trace/finish';
import type { LogContext, StageRunStatus } from '@/lib/rag/types';

const USER = '11111111-1111-4111-8111-111111111111';
const CHAT = '44444444-4444-4444-8444-444444444444';
const LANGFUSE_OFF: LangfuseConfig = { enabled: false, publicKey: '', secretKey: '', baseUrl: '', sampleRate: 0, reviewSampleRate: 0, captureContent: false };
const CONTEXT: LogContext = { userId: USER, chatId: CHAT, channel: 'chat', ragMode: 'strict' };
const QUERY = 'A neutral synthetic question about the sample corpus.';
const savedMode = process.env.RAG_RETRIEVAL_LOG;

function collectorWith(python?: { status: StageRunStatus; detail?: string; ms: number }): TraceCollector {
  const collector = createTraceCollector({ profile: 'chat', tenantKey: 's:default' });
  const base = collector.startedAt;
  collector.record({ name: 'embed', status: 'ok', startedAt: base, endedAt: base + 40 });
  if (python) {
    collector.record({
      name: 'python_runtime',
      status: python.status,
      startedAt: base + 40,
      endedAt: base + 40 + python.ms,
      ...(python.detail !== undefined ? { detail: python.detail } : {}),
    });
  }
  collector.record({ name: 'search', status: 'ok', startedAt: base + 300, endedAt: base + 420 });
  collector.record({ name: 'fuse', status: 'ok', startedAt: base + 420, endedAt: base + 423 });
  return collector;
}

async function loggedRow(collector: TraceCollector): Promise<Record<string, unknown>> {
  const result = failure(collector, 'ok', 'ok', null);
  finishTrace(collector, result, { config: LANGFUSE_OFF, sink: () => undefined, query: QUERY, logContext: CONTEXT });
  while (h.tasks.length > 0) await h.tasks.shift()!();
  expect(h.writes).toHaveLength(1);
  return h.writes[0]!;
}

function stageLatencyOf(row: Record<string, unknown>): Record<string, number> {
  return row.stage_latency as Record<string, number>;
}

beforeEach(() => {
  h.tasks.length = 0;
  h.writes.length = 0;
  process.env.RAG_RETRIEVAL_LOG = 'ids';
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  if (savedMode === undefined) delete process.env.RAG_RETRIEVAL_LOG;
  else process.env.RAG_RETRIEVAL_LOG = savedMode;
});

describe('retrieval log python_runtime derived key (plan 08-28, D-06)', () => {
  it('leaves the row byte for byte unchanged when no python_runtime record exists (runtime ts or unset)', async () => {
    const collector = collectorWith();
    const row = await loggedRow(collector);
    expect(JSON.stringify(stageLatencyOf(row))).toBe(JSON.stringify(collector.toStageLatency()));
    const input: BuildRetrievalLogRowInput = {
      result: failure(collector, 'ok', 'ok', null),
      tenantKey: 's:default',
      stageLatency: collector.toStageLatency(),
      latencyMs: 423,
      logContext: CONTEXT,
      mode: 'ids',
      query: QUERY,
    };
    const without = buildRetrievalLogRow(input);
    const explicitUndefined = buildRetrievalLogRow({ ...input, pythonRuntime: undefined });
    const served = buildRetrievalLogRow({ ...input, pythonRuntime: { status: 'ok', latencyMs: 9 } });
    expect(JSON.stringify(explicitUndefined)).toBe(JSON.stringify(without));
    expect(JSON.stringify(served)).toBe(JSON.stringify(without));
    expect(Object.keys(stageLatencyOf(row)).some((key) => key.startsWith('python_runtime'))).toBe(false);
  });

  it('adds nothing beside python_runtime for a served hop', async () => {
    const latency = stageLatencyOf(await loggedRow(collectorWith({ status: 'ok', ms: 12 })));
    expect(latency).toEqual({ embed: 40, python_runtime: 12, search: 120, fuse: 3 });
  });

  it.each(['timeout', 'http_500', 'http_409', 'unreachable', 'invalid_reply', 'capability_mismatch', 'aborted', 'failed', 'not_configured'])(
    'adds python_runtime_fallback_%s for a skipped hop with that reason',
    async (reason) => {
      const latency = stageLatencyOf(await loggedRow(collectorWith({ status: 'skipped', detail: reason, ms: 75 })));
      expect(latency.python_runtime).toBe(75);
      expect(latency[`python_runtime_fallback_${reason}`]).toBe(75);
      expect(Object.keys(latency).filter((key) => key.startsWith('python_runtime_'))).toEqual([`python_runtime_fallback_${reason}`]);
    },
  );

  it.each(['Free text reason', 'http_5000', 'http_abc', 'runtime_unsupported:exact_id_lookup', ''])(
    'never carries a detail outside the PythonRetrieveFailure codes (%j): the bare fallback key',
    async (detail) => {
      const latency = stageLatencyOf(await loggedRow(collectorWith({ status: 'skipped', detail, ms: 20 })));
      expect(Object.keys(latency).filter((key) => key.startsWith('python_runtime_'))).toEqual(['python_runtime_fallback']);
      expect(JSON.stringify(latency)).not.toContain('Free');
    },
  );

  it('adds python_runtime_unsupported for a disabled record, without its code', async () => {
    const latency = stageLatencyOf(
      await loggedRow(collectorWith({ status: 'disabled', detail: 'runtime_unsupported:exact_id_lookup', ms: 0 })),
    );
    expect(latency).toEqual({ embed: 40, python_runtime: 0, python_runtime_unsupported: 0, search: 120, fuse: 3 });
  });

  // Plan 06.2-60: the history-fallback floor refusal logs the same existing key, a number, and no code-specific key or text.
  it('a disabled record runtime_unsupported:refusal_floor_history_fallback adds only python_runtime_unsupported, a number', async () => {
    const row = await loggedRow(collectorWith({ status: 'disabled', detail: 'runtime_unsupported:refusal_floor_history_fallback', ms: 0 }));
    const latency = stageLatencyOf(row);
    expect(latency).toEqual({ embed: 40, python_runtime: 0, python_runtime_unsupported: 0, search: 120, fuse: 3 });
    expect(typeof latency.python_runtime_unsupported).toBe('number');
    expect(Object.keys(latency).filter((key) => key.startsWith('python_runtime_'))).toEqual(['python_runtime_unsupported']);
    const serialized = JSON.stringify(row);
    expect(serialized).not.toContain('refusal_floor_history_fallback');
    expect(serialized).not.toContain('history_fallback');
    expect(serialized).not.toContain(QUERY);
  });
});
