import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { partitionIngestModeItems, selectRunnableGoldenItems } from '../eval/harness/ingest-mode.mts';
import { isIsolatedQ62Item, isQ62CompareItem, isQ62Item, isDominantLanguageItem } from '../eval/harness/q62-fixtures.mts';
import { isTableSplitItem } from '../eval/harness/table-split.mts';
import { isTemplatedItem } from '../eval/harness/templated-fixtures.mts';

/**
 * debug harness-q62-live-items: the Phase 6.2 routing categories (scoped_compound, glossary, version_compare) name fixture tenants of the
 * fixture golden set, but a live golden set may use the same category names for its own items. Only fixture items (provenance
 * synthetic_fixture, or no provenance) are routed to the isolated fixture tenants; a live item is kept by its category in every run.
 * The same holds for the table_split and templated_collection categories of the inline ingest fixture mode.
 */

const REPO_ROOT = path.join(__dirname, '..');
const FIXTURE_GOLDEN = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const FIXTURE_INGEST_GOLDEN = path.join(REPO_ROOT, 'eval/fixtures/ingest/golden-ingest.jsonl');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const USER_ID = '44444444-4444-4444-8444-444444444444';

type Item = { id: string; category: string; tags?: string[] | null; provenance?: string };

const fixtureLines = (file: string = FIXTURE_GOLDEN): Array<Record<string, unknown>> =>
  fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Record<string, unknown>);

const LIVE_CATEGORIES = [
  'general',
  'glossary',
  'version_compare',
  'scoped_compound',
  'glossary',
  'version_compare',
  'table_split',
  'templated_collection',
] as const;

function liveItems(): Array<Record<string, unknown>> {
  const base = fixtureLines().find((line) => line.id === 'en-general-001') as Record<string, unknown>;
  return LIVE_CATEGORIES.map((category, index) => ({
    ...base,
    id: `en-live-${String(index + 1).padStart(3, '0')}`,
    category,
    provenance: 'human',
    tags: index === 5 ? ['off_domain', 'dominant_language', 'q62_compare'] : [],
  }));
}

const FLAGS = [
  { tableSplitRunnable: false, isolatedRunnable: false },
  { tableSplitRunnable: true, isolatedRunnable: false },
  { tableSplitRunnable: false, isolatedRunnable: true },
  { tableSplitRunnable: true, isolatedRunnable: true },
];

describe('live golden items with fixture category names', () => {
  test('no predicate routes a live item to an isolated fixture tenant', () => {
    for (const item of liveItems() as Item[]) {
      expect(isQ62Item(item), item.id).toBe(false);
      expect(isDominantLanguageItem(item), item.id).toBe(false);
      expect(isQ62CompareItem(item), item.id).toBe(false);
      expect(isIsolatedQ62Item(item), item.id).toBe(false);
      expect(isTableSplitItem(item), item.id).toBe(false);
      expect(isTemplatedItem(item), item.id).toBe(false);
    }
  });

  test.each(FLAGS)('selectRunnableGoldenItems keeps every live item (%o)', (flags) => {
    const items = liveItems() as Item[];
    expect(selectRunnableGoldenItems(items, flags).map((item) => item.id)).toEqual(items.map((item) => item.id));
  });

  test('partitionIngestModeItems puts every live item in main', () => {
    const items = liveItems() as Item[];
    const groups = partitionIngestModeItems(items);
    expect(groups.main.map((item) => item.id)).toEqual(items.map((item) => item.id));
    expect([...groups.q62, ...groups.dominantLanguage, ...groups.q62Compare, ...groups.tableSplit, ...groups.templated]).toEqual([]);
  });

  test('table_split and templated_collection fixture items stay isolated and are still left out where their tenants do not load', () => {
    const fixtures = fixtureLines(FIXTURE_INGEST_GOLDEN) as Item[];
    const table = fixtures.filter((item) => item.category === 'table_split');
    const templated = fixtures.filter((item) => item.category === 'templated_collection');
    expect(table.length).toBeGreaterThan(0);
    expect(templated.length).toBeGreaterThan(0);
    for (const item of table) expect(isTableSplitItem(item), item.id).toBe(true);
    for (const item of templated) expect(isTemplatedItem(item), item.id).toBe(true);
    const kept = new Set(selectRunnableGoldenItems(fixtures, { tableSplitRunnable: false, isolatedRunnable: true }).map((item) => item.id));
    for (const item of [...table, ...templated]) expect(kept.has(item.id), item.id).toBe(false);
    expect(isTableSplitItem({ category: 'table_split' })).toBe(true);
    expect(isTemplatedItem({ category: 'templated_collection' })).toBe(true);
  });

  test('fixture items of the same categories stay isolated and are still left out without the isolated tenants', () => {
    const fixtures = fixtureLines() as Item[];
    const isolated = fixtures.filter((item) => ['scoped_compound', 'glossary', 'version_compare'].includes(item.category));
    expect(isolated.length).toBeGreaterThan(0);
    for (const item of isolated) expect(isIsolatedQ62Item(item), item.id).toBe(true);
    const kept = new Set(selectRunnableGoldenItems(fixtures, { tableSplitRunnable: false, isolatedRunnable: false }).map((item) => item.id));
    for (const item of isolated) expect(kept.has(item.id), item.id).toBe(false);
  });
});

describe('a --base-url run over a live golden file with glossary, version_compare, table_split and templated_collection items', () => {
  let server: http.Server;
  let url = '';
  let previousSecret: string | undefined;
  const asked: string[] = [];
  const tmp: string[] = [];

  beforeAll(async () => {
    const sample = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'tests/fixtures/contracts/samples.json'), 'utf8')).samples.RagTrace;
    const trace = { ...sample, effective_config: { ...sample.effective_config, deployment_mode: 'multi-tenant' } };
    server = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => (raw += chunk));
      req.on('end', () => {
        const body = JSON.parse(raw) as { item_id?: string };
        if (body.item_id) asked.push(body.item_id);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ...trace, item_id: body.item_id ?? trace.item_id }));
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    previousSecret = process.env.RAG_EVAL_SECRET;
    process.env.RAG_EVAL_SECRET = 'x'.repeat(48);
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (previousSecret === undefined) delete process.env.RAG_EVAL_SECRET;
    else process.env.RAG_EVAL_SECRET = previousSecret;
    for (const dir of tmp) fs.rmSync(dir, { recursive: true, force: true });
  });

  test('every item gets a trace', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-q62-live-'));
    tmp.push(dir);
    const goldenPath = path.join(dir, 'live.jsonl');
    const items = liveItems();
    fs.writeFileSync(goldenPath, items.map((item) => `${JSON.stringify(item)}\n`).join(''));
    const { runEval } = await import('../eval/harness/run-eval.mts');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const result = await runEval({
        goldenPath,
        corpusDir: CORPUS_DIR,
        outDir: path.join(dir, 'out'),
        deploymentMode: 'single-tenant',
        tier: 'live',
        baseUrl: url,
        requestOptions: { user_id: USER_ID },
      });
      const traced = fs
        .readFileSync(result.tracesPath, 'utf8')
        .split('\n')
        .filter((line) => line.trim() !== '')
        .map((line) => (JSON.parse(line) as { item_id: string }).item_id);
      expect([...traced].sort()).toEqual(items.map((item) => item.id as string).sort());
    } finally {
      warn.mockRestore();
    }
  });
});
