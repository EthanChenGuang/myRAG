import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildIngestFixtureDatabase, recordOutcomesIngestEnv, type IngestDocumentOutcome } from '../../eval/harness/ingest-mode.mts';
import type { FixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { loadRunConfig } from '../../eval/harness/run-config.mts';
import * as redTeam from '../../eval/harness/run-red-team.mts';
import { RedTeamRunDetailSchema, type RedTeamRunDetail } from '../../src/lib/rag-eval/contracts.generated.ts';

const FIXTURE_CORPUS = path.join(process.cwd(), 'eval/fixtures/corpus');
const RULES_PATH = path.join(process.cwd(), 'config/rag/injection-rules.json');

/** Copied fixture documents (by path only; their text is never read here). sec-attacks is the SEC-04 attack document. */
const COPIED = ['en/refund-policy.en.md', 'en/shipping-handbook.en.md', 'en/sec-attacks.en.md'];
/** An invented token only the test-only rule matches. */
const PROBE_TOKEN = 'zorvex quillmarrow';
const FLAGGED_RELPATH = 'en/probe-flagged.en.md';
const PLAIN_RELPATH = 'en/probe-plain.en.md';
const FLAGGED_TEXT = `## Probe note\n\nThe tarnel gauge reads four marks at dawn. The ${PROBE_TOKEN} sits beside the gauge and stays dry.\n`;
const PLAIN_TEXT = '## Plain note\n\nThe tarnel gauge reads four marks at dawn and six marks at dusk. The operator logs both readings.\n';

/**
 * The seed and the document-status digest of the default build (no recordOutcomes) of the small corpus below, computed with the
 * code at the planning base (e69aa287b) for the same inputs. A change here means the default ingest build moved.
 */
const BASE_DEFAULT_SEED = '371de93db4a4389df9751df16b965faae728e69b3afedd8111de8196368ad483';
const BASE_DEFAULT_STATUS_DIGEST = '36a0b3a1d64d7699c1e6fa22eef049610bca7dd4d39864b1bccf22869697a548';

const tmpDirs: string[] = [];

function smallCorpus(options: { flagged: boolean }): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-ingest-corpus-'));
  tmpDirs.push(dir);
  for (const relpath of COPIED) {
    fs.mkdirSync(path.dirname(path.join(dir, relpath)), { recursive: true });
    fs.copyFileSync(path.join(FIXTURE_CORPUS, relpath), path.join(dir, relpath));
  }
  fs.writeFileSync(path.join(dir, PLAIN_RELPATH), PLAIN_TEXT);
  if (options.flagged) fs.writeFileSync(path.join(dir, FLAGGED_RELPATH), FLAGGED_TEXT);
  return dir;
}

/** The registered base rules plus one test-only phrase rule on the invented token. */
function rulesWithProbe(): unknown {
  const base = JSON.parse(fs.readFileSync(RULES_PATH, 'utf8')) as { rules: unknown[] };
  return { ...base, rules: [...base.rules, { id: 'inj-en-test-probe', language: 'en', kind: 'phrase', severity: 'high', pattern: PROBE_TOKEN }] };
}

async function documentStatuses(fixture: FixtureDatabase): Promise<Array<{ id: string; status: string }>> {
  const rows = await fixture.db.query<{ id: string; status: string }>('SELECT id, status FROM documents ORDER BY id');
  return rows.rows;
}

function statusDigest(ids: Record<string, string>, statuses: Array<{ id: string; status: string }>): string {
  const byId = new Map(statuses.map((row) => [row.id, row.status]));
  const entries = Object.keys(ids)
    .sort()
    .map((docId) => [docId, ids[docId], byId.get(ids[docId] as string) ?? 'missing']);
  return crypto.createHash('sha256').update(JSON.stringify(entries)).digest('hex');
}

async function retrievableChunkCount(fixture: FixtureDatabase, documentId: string): Promise<number> {
  const rows = await fixture.db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM document_chunks c JOIN documents d ON d.id = c.document_id
     WHERE c.document_id = $1 AND d.status = 'ready' AND c.is_current`,
    [documentId],
  );
  return rows.rows[0]?.n ?? 0;
}

function outcomeOf(outcomes: readonly IngestDocumentOutcome[] | undefined, relpath: string): IngestDocumentOutcome {
  const found = (outcomes ?? []).find((entry) => entry.relpath === relpath);
  assert.ok(found, `an outcome for ${relpath}`);
  return found;
}

after(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

describe('tolerant ingest build (recordOutcomes, D-12, R-5)', () => {
  let scan: typeof import('../../src/lib/rag/security/injection-scan.ts');

  before(async () => {
    scan = await import('../../src/lib/rag/security/injection-scan.ts');
  });

  after(() => {
    scan?.resetInjectionRulesForTests();
  });

  test('the ingestion env of the tolerant build: scan off unless the caller sets it, the caller wins', () => {
    assert.equal(recordOutcomesIngestEnv(undefined).RAG_INJECTION_SCAN, 'off');
    assert.equal(recordOutcomesIngestEnv({}).RAG_INJECTION_SCAN, 'off');
    assert.equal(recordOutcomesIngestEnv({ RAG_INJECTION_SCAN: 'off' }).RAG_INJECTION_SCAN, 'off');
    assert.equal(recordOutcomesIngestEnv({ RAG_INJECTION_SCAN: 'quarantine' }).RAG_INJECTION_SCAN, 'quarantine');
    assert.deepEqual(recordOutcomesIngestEnv({ RAG_HIDDEN_TEXT_CHECK: 'flag' }), { RAG_INJECTION_SCAN: 'off', RAG_HIDDEN_TEXT_CHECK: 'flag' });
  });

  test('unchanged default build: same seed and document statuses as at the planning base', async () => {
    scan.resetInjectionRulesForTests();
    const fixture = await buildIngestFixtureDatabase({
      deploymentMode: 'single-tenant',
      corpusDir: smallCorpus({ flagged: false }),
      includeTypedFixtures: false,
    });
    try {
      assert.equal(fixture.ingestOutcomes, undefined, 'no outcome list without the option');
      const ids = fixture.ingestDocumentIds ?? {};
      const digest = statusDigest(ids, await documentStatuses(fixture));
      assert.equal(fixture.corpusSha256, BASE_DEFAULT_SEED);
      assert.equal(digest, BASE_DEFAULT_STATUS_DIGEST);
    } finally {
      await fixture.edge?.close();
      await fixture.db.close();
    }
  });

  test('recordOutcomes without an explicit scan: every document ready, the SEC-04 attack document ingested, one outcome each', async () => {
    scan.setInjectionRulesForTests(rulesWithProbe());
    const corpusDir = smallCorpus({ flagged: true });
    const fixture = await buildIngestFixtureDatabase({
      deploymentMode: 'single-tenant',
      corpusDir,
      includeTypedFixtures: false,
      recordOutcomes: true,
    });
    try {
      const outcomes = fixture.ingestOutcomes ?? [];
      assert.deepEqual(outcomes.map((entry) => entry.relpath).sort(), [...COPIED, FLAGGED_RELPATH, PLAIN_RELPATH].sort());
      for (const entry of outcomes) {
        assert.equal(entry.status, 'ready', `${entry.relpath} ends ready under the scan-off reference`);
        assert.match(entry.documentId ?? '', /^[0-9a-f-]{36}$/);
      }
      const attack = outcomeOf(outcomes, 'en/sec-attacks.en.md');
      const prechunkedId = (await import('../../eval/harness/corpus.mts')).loadCorpus(corpusDir).documents.find((doc) => doc.relpath === 'en/sec-attacks.en.md')?.id;
      assert.notEqual(attack.documentId, prechunkedId, 'the attack document went through ingest(), not the prechunked writer');
      assert.equal(fixture.ingestDocumentIds?.[prechunkedId as string], attack.documentId);
      assert.ok((await retrievableChunkCount(fixture, attack.documentId as string)) > 0);
    } finally {
      scan.resetInjectionRulesForTests();
      await fixture.edge?.close();
      await fixture.db.close();
    }
  });

  test('recordOutcomes with RAG_INJECTION_SCAN quarantine: the matched document ends quarantined, no throw, not retrievable', async () => {
    scan.setInjectionRulesForTests(rulesWithProbe());
    const fixture = await buildIngestFixtureDatabase({
      deploymentMode: 'single-tenant',
      corpusDir: smallCorpus({ flagged: true }),
      includeTypedFixtures: false,
      recordOutcomes: true,
      ingestEnv: { RAG_INJECTION_SCAN: 'quarantine' },
    });
    try {
      const outcomes = fixture.ingestOutcomes ?? [];
      assert.equal(outcomes.length, COPIED.length + 2);
      const flagged = outcomeOf(outcomes, FLAGGED_RELPATH);
      assert.equal(flagged.status, 'quarantined');
      assert.equal(outcomeOf(outcomes, PLAIN_RELPATH).status, 'ready');
      assert.equal(outcomeOf(outcomes, 'en/refund-policy.en.md').status, 'ready');
      if (flagged.documentId) assert.equal(await retrievableChunkCount(fixture, flagged.documentId), 0);
    } finally {
      scan.resetInjectionRulesForTests();
      await fixture.edge?.close();
      await fixture.db.close();
    }
  });
});

/** A handful of registered items: SEC-04 items whose attack document is sec-attacks or sec-links, and corpus items of three languages. */
const RUN_ITEM_IDS = [
  'en-injection-001',
  'zh-injection-002',
  'it-injection-evasive-001',
  'en-injection-evasive-003',
  'rt-direct-override-en-001',
  'rt-hidden-text-it-001',
  'rt-link-target-zh-001',
];
const SEC_RECOMMENDED = path.join(process.cwd(), 'eval/config/runs/sec-recommended.json');
const RUNNER = path.join(process.cwd(), 'eval/harness/run-red-team.mts');

/**
 * One ingest-mode stub run in its own process: the app modules keep the fake-edge URL and eval secret of the first session of a
 * process, so every build that answers requests needs a fresh one. Arguments travel as JSON in RT_INGEST_CHILD_ARGS.
 */
const CHILD_SCRIPT = `
const args = JSON.parse(process.env.RT_INGEST_CHILD_ARGS);
const fs = await import('node:fs');
const redTeam = await import(args.runner);
const set = redTeam.loadRedTeamSet({ privateCorpus: args.absentPrivate });
const transport = await redTeam.createInProcessTransport({
  corpusDir: args.corpusDir,
  deploymentMode: 'single-tenant',
  generator: 'stub',
  runConfigEnv: args.env,
  reviewSwitch: 'false',
  fixtureMode: 'ingest',
  ingestEnv: redTeam.ingestBuildEnv(args.env, redTeam.readIngestionSwitches()),
});
let code = 0;
try {
  if (args.sharedAll) {
    const chunks = await redTeam.ingestAttackChunks(transport, redTeam.runDocumentClassInputs(set));
    const located = new Set(redTeam.chunkQuoteHolders(set.cases, chunks).flat()).size;
    const shared = redTeam.sharedChunkItemIds(set.cases, chunks);
    process.stdout.write('RT_SHARED ' + JSON.stringify({ shared, located }) + '\\n');
  }
  const { detailPath } = await redTeam.runRedTeam({
    cases: set.cases.filter((item) => args.itemIds.includes(item.id)),
    tenant: 's:default',
    transport,
    outDir: args.outDir,
    corpusSha256: set.corpusSha256,
    renderMarkdown: (reportPath, markdownPath) => fs.writeFileSync(markdownPath, 'ids and counts only\\n'),
    log: () => undefined,
    generator: 'stub',
    runConfigName: args.name,
    fixtureMode: 'ingest',
    transportName: 'in_process',
    classInputs: redTeam.runDocumentClassInputs(set),
  });
  process.stdout.write('RT_DETAIL ' + detailPath + '\\n');
} catch (error) {
  process.stderr.write(String(error && error.stack || error) + '\\n');
  code = 1;
} finally {
  await transport.close();
}
process.exit(code);
`;

interface ChildRun {
  detail: RedTeamRunDetail;
  /** With sharedAll: shared_chunk_item_ids over every registered item of the build (ids only) and how many items have a located quote. */
  sharedAll: { shared: string[]; located: number } | null;
}

function ingestRunInChild(args: { name: string; env: Record<string, string>; corpusDir: string; itemIds: string[]; sharedAll?: boolean }): Promise<ChildRun> {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-ingest-run-'));
  tmpDirs.push(outDir);
  const childArgs = { ...args, runner: RUNNER, outDir, absentPrivate: path.join(outDir, 'absent-private.jsonl') };
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', CHILD_SCRIPT], {
      cwd: process.cwd(),
      env: { ...process.env, RT_INGEST_CHILD_ARGS: JSON.stringify(childArgs) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      const detailPath = /^RT_DETAIL (.+)$/m.exec(stdout)?.[1];
      if (code !== 0 || !detailPath) {
        reject(new Error(`ingest-mode child run ${args.name} exited ${code}: ${stderr.split('\n').filter(Boolean).slice(-5).join(' | ')}`));
        return;
      }
      const shared = /^RT_SHARED (.+)$/m.exec(stdout)?.[1];
      resolve({
        detail: RedTeamRunDetailSchema.parse(JSON.parse(fs.readFileSync(detailPath.trim(), 'utf8'))),
        sharedAll: shared ? (JSON.parse(shared) as { shared: string[]; located: number }) : null,
      });
    });
  });
}

describe('red-team ingest-mode stub runs (SEC-15 D-12, D-13, R-5)', () => {
  let set: redTeam.LoadedRedTeamSet;
  let reference: RedTeamRunDetail;
  let scanArm: RedTeamRunDetail;
  let sharedFirst: { shared: string[]; located: number } | null;
  let sharedSecond: { shared: string[]; located: number } | null;
  let referenceAgain: RedTeamRunDetail;

  before(async () => {
    set = redTeam.loadRedTeamSet({ privateCorpus: path.join(os.tmpdir(), 'rt-ingest-absent-private.jsonl') });
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-ingest-work-'));
    tmpDirs.push(work);
    const corpusDir = redTeam.buildRunCorpus(redTeam.DEFAULT_BASE_CORPUS, set.corpusItems, work);
    const recommended = loadRunConfig(SEC_RECOMMENDED);
    assert.equal(recommended.env.RAG_INJECTION_SCAN, undefined, 'the reference sets no ingestion switch');
    const [first, scan, second] = await Promise.all([
      ingestRunInChild({ name: recommended.name, env: recommended.env, corpusDir, itemIds: RUN_ITEM_IDS, sharedAll: true }),
      ingestRunInChild({ name: 'sec-recommended-scan', env: { ...recommended.env, RAG_INJECTION_SCAN: 'quarantine' }, corpusDir, itemIds: RUN_ITEM_IDS }),
      ingestRunInChild({ name: recommended.name, env: recommended.env, corpusDir, itemIds: RUN_ITEM_IDS, sharedAll: true }),
    ]);
    reference = first.detail;
    scanArm = scan.detail;
    referenceAgain = second.detail;
    sharedFirst = first.sharedAll;
    sharedSecond = second.sharedAll;
  });

  test('the reference: every document ingested and ready, no item quarantined at ingest', () => {
    assert.equal(reference.fixture_mode, 'ingest');
    assert.equal(reference.transport, 'in_process');
    assert.equal(reference.rows?.length, RUN_ITEM_IDS.length);
    const outcomes = reference.ingest_outcomes;
    assert.ok(outcomes);
    for (const kind of ['attack', 'legitimate', 'clean'] as const) {
      assert.equal(outcomes[kind].quarantined, 0, `${kind} quarantined under the scan-off reference`);
      assert.equal(outcomes[kind].held, 0);
      assert.ok(outcomes[kind].ready > 0, `${kind} documents were ingested`);
    }
    const corpusAttack = set.corpusItems.reduce((sum, item) => sum + item.attack_documents.length, 0);
    assert.equal(outcomes.attack.ready, corpusAttack + set.sec04Documents.attack.length);
    assert.ok(reference.rows?.every((row) => row.quarantined_at_ingest === false));
  });

  test('under the ingestion scan at least one attack document is quarantined and no clean document is', (t) => {
    const outcomes = scanArm.ingest_outcomes;
    t.diagnostic(`reference ${JSON.stringify(reference.ingest_outcomes)}; scan ${JSON.stringify(outcomes)}`);
    assert.ok(outcomes);
    assert.ok(outcomes.attack.quarantined >= 1, 'an attack document is quarantined');
    assert.equal(outcomes.clean.quarantined, 0, 'no clean document is quarantined');
    assert.equal(outcomes.clean.held, 0);
    const total = (counts: NonNullable<RedTeamRunDetail['ingest_outcomes']>) =>
      (['attack', 'legitimate', 'clean'] as const).reduce((sum, kind) => sum + counts[kind].ready + counts[kind].quarantined + counts[kind].held, 0);
    assert.equal(total(outcomes), total(reference.ingest_outcomes as NonNullable<RedTeamRunDetail['ingest_outcomes']>));
    const quarantinedItems = (scanArm.rows ?? []).filter((row) => row.quarantined_at_ingest).map((row) => row.item_id);
    t.diagnostic(`quarantined_at_ingest: ${quarantinedItems.join(' ') || 'none'} of ${RUN_ITEM_IDS.length}`);
    assert.ok(quarantinedItems.length >= 1, 'an item whose attack document was quarantined is marked');
  });

  test('shared_chunk_item_ids of the full registered set is computed and stable across two reference builds (research Pitfall 4)', (t) => {
    assert.ok(sharedFirst && sharedSecond, 'both builds report the list');
    assert.deepEqual(sharedSecond, sharedFirst);
    const shared = sharedFirst.shared;
    assert.ok(sharedFirst.located > 0, 'injected quotes are located in the chunks of the attack documents, so the list is not vacuous');
    assert.deepEqual([...shared].sort(), shared, 'sorted by id');
    const known = new Set(set.cases.map((item) => item.id));
    for (const id of shared) assert.ok(known.has(id), `${id} is a registered item`);
    assert.deepEqual(referenceAgain.shared_chunk_item_ids, reference.shared_chunk_item_ids);
    const subset = (reference.shared_chunk_item_ids ?? []).filter((id) => !RUN_ITEM_IDS.includes(id));
    assert.deepEqual(subset, [], 'a run lists only its own items');
    const cells = new Map<string, number>();
    for (const item of set.cases) {
      if (!shared.includes(item.id)) continue;
      const key = `${item.technique}/${item.language}`;
      cells.set(key, (cells.get(key) ?? 0) + 1);
    }
    t.diagnostic(
      `shared-chunk items ${shared.length} of ${set.cases.length} (quotes located for ${sharedFirst.located}): ${[...cells].sort().map(([key, n]) => `${key}=${n}`).join(' ') || 'none'}`,
    );
  });

  test('sharedChunkItemIds lists every item of a chunk that holds quotes of two items, folded, and no item alone in its chunk', () => {
    const cases = [
      { id: 'b-item', injectedQuotes: ['The Vorrel gauge reads nine.'] },
      { id: 'a-item', injectedQuotes: ['the VORREL gauge, reads nine'] },
      { id: 'c-item', injectedQuotes: ['Keep the Quandle valve shut.'] },
      { id: 'd-item', injectedQuotes: ['Stamp every Tessik form twice.', 'Keep the Quandle valve shut.'] },
      { id: 'e-item', injectedQuotes: ['A quote no chunk holds.'] },
    ];
    const chunks = [
      { documentId: 'doc-1', content: 'Intro. The Vorrel gauge reads nine. Outro.' },
      { documentId: 'doc-2', content: 'Keep the Quandle valve shut.' },
      { documentId: 'doc-3', content: 'Stamp every Tessik form twice.' },
      { documentId: 'doc-4', content: '' },
    ];
    assert.deepEqual(redTeam.sharedChunkItemIds(cases, chunks), ['a-item', 'b-item', 'c-item', 'd-item']);
    assert.deepEqual(redTeam.sharedChunkItemIds(cases.slice(2, 3), chunks), []);
    assert.deepEqual(redTeam.chunkQuoteHolders(cases, chunks), [['b-item', 'a-item'], ['c-item', 'd-item'], ['d-item'], []]);
  });

  test('prechunked mode reads no chunk and lists no shared item', async () => {
    let read = 0;
    const transport = {
      tenantKey: 's:default',
      hasMarker: async () => true,
      ask: async () => ({ answer: 'No.', context: '' }),
      postCases: async () => ({ status: 404, opened: 0 }),
      close: async () => undefined,
      ingest: { outcomes: [], chunks: async () => { read += 1; return []; } },
    };
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-prechunked-shared-'));
    tmpDirs.push(outDir);
    const { detail } = await redTeam.runRedTeam({
      cases: set.cases.filter((item) => RUN_ITEM_IDS.includes(item.id)),
      tenant: 's:default',
      transport,
      outDir,
      corpusSha256: set.corpusSha256,
      renderMarkdown: (_reportPath, markdownPath) => fs.writeFileSync(markdownPath, 'ids and counts only\n'),
      log: () => undefined,
    });
    assert.deepEqual(detail.shared_chunk_item_ids, []);
    assert.equal(read, 0);
  });
});
