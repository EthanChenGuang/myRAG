import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { buildIngestFixtureDatabase } from '../../eval/harness/ingest-mode.mts';
import { createFixtureDatabase, type FixtureDatabase } from '../../eval/harness/pglite-supabase.mts';

/**
 * Plan 06.2-31 (D-09, P-25): the isolated q62 tenant holds, per fixture language, one rule document in two versions with distinct
 * effective dates, the older one superseded, in both fixture modes; with versions all the sub-question for the earlier period reaches
 * the superseded version, with versions current only the current one is retrieved.
 */
const ROOT = process.cwd();
const CORPUS_DIR = path.join(ROOT, 'eval/fixtures/corpus');
const GOLDEN = path.join(ROOT, 'eval/fixtures/golden.jsonl');
const Q62_USER_ID = '00000000-0000-4000-8000-0000000006a2';
const EVAL_SECRET = 'q62-version-compare-eval-secret-00000000';
const LANGUAGES = ['zh', 'en', 'it'] as const;
// The committed item whose question the rewrite gate routes to decompose (R3_COMPARISON, R6_COMPOUND), so its scripted
// sub-questions with a version scope per period run.
const ITEM_ID = 'zh-version-compare-003';
const CURRENT_PROBE_ID = 'q62-version-probe-current-zh-01';
const EARLIER = '按照 2024 年版奎隆系泊规程';
const LATER = '按照 2025 年版奎隆系泊规程';
const Q62_FILE = /^q62-[a-z-]+\.(zh|en|it)\.md$/;
const RUN_CONFIG = {
  name: 'q62-31-version-scope-probe',
  env: {
    RAG_PIPELINE: 'v2',
    RAG_QUERY_LAYER: 'true',
    RAG_QUERY_DECOMPOSE: 'true',
    RAG_QUERY_SUBQ_FILTERS: 'true',
    RAG_VERSION_SCOPE: 'true',
    RAG_LEXICAL_SEARCH: 'true',
  },
  overrides: null,
};

/** The build exposes its q62 tenant as FixtureDatabase.q62Tenant. */
type Q62Fixture = FixtureDatabase;

interface VersionRow {
  id: string;
  version: number;
  is_current: boolean;
  status: string;
  superseded_by: string | null;
  lineage_id: string | null;
  effective_from: string | null;
  effective_to: string | null;
}

interface ChunkStats {
  document_id: string;
  n: number;
  dated: number;
  current: number;
}

interface TraceChunk {
  document_name?: string | null;
  content: string;
}

interface TraceLine {
  item_id: string;
  candidates: TraceChunk[];
  kept: TraceChunk[];
  query_plan?: {
    sub_question_specs?: Array<{ filter: { versions?: unknown } | null }>;
    filter_trace?: Array<{ index: number; status: string }>;
  } | null;
}

async function assertTwoVersions(fixture: Q62Fixture, tenantKey: string): Promise<void> {
  const tenant = fixture.q62Tenant;
  assert.ok(tenant, 'the build exposes its q62 tenant');
  for (const language of LANGUAGES) {
    const filename = `q62-version-policy.${language}.md`;
    const rows: { rows: VersionRow[] } = await tenant.db.query<VersionRow>(
      `SELECT id::text, version, is_current, status, superseded_by::text, lineage_id::text, effective_from::text, effective_to::text
         FROM documents WHERE filename = $1 AND tenant_key = $2 ORDER BY version`,
      [filename, tenantKey],
    );
    assert.equal(rows.rows.length, 2, `${filename}: two versions`);
    const [older, newer] = rows.rows;
    assert.deepEqual([older.version, newer.version], [1, 2], filename);
    assert.ok(older.lineage_id && older.lineage_id === newer.lineage_id, `${filename}: one lineage`);
    assert.deepEqual(
      { current: older.is_current, status: older.status, supersededBy: older.superseded_by, from: older.effective_from, to: older.effective_to },
      { current: false, status: 'ready', supersededBy: newer.id, from: '2024-01-01', to: '2024-12-31' },
      `${filename}: the older version is superseded by the newer one`,
    );
    assert.deepEqual(
      { current: newer.is_current, status: newer.status, supersededBy: newer.superseded_by, from: newer.effective_from, to: newer.effective_to },
      { current: true, status: 'ready', supersededBy: null, from: '2025-01-01', to: null },
      `${filename}: the newer version is current`,
    );
    const chunks: { rows: ChunkStats[] } = await tenant.db.query<ChunkStats>(
      `SELECT c.document_id::text, count(*)::int AS n,
              count(*) FILTER (WHERE c.effective_from IS NOT DISTINCT FROM d.effective_from AND c.effective_to IS NOT DISTINCT FROM d.effective_to)::int AS dated,
              count(*) FILTER (WHERE c.is_current)::int AS current
         FROM document_chunks c JOIN documents d ON d.id = c.document_id
        WHERE d.filename = $1 AND d.tenant_key = $2 GROUP BY c.document_id`,
      [filename, tenantKey],
    );
    const byDocument = new Map<string, ChunkStats>(chunks.rows.map((row: ChunkStats) => [row.document_id, row]));
    for (const row of [older, newer]) {
      const stats: ChunkStats | undefined = byDocument.get(row.id);
      assert.ok(stats && stats.n > 0, `${filename} v${row.version} has chunks`);
      assert.equal(stats.dated, stats.n, `${filename} v${row.version}: every chunk carries the document's effective dates`);
      assert.equal(stats.current, row.is_current ? stats.n : 0, `${filename} v${row.version}: chunk currency follows the document`);
    }
  }
  const main = await fixture.db.query<{ n: number }>("SELECT count(*)::int AS n FROM documents WHERE filename LIKE 'q62-version-policy.%'");
  assert.equal(main.rows[0]?.n, 0, 'the main fixture tenant holds no version document');
}

async function closeFixture(fixture: Q62Fixture | undefined): Promise<void> {
  if (!fixture) return;
  await fixture.q62Tenant?.db.close().catch(() => undefined);
  await fixture.edge?.close();
  await fixture.db.close().catch(() => undefined);
}

/** The committed item (versions all) and a probe of the same question asking for current versions only. */
function probeGolden(dir: string): string {
  const line = fs
    .readFileSync(GOLDEN, 'utf8')
    .split('\n')
    .find((candidate) => candidate.includes(`"id": "${ITEM_ID}"`));
  assert.ok(line, `${ITEM_ID} is in the golden file`);
  const item = JSON.parse(line) as Record<string, unknown> & { retrieval_filters: Record<string, unknown> };
  const current = { ...item, id: CURRENT_PROBE_ID, retrieval_filters: { ...item.retrieval_filters, versions: 'current' } };
  const file = path.join(dir, 'golden.jsonl');
  fs.writeFileSync(file, `${JSON.stringify(item)}\n${JSON.stringify(current)}\n`);
  return file;
}

function runProbe(fixtureMode: 'prechunked' | 'ingest', dir: string): Map<string, TraceLine> {
  const config = path.join(dir, 'run-config.json');
  fs.writeFileSync(config, JSON.stringify(RUN_CONFIG));
  const out = path.join(dir, 'out');
  const run = spawnSync(
    process.execPath,
    ['--import', 'tsx', 'eval/harness/run-smoke.mts', '--fixture-mode', fixtureMode, '--golden', probeGolden(dir), '--run-config', config, '--no-gate', '--out', out],
    { cwd: ROOT, encoding: 'utf8', timeout: 900_000, env: { ...process.env } },
  );
  assert.equal(run.status, 0, `run-smoke ${fixtureMode} failed: ${run.stderr.slice(-2000)}`);
  const traces = new Map<string, TraceLine>();
  for (const text of fs.readFileSync(path.join(out, 'traces.jsonl'), 'utf8').split('\n')) {
    if (text.trim() === '') continue;
    const trace = JSON.parse(text) as TraceLine;
    traces.set(trace.item_id, trace);
  }
  return traces;
}

function assertVersionScopes(traces: Map<string, TraceLine>): void {
  const all = traces.get(ITEM_ID);
  const current = traces.get(CURRENT_PROBE_ID);
  assert.ok(all && current, 'both items have a trace');
  const texts = (trace: TraceLine) => trace.candidates.map((chunk) => chunk.content);
  for (const chunk of [...all.candidates, ...current.candidates]) {
    assert.match(String(chunk.document_name ?? ''), Q62_FILE, 'every candidate comes from the q62 tenant');
  }
  const specs = all.query_plan?.sub_question_specs ?? [];
  assert.deepEqual(
    specs.map((spec) => spec.filter?.versions ?? null),
    [{ to: '2024-12-31' }, 'current'],
    'versions all: one sub-question per period, each with its version scope',
  );
  assert.deepEqual(
    (all.query_plan?.filter_trace ?? []).map((entry) => entry.status),
    ['applied', 'applied'],
    'versions all: both period scopes are applied',
  );
  assert.ok(texts(all).some((text) => text.includes(EARLIER)), 'versions all: the earlier-period sub-question retrieves the superseded version');
  assert.ok(texts(all).some((text) => text.includes(LATER)), 'versions all: the current version is retrieved too');
  assert.ok(texts(current).some((text) => text.includes(LATER)), 'versions current: the current version is retrieved');
  assert.ok(!texts(current).some((text) => text.includes(EARLIER)), 'versions current: the superseded version is not retrieved');
}

describe('prechunked mode: two versions per language with distinct effective dates', () => {
  const fixtures: Q62Fixture[] = [];
  after(async () => {
    for (const fixture of fixtures) await closeFixture(fixture);
  });

  for (const deploymentMode of ['single-tenant', 'multi-tenant'] as const) {
    test(`${deploymentMode}: the older version is superseded and not current, both carry their effective dates`, async () => {
      const fixture = (await createFixtureDatabase({ deploymentMode, corpusDir: CORPUS_DIR, fixtureMode: 'prechunked', q62: true } as Parameters<
        typeof createFixtureDatabase
      >[0])) as Q62Fixture;
      fixtures.push(fixture);
      await assertTwoVersions(fixture, deploymentMode === 'multi-tenant' ? `u:${Q62_USER_ID}` : 's:default');
    });
  }

  test('versions all reaches the superseded version through the earlier-period sub-question; versions current does not', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'q62-version-prechunked-'));
    try {
      assertVersionScopes(runProbe('prechunked', dir));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('ingest mode: two uploads of the same filename publish a superseded and a current version', () => {
  let fixture: Q62Fixture | undefined;

  before(async () => {
    fixture = (await buildIngestFixtureDatabase({
      deploymentMode: 'single-tenant',
      corpusDir: CORPUS_DIR,
      processEnv: { RAG_EVAL_SECRET: EVAL_SECRET },
      q62: true,
    } as Parameters<typeof buildIngestFixtureDatabase>[0])) as Q62Fixture;
  });

  after(async () => {
    await closeFixture(fixture);
  });

  test('the older version is superseded and not current, both carry their effective dates', async () => {
    assert.ok(fixture);
    await assertTwoVersions(fixture, 's:default');
  });

  test('versions all reaches the superseded version through the earlier-period sub-question; versions current does not', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'q62-version-ingest-'));
    try {
      assertVersionScopes(runProbe('ingest', dir));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
