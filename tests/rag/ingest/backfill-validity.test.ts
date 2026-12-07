import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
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
