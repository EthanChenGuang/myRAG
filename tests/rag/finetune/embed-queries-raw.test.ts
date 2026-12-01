import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/rag/embeddings/query-embedding', () => ({
  embedQueriesForEvalProfile: vi.fn(async (texts: string[]) =>
    texts.map((text) => ({ vector: [text.length, Number(text.endsWith('1')), -0.5] })),
  ),
}));
vi.mock('@/lib/rag/finetune/export-vectors', () => ({ assertBundleConsent: vi.fn(async () => undefined) }));

import { embedBundleQueries } from '@/lib/rag/finetune/embed-queries';
import type { EmbeddingProfile } from '@/lib/rag/embeddings/active-profile';
import type { RpcClient } from '@/lib/rag/backend/supabase-rpc';

const ROOT = path.resolve(__dirname, '../../..');
const SAMPLES = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/contracts/samples.json'), 'utf8')) as {
  samples: Record<string, Record<string, unknown>>;
};
const FIXTURE = path.join(ROOT, 'tests/fixtures/finetune/query-vectors-raw');
const TENANT = 's:default';
const PROFILE = { id: 'fixture-3', model: 'fixture-embed', dims: 3 } as EmbeddingProfile;

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function rawQuery(id: string, split: 'train' | 'test'): Record<string, unknown> {
  return {
    query_id: id,
    tenant_key: TENANT,
    document_id: '00000000-0000-4000-8000-0000000000d1',
    chunk_id: `chunk-${id}`,
    split,
    chunk_language: 'en',
    language: 'en',
    style: 'question',
    query: `neutral raw question ${id}`,
    prompt_version: 'ft-generate-v1',
    model: 'fake-generator',
  };
}

describe('embed-queries over a bundle whose kept files hold RawSyntheticQuery rows', () => {
  it('embeds every kept query and keys raw rows by query_id, FinetunePair rows by pair_id (Python vectors_io key rule)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-embed-raw-'));
    dirs.push(dir);
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(SAMPLES.samples.DatasetManifest));
    fs.writeFileSync(path.join(dir, 'queries.kept.jsonl'), `${JSON.stringify(rawQuery('rq1', 'train'))}\n${JSON.stringify(rawQuery('rq2', 'train'))}\n`);
    fs.writeFileSync(path.join(dir, 'queries.test.kept.jsonl'), `${JSON.stringify(rawQuery('rq3', 'test'))}\n`);
    fs.writeFileSync(
      path.join(dir, 'pairs.mined.jsonl'),
      `${JSON.stringify({ ...(SAMPLES.samples.FinetunePair as object), pair_id: 'mp1', tenant_key: TENANT, source: 'mined', split: 'train' })}\n`,
    );

    const report = await embedBundleQueries({ db: {} as RpcClient, bundleDir: dir, profile: PROFILE });
    expect(report.tenants).toEqual([{ tenantKey: TENANT, rows: 4 }]);

    const base = 'vectors/query-vectors.s_default.fixture-3';
    const rows = fs
      .readFileSync(path.join(dir, `${base}.rows.jsonl`), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as { pair_id: string | null; query_id: string | null });
    expect(rows.map((row) => [row.pair_id, row.query_id])).toEqual([
      [null, 'rq1'],
      [null, 'rq2'],
      [null, 'rq3'],
      ['mp1', null],
    ]);

    // The committed fixture is read by eval/tests/test_finetune_vectors_ts_compat.py with Python vectors_io.
    for (const suffix of ['.f32', '.rows.jsonl', '.header.json']) {
      const produced = fs.readFileSync(path.join(dir, `${base}${suffix}`));
      const fixtureFile = path.join(FIXTURE, `${base}${suffix}`);
      if (process.env.UPDATE_FT_FIXTURE === '1') {
        fs.mkdirSync(path.dirname(fixtureFile), { recursive: true });
        fs.writeFileSync(fixtureFile, produced);
      }
      expect(produced.equals(fs.readFileSync(fixtureFile))).toBe(true);
    }
  });
});
