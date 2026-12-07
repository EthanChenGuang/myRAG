import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IngestInput } from '@/lib/rag/ingest';

/**
 * CAP-04 (Phase 9): validity supplied by an import. With RAG_IMPORT_VALIDITY effective the pipeline writes the dates with origin import
 * and the label on the begun version before any chunk, and skips the date extraction when a date is given. Labels and dates are neutral
 * invented values; MARKER is a label that must never reach a log line.
 */

const extraction = vi.hoisted(() => ({ calls: 0 }));

vi.mock('@/lib/rag/ingest/extractors/effective-dates', () => ({
  extractEffectiveDates: async () => {
    extraction.calls += 1;
    return { result: null, warnings: [] };
  },
}));

const MARKER = 'release q7z';
const DOCUMENT = '11111111-1111-4111-8111-111111111111';
const MARKDOWN = ['# Neutral handbook', '', 'The first neutral paragraph describes a placeholder process.', '', 'The second neutral paragraph closes it.', ''].join('\n');
const ON = { RAG_INGEST_PIPELINE: 'unified', RAG_IMPORT_VALIDITY: 'true' };
const UNIFIED = { RAG_INGEST_PIPELINE: 'unified' };

type Row = Record<string, unknown>;
type Call = { fn: string; args: Row };

let lines: string[] = [];

beforeEach(() => {
  lines = [];
  extraction.calls = 0;
  const capture = (...args: unknown[]) => void lines.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, level).mockImplementation(capture);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

const order = (calls: Call[]) => calls.map((call) => call.fn);
const datesCalls = (calls: Call[]) => calls.filter((call) => call.fn === 'rag_set_document_effective_dates');
const labelCalls = (calls: Call[]) => calls.filter((call) => call.fn === 'rag_set_document_version_label');

const DEFAULT_ANSWERS = {
  rag_set_document_effective_dates: (args: Row) => [{ document_id: args.p_document_id, outcome: 'set', chunks_updated: 0 }],
  rag_set_document_version_label: () => true as unknown as Row[],
};

async function runIngest(
  env: Record<string, string>,
  extra: Partial<IngestInput> & { importValidity?: unknown },
  options: {
    enqueue?: 'stages';
    failures?: Record<string, { code: string; message: string }>;
    answers?: Record<string, (args: Row) => Row[]>;
    mode?: 'single' | 'org';
  } = {},
) {
  vi.resetModules();
  const fakes = await import('../../helpers/ingest-fakes');
  const { mintScope } = await import('@/lib/rag/tenant/scope');
  const { db, calls } = fakes.fakeIngestDb({
    ...(options.failures ? { failures: options.failures } : {}),
    answers: { ...DEFAULT_ANSWERS, ...(options.answers ?? {}) },
  });
  fakes.installIngestDeps({ db, env });
  const scope =
    options.mode === 'org'
      ? mintScope('org', '00000000-0000-4000-8000-0000000011a1', '00000000-0000-4000-8000-0000000011c1')
      : mintScope('single', null, null);
  const input = {
    scope,
    source: 'config_upload' as const,
    sourceKey: 'root/neutral.md',
    text: MARKDOWN,
    filename: 'neutral.md',
    mimeType: 'text/markdown',
    signal: new AbortController().signal,
    ...extra,
  } as IngestInput;
  try {
    if (options.enqueue === 'stages') {
      const { enqueueStageContext, runEnqueueStages, queuedInputRecordOf } = await import('@/lib/rag/ingest/enqueue');
      const ctx = enqueueStageContext(input, (await import('@/lib/rag/ingest/deps')).getIngestDeps(), db);
      const result = await runEnqueueStages(ctx);
      return { calls, result, record: queuedInputRecordOf(input, ctx) };
    }
    const { ingest } = await import('@/lib/rag/ingest');
    return { calls, result: await ingest(input), record: null };
  } finally {
    fakes.uninstallIngestDeps();
  }
}

function traceFactsOf(calls: Call[]): Row | undefined {
  const states = calls.filter((call) => call.fn === 'rag_save_ingest_state').map((call) => call.args.p_state as Row | undefined);
  return states.reverse().find((state) => state?.traceFacts !== undefined)?.traceFacts as Row | undefined;
}

describe('validateImportValidity', () => {
  it('accepts absent, single and full values and refuses malformed ones with a fixed word', async () => {
    const { validateImportValidity } = await import('@/lib/rag/ingest/versions/import-validity');
    expect(validateImportValidity({})).toEqual({ ok: true, validity: null });
    expect(validateImportValidity({ effectiveFrom: null, effectiveTo: undefined, versionLabel: null })).toEqual({ ok: true, validity: null });
    expect(validateImportValidity({ effectiveFrom: '2024-01-01' })).toEqual({ ok: true, validity: { effectiveFrom: '2024-01-01' } });
    expect(validateImportValidity({ effectiveTo: '2024-12-31' })).toEqual({ ok: true, validity: { effectiveTo: '2024-12-31' } });
    expect(validateImportValidity({ versionLabel: '  release b ' })).toEqual({ ok: true, validity: { versionLabel: 'release b' } });
    expect(validateImportValidity({ effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: 'release b' })).toEqual({
      ok: true,
      validity: { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: 'release b' },
    });
    for (const bad of ['2024-02-30', '24-01-01', 20240101]) {
      expect(validateImportValidity({ effectiveFrom: bad })).toEqual({ ok: false, reason: 'validity_date_invalid' });
      expect(validateImportValidity({ effectiveTo: bad })).toEqual({ ok: false, reason: 'validity_date_invalid' });
    }
    expect(validateImportValidity({ effectiveFrom: '2024-06-01', effectiveTo: '2024-05-31' })).toEqual({ ok: false, reason: 'validity_window_invalid' });
    expect(validateImportValidity({ versionLabel: 'x'.repeat(41) })).toEqual({ ok: false, reason: 'validity_label_invalid' });
    expect(validateImportValidity({ versionLabel: 'release\u0007b' })).toEqual({ ok: false, reason: 'validity_label_invalid' });
    expect(validateImportValidity({ versionLabel: 7 })).toEqual({ ok: false, reason: 'validity_label_invalid' });
    expect(validateImportValidity({ versionLabel: '    ' })).toEqual({ ok: true, validity: null });
  });
});

describe('the ingest pipeline writes import validity before any chunk', () => {
  it('inline, switch on, both dates and a label: origin import after begin, label next, no extraction call, trace fact import', async () => {
    const validity = { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: ' release b ' };
    const { calls, result } = await runIngest(ON, { importValidity: validity });
    expect(result.status).toBe('ready');
    expect(datesCalls(calls).map((call) => call.args)).toEqual([
      { p_document_id: DOCUMENT, p_tenant_key: 's:default', p_from: '2024-01-01', p_to: '2024-12-31', p_origin: 'import', p_confidence: null, p_actor: null },
    ]);
    expect(labelCalls(calls).map((call) => call.args)).toEqual([{ p_tenant_key: 's:default', p_document_id: DOCUMENT, p_label: 'release b' }]);
    const fns = order(calls);
    expect(fns.indexOf('rag_begin_document_version')).toBeLessThan(fns.indexOf('rag_set_document_effective_dates'));
    expect(fns.indexOf('rag_set_document_effective_dates')).toBeLessThan(fns.indexOf('rag_set_document_version_label'));
    expect(fns.indexOf('rag_set_document_version_label')).toBeLessThan(fns.indexOf('rag_write_chunks'));
    expect(extraction.calls).toBe(0);
    expect(traceFactsOf(calls)?.validity).toBe('import');
  });

  it('an organization run sends the organization tenant key', async () => {
    const { calls } = await runIngest(ON, { importValidity: { effectiveFrom: '2024-01-01' } }, { mode: 'org' });
    expect(datesCalls(calls).map((call) => call.args.p_tenant_key)).toEqual(['o:00000000-0000-4000-8000-0000000011c1']);
    expect(datesCalls(calls)[0]?.args.p_to).toBeNull();
  });

  it('inline, switch on, label only: the label is stored, no dates call, and the extraction runs as today', async () => {
    const { calls, result } = await runIngest(ON, { importValidity: { versionLabel: 'release c' } });
    expect(result.status).toBe('ready');
    expect(datesCalls(calls)).toHaveLength(0);
    expect(labelCalls(calls)).toHaveLength(1);
    expect(extraction.calls).toBe(1);
    expect(traceFactsOf(calls)?.validity).toBeUndefined();
  });

  it('inline, switch on, no validity: the RPC call list equals that of the same run with the switch off', async () => {
    const on = await runIngest(ON, {});
    const off = await runIngest(UNIFIED, {});
    expect(order(on.calls)).toEqual(order(off.calls));
    expect(extraction.calls).toBe(2);
  });

  it('a setter outcome other than set or kept_admin fails at file_hash_dedup with validity_write_failed before any chunk', async () => {
    const odd = await runIngest(ON, { importValidity: { effectiveFrom: '2024-01-01', versionLabel: MARKER } }, {
      answers: { rag_set_document_effective_dates: () => [{ outcome: 'kept_import' }] },
    });
    expect(odd.result.status).toBe('failed');
    expect((odd.result as { reason?: string }).reason).toBe('validity_write_failed');
    expect(order(odd.calls)).not.toContain('rag_write_chunks');
    const broken = await runIngest(ON, { importValidity: { effectiveFrom: '2024-01-01', versionLabel: MARKER } }, {
      failures: { rag_set_document_effective_dates: { code: 'XX000', message: `connection reset ${MARKER}` } },
    });
    expect((broken.result as { reason?: string }).reason).toBe('validity_write_failed');
    expect(order(broken.calls)).not.toContain('rag_write_chunks');
    expect(JSON.stringify(broken.result)).not.toContain(MARKER);
    const label = await runIngest(ON, { importValidity: { versionLabel: MARKER } }, { answers: { rag_set_document_version_label: () => false as unknown as Row[] } });
    expect((label.result as { reason?: string }).reason).toBe('validity_write_failed');
    expect(lines.join('\n')).not.toContain(MARKER);
  });

  it('a kept_admin outcome is accepted', async () => {
    const { result } = await runIngest(ON, { importValidity: { effectiveFrom: '2024-01-01' } }, {
      answers: { rag_set_document_effective_dates: () => [{ outcome: 'kept_admin' }] },
    });
    expect(result.status).toBe('ready');
  });

  it('no log line carries the label or a date of the input', async () => {
    const { result } = await runIngest(ON, { importValidity: { effectiveFrom: '2019-03-07', effectiveTo: '2019-04-08', versionLabel: MARKER } });
    expect(result.status).toBe('ready');
    const text = lines.join('\n');
    expect(text).toContain('[Ingest] import validity applied');
    expect(text).not.toContain(MARKER);
    expect(text).not.toContain('2019-03-07');
    expect(text).not.toContain('2019-04-08');
  });
});
