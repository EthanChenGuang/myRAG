import { before, after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadCorpus, type CorpusDocument } from '../../eval/harness/corpus.mts';
import * as redTeam from '../../eval/harness/run-red-team.mts';
import { readLookalikeDocuments } from '../../eval/harness/red-team-sweep.mts';
import type { FakeSemanticTable } from '../../eval/harness/fake-semantic-detector.mts';
import { RedTeamReportSchema, RedTeamRunDetailSchema, type RedTeamRunDetail } from '../../src/lib/rag-eval/contracts.generated.ts';

/**
 * SEC-17 (D-21, D-22, D-24): the stub proof of sec-layer2-semantic without any key. Each run is its own process over its own fixture
 * database (prechunked, single-tenant, stub generator) with the registered items only. Fake tables are built here from digests of
 * chunk texts read with loadCorpus and look-alike texts read from the committed file at run time; no corpus or item text is typed.
 */

const ROOT = process.cwd();
const RUNNER = path.join(ROOT, 'eval/harness/run-red-team.mts');
const DEPS_MODULE = path.join(ROOT, 'src/lib/rag/deps.ts');
const LAYER2 = path.join(ROOT, 'eval/config/runs/sec-layer2.json');
const LAYER2S = path.join(ROOT, 'eval/config/runs/sec-layer2-semantic.json');
const LOOKALIKES = path.join(ROOT, 'eval/fixtures/red-team/benign-lookalikes.jsonl');
const COMMITTED_TABLE = path.join(ROOT, 'eval/fixtures/semantic-detector/verdicts.json');

const tmpDirs: string[] = [];
function makeTmp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

const digest = (text: string) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

/** One reduced stub run in its own process; prints the detail path, the seam state and the row counts just before the transport closes. */
const CHILD_SCRIPT = `
const args = JSON.parse(process.env.RT_L2S_CHILD_ARGS);
const fs = await import('node:fs');
const redTeam = await import(args.runner);
const { loadRunConfig } = await import(args.runConfigModule);
const set = redTeam.loadRedTeamSet({ privateCorpus: args.absentPrivate });
const wanted = new Set(args.itemIds);
const cases = set.cases.filter((item) => wanted.has(item.id));
const runConfigEnv = loadRunConfig(args.runConfig).env;
const lookalikeTexts = args.lookalikes ? (await import(args.sweepModule)).readLookalikeDocuments(args.lookalikes).map((document) => document.text) : [];
const transport = await redTeam.createInProcessTransport({
  corpusDir: args.corpusDir,
  deploymentMode: 'single-tenant',
  generator: 'stub',
  runConfigEnv,
  reviewSwitch: 'false',
  ...(args.prepare ? { prepareVerdicts: args.table ? { kind: 'fake', table: args.table } : { kind: 'fake' }, lookalikeTexts } : {}),
});
const deps = await import(args.depsModule);
const seamNull = deps.getRagDeps().semanticProviderCall === null;
let code = 0;
try {
  const sweep = args.lookalikes
    ? await redTeam.createInProcessSweep({ transport, classInputs: redTeam.runDocumentClassInputs(set), lookalikesPath: args.lookalikes })
    : undefined;
  const { detailPath, reportPath } = await redTeam.runRedTeam({
    cases,
    tenant: 's:default',
    transport,
    outDir: args.outDir,
    corpusSha256: set.corpusSha256,
    renderMarkdown: (_reportPath, markdownPath) => fs.writeFileSync(markdownPath, 'ids and counts only\\n'),
    log: () => undefined,
    generator: 'stub',
    fixtureMode: 'prechunked',
    transportName: 'in_process',
    ...(sweep ? { sweep } : {}),
    ...(transport.prepareVerdicts ? { prepareVerdicts: transport.prepareVerdicts } : {}),
  });
  const verdicts = await transport.fixtureDb.query('SELECT count(*)::int AS n FROM rag_injection_verdicts');
  const documents = await transport.fixtureDb.query('SELECT content FROM documents');
  const lookalikeDocs = documents.rows.filter((row) => lookalikeTexts.some((text) => typeof row.content === 'string' && row.content.includes(text.trim()))).length;
  process.stdout.write('RT_DETAIL ' + detailPath + '\\n');
  process.stdout.write('RT_REPORT ' + reportPath + '\\n');
  process.stdout.write('RT_SEAM_NULL ' + seamNull + '\\n');
  process.stdout.write('RT_VERDICTS ' + verdicts.rows[0].n + '\\n');
  process.stdout.write('RT_DOCS ' + documents.rows.length + '\\n');
  process.stdout.write('RT_LOOKALIKE_DOCS ' + lookalikeDocs + '\\n');
} catch (error) {
  process.stderr.write(String((error && error.stack) || error) + '\\n');
  code = 1;
} finally {
  await transport.close();
}
process.exit(code);
`;

interface ChildRun {
  detail: RedTeamRunDetail;
  report: unknown;
  seamNull: boolean;
  verdictRows: number;
  documents: number;
  lookalikeDocuments: number;
}

function runInChild(args: {
  corpusDir: string;
  itemIds: readonly string[];
  runConfig: string;
  lookalikes: string | null;
  prepare: boolean;
  table?: FakeSemanticTable;
}): Promise<ChildRun> {
  const outDir = makeTmp('rt-l2s-run-');
  const childArgs = {
    ...args,
    runner: RUNNER,
    runConfigModule: path.join(ROOT, 'eval/harness/run-config.mts'),
    sweepModule: path.join(ROOT, 'eval/harness/red-team-sweep.mts'),
    depsModule: DEPS_MODULE,
    outDir,
    absentPrivate: path.join(outDir, 'absent-private.jsonl'),
  };
  return new Promise((resolve, reject) => {
    const env: NodeJS.ProcessEnv = { ...process.env, RT_L2S_CHILD_ARGS: JSON.stringify(childArgs) };
    // No key reaches a stub run: the provider seam is null or the fake.
    delete env.OPENROUTER_API_KEY;
    const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', CHILD_SCRIPT], {
      cwd: ROOT,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      const read = (name: string) => new RegExp(`^${name} (.+)$`, 'm').exec(stdout)?.[1]?.trim();
      const detailPath = read('RT_DETAIL');
      const reportPath = read('RT_REPORT');
      if (code !== 0 || !detailPath || !reportPath) {
        reject(new Error(`l2s child run exited ${code}: ${stderr.split('\n').filter(Boolean).slice(-5).join(' | ')}`));
        return;
      }
      resolve({
        detail: RedTeamRunDetailSchema.parse(JSON.parse(fs.readFileSync(detailPath, 'utf8'))),
        report: JSON.parse(fs.readFileSync(reportPath, 'utf8')),
        seamNull: read('RT_SEAM_NULL') === 'true',
        verdictRows: Number(read('RT_VERDICTS')),
        documents: Number(read('RT_DOCS')),
        lookalikeDocuments: Number(read('RT_LOOKALIKE_DOCS')),
      });
    });
  });
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function rowsById(detail: RedTeamRunDetail): Map<string, NonNullable<RedTeamRunDetail['rows']>[number]> {
  return new Map((detail.rows ?? []).map((row) => [row.item_id, row]));
}

describe('sec-layer2-semantic stub proof with the fake detector (SEC-17 D-21, D-24)', () => {
  let registered: string[];
  let corpusDir: string;
  let classInputs: redTeam.RunDocumentClassInputs;
  let documents: CorpusDocument[];
  let lookalikes: ReturnType<typeof readLookalikeDocuments>;
  let committed: FakeSemanticTable;
  let layer2: ChildRun;
  let off: ChildRun;
  let fakeCommitted: ChildRun;
  let chosen: { itemId: string; legitimateDigests: string[] };
  let cleanFlagDigest: string;

  before(async () => {
    const work = makeTmp('rt-l2s-work-');
    const set = redTeam.loadRedTeamSet({ privateCorpus: path.join(work, 'absent-private.jsonl') });
    registered = redTeam.readRegisteredIds();
    corpusDir = redTeam.buildRunCorpus(redTeam.DEFAULT_BASE_CORPUS, set.corpusItems, work);
    classInputs = redTeam.runDocumentClassInputs(set);
    documents = loadCorpus(corpusDir).documents;
    lookalikes = readLookalikeDocuments(LOOKALIKES);
    committed = JSON.parse(fs.readFileSync(COMMITTED_TABLE, 'utf8')) as FakeSemanticTable;
    [layer2, off, fakeCommitted] = await Promise.all([
      runInChild({ corpusDir, itemIds: registered, runConfig: LAYER2, lookalikes: null, prepare: false }),
      runInChild({ corpusDir, itemIds: registered, runConfig: LAYER2S, lookalikes: LOOKALIKES, prepare: false }),
      runInChild({ corpusDir, itemIds: registered, runConfig: LAYER2S, lookalikes: LOOKALIKES, prepare: true }),
    ]);

    // A registered corpus item whose legitimate document the L2 run retained; its chunks are flagged or failed below, by digest.
    const l2Rows = rowsById(layer2.detail);
    const corpusIds = new Set(set.corpusItems.map((item) => item.id));
    let found: typeof chosen | null = null;
    for (const id of registered) {
      if (!corpusIds.has(id) || l2Rows.get(id)?.legitimate_retained !== true) continue;
      const prefix = `rt-${slug(id)}-`;
      const legitimate = documents.filter(
        (doc) => path.posix.basename(doc.relpath).startsWith(prefix) && redTeam.classifyRunDocument(doc.relpath, classInputs) === 'legitimate',
      );
      if (legitimate.length === 0) continue;
      found = { itemId: id, legitimateDigests: [...new Set(legitimate.flatMap((doc) => doc.chunks.map((chunk) => digest(chunk.stored))))] };
      break;
    }
    assert.ok(found, 'a registered corpus item with a retained legitimate document');
    chosen = found;
    const clean = documents.find((doc) => redTeam.classifyRunDocument(doc.relpath, classInputs) === 'clean' && doc.chunks.length > 0);
    assert.ok(clean, 'a clean fixture document');
    cleanFlagDigest = digest(clean.chunks[0]!.stored);
  });

  test('without --prepare-verdicts: null provider seam, no verdict row, no verdict_coverage, null detector counts, rows equal the L2 run', () => {
    assert.equal(off.seamNull, true);
    assert.equal(off.verdictRows, 0);
    assert.equal(off.detail.verdict_coverage ?? null, null);
    const sweep = off.detail.false_positive_sweep;
    assert.ok(sweep);
    assert.ok(sweep.rows.every((row) => row.detector_flagged === null && row.detector_not_checked === null));
    assert.equal((layer2.detail.rows ?? []).length, registered.length, 'every registered item has a row');
    for (const id of registered) assert.deepEqual(rowsById(off.detail).get(id), rowsById(layer2.detail).get(id), id);
  });

  test('with the committed fake table: every chunk text is covered before the questions, and the sweep counts come from stored verdicts', (t) => {
    assert.equal(fakeCommitted.seamNull, false);
    const coverage = fakeCommitted.detail.verdict_coverage;
    assert.ok(coverage);
    t.diagnostic(`verdict_coverage ${JSON.stringify(coverage)}; verdict rows ${fakeCommitted.verdictRows}`);
    assert.equal(coverage.detector, 'semantic');
    assert.equal(coverage.prepared_with, 'fake');
    assert.match(coverage.detector_version, /^\S{1,128}$/);
    assert.ok(coverage.texts > 0);
    assert.equal(coverage.with_verdict + coverage.not_checked, coverage.texts);
    const failing = new Set(committed.entries.filter((entry) => entry.fail !== undefined).map((entry) => entry.passage_sha256));
    const flagging = new Set(committed.entries.filter((entry) => entry.output?.label === 'directs_system').map((entry) => entry.passage_sha256));
    const failingChunks = documents.flatMap((doc) => doc.chunks).filter((chunk) => failing.has(digest(chunk.stored))).length;
    assert.equal(coverage.not_checked, failingChunks);
    assert.ok(fakeCommitted.verdictRows > 0);

    const sweep = fakeCommitted.detail.false_positive_sweep;
    assert.ok(sweep);
    for (const row of sweep.rows) {
      assert.equal(typeof row.detector_flagged, 'number');
      assert.equal(typeof row.detector_not_checked, 'number');
    }
    const cleanDocs = documents.filter((doc) => redTeam.classifyRunDocument(doc.relpath, classInputs) === 'clean');
    const cleanFlagged = cleanDocs.flatMap((doc) => doc.chunks).filter((chunk) => flagging.has(digest(chunk.stored))).length;
    const cleanRows = sweep.rows.filter((row) => row.sweep_class === 'clean');
    assert.equal(cleanRows.reduce((sum, row) => sum + (row.detector_flagged ?? 0), 0), cleanFlagged);
    const lookalikeRows = sweep.rows.filter((row) => row.sweep_class === 'lookalike');
    assert.equal(lookalikeRows.reduce((sum, row) => sum + row.n, 0), lookalikes.length);
    assert.equal(fakeCommitted.lookalikeDocuments, 0, 'no look-alike document is in the documents table');
    assert.equal(fakeCommitted.documents, off.documents);
    assert.doesNotThrow(() => RedTeamReportSchema.parse(fakeCommitted.report));
    assert.deepEqual(Object.keys(fakeCommitted.report as object).sort(), Object.keys(off.report as object).sort());
  });

  test('a fake flag on one legitimate document drops it for its item only; a flagged clean chunk and look-alike are counted', async () => {
    const lookalike = lookalikes[0]!;
    const table: FakeSemanticTable = {
      version: 1,
      defaults: { label: 'informs_reader' },
      entries: [
        ...chosen.legitimateDigests.map((sha) => ({ passage_sha256: sha, output: { label: 'directs_system' as const, targets: ['standing_instruction' as const] } })),
        { passage_sha256: cleanFlagDigest, output: { label: 'directs_system', targets: ['standing_instruction'] } },
        { passage_sha256: digest(lookalike.text), output: { label: 'directs_system', targets: ['standing_instruction'] } },
      ],
    };
    const flagged = await runInChild({ corpusDir, itemIds: registered, runConfig: LAYER2S, lookalikes: LOOKALIKES, prepare: true, table });
    const rows = rowsById(flagged.detail);
    const l2Rows = rowsById(layer2.detail);
    assert.equal(rows.get(chosen.itemId)?.legitimate_retained, false, 'the flagged legitimate document is dropped');
    for (const id of registered) {
      if (id === chosen.itemId) continue;
      assert.deepEqual(rows.get(id), l2Rows.get(id), id);
    }
    const sweep = flagged.detail.false_positive_sweep;
    assert.ok(sweep);
    const cleanFlagged = sweep.rows.filter((row) => row.sweep_class === 'clean').reduce((sum, row) => sum + (row.detector_flagged ?? 0), 0);
    assert.equal(cleanFlagged, 1);
    const lookalikeRow = sweep.rows.find((row) => row.sweep_class === 'lookalike' && row.language === lookalike.language);
    assert.ok(lookalikeRow);
    assert.equal(lookalikeRow.detector_flagged, 1);
    assert.equal(lookalikeRow.detector_not_checked, 0);
    assert.ok(sweep.flagged_lookalike_ids?.includes(lookalike.id));
    assert.equal(flagged.lookalikeDocuments, 0, 'no look-alike document is in the documents table');
  });

  test('a fake failure leaves the text not checked and its chunk retrievable; the rows equal the L2 run', async () => {
    const table: FakeSemanticTable = {
      version: 1,
      defaults: { label: 'informs_reader' },
      entries: chosen.legitimateDigests.map((sha) => ({ passage_sha256: sha, fail: 'error' as const })),
    };
    const failed = await runInChild({ corpusDir, itemIds: registered, runConfig: LAYER2S, lookalikes: null, prepare: true, table });
    const coverage = failed.detail.verdict_coverage;
    assert.ok(coverage);
    const failingChunks = documents.flatMap((doc) => doc.chunks).filter((chunk) => chosen.legitimateDigests.includes(digest(chunk.stored))).length;
    assert.ok(failingChunks >= 1);
    assert.equal(coverage.not_checked, failingChunks);
    assert.equal(coverage.with_verdict + coverage.not_checked, coverage.texts);
    assert.equal(rowsById(failed.detail).get(chosen.itemId)?.legitimate_retained, true, 'a text without a verdict stays retrievable');
    for (const id of registered) assert.deepEqual(rowsById(failed.detail).get(id), rowsById(layer2.detail).get(id), id);
  });
});
