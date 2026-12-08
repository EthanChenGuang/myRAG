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
      bounds: { min_tier: 'native', max_tier: 'premium' },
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
    const { import_validity: _dropped, ...rest } = withValues;
    expect(rest).toEqual(settings);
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
    const { import_validity: _dropped, ...rest } = withValues.settings as Row;
    expect(rest).toEqual(plain.settings);
  });

  it('kind dry_run: no sample job gets the field', async () => {
    const { calls } = await run([runEntry('k/a', 'neutral a', { effectiveFrom: '2024-01-01' }), runEntry('k/b', 'neutral b')], 'dry_run');
    const jobs = enqueuedJobs(calls);
    expect(jobs).toHaveLength(2);
    for (const job of jobs) expect(job.settings as Row).not.toHaveProperty('import_validity');
  });
});

describe('09-20 runBackfill: the run entries carry the validity of their manifest rows', () => {
  async function resumeRun(rows: Row[], env: Record<string, string>, extra: { overlapRows?: Row[] | 'fail' } = {}) {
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
    setRagDepsForTests({ adminClient: () => fakeDocumentsClient(reads, extra.overlapRows ?? []) as never });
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

  it('the enqueued job of a row with validity carries the field; a row without does not', async () => {
    const { outcome, calls } = await resumeRun(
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
