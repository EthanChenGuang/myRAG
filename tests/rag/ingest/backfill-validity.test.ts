import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SourceItem } from '@/lib/rag/ingest/backfill/sources';
import { JobSettingsSnapshotSchema } from '@/lib/rag-eval/contracts.generated';

/**
 * Phase 9 plan 09-03 (D-38, D-19, rule G9-OFF-3): the contract knows the manifest validity keys effective_from, effective_to and
 * version_label, but until plan 09-20 makes the refusal conditional on RAG_IMPORT_VALIDITY every manifest row carrying one of them is
 * refused with reason manifest_schema, as before the contract knew the keys. MARKER must never reach a log line.
 */

const MARKER = 'marker-label-v9c';
type SampleFile = {
  samples: Record<string, Record<string, unknown>>;
  variants: Record<string, { model: string; value: Record<string, unknown> }>;
};
const samples = JSON.parse(readFileSync(path.join(process.cwd(), 'tests/fixtures/contracts/samples.json'), 'utf8')) as SampleFile;

let lines: string[] = [];
let dir = '';

beforeEach(async () => {
  lines = [];
  const capture = (...args: unknown[]) => void lines.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, level).mockImplementation(capture);
  dir = await mkdtemp(path.join(os.tmpdir(), 'manifest-validity-'));
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.resetModules();
  await rm(dir, { recursive: true, force: true });
});

describe('the job settings snapshot field import_validity', () => {
  it('a parse of the minimal snapshot sample fills in no import_validity key (no default, unlike access_keys)', () => {
    const minimal = samples.samples.JobSettingsSnapshot;
    expect(minimal).not.toHaveProperty('import_validity');
    const parsed = JobSettingsSnapshotSchema.parse(minimal);
    expect(parsed).not.toHaveProperty('import_validity');
    expect(Object.keys(parsed)).not.toContain('import_validity');
  });

  it('a snapshot carrying import_validity parses and keeps it', () => {
    const variant = samples.variants['JobSettingsSnapshot:import_validity'];
    expect(variant.model).toBe('JobSettingsSnapshot');
    const parsed = JobSettingsSnapshotSchema.parse(variant.value);
    expect(parsed.import_validity).toEqual({ effective_from: '2024-01-01', effective_to: '2024-12-31', version_label: 'edition two' });
  });
});

describe('listManifest: a row carrying a validity key is refused manifest_schema', () => {
  it('refuses rows with effective_from, effective_to, version_label or a null validity value and yields the plain row', async () => {
    await writeFile(path.join(dir, 'a.txt'), 'neutral one');
    await writeFile(path.join(dir, 'b.txt'), 'neutral two');
    const manifest = path.join(dir, 'manifest.jsonl');
    await writeFile(
      manifest,
      [
        { source_key: 'k/from', path: 'a.txt', effective_from: '2024-01-01' },
        { source_key: 'k/to', path: 'a.txt', effective_to: '2024-12-31' },
        { source_key: 'k/label', path: 'a.txt', version_label: MARKER },
        { source_key: 'k/null', path: 'a.txt', effective_from: null },
        { source_key: 'k/plain', path: 'b.txt' },
        { source_key: 'k/all', path: 'a.txt', effective_from: '2024-01-01', effective_to: '2024-12-31', version_label: MARKER },
      ]
        .map((line) => JSON.stringify(line))
        .join('\n'),
    );
    const { listSource } = await import('@/lib/rag/ingest/backfill/sources');
    const reasons: string[] = [];
    const items: SourceItem[] = [];
    for await (const item of listSource({ kind: 'manifest', ref: manifest, root: dir, deps: { onReject: (reason) => reasons.push(reason) } })) {
      items.push(item);
    }
    expect(items.map((item) => item.sourceKey)).toEqual(['k/plain']);
    expect(reasons).toEqual(['manifest_schema', 'manifest_schema', 'manifest_schema', 'manifest_schema', 'manifest_schema']);
    expect(lines.join('\n')).not.toContain(MARKER);
    expect(lines.join('\n')).not.toContain('2024-01-01');
  });
});

/**
 * Phase 9 plan 09-20 (CAP-04, rule G9-B-1): with RAG_IMPORT_VALIDITY effective a manifest row may carry its version's validity; the row is
 * validated at listing, carried on the source item and the run entry, and laid over its own job's settings snapshot. Without values every job
 * snapshot is today's.
 */

const BATCH = '00000000-0000-4000-8000-0000000012b1';
const ORG = '00000000-0000-4000-8000-0000000012c1';
const OWNER = '00000000-0000-4000-8000-0000000012a1';
const TENANT = `o:${ORG}`;
const ON_ENV = { RAG_INGEST_PIPELINE: 'unified', RAG_IMPORT_VALIDITY: 'true' };

type Row = Record<string, unknown>;
const withoutValidity = (value: Row): Row => Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'import_validity'));
type Call = { fn: string; args: Row };

async function writeManifest(rows: Row[]): Promise<string> {
  const manifest = path.join(dir, 'manifest.jsonl');
  await writeFile(manifest, rows.map((line) => JSON.stringify(line)).join('\n'));
  return manifest;
}

async function listAll(manifest: string, deps: { importValidity?: boolean } = {}, env?: Record<string, string>) {
  vi.resetModules();
  const fakes = await import('../../helpers/ingest-fakes');
  const { db } = fakes.fakeIngestDb();
  fakes.installIngestDeps({ db, env: env ?? {} });
  try {
    const { listSource } = await import('@/lib/rag/ingest/backfill/sources');
    const reasons: string[] = [];
    const items: SourceItem[] = [];
    for await (const item of listSource({ kind: 'manifest', ref: manifest, root: dir, deps: { ...deps, onReject: (reason) => reasons.push(reason) } })) {
      items.push(item);
    }
    return { items, reasons };
  } finally {
    fakes.uninstallIngestDeps();
  }
}

describe('09-20 listManifest: validity on a manifest row while the switch is effective', () => {
  it('a row with all three keys and a label-only row yield their validated values on the source item', async () => {
    await writeFile(path.join(dir, 'a.txt'), 'neutral one');
    await writeFile(path.join(dir, 'b.txt'), 'neutral two');
    await writeFile(path.join(dir, 'c.txt'), 'neutral three');
    const manifest = await writeManifest([
      { source_key: 'k/full', path: 'a.txt', effective_from: '2024-01-01', effective_to: '2024-12-31', version_label: 'release b' },
      { source_key: 'k/label', path: 'b.txt', version_label: ' release c ' },
      { source_key: 'k/plain', path: 'c.txt' },
    ]);
    const { items, reasons } = await listAll(manifest, { importValidity: true });
    expect(reasons).toEqual([]);
    expect(items.map((item) => [item.sourceKey, item.importValidity])).toEqual([
      ['k/full', { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: 'release b' }],
      ['k/label', { versionLabel: 'release c' }],
      ['k/plain', undefined],
    ]);
    expect(items[2]).not.toHaveProperty('importValidity');
  });

  it('the switch is read from the ingest config when no seam is given (effective only under the unified pipeline)', async () => {
    await writeFile(path.join(dir, 'a.txt'), 'neutral one');
    const manifest = await writeManifest([{ source_key: 'k/full', path: 'a.txt', effective_from: '2024-01-01' }]);
    const on = await listAll(manifest, {}, ON_ENV);
    expect(on.items.map((item) => item.importValidity)).toEqual([{ effectiveFrom: '2024-01-01' }]);
    const legacy = await listAll(manifest, {}, { RAG_IMPORT_VALIDITY: 'true', RAG_INGEST_PIPELINE: 'legacy' });
    expect(legacy.items).toEqual([]);
    expect(legacy.reasons).toEqual(['manifest_schema']);
  });
});

describe('09-20 withImportValidity and the wire default', () => {
  async function baseSettings() {
    const { buildJobSettings } = await import('@/lib/rag/ingest/routing/settings-snapshot');
    const { profileFor } = await import('@/lib/rag/ingest/profiles/load');
    const { loadRoutingConfig } = await import('@/lib/rag/ingest/routing/config');
    const { queueConfigFromProcessEnv } = await import('@/lib/rag/ingest/queue-config');
    return buildJobSettings({
      queueConfig: queueConfigFromProcessEnv(),
      profile: profileFor('config_upload', 'general'),
      bounds: { min_tier: 'fast', max_tier: 'premium' },
      routingConfig: loadRoutingConfig(),
      kind: 'ingest',
      isBackfill: true,
    });
  }

  it('lays the plan 09-03 field over the snapshot; undefined returns the snapshot unchanged', async () => {
    const snapshotModule: Record<string, unknown> = await import('@/lib/rag/ingest/routing/settings-snapshot');
    expect(typeof snapshotModule.withImportValidity).toBe('function');
    const withImportValidity = snapshotModule.withImportValidity as (settings: Row, value: Row | undefined) => Row;
    const settings = await baseSettings();
    const before = JSON.stringify(settings);
    const withValues = withImportValidity(settings, { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: 'release b' });
    expect(withValues.import_validity).toEqual({ effective_from: '2024-01-01', effective_to: '2024-12-31', version_label: 'release b' });
    expect(JobSettingsSnapshotSchema.safeParse(withValues).success).toBe(true);
    expect(withImportValidity(settings, undefined)).toEqual(settings);
    expect(JSON.stringify(withImportValidity(settings, undefined))).toBe(before);
    expect(JSON.stringify(settings)).toBe(before);
    expect(withoutValidity(withValues)).toEqual(settings);
  });

  it('JOB_SETTINGS_PHASE32_DEFAULTS holds import_validity null, so no default reaches the wire', async () => {
    const { JOB_SETTINGS_PHASE32_DEFAULTS } = await import('@/lib/rag/ingest/wire-defaults');
    expect(JOB_SETTINGS_PHASE32_DEFAULTS).toHaveProperty('import_validity', null);
  });
});

function runEntry(sourceKey: string, text: string, importValidity?: { effectiveFrom?: string; effectiveTo?: string; versionLabel?: string }) {
  const bytes = Buffer.from(text);
  return {
    sourceKey,
    fileSha256: createHash('sha256').update(bytes).digest('hex'),
    size: bytes.byteLength,
    ext: '.txt',
    filename: `${sourceKey.replace(/\W+/g, '-')}.txt`,
    mimeType: 'text/plain',
    docType: null,
    ...(importValidity !== undefined ? { importValidity } : {}),
    open: async () => Readable.from([bytes]),
  };
}

const enqueuedJobs = (calls: Call[]) => calls.filter((call) => call.fn === 'rag_enqueue_backfill_jobs').flatMap((call) => call.args.p_jobs as Row[]);

describe('09-20 enqueueRun: a row with validity gets the field in its own job snapshot', () => {
  async function run(entries: ReturnType<typeof runEntry>[], kind: 'ingest' | 'dry_run' = 'ingest') {
    vi.resetModules();
    const fakes = await import('../../helpers/ingest-fakes');
    const { db, calls } = fakes.fakeIngestDb({
      answers: {
        rag_update_ingestion_batch: () => [{ tenant_key: TENANT, spent_usd: 0, dry_run_report: {} }],
        rag_list_batch_jobs: () => [],
        rag_enqueue_backfill_jobs: (args) => [{ n: (args.p_jobs as unknown[]).length }],
      },
    });
    fakes.installIngestDeps({ db, env: ON_ENV });
    try {
      const { mintScope } = await import('@/lib/rag/tenant/scope');
      const { enqueueRun } = await import('@/lib/rag/ingest/backfill/run');
      const batch = { id: BATCH, scope: mintScope('org', OWNER, ORG) };
      const result = await enqueueRun(batch, entries as never, { rpc: db, signal: new AbortController().signal, kind });
      return { result, calls: calls as Call[] };
    } finally {
      fakes.uninstallIngestDeps();
    }
  }

  it('kind ingest: the entry with values carries import_validity; the entry without has today\'s per-doc-type snapshot', async () => {
    const { result, calls } = await run([
      runEntry('k/a', 'neutral a', { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: 'release b' }),
      runEntry('k/b', 'neutral b'),
    ]);
    expect(result).toMatchObject({ enqueued: 2, refused: {} });
    const [withValues, plain] = enqueuedJobs(calls);
    expect((withValues.settings as Row).import_validity).toEqual({ effective_from: '2024-01-01', effective_to: '2024-12-31', version_label: 'release b' });
    expect(plain.settings as Row).not.toHaveProperty('import_validity');
    expect(withoutValidity(withValues.settings as Row)).toEqual(plain.settings);
  });

  it('kind dry_run: no sample job gets the field', async () => {
    const { calls } = await run([runEntry('k/a', 'neutral a', { effectiveFrom: '2024-01-01' }), runEntry('k/b', 'neutral b')], 'dry_run');
    const jobs = enqueuedJobs(calls);
    expect(jobs).toHaveLength(2);
    for (const job of jobs) expect(job.settings as Row).not.toHaveProperty('import_validity');
  });
});

async function resumeRunShared(rows: Row[], env: Record<string, string>, overlapRows: Row[] | 'fail' = []) {
  for (const row of rows) if (typeof row.path === 'string') await writeFile(path.join(dir, row.path), `neutral ${String(row.source_key)}`);
  const manifest = await writeManifest(rows);
  vi.resetModules();
  const fakes = await import('../../helpers/ingest-fakes');
  const batchRow = {
    id: BATCH,
    tenant_key: TENANT,
    source_kind: 'manifest',
    source_ref: manifest,
    budget_usd: 10,
    spent_usd: 0,
    concurrency: 1,
    runner: 'worker',
    status: 'running',
  };
  const { db, calls } = fakes.fakeIngestDb({
    answers: {
      rag_update_ingestion_batch: () => [batchRow],
      rag_list_batch_jobs: () => [],
      rag_existing_file_hashes: () => [],
      rag_enqueue_backfill_jobs: (args) => [{ n: (args.p_jobs as unknown[]).length }],
    },
  });
  fakes.installIngestDeps({ db, env });
  const reads: Array<{ filters: Array<[string, string, unknown]>; columns: string }> = [];
  const { setRagDepsForTests, resetRagDepsForTests } = await import('@/lib/rag/deps');
  setRagDepsForTests({ adminClient: () => fakeDocumentsClient(reads, overlapRows) as never });
  const out: string[] = [];
  try {
    const { mintScope } = await import('@/lib/rag/tenant/scope');
    const { runBackfill } = await import('@/lib/rag/ingest/backfill/orchestrate');
    const outcome = await runBackfill(
      { scope: mintScope('org', OWNER, ORG), source: null, resumeBatchId: BATCH, runner: 'worker', root: dir, dryRun: false, budgetUsd: null, concurrency: 1 } as never,
      {
        rpc: db,
        signal: new AbortController().signal,
        io: { out: (line: string) => out.push(line), err: (line: string) => out.push(line) },
        startRunner: () => {
          throw new Error('stop-after-enqueue');
        },
      } as never,
    ).catch((error: unknown) => ({ error: error instanceof Error ? error.message : String(error) }));
    return { outcome, calls: calls as Call[], out, reads };
  } finally {
    resetRagDepsForTests();
    fakes.uninstallIngestDeps();
  }
}

describe('09-20 runBackfill: the run entries carry the validity of their manifest rows', () => {
  it('the enqueued job of a row with validity carries the field; a row without does not', async () => {
    const { outcome, calls } = await resumeRunShared(
      [
        { source_key: 'k/a', path: 'a.txt', effective_from: '2024-01-01', version_label: 'release b' },
        { source_key: 'k/b', path: 'b.txt' },
      ],
      ON_ENV,
    );
    expect(outcome).toEqual({ error: 'stop-after-enqueue' });
    const jobs = enqueuedJobs(calls);
    expect(jobs.map((job) => job.source_key)).toEqual(['k/a', 'k/b']);
    expect((jobs[0].settings as Row).import_validity).toEqual({ effective_from: '2024-01-01', version_label: 'release b' });
    expect(jobs[1].settings as Row).not.toHaveProperty('import_validity');
  });
});

/** A documents read that records its filters; answers the given rows (or an error). */
function fakeDocumentsClient(reads: Array<{ filters: Array<[string, string, unknown]>; columns: string }>, rows: Row[] | 'fail') {
  return {
    from(table: string) {
      const read = { filters: [] as Array<[string, string, unknown]>, columns: '' };
      reads.push(read);
      const builder = {
        select(columns: string) {
          read.columns = columns;
          read.filters.push(['table', 'eq', table]);
          return builder;
        },
        eq(column: string, value: unknown) {
          read.filters.push([column, 'eq', value]);
          return builder;
        },
        in(column: string, values: unknown[]) {
          read.filters.push([column, 'in', values]);
          return builder;
        },
        abortSignal() {
          return builder;
        },
        maybeSingle() {
          return Promise.resolve({ data: null, error: null });
        },
        then(onFulfilled: (value: unknown) => unknown, onRejected?: (reason: unknown) => unknown) {
          if (table !== 'documents') return Promise.resolve({ data: [], error: null }).then(onFulfilled, onRejected);
          const keys = (read.filters.find(([column, op]) => column === 'source_key' && op === 'in')?.[2] ?? []) as string[];
          const response =
            rows === 'fail'
              ? { data: null, error: { code: 'XX000', message: 'read failed' } }
              : { data: rows.filter((row) => keys.includes(String(row.source_key))), error: null };
          return Promise.resolve(response).then(onFulfilled, onRejected);
        },
      };
      return builder;
    },
  };
}

describe('09-20 off is today; on refuses bad rows with typed reasons', () => {
  it('on: invalid date, window and label are refused by reason, each once, yielding no item; MARKER reaches no log line', async () => {
    for (const name of ['a.txt', 'b.txt', 'c.txt', 'd.txt', 'e.txt']) await writeFile(path.join(dir, name), `neutral ${name}`);
    const manifest = await writeManifest([
      { source_key: 'k/date', path: 'a.txt', effective_from: '2024-02-30', version_label: MARKER },
      { source_key: 'k/window', path: 'b.txt', effective_from: '2024-12-31', effective_to: '2024-01-01', version_label: MARKER },
      { source_key: 'k/long', path: 'c.txt', version_label: `${MARKER}${'x'.repeat(41 - MARKER.length)}` },
      { source_key: 'k/control', path: 'd.txt', version_label: `${MARKER}\u0007` },
      { source_key: 'k/good', path: 'e.txt', effective_from: '2024-01-01', version_label: MARKER },
    ]);
    const { items, reasons } = await listAll(manifest, { importValidity: true });
    expect(items.map((item) => item.sourceKey)).toEqual(['k/good']);
    expect(reasons).toEqual(['validity_date_invalid', 'validity_window_invalid', 'validity_label_invalid', 'validity_label_invalid']);
    expect(lines.join('\n')).not.toContain(MARKER);
    expect(lines.join('\n')).not.toContain('2024-');
  });

  it('a manifest without the keys gives the same items and refusals with the switch on or off', async () => {
    await writeFile(path.join(dir, 'a.txt'), 'neutral one');
    const manifest = await writeManifest([
      { source_key: 'k/a', path: 'a.txt' },
      { source_key: 'k/a', path: 'a.txt' },
      { source_key: 'k/bad', path: '/abs.txt' },
      { source_key: 'k/none' },
    ]);
    const on = await listAll(manifest, { importValidity: true });
    const off = await listAll(manifest, { importValidity: false });
    expect(on.reasons).toEqual(off.reasons);
    expect(on.reasons).toEqual(['manifest_duplicate_key', 'path_absolute', 'manifest_location']);
    expect(on.items.map((item) => [item.sourceKey, item.size, item.ext])).toEqual(off.items.map((item) => [item.sourceKey, item.size, item.ext]));
    for (const item of [...on.items, ...off.items]) expect(item).not.toHaveProperty('importValidity');
  });

  it('off (seam false): a row with any key is refused manifest_schema', async () => {
    await writeFile(path.join(dir, 'a.txt'), 'neutral one');
    const manifest = await writeManifest([{ source_key: 'k/a', path: 'a.txt', version_label: MARKER }]);
    const { items, reasons } = await listAll(manifest, { importValidity: false });
    expect(items).toEqual([]);
    expect(reasons).toEqual(['manifest_schema']);
  });
});

describe('09-20 validityOverlaps: the registered period rule', () => {
  const today = '2025-03-01';
  async function overlaps() {
    const mod: Record<string, unknown> = await import('@/lib/rag/ingest/backfill/run');
    expect(typeof mod.validityOverlaps).toBe('function');
    return mod.validityOverlaps as (
      row: { effectiveFrom?: string; effectiveTo?: string; versionLabel?: string },
      stored: { effectiveFrom: string | null; effectiveTo: string | null; createdAt: string } | null,
      today: string,
    ) => boolean;
  }

  it('a stored version ending on or after the new start overlaps; one ending before does not', async () => {
    const fn = await overlaps();
    expect(fn({ effectiveFrom: '2024-06-01' }, { effectiveFrom: '2024-01-01', effectiveTo: '2024-06-30', createdAt: '2023-12-01T10:00:00Z' }, today)).toBe(true);
    expect(fn({ effectiveFrom: '2024-07-01' }, { effectiveFrom: '2024-01-01', effectiveTo: '2024-06-30', createdAt: '2023-12-01T10:00:00Z' }, today)).toBe(false);
  });

  it('a stored version without an end ends the day before the new start: no overlap after its start', async () => {
    const fn = await overlaps();
    expect(fn({ effectiveFrom: '2024-07-01' }, { effectiveFrom: '2024-01-01', effectiveTo: null, createdAt: '2023-12-01T10:00:00Z' }, today)).toBe(false);
  });

  it('a row starting on or before the stored start overlaps (out of order); the start falls back to the UTC creation date', async () => {
    const fn = await overlaps();
    expect(fn({ effectiveFrom: '2024-01-01' }, { effectiveFrom: '2024-01-01', effectiveTo: null, createdAt: '2023-12-01T10:00:00Z' }, today)).toBe(true);
    expect(fn({ effectiveFrom: '2023-06-01' }, { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', createdAt: '2023-12-01T10:00:00Z' }, today)).toBe(true);
    expect(fn({ effectiveFrom: '2024-05-31' }, { effectiveFrom: null, effectiveTo: null, createdAt: '2024-05-31T23:30:00-02:00' }, today)).toBe(true);
    expect(fn({ effectiveFrom: '2024-06-02' }, { effectiveFrom: null, effectiveTo: null, createdAt: '2024-05-31T23:30:00-02:00' }, today)).toBe(false);
  });

  it('a row without effective_from starts today; no stored current version never overlaps', async () => {
    const fn = await overlaps();
    expect(fn({ versionLabel: 'release b' }, { effectiveFrom: '2024-01-01', effectiveTo: '2025-12-31', createdAt: '2023-12-01T10:00:00Z' }, today)).toBe(true);
    expect(fn({ versionLabel: 'release b' }, { effectiveFrom: '2024-01-01', effectiveTo: '2025-01-31', createdAt: '2023-12-01T10:00:00Z' }, today)).toBe(false);
    expect(fn({ effectiveFrom: '2024-01-01' }, null, today)).toBe(false);
  });
});

describe('09-20 countValidityOverlaps: dates of the batch tenant only, in pages of at most 100 keys', () => {
  async function count(rows: Array<{ sourceKey: string; importValidity: Row }>, stored: Row[] | 'fail') {
    vi.resetModules();
    const mod: Record<string, unknown> = await import('@/lib/rag/ingest/backfill/run');
    expect(typeof mod.countValidityOverlaps).toBe('function');
    const { mintScope } = await import('@/lib/rag/tenant/scope');
    const reads: Array<{ filters: Array<[string, string, unknown]>; columns: string }> = [];
    const fn = mod.countValidityOverlaps as (
      scope: unknown,
      rows: unknown,
      options: { signal: AbortSignal; now?: () => number; client?: unknown },
    ) => Promise<{ rows: number; overlapping: number | null }>;
    const result = await fn(mintScope('org', OWNER, ORG), rows, {
      signal: new AbortController().signal,
      now: () => Date.parse('2025-03-01T12:00:00Z'),
      client: fakeDocumentsClient(reads, stored),
    });
    return { result, reads };
  }

  it('counts overlapping rows, filters by tenant key, backfill source and current version, selects dates only, pages by 100', async () => {
    const rows = Array.from({ length: 150 }, (_, i) => ({ sourceKey: `k/${i}`, importValidity: { effectiveFrom: '2024-06-01' } }));
    const stored = [
      { source_key: 'k/0', effective_from: '2024-01-01', effective_to: '2024-06-30', created_at: '2023-12-01T00:00:00Z' },
      { source_key: 'k/120', effective_from: '2024-07-01', effective_to: null, created_at: '2024-07-01T00:00:00Z' },
      { source_key: 'k/7', effective_from: '2024-01-01', effective_to: null, created_at: '2023-12-01T00:00:00Z' },
    ];
    const { result, reads } = await count(rows, stored);
    expect(result).toEqual({ rows: 150, overlapping: 2 });
    expect(reads).toHaveLength(2);
    for (const read of reads) {
      expect(read.columns).toBe('source_key, effective_from, effective_to, created_at');
      expect(read.filters).toEqual(
        expect.arrayContaining([
          ['table', 'eq', 'documents'],
          ['tenant_key', 'eq', TENANT],
          ['source', 'eq', 'config_upload'],
          ['is_current', 'eq', true],
        ]),
      );
    }
    const sizes = reads.map((read) => (read.filters.find(([column, op]) => column === 'source_key' && op === 'in')?.[2] as unknown[]).length);
    expect(sizes).toEqual([100, 50]);
  });

  it('a failed read gives overlapping null and logs no value', async () => {
    const { result } = await count([{ sourceKey: 'k/a', importValidity: { effectiveFrom: '2024-06-01', versionLabel: MARKER } }], 'fail');
    expect(result).toEqual({ rows: 1, overlapping: null });
    expect(lines.join('\n')).not.toContain(MARKER);
    expect(lines.join('\n')).not.toContain('2024-06-01');
  });
});

describe('09-20 the report line', () => {
  it('prints the validity line once, after the inventory line, when a row carries validity', async () => {
    const { out, reads } = await resumeRunShared(
      [
        { source_key: 'k/a', path: 'a.txt', effective_from: '2024-06-01', version_label: MARKER },
        { source_key: 'k/b', path: 'b.txt' },
      ],
      ON_ENV,
      [{ source_key: 'k/a', effective_from: '2024-01-01', effective_to: '2024-12-31', created_at: '2023-12-01T00:00:00Z' }],
    );
    const validity = out.filter((line) => line.includes('validity'));
    expect(validity).toEqual(['[Backfill] validity: 1 rows with validity, 1 overlapping periods']);
    expect(out.findIndex((line) => line.startsWith('[Backfill] inventory:'))).toBe(out.indexOf(validity[0]) - 1);
    const documentReads = reads.filter((read) => read.filters.some(([column, , value]) => column === 'table' && value === 'documents'));
    expect(documentReads).toHaveLength(1);
    expect(documentReads[0].filters).toContainEqual(['tenant_key', 'eq', TENANT]);
    expect(lines.join('\n')).not.toContain(MARKER);
    expect(out.join('\n')).not.toContain(MARKER);
  });

  it('a failed read prints overlapping periods: not read', async () => {
    const { out } = await resumeRunShared([{ source_key: 'k/a', path: 'a.txt', effective_from: '2024-06-01' }], ON_ENV, 'fail');
    expect(out.filter((line) => line.includes('validity'))).toEqual(['[Backfill] validity: 1 rows with validity, overlapping periods: not read']);
  });

  it('no row with validity: no validity line and no documents read, switch on or off', async () => {
    for (const env of [ON_ENV, {}]) {
      const { out, reads, calls } = await resumeRunShared([{ source_key: 'k/a', path: 'a.txt' }], env, []);
      expect(out.join('\n')).not.toContain('validity');
      expect(reads.filter((read) => read.filters.some(([, , value]) => value === 'documents'))).toEqual([]);
      expect(enqueuedJobs(calls)).toHaveLength(1);
    }
  });
});

describe('09-20 the trace field on the extract span', () => {
  it('phaseSpanDetail maps the fact; cleanDetail keeps it; without the fact nothing is added', async () => {
    const { phaseSpanDetail, cleanDetail, detailRules } = await import('@/lib/rag/ingest/trace');
    expect(phaseSpanDetail('extract', { validity: 'import' })).toEqual({ validity: 'import' });
    expect(detailRules(cleanDetail(phaseSpanDetail('extract', { validity: 'import' })))).toEqual(['validity:import']);
    expect(phaseSpanDetail('extract', {})).toEqual({});
    expect(phaseSpanDetail('extract', null)).toEqual({});
    expect(phaseSpanDetail('publish', { validity: 'import' })).toEqual({});
  });

  it('a queued job whose stage state holds the fact shows it on its extract span', async () => {
    const { createTraceCollector } = await import('@/lib/rag/trace/collector');
    const { createIngestTrace } = await import('@/lib/rag/ingest/trace');
    const { buildQueueIngestTrace } = await import('@/lib/rag/ingest/queue-trace');
    const { mintScope } = await import('@/lib/rag/tenant/scope');
    const build = (traceFacts: Row | undefined) => {
      const collector = createTraceCollector({ profile: 'ingest', tenantKey: TENANT });
      const trace = createIngestTrace(mintScope('org', OWNER, ORG), collector);
      expect(trace).not.toBeNull();
      buildQueueIngestTrace({ timings: { extract: 3, chunk: 2 }, stage_state: traceFacts ? { traceFacts } : {} } as never, trace as never);
      return collector.stages();
    };
    const on = build({ validity: 'import' });
    expect(on.find((stage) => stage.name === 'extract')?.rules).toEqual(['validity:import']);
    const off = build(undefined);
    expect(off.find((stage) => stage.name === 'extract')?.rules).toEqual([]);
    expect(off.find((stage) => stage.name === 'chunk')?.rules).toEqual([]);
  });
});
