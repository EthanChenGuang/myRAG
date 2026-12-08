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

describe('queued, backfill and resumed runs keep the values', () => {
  it('queuedInputRecordOf writes importValidity only when the input has it', async () => {
    const validity = { effectiveFrom: '2024-01-01', versionLabel: 'release b' };
    const { record, calls } = await runIngest(ON, { importValidity: validity }, { enqueue: 'stages' });
    expect(record?.importValidity).toEqual(validity);
    expect(datesCalls(calls)).toHaveLength(1);
    expect(order(calls)).not.toContain('rag_write_chunks');
    const plain = await runIngest(ON, {}, { enqueue: 'stages' });
    expect(plain.record).not.toHaveProperty('importValidity');
  });

  it('the queued-input record round-trips the values, an old record still decodes, malformed values do not decode', async () => {
    const { decodeQueuedInput, encodeQueuedInput } = await import('@/lib/rag/ingest/queued-context');
    const base = { v: 1 as const, source: 'config_upload' as const, sourceKey: 'k', filename: 'f.md', mimeType: 'text/markdown', kind: 'text' as const, state: {} };
    expect(decodeQueuedInput(encodeQueuedInput(base))).not.toHaveProperty('importValidity');
    const full = { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: 'release b' };
    expect(decodeQueuedInput(encodeQueuedInput({ ...base, importValidity: full }))?.importValidity).toEqual(full);
    expect(decodeQueuedInput(encodeQueuedInput({ ...base, importValidity: { effectiveFrom: '2024/01/01' } }))).toBeNull();
    expect(decodeQueuedInput(encodeQueuedInput({ ...base, importValidity: { versionLabel: 'x'.repeat(41) } }))).toBeNull();
    expect(decodeQueuedInput(encodeQueuedInput({ ...base, importValidity: { other: '2024-01-01' } } as never))).toBeNull();
    const source = await import('node:fs').then((fs) => fs.readFileSync('src/lib/rag/ingest/queued-context.ts', 'utf8'));
    expect(source).toMatch(/record\.importValidity !== undefined \? \{ importValidity: record\.importValidity \}/);
  });

  it('importValidityFromSnapshot and importValidityToSnapshot map the job snapshot field both ways', async () => {
    const { importValidityFromSnapshot, importValidityToSnapshot } = await import('@/lib/rag/ingest/versions/import-validity');
    expect(importValidityFromSnapshot({ effective_from: '2024-01-01', effective_to: '2024-12-31', version_label: 'release b' })).toEqual({
      effectiveFrom: '2024-01-01',
      effectiveTo: '2024-12-31',
      versionLabel: 'release b',
    });
    expect(importValidityFromSnapshot({ version_label: 'release b' })).toEqual({ versionLabel: 'release b' });
    expect(importValidityFromSnapshot(null)).toBeUndefined();
    expect(importValidityFromSnapshot(undefined)).toBeUndefined();
    expect(importValidityFromSnapshot({})).toBeUndefined();
    expect(importValidityToSnapshot(undefined)).toBeNull();
    expect(importValidityToSnapshot({ effectiveTo: '2024-12-31' })).toEqual({ effective_to: '2024-12-31' });
    const round = { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: 'release b' };
    expect(importValidityFromSnapshot(importValidityToSnapshot(round))).toEqual(round);
  });

  it('a tampered carried value is refused at begin with its refusal word and nothing is written', async () => {
    const { calls, result } = await runIngest(ON, { importValidity: { effectiveFrom: '2024-02-30' } });
    expect(result.status).toBe('failed');
    expect((result as { reason?: string }).reason).toBe('validity_date_invalid');
    expect(datesCalls(calls)).toHaveLength(0);
    expect(order(calls)).not.toContain('rag_write_chunks');
    const window = await runIngest(ON, { importValidity: { effectiveFrom: '2024-06-01', effectiveTo: '2024-05-31' } });
    expect((window.result as { reason?: string }).reason).toBe('validity_window_invalid');
  });

  it('a resumed version writes the same values again with no error', async () => {
    const resumed = {
      rag_begin_document_version: () => [{ outcome: 'resumed', document_id: DOCUMENT, version: 1, lineage_id: '22222222-2222-4222-8222-222222222222', duplicate_of: null }],
    };
    const validity = { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31' };
    const first = await runIngest(ON, { importValidity: validity });
    const second = await runIngest(ON, { importValidity: validity }, { answers: resumed });
    expect(second.result.status).not.toBe('failed');
    expect(datesCalls(second.calls).map((call) => call.args)).toEqual(datesCalls(first.calls).map((call) => call.args));
  });

  it('the backfill begin reads the snapshot field and the progressive final begin writes the values after the attributes', async () => {
    const source = await import('node:fs').then((fs) => fs.readFileSync('src/lib/rag/ingest/callbacks/advance.ts', 'utf8'));
    expect(source).toMatch(/importValidityFromSnapshot\(job\.settings\.import_validity\)/);
    const attributes = source.indexOf("throw new IngestStageError('file_hash_dedup', 'attributes_not_enabled')");
    const write = source.indexOf('await writeImportValidity(db, tenantKey, begun.documentId, record.importValidity, signal)');
    const save = source.indexOf('await saveArtifact(to, QUEUED_INPUT_ARTIFACT');
    expect(attributes).toBeGreaterThan(0);
    expect(write).toBeGreaterThan(attributes);
    expect(save).toBeGreaterThan(write);
    expect(source.slice(attributes, write)).toContain("'validity_not_enabled'");
  });
});

describe('origin import in the application', () => {
  const TENANT = 's:default';
  const ACTOR = '00000000-0000-4000-8000-0000000000e1';

  async function withDb<T>(answers: Record<string, (args: Row) => Row[]>, work: () => Promise<T>): Promise<{ value: T; calls: Call[] }> {
    vi.resetModules();
    const fakes = await import('../../helpers/ingest-fakes');
    const { db, calls } = fakes.fakeIngestDb({ answers });
    fakes.installIngestDeps({ db, env: ON });
    const { setRagDepsForTests, resetRagDepsForTests } = await import('@/lib/rag/deps');
    const chain: Record<string, unknown> = {};
    for (const name of ['from', 'select', 'in', 'eq']) chain[name] = () => chain;
    chain.abortSignal = () => Promise.resolve({ data: [], error: null });
    setRagDepsForTests({ adminClient: () => chain as never });
    try {
      return { value: await work(), calls };
    } finally {
      resetRagDepsForTests();
      fakes.uninstallIngestDeps();
    }
  }

  it('decideEffectiveDateProposal keeps imported dates for every proposal; admin still wins first', async () => {
    const { decideEffectiveDateProposal } = await import('@/lib/rag/ingest/versions/effective-dates');
    const today = '2026-06-15';
    for (const proposal of [
      { from: '2026-01-01', to: null, confidence: 0.95 },
      { from: null, to: '2020-01-01', confidence: 0.95 },
      { from: '2026-01-01', to: null, confidence: 0.2 },
      { from: 'bad', to: null, confidence: 0.9 },
    ]) {
      expect(decideEffectiveDateProposal(proposal, { origin: 'import' }, today)).toBe('keep_import');
    }
    expect(decideEffectiveDateProposal({ from: '2026-01-01', to: null, confidence: 0.95 }, { origin: 'admin' }, today)).toBe('keep_admin');
  });

  it('recordExtractedEffectiveDates maps kept_import of the setter and of the propose call to a kept result', async () => {
    const { value: applied } = await withDb({ rag_set_document_effective_dates: () => [{ outcome: 'kept_import' }] }, async () => {
      const { recordExtractedEffectiveDates } = await import('@/lib/rag/ingest/versions/effective-dates');
      return recordExtractedEffectiveDates({ documentId: DOCUMENT, tenantKey: TENANT, proposal: { from: '2026-01-01', to: null, confidence: 0.95 }, current: { origin: null }, now: new Date('2026-06-15T00:00:00Z') });
    });
    expect(applied).toEqual({ ok: true, decision: 'keep_import', outcome: 'kept_import' });
    const { value: proposed } = await withDb({ rag_propose_document_effective_dates: () => [{ outcome: 'kept_import' }] }, async () => {
      const { recordExtractedEffectiveDates } = await import('@/lib/rag/ingest/versions/effective-dates');
      return recordExtractedEffectiveDates({ documentId: DOCUMENT, tenantKey: TENANT, proposal: { from: '2026-01-01', to: null, confidence: 0.4 }, current: { origin: null }, now: new Date('2026-06-15T00:00:00Z') });
    });
    expect(proposed).toEqual({ ok: true, decision: 'keep_import', outcome: 'kept_import' });
    const { value: known, calls } = await withDb({}, async () => {
      const { recordExtractedEffectiveDates } = await import('@/lib/rag/ingest/versions/effective-dates');
      return recordExtractedEffectiveDates({ documentId: DOCUMENT, tenantKey: TENANT, proposal: { from: '2026-01-01', to: null, confidence: 0.95 }, current: { origin: 'import' } });
    });
    expect(known).toEqual({ ok: true, decision: 'keep_import', outcome: 'kept_import' });
    expect(calls).toHaveLength(0);
  });

  it('the admin list reports origin import', async () => {
    const row = { document_id: DOCUMENT, lineage_id: null, filename: 'f.md', version: 1, status: 'ready', effective_from: '2024-01-01', effective_to: null, effective_dates_origin: 'import', effective_dates_confidence: null, proposal: null, total_count: 1 };
    const { value } = await withDb({ rag_list_effective_date_proposals: () => [row] }, async () => {
      const { listEffectiveDateProposals } = await import('@/lib/rag/ingest/versions/effective-dates');
      return listEffectiveDateProposals({ actorUserId: ACTOR, tenantKey: TENANT, signal: new AbortController().signal });
    });
    expect(value.ok && value.items[0]?.origin).toBe('import');
  });

  it('switch off, input with values: the run fails with validity_not_enabled; no setter, no chunk, no extraction in their place', async () => {
    const { calls, result } = await runIngest(UNIFIED, { importValidity: { effectiveFrom: '2024-01-01', versionLabel: MARKER } });
    expect(result.status).toBe('failed');
    expect((result as { reason?: string }).reason).toBe('validity_not_enabled');
    expect(datesCalls(calls)).toHaveLength(0);
    expect(labelCalls(calls)).toHaveLength(0);
    expect(order(calls)).not.toContain('rag_write_chunks');
    expect(extraction.calls).toBe(0);
    const legacy = await runIngest({ RAG_INGEST_PIPELINE: 'unified', RAG_IMPORT_VALIDITY: 'false' }, { importValidity: { versionLabel: 'release b' } });
    expect((legacy.result as { reason?: string }).reason).toBe('validity_not_enabled');
  });
});

describe('the upload checker for plan 09-21', () => {
  const USER = '00000000-0000-4000-8000-0000000000d1';
  const ORG = '00000000-0000-4000-8000-0000000000c1';

  function form(fields: Record<string, string | Blob>) {
    const reads: string[] = [];
    const read = (name: string): FormDataEntryValue | null => {
      reads.push(name);
      return (fields[name] as FormDataEntryValue | undefined) ?? null;
    };
    return { read, reads };
  }

  async function check(env: Record<string, string>, fields: Record<string, string | Blob>, admin: (args: Row) => Row[] | 'error', mode: 'single' | 'org' | 'personal' = 'single') {
    vi.resetModules();
    const fakes = await import('../../helpers/ingest-fakes');
    const { mintScope } = await import('@/lib/rag/tenant/scope');
    const answer = (args: Row) => {
      const value = admin(args);
      return value === 'error' ? [] : value;
    };
    const failing = admin({}) === 'error';
    const { db, calls } = fakes.fakeIngestDb({ answers: { rag_is_tenant_admin: answer }, ...(failing ? { failures: { rag_is_tenant_admin: { code: 'XX000', message: 'down' } } } : {}) });
    fakes.installIngestDeps({ db, env });
    const scope = mode === 'org' ? mintScope('org', USER, ORG) : mode === 'personal' ? mintScope('personal', USER, null) : mintScope('single', null, null);
    const { read, reads } = form(fields);
    try {
      const { checkUploadValidity } = await import('@/lib/rag/ingest/versions/import-validity');
      const result = await checkUploadValidity({ scope, read, uploaderId: USER, signal: new AbortController().signal });
      return { result, reads, calls };
    } finally {
      fakes.uninstallIngestDeps();
    }
  }

  const yes = () => [true as unknown as Row];
  const no = () => [false as unknown as Row];

  it('switch off: ok and the form is never read', async () => {
    const { result, reads, calls } = await check(UNIFIED, { effective_from: '2024-01-01' }, yes);
    expect(result).toEqual({ ok: true });
    expect(reads).toHaveLength(0);
    expect(calls).toHaveLength(0);
  });

  it('switch on, no field present: ok and no admin lookup', async () => {
    const { result, calls } = await check(ON, {}, yes);
    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(0);
  });

  it('switch on, valid fields from an admin of the scope tenant: ok with the values', async () => {
    const { result, calls } = await check(ON, { effective_from: '2024-01-01', effective_to: '2024-12-31', version_label: ' release b ' }, yes);
    expect(result).toEqual({ ok: true, validity: { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: 'release b' } });
    expect(calls.map((call) => call.args)).toEqual([{ p_user: USER, p_tenant_key: 's:default' }]);
  });

  it('not an admin is 403, a failed lookup 503, an invalid value 400 before any lookup', async () => {
    expect((await check(ON, { effective_from: '2024-01-01' }, no)).result).toEqual({ ok: false, status: 403, error: 'validity_not_admin' });
    expect((await check(ON, { effective_from: '2024-01-01' }, () => 'error')).result).toEqual({ ok: false, status: 503, error: 'validity_unavailable' });
    const bad = await check(ON, { effective_from: '2024-02-30' }, yes);
    expect(bad.result).toEqual({ ok: false, status: 400, error: 'validity_date_invalid' });
    expect(bad.calls).toHaveLength(0);
    expect((await check(ON, { effective_from: '2024-06-01', effective_to: '2024-05-31' }, yes)).result).toEqual({ ok: false, status: 400, error: 'validity_window_invalid' });
    expect((await check(ON, { version_label: 'x'.repeat(41) }, yes)).result).toEqual({ ok: false, status: 400, error: 'validity_label_invalid' });
    expect((await check(ON, { effective_from: new Blob(['2024-01-01']) }, yes)).result).toEqual({ ok: false, status: 400, error: 'validity_date_invalid' });
    expect((await check(ON, { version_label: new Blob(['b']) }, yes)).result).toEqual({ ok: false, status: 400, error: 'validity_label_invalid' });
  });

  it('the tenant key comes from the scope: organization, personal and single', async () => {
    const tenantKey = async (mode: 'single' | 'org' | 'personal') => (await check(ON, { effective_from: '2024-01-01' }, yes, mode)).calls[0]?.args.p_tenant_key;
    expect(await tenantKey('org')).toBe(`o:${ORG}`);
    expect(await tenantKey('personal')).toBe(`u:${USER}`);
    expect(await tenantKey('single')).toBe('s:default');
  });

  it('no log line carries a submitted value', async () => {
    await check(ON, { effective_from: '2024-02-30', version_label: MARKER }, yes);
    await check(ON, { version_label: MARKER }, no);
    expect(lines.join('\n')).not.toContain(MARKER);
  });
});

describe('requests the unified ingest does not take (W-B1)', () => {
  async function outside(env: Record<string, string>, fields: Record<string, string>) {
    vi.resetModules();
    const fakes = await import('../../helpers/ingest-fakes');
    const { db, calls } = fakes.fakeIngestDb();
    fakes.installIngestDeps({ db, env });
    const reads: string[] = [];
    try {
      const { uploadValidityOutsideIngest } = await import('@/lib/rag/ingest/versions/import-validity');
      const result = uploadValidityOutsideIngest((name) => {
        reads.push(name);
        return fields[name] ?? null;
      });
      return { result, reads, calls };
    } finally {
      fakes.uninstallIngestDeps();
    }
  }

  it('importValidityRequested reads the requested flag whatever the pipeline', async () => {
    const { importValidityRequested } = await import('@/lib/rag/ingest/versions/import-validity');
    expect(importValidityRequested({ RAG_IMPORT_VALIDITY: 'true', RAG_INGEST_PIPELINE: 'legacy' })).toBe(true);
    expect(importValidityRequested({ RAG_IMPORT_VALIDITY: ' TRUE ', RAG_INGEST_PIPELINE: 'unified' })).toBe(true);
    expect(importValidityRequested({ RAG_INGEST_PIPELINE: 'unified' })).toBe(false);
    expect(importValidityRequested({ RAG_IMPORT_VALIDITY: 'false', RAG_INGEST_PIPELINE: 'unified' })).toBe(false);
  });

  it('not requested: null and nothing is read, on any pipeline', async () => {
    for (const env of [{ RAG_INGEST_PIPELINE: 'legacy' }, { RAG_INGEST_PIPELINE: 'unified', RAG_IMPORT_VALIDITY: 'false' }] as Array<Record<string, string>>) {
      const { result, reads } = await outside(env, { effective_from: '2024-01-01' });
      expect(result).toBeNull();
      expect(reads).toHaveLength(0);
    }
  });

  it('requested under the legacy pipeline with one field: refused with 400 validity_not_enabled, no validation, no lookup', async () => {
    for (const field of ['effective_from', 'effective_to', 'version_label']) {
      const { result, calls } = await outside({ RAG_INGEST_PIPELINE: 'legacy', RAG_IMPORT_VALIDITY: 'true' }, { [field]: 'not-a-date' });
      expect(result).toEqual({ ok: false, status: 400, error: 'validity_not_enabled' });
      expect(calls).toHaveLength(0);
    }
    expect((await outside({ RAG_INGEST_PIPELINE: 'unified', RAG_IMPORT_VALIDITY: 'true' }, { version_label: 'b' })).result).toEqual({
      ok: false,
      status: 400,
      error: 'validity_not_enabled',
    });
  });

  it('requested and none of the fields present: null', async () => {
    expect((await outside({ RAG_INGEST_PIPELINE: 'legacy', RAG_IMPORT_VALIDITY: 'true' }, {})).result).toBeNull();
  });
});
