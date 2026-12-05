import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { mintScope } from '@/lib/rag/tenant/scope';
import { handleParseExternal } from '@/lib/rag/ingest/callbacks/parse-external';

const JOB_ID = '00000000-0000-4000-8000-000000000001';
const DOC_ID = '11111111-1111-4111-8111-111111111111';
const WORKER = 'worker-test-1';
const scope = mintScope('single', null, null);

const state = vi.hoisted(() => ({
  job: null as unknown as Record<string, unknown>,
  documentStatus: 'ready' as string | null,
  advanced: [] as Array<{ status: string; stage: string; fields?: Record<string, unknown> }>,
  parsed: 0,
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

vi.mock('@/lib/rag/ingest/stages/parse', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/ingest/stages/parse')>();
  return {
    ...actual,
    parseToResult: vi.fn(async () => {
      state.parsed += 1;
      throw new Error('parse must not run for a settled version');
    }),
  };
});

vi.mock('@/lib/rag/ingest/queue-trace', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/ingest/queue-trace')>();
  return { ...actual, finishQueueIngestTrace: vi.fn() };
});

vi.mock('@/lib/rag/ingest/deps', () => ({
  getIngestDeps: () => ({ db: () => ({}), now: () => Date.now(), ingestEnv: () => ({}) }),
}));

/** A job that rag_retry_ingestion_job queued again after its slice had published (cursor write, no saved parse cache). */
function retriedJob(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: JOB_ID,
    kind: 'ingest',
    status: 'parsing',
    stage: 'write',
    stage_state: { cursor: 'write', lastCompleted: 'write' },
    document_id: DOC_ID,
    batch_id: null,
    locked_by: WORKER,
    lease_until: new Date(Date.now() + 60_000).toISOString(),
    needs_review_reason: null,
    provisional_published_at: null,
    error_class: null,
    page_ranges: [],
    settings: { embed_mode: 'sync', hold_publish: false, progressive: false, cloud_allowed: false },
    ...extra,
  };
}

const parse = () =>
  handleParseExternal(
    JOB_ID,
    { worker_id: WORKER, attempt_no: 1, mode: 'chain', options_hash: 'opts', continuation: null, subpdf_ref: null, pages: null } as never,
    { signal: new AbortController().signal },
  );

beforeEach(() => {
  state.advanced = [];
  state.parsed = 0;
  state.documentStatus = 'ready';
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('parse-external: a re-run job whose version a previous slice already published', () => {
  test('closes the job ready from its version instead of leaving it to a 409 document_not_processing dead letter', async () => {
    state.job = retriedJob();
    const response = await parse();
    expect(state.advanced).toEqual([{ status: 'ready', stage: 'ready' }]);
    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: 'job_settled' });
    expect(state.parsed).toBe(0);
  });

  test('keeps the job needs_review reason', async () => {
    state.job = retriedJob({ needs_review_reason: 'budget_exhausted' });
    await parse();
    expect(state.advanced).toEqual([{ status: 'needs_review', stage: 'needs_review', fields: { needs_review_reason: 'budget_exhausted' } }]);
  });

  test('closes a quarantined or pending_review version with that status', async () => {
    for (const status of ['quarantined', 'pending_review'] as const) {
      state.advanced = [];
      state.documentStatus = status;
      state.job = retriedJob();
      await parse();
      expect(state.advanced).toEqual([{ status, stage: status }]);
    }
  });

  test('a failed, deleted or missing version keeps the 409 document_not_processing and closes nothing', async () => {
    for (const status of ['failed', 'deleted', null] as const) {
      state.advanced = [];
      state.documentStatus = status;
      state.job = retriedJob();
      const response = await parse();
      expect(response.status).toBe(409);
      expect(response.body).toEqual({ error: 'document_not_processing' });
      expect(state.advanced).toEqual([]);
    }
  });
});
