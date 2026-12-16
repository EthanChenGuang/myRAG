import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { createFixtureDatabase, prepareFixtureHalfvec, seedRunHalfvec } from '../../eval/harness/pglite-supabase.mts';
import { serviceRoleRpc } from '../../eval/harness/two-tenant-v2.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import {
  DENSE_ARMS,
  DENSE_LEGS_FILE,
  DENSE_LEG_LIMIT,
  DenseLegError,
  EXACT_SCAN_CUTOFF,
  MANIFEST_FILE,
  assertGitIgnored,
  denseArmArgs,
  fixtureRpc,
  main,
  parseDenseLegArgs,
  runDenseLegs,
  type DenseLegItem,
} from '../../eval/harness/dense-leg-run.mts';

/**
 * VEC-06, D-08, D-17: the four-arm dense-leg harness command on the prechunked PGlite fixture (single-tenant, tenant s:default), with the
 * fixture tenant converted to the half-precision copy and marked ready, as a run with RAG_DENSE_STORAGE=halfvec prepares it.
 */
process.env.OPENAI_API_KEY ||= 'placeholder-openai-key';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'placeholder-service-role-key';
process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://127.0.0.1:9';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'placeholder-anon-key';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TENANT = 's:default';
const GOLDEN = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');

function goldenSample(count: number): { file: string; items: DenseLegItem[]; questions: string[] } {
  const lines = fs
    .readFileSync(GOLDEN, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .slice(0, count);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dense-leg-golden-'));
  const file = path.join(dir, 'golden.jsonl');
  fs.writeFileSync(file, `${lines.join('\n')}\n`);
  const parsed = lines.map((line) => JSON.parse(line) as { id: string; question: string; language: string });
  return { file, items: parsed.map((row) => ({ id: row.id, question: row.question, language: row.language })), questions: parsed.map((row) => row.question) };
}

async function halfvecStatus(db: PGlite, tenant: string): Promise<string> {
  const rows = await db.query<{ status: string }>('SELECT status FROM public.rag_halfvec_status($1)', [tenant]);
  return rows.rows[0]!.status;
}

describe('dense-leg harness command (VEC-06)', () => {
  let db: PGlite;
  const tmp: string[] = [];
  const outs: string[] = [];
  const sample = goldenSample(8);

  before(async () => {
    db = (await createFixtureDatabase({ deploymentMode: 'single-tenant', corpusDir: path.join(REPO_ROOT, 'eval/fixtures/corpus') })).db;
    tmp.push(path.dirname(sample.file));
  });

  after(async () => {
    await db?.close().catch(() => undefined);
    for (const dir of [...tmp, ...outs.map((out) => path.join(REPO_ROOT, out))]) fs.rmSync(dir, { recursive: true, force: true });
  });

  test('dense-leg-run --fixture writes one record per item and arm for the four arms, and prints counts and durations only', async () => {
    const out = `eval/out/dense-leg-test-${crypto.randomUUID().slice(0, 8)}`;
    outs.push(out);
    const lines: string[] = [];
    const io = { out: (line: string) => lines.push(line), err: (line: string) => lines.push(line) };
    const code = await main(['--fixture', '--golden', sample.file, '--tenant', TENANT, '--out', out], io, { fixtureDb: db });
    const manifestPath = path.join(REPO_ROOT, out, MANIFEST_FILE);
    const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
    assert.deepEqual(
      (manifest.arms ?? []).map((arm: { name: string }) => arm.name),
      ['F-ANN', 'H-ANN', 'F-EXACT', 'H-EXACT'],
      'the manifest names the four arms of 12-GATES.md in order',
    );
    assert.equal(code, 0, lines.join('\n'));
    assert.equal(manifest.iterative_scan, 'off');
    assert.equal(manifest.exact_scan_cutoff, EXACT_SCAN_CUTOFF);
    assert.equal(manifest.limit, DENSE_LEG_LIMIT);
    assert.equal(manifest.fixture, true);
    assert.equal(manifest.item_count, sample.items.length);
    assert.equal(manifest.halfvec.status, 'ready');
    assert.equal(manifest.halfvec.missing, 0);
    assert.equal(manifest.halfvec.orphans, 0);
    assert.equal(manifest.halfvec.index_valid, true);
    assert.equal(JSON.stringify(manifest).includes(TENANT), false, 'the manifest carries a tenant hash, never the key');
    const records = fs
      .readFileSync(path.join(REPO_ROOT, out, DENSE_LEGS_FILE), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    assert.equal(records.length, sample.items.length);
    for (const [index, record] of records.entries()) {
      assert.equal(record.item_id, sample.items[index]!.id);
      assert.equal(Object.hasOwn(record, 'question'), false);
      assert.deepEqual(Object.keys(record.arms), [...DENSE_ARMS]);
      for (const arm of DENSE_ARMS) {
        const leg = record.arms[arm];
        assert.equal(typeof leg.ms, 'number');
        assert.ok(leg.hits.length > 0 && leg.hits.length <= DENSE_LEG_LIMIT, `${arm} returns at most ${DENSE_LEG_LIMIT} hits`);
        assert.equal(leg.dense_mode, arm.endsWith('EXACT') ? 'exact' : 'ann');
        for (const hit of leg.hits) {
          assert.equal(typeof hit.chunk_id, 'string');
          assert.equal(typeof hit.similarity, 'number');
          assert.equal(typeof hit.content, 'string');
        }
      }
    }
    assert.ok(lines.some((line) => /\d+ item\(s\), 4 arm\(s\)/.test(line)), lines.join('\n'));
    for (const line of lines) {
      assert.equal(line.includes(TENANT), false, 'no tenant key on the console');
      for (const question of sample.questions) assert.equal(line.includes(question), false, 'no question on the console');
    }
  });

  test('the exact float4 arm equals a direct exact call, and the half-precision exact arm stays within the fixture cosine bound', async () => {
    const rpc = fixtureRpc(serviceRoleRpc(db));
    const result = await runDenseLegs({ rpc, tenantKey: TENANT, items: sample.items.slice(0, 3), embed: async (text) => embedText(text) });
    for (const [index, item] of result.items.entries()) {
      const vector = embedText(sample.items[index]!.question);
      const direct = await rpc.rpc('hybrid_search_chunks', denseArmArgs('F-EXACT', TENANT, vector, { iterativeScan: 'off' }));
      assert.equal(direct.error, null);
      const expected = (direct.data as Array<Record<string, unknown>>).filter((row) => row.leg === 'dense').map((row) => String(row.chunk_id));
      assert.deepEqual(
        item.arms['F-EXACT']!.hits.map((hit) => hit.chunk_id),
        expected,
      );
      const halfvec = new Map(item.arms['H-EXACT']!.hits.map((hit) => [hit.chunk_id, hit.similarity]));
      let paired = 0;
      for (const hit of item.arms['F-EXACT']!.hits) {
        const other = halfvec.get(hit.chunk_id);
        if (other === undefined) continue;
        paired += 1;
        assert.ok(Math.abs(other - hit.similarity) <= 0.002, `abs(delta cos) ${Math.abs(other - hit.similarity)}`);
      }
      assert.ok(paired > 0);
    }
    assert.equal(denseArmArgs('H-ANN', TENANT, [0.1], { iterativeScan: 'off' }).p_dense_storage, 'halfvec');
    assert.equal(Object.hasOwn(denseArmArgs('F-ANN', TENANT, [0.1], { iterativeScan: 'off' }), 'p_dense_storage'), false);
    assert.equal(denseArmArgs('F-EXACT', TENANT, [0.1], { iterativeScan: 'off' }).p_exact_scan_cutoff, EXACT_SCAN_CUTOFF);
    assert.equal(denseArmArgs('F-ANN', TENANT, [0.1], { iterativeScan: 'off' }).p_lexical_limit, 0);
  });

  test('a tenant whose copy is not ready is refused with halfvec_not_ready before any output; seedRunHalfvec not_ready stops at converting', async () => {
    const other = (await createFixtureDatabase({ deploymentMode: 'single-tenant', corpusDir: path.join(REPO_ROOT, 'eval/fixtures/corpus') })).db;
    try {
      const saved = process.env.RAG_DENSE_STORAGE;
      try {
        delete process.env.RAG_DENSE_STORAGE;
        assert.equal(await seedRunHalfvec({ db: other, sqlSha256: {} }, {}), null, 'float4: nothing prepared');
        assert.equal(await halfvecStatus(other, TENANT), 'absent');
        process.env.RAG_DENSE_STORAGE = 'halfvec';
        const inputs: Record<string, string> = {};
        const report = await seedRunHalfvec({ db: other, sqlSha256: inputs }, { prepare: 'not_ready' });
        assert.equal(report?.prepare, 'not_ready');
        assert.ok(Object.hasOwn(inputs, 'halfvec:not_ready'));
      } finally {
        if (saved === undefined) delete process.env.RAG_DENSE_STORAGE;
        else process.env.RAG_DENSE_STORAGE = saved;
      }
      assert.equal(await halfvecStatus(other, TENANT), 'converting');
      await assert.rejects(
        runDenseLegs({ rpc: fixtureRpc(serviceRoleRpc(other)), tenantKey: TENANT, items: sample.items, embed: async (text) => embedText(text) }),
        (error: unknown) => error instanceof DenseLegError && error.code === 'halfvec_not_ready',
      );
      await prepareFixtureHalfvec(other, [TENANT], 'ready');
      assert.equal(await halfvecStatus(other, TENANT), 'ready');
    } finally {
      await other.close().catch(() => undefined);
    }
  });

  test('arguments: tenant keys, iterative scan, limits and output directories are checked', () => {
    assert.equal(parseDenseLegArgs(['--golden', 'g', '--tenant', TENANT, '--out', 'eval/out/x']).iterativeScan, 'off');
    assert.equal(parseDenseLegArgs(['--golden', 'g', '--tenant', TENANT, '--out', 'o', '--iterative-scan', 'relaxed_order']).iterativeScan, 'relaxed_order');
    assert.equal(parseDenseLegArgs(['--golden', 'g', '--tenant', TENANT, '--out', 'o', '--fixture']).fixture, true);
    for (const argv of [
      ['--golden', 'g', '--tenant', 'not-a-key', '--out', 'o'],
      ['--golden', 'g', '--tenant', TENANT, '--out', 'o', '--iterative-scan', 'on'],
      ['--golden', 'g', '--tenant', TENANT, '--out', 'o', '--limit', '500'],
      ['--golden', 'g', '--tenant', TENANT],
    ]) {
      assert.throws(() => parseDenseLegArgs(argv), (error: unknown) => error instanceof DenseLegError && error.code === 'bad_arguments');
    }
    assert.throws(() => assertGitIgnored('eval/config/dense', REPO_ROOT), (error: unknown) => error instanceof DenseLegError && error.code === 'out_not_ignored');
    assert.doesNotThrow(() => assertGitIgnored('eval/out/dense', REPO_ROOT));
  });

  test('without --fixture the command refuses without the service-role environment', async () => {
    const saved = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY };
    const lines: string[] = [];
    try {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      const io = { out: (line: string) => lines.push(line), err: (line: string) => lines.push(line) };
      assert.equal(await main(['--golden', sample.file, '--tenant', TENANT, '--out', 'eval/out/dense-refused'], io), 1);
      assert.equal(await main(['--golden', sample.file, '--tenant', 'bad', '--out', 'eval/out/dense-refused'], io), 2);
    } finally {
      if (saved.url !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = saved.url;
      if (saved.key !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = saved.key;
    }
    assert.ok(lines.some((line) => line.includes('refused')));
  });
});
