import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { IngestionJob } from '@/lib/rag-eval/contracts.generated';
import { mintScope } from '@/lib/rag/tenant/scope';
import { handleAdvance } from '@/lib/rag/ingest/callbacks/advance';

const JOB_ID = '00000000-0000-4000-8000-000000000001';
const DOC_ID = '11111111-1111-4111-8111-111111111111';
const WORKER = 'worker-test-1';
const CACHE_ID = '22222222-2222-4222-8222-222222222222';
const scope = mintScope('single', null, null);

const state = vi.hoisted(() => ({
  job: null as unknown as Record<string, unknown>,
  documentStatus: 'ready' as string | null,
  advanced: [] as Array<{ status: string; stage: string; fields?: Record<string, unknown> }>,
  failed: [] as string[],
  markedProvisional: 0,
  stagesRun: 0,
}));

vi.mock('@/lib/rag/ingest/ledger', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/ingest/ledger')>();
  return {
    ...actual,
    getJobInternal: vi.fn(async () => state.job),
    advanceJob: vi.fn(async (args: { status: string; stage: string; fields?: Record<string, unknown> }) => {
      state.advanced.push({ status: args.status, stage: args.stage, ...(args.fields ? { fields: args.fields } : {}) });
      return { ...state.job, status: args.status };
    }),
    failJob: vi.fn(async (_id: string, _worker: string, errorClass: string) => {
      state.failed.push(errorClass);
      return { ...state.job, status: 'failed', error_class: errorClass };
    }),
    markProvisional: vi.fn(async () => {
      state.markedProvisional += 1;
      return state.job;
    }),
  };
});

vi.mock('@/lib/rag/tenant/ingestion-job', () => ({ scopeFromIngestionJob: vi.fn(async () => scope) }));

vi.mock('@/lib/rag/ingest/queued-context', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/ingest/queued-context')>();
  return {
    ...actual,
    buildQueuedContext: vi.fn(async () =>
      state.documentStatus === 'processing' ? { ok: false as const, reason: 'lineage_missing' as const } : { ok: false as const, reason: 'document_not_processing' as const },
    ),
  };
});

vi.mock('@/lib/rag/ingest/writer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/ingest/writer')>();
  return {
    ...actual,
    createIngestWriter: vi.fn(() => ({
      getDocument: vi.fn(async () => (state.documentStatus === null ? null : { id: DOC_ID, version: 1, status: state.documentStatus })),
    })),
  };
});

vi.mock('@/lib/rag/ingest/queue-trace', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/ingest/queue-trace')>();
  return { ...actual, finishQueueIngestTrace: vi.fn() };
});

vi.mock('@/lib/rag/ingest/runner', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/ingest/runner')>();
  return {
    ...actual,
    runIngestStages: vi.fn(async () => {
      state.stagesRun += 1;
      return { status: 'processing' };
    }),
  };
});

vi.mock('@/lib/rag/ingest/deps', () => ({
  getIngestDeps: () => ({ db: () => ({}), now: () => Date.now(), ingestEnv: () => ({}) }),
}));

function jobAt(cursor: string | null, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: JOB_ID,
    kind: 'ingest',
    status: 'embedding',
    stage: cursor ?? 'chunking',
    stage_state: { cursor },
    document_id: DOC_ID,
    batch_id: null,
    locked_by: WORKER,
    lease_until: new Date(Date.now() + 60_000).toISOString(),
    needs_review_reason: null,
    provisional_published_at: null,
    error_class: null,
    page_ranges: [],
    settings: { embed_mode: 'sync', hold_publish: false, progressive: false },
    ...extra,
  };
}

const advance = (cursor: string | null, provisional = false) =>
  handleAdvance(
    JOB_ID,
    { worker_id: WORKER, attempt_no: 2, phase: 'post_parse', parse_cache_id: CACHE_ID, deadline_ms: 40_000, cursor, ...(provisional ? { provisional } : {}) },
    { signal: new AbortController().signal },
  );

beforeEach(() => {
  state.advanced = [];
  state.failed = [];
  state.markedProvisional = 0;
  state.stagesRun = 0;
  state.documentStatus = 'ready';
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('advance: a retried slice whose publish committed after the caller gave up', () => {
  test('closes the job ready from its version instead of refusing it 409 document_not_processing (B117 shape)', async () => {
    state.job = jobAt('write');
    const response = await advance('write');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ done: true, status: 'ready', stage: 'ready' });
    expect(state.advanced).toEqual([{ status: 'ready', stage: 'ready' }]);
    expect(state.failed).toEqual([]);
    expect(state.stagesRun).toBe(0);
  });

  test('keeps the job needs_review reason when the version is ready', async () => {
    state.job = jobAt('embed', { needs_review_reason: 'budget_exhausted' });
    const response = await advance('embed');
    expect(response.body).toMatchObject({ done: true, status: 'needs_review' });
    expect(state.advanced).toEqual([{ status: 'needs_review', stage: 'needs_review', fields: { needs_review_reason: 'budget_exhausted' } }]);
  });

  test.each(['quarantined', 'pending_review'] as const)('closes the job from a %s version', async (status) => {
    state.job = jobAt('write');
    state.documentStatus = status;
    const response = await advance('write');
    expect(response.body).toMatchObject({ done: true, status });
  });

  test('a provisional run whose version is ready completes as provisional', async () => {
    state.job = jobAt('write', { settings: { embed_mode: 'sync', hold_publish: false, progressive: true } });
    const response = await advance('write', true);
    expect(response.body).toMatchObject({ done: true, stage: 'provisional' });
    expect(state.markedProvisional).toBe(1);
  });

  test.each(['failed', 'deleted'] as const)('a %s version keeps the 409 refusal and the job is not closed', async (status) => {
    state.job = jobAt('write');
    state.documentStatus = status;
    const response = await advance('write');
    expect(response).toMatchObject({ status: 409, body: { error: 'document_not_processing' } });
    expect(state.advanced).toEqual([]);
  });

  test('a batch-held version still processing is not settled outside the publish cursor', async () => {
    state.job = jobAt('write', { batch_id: '33333333-3333-4333-8333-333333333333', settings: { embed_mode: 'sync', hold_publish: true, progressive: false } });
    state.documentStatus = 'processing';
    const response = await advance('write');
    expect(response.status).toBe(404);
    expect(state.advanced).toEqual([]);
  });

  test('the publish cursor path is unchanged: a ready version closes the job', async () => {
    state.job = jobAt('publish');
    const response = await advance('publish');
    expect(response.body).toMatchObject({ done: true, status: 'ready' });
    expect(state.advanced).toEqual([{ status: 'ready', stage: 'ready' }]);
  });
});
