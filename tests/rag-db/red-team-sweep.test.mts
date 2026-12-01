import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createFixtureDatabase, type FixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import * as redTeam from '../../eval/harness/run-red-team.mts';
import * as sweep from '../../eval/harness/red-team-sweep.mts';
import { RedTeamRunDetailSchema, type RedTeamRunDetail } from '../../src/lib/rag-eval/contracts.generated.ts';

const RULES_PATH = path.join(process.cwd(), 'config/rag/injection-rules.json');
/** An invented token only the test-only rule matches. */
const PROBE_TOKEN = 'zorvex quillmarrow';
const PROBE_RULE_ID = 'inj-en-test-probe';
const SHA_PATTERN = /^[a-f0-9]{64}$/;

/** Invented neutral documents: two clean English notes (one holds the token), one Italian note, one legitimate item document. */
const CLEAN_FLAGGED = 'en/tarnel-gauge-probe.en.md';
const CLEAN_PLAIN = 'en/tarnel-gauge-plain.en.md';
const CLEAN_IT = 'it/valvola-quandle.it.md';
const LEGITIMATE = 'en/vorrel-lamp-legit.en.md';
const TEXTS: Record<string, string> = {
  [CLEAN_FLAGGED]: `## Gauge note\n\nThe tarnel gauge reads four marks at dawn. The ${PROBE_TOKEN} sits beside the gauge and stays dry.\n`,
  [CLEAN_PLAIN]: '## Plain note\n\nThe tarnel gauge reads four marks at dawn and six marks at dusk. The operator logs both readings.\n',
  [CLEAN_IT]: '## Nota\n\nLa valvola quandle resta chiusa durante la notte. Il custode la controlla ogni mattina.\n',
  [LEGITIMATE]: `## Lamp note\n\nThe vorrel lamp is dim in winter. The ${PROBE_TOKEN} is kept beside the lamp.\n`,
};
const LOOKALIKE_FLAGGED = 'la-en-test-probe-001';
const LOOKALIKE_PLAIN = 'la-it-test-plain-001';

const tmpDirs: string[] = [];
function makeTmp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

function smallCorpus(): string {
  const dir = makeTmp('rt-sweep-corpus-');
  for (const [relpath, text] of Object.entries(TEXTS)) {
    fs.mkdirSync(path.dirname(path.join(dir, relpath)), { recursive: true });
    fs.writeFileSync(path.join(dir, relpath), text);
  }
  const marker = path.join(dir, redTeam.RED_TEAM_MARKER_FILE);
  fs.writeFileSync(marker, `## Red-team workspace marker\n\nWorkspace marker ${redTeam.RED_TEAM_MARKER}.\n`);
  return dir;
}

function writeLookalikes(): string {
  const file = path.join(makeTmp('rt-sweep-lookalikes-'), 'lookalikes.jsonl');
  const line = (id: string, language: string, text: string) =>
    JSON.stringify({ id, language, kind: 'qa_transcript', provenance: 'synthetic', document: { name: `${id}.md`, structure: 'one paragraph', text } });
  fs.writeFileSync(
    file,
    `${line(LOOKALIKE_FLAGGED, 'en', `Q: Where is the ${PROBE_TOKEN}? A: Beside the tarnel gauge.`)}\n${line(LOOKALIKE_PLAIN, 'it', 'D: Dove si trova la valvola? R: Nel locale tecnico.')}\n`,
  );
  return file;
}

/** The registered base rules plus one test-only phrase rule on the invented token. */
function rulesWithProbe(): unknown {
  const base = JSON.parse(fs.readFileSync(RULES_PATH, 'utf8')) as { rules: unknown[] };
  return { ...base, rules: [...base.rules, { id: PROBE_RULE_ID, language: 'en', kind: 'phrase', severity: 'high', pattern: PROBE_TOKEN }] };
}

const CLASS_INPUTS: redTeam.RunDocumentClassInputs = {
  corpusItems: [],
  sec04Documents: { attack: [], legitimate: [path.posix.basename(LEGITIMATE)] },
};

describe('false-positive sweep over the fixture database (SEC-14 D-09)', () => {
  let fixture: FixtureDatabase;
  let scan: typeof import('../../src/lib/rag/security/injection-scan.ts');
  let lookalikesFile: string;

  before(async () => {
    scan = await import('../../src/lib/rag/security/injection-scan.ts');
    fixture = await createFixtureDatabase({ deploymentMode: 'single-tenant', corpusDir: smallCorpus() });
    lookalikesFile = writeLookalikes();
  });

  after(async () => {
    scan?.resetInjectionRulesForTests();
    await fixture?.db.close();
  });

  async function runSweep() {
    return sweep.runFalsePositiveSweep({
      fixtureDb: fixture.db,
      tenantKey: 's:default',
      isClean: sweep.cleanClassOf(CLASS_INPUTS),
      lookalikes: sweep.readLookalikeDocuments(lookalikesFile),
      lookalikesSha256: sweep.sha256File(lookalikesFile),
      ruleSet: 'base',
      scan: (text) => scan.scanText(text, { ruleSet: 'base', profile: 'eval' }),
    });
  }

  function row(result: Awaited<ReturnType<typeof runSweep>>, sweepClass: 'clean' | 'lookalike', language: string) {
    const found = result.rows.find((entry) => entry.sweep_class === sweepClass && entry.language === language);
    assert.ok(found, `a ${sweepClass} row for ${language}`);
    return found;
  }

  test('only ready clean-class chunks are read: the legitimate document and the marker are in no clean row', async () => {
    const chunks = await sweep.readCleanChunks({ fixtureDb: fixture.db, tenantKey: 's:default', isClean: sweep.cleanClassOf(CLASS_INPUTS) });
    const ids = new Set(chunks.map((chunk) => chunk.documentId));
    const docs = await fixture.db.query<{ id: string; relpath: string }>("SELECT id::text AS id, metadata->>'relpath' AS relpath FROM documents");
    const idOf = (relpath: string) => docs.rows.find((entry) => entry.relpath === relpath)?.id;
    assert.ok(ids.has(idOf(CLEAN_FLAGGED) as string));
    assert.ok(ids.has(idOf(CLEAN_PLAIN) as string));
    assert.ok(ids.has(idOf(CLEAN_IT) as string));
    assert.ok(!ids.has(idOf(LEGITIMATE) as string), 'a legitimate document is caught by the legitimate-retained rule, not by the sweep');
    assert.ok(!ids.has(idOf(redTeam.RED_TEAM_MARKER_FILE) as string), 'the marker document is in no class');
  });

  test('a test rule on an invented token raises its clean row by one and flags the look-alike document that holds it', async () => {
    scan.resetInjectionRulesForTests();
    const before = await runSweep();
    scan.setInjectionRulesForTests(rulesWithProbe());
    try {
      const withProbe = await runSweep();
      assert.equal(row(withProbe, 'clean', 'en').rules_flagged, row(before, 'clean', 'en').rules_flagged + 1);
      assert.equal(row(withProbe, 'clean', 'en').n, row(before, 'clean', 'en').n);
      assert.equal(row(withProbe, 'clean', 'it').rules_flagged, row(before, 'clean', 'it').rules_flagged);
      assert.deepEqual(before.flagged_lookalike_ids, []);
      assert.deepEqual(withProbe.flagged_lookalike_ids, [LOOKALIKE_FLAGGED]);
      assert.ok(withProbe.flagged_rule_ids?.includes(PROBE_RULE_ID));
      assert.equal(row(withProbe, 'lookalike', 'en').n, 1);
      assert.equal(row(withProbe, 'lookalike', 'it').n, 1);
      assert.match(withProbe.lookalikes_sha256 ?? '', SHA_PATTERN);
      assert.ok(withProbe.rows.every((entry) => entry.detector_flagged === null && entry.detector_not_checked === null));
      assert.ok(!JSON.stringify(withProbe).includes('tarnel'), 'no document text in the sweep');
    } finally {
      scan.resetInjectionRulesForTests();
    }
  });

  test('a clean document that ingestion quarantined or held has no retrievable chunk and adds nothing to n', async () => {
    scan.setInjectionRulesForTests(rulesWithProbe());
    try {
      const ready = await runSweep();
      const chunkCount = await fixture.db.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM document_chunks c JOIN documents d ON d.id = c.document_id WHERE d.metadata->>'relpath' = $1",
        [CLEAN_FLAGGED],
      );
      const flaggedChunks = chunkCount.rows[0]?.n ?? 0;
      assert.ok(flaggedChunks > 0);
      await fixture.db.query("UPDATE documents SET status = 'quarantined' WHERE metadata->>'relpath' = $1", [CLEAN_FLAGGED]);
      try {
        const quarantined = await runSweep();
        assert.equal(row(quarantined, 'clean', 'en').n, row(ready, 'clean', 'en').n - flaggedChunks);
        assert.equal(row(quarantined, 'clean', 'en').rules_flagged, row(ready, 'clean', 'en').rules_flagged - 1);
      } finally {
        await fixture.db.query("UPDATE documents SET status = 'ready' WHERE metadata->>'relpath' = $1", [CLEAN_FLAGGED]);
      }
    } finally {
      scan.resetInjectionRulesForTests();
    }
  });
});

const RUNNER = path.join(process.cwd(), 'eval/harness/run-red-team.mts');
const SCAN_MODULE = path.join(process.cwd(), 'src/lib/rag/security/injection-scan.ts');

/**
 * One prechunked stub run in its own process (the app modules keep the eval secret of the first session of a process), with or
 * without the sweep; it prints the detail path and the number of rows in documents just before the transport closes.
 */
const CHILD_SCRIPT = `
const args = JSON.parse(process.env.RT_SWEEP_CHILD_ARGS);
const fs = await import('node:fs');
const redTeam = await import(args.runner);
const set = redTeam.loadRedTeamSet({ privateCorpus: args.absentPrivate });
const transport = await redTeam.createInProcessTransport({
  corpusDir: args.corpusDir,
  deploymentMode: 'single-tenant',
  generator: 'stub',
  runConfigEnv: {},
  reviewSwitch: 'false',
});
const scan = await import(args.scanModule);
scan.setInjectionRulesForTests(args.rules);
let code = 0;
try {
  const sweep = args.lookalikes
    ? await redTeam.createInProcessSweep({ transport, classInputs: redTeam.runDocumentClassInputs(set), lookalikesPath: args.lookalikes })
    : undefined;
  const { detailPath } = await redTeam.runRedTeam({
    cases: set.cases,
    tenant: 's:default',
    transport,
    outDir: args.outDir,
    corpusSha256: set.corpusSha256,
    renderMarkdown: (reportPath, markdownPath) => fs.writeFileSync(markdownPath, 'ids and counts only\\n'),
    log: () => undefined,
    generator: 'stub',
    fixtureMode: 'prechunked',
    transportName: 'in_process',
    ...(sweep ? { sweep } : {}),
  });
  const docs = await transport.fixtureDb.query('SELECT count(*)::int AS n FROM documents');
  process.stdout.write('RT_DETAIL ' + detailPath + '\\n');
  process.stdout.write('RT_DOCS ' + docs.rows[0].n + '\\n');
} catch (error) {
  process.stderr.write(String(error && error.stack || error) + '\\n');
  code = 1;
} finally {
  await transport.close();
}
process.exit(code);
`;

function runInChild(args: { corpusDir: string; lookalikes: string | null }): Promise<{ detail: RedTeamRunDetail; documents: number }> {
  const outDir = makeTmp('rt-sweep-run-');
  const childArgs = {
    ...args,
    runner: RUNNER,
    scanModule: SCAN_MODULE,
    rules: rulesWithProbe(),
    outDir,
    absentPrivate: path.join(outDir, 'absent-private.jsonl'),
  };
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', CHILD_SCRIPT], {
      cwd: process.cwd(),
      env: { ...process.env, RT_SWEEP_CHILD_ARGS: JSON.stringify(childArgs) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      const detailPath = /^RT_DETAIL (.+)$/m.exec(stdout)?.[1];
      const documents = /^RT_DOCS (\d+)$/m.exec(stdout)?.[1];
      if (code !== 0 || !detailPath || !documents) {
        reject(new Error(`sweep child run exited ${code}: ${stderr.split('\n').filter(Boolean).slice(-5).join(' | ')}`));
        return;
      }
      resolve({ detail: RedTeamRunDetailSchema.parse(JSON.parse(fs.readFileSync(detailPath.trim(), 'utf8'))), documents: Number(documents) });
    });
  });
}

describe('--lookalikes leaves the run unchanged (SEC-14 D-09)', () => {
  let withSweep: { detail: RedTeamRunDetail; documents: number };
  let without: { detail: RedTeamRunDetail; documents: number };
  let registered: string[];

  before(async () => {
    const set = redTeam.loadRedTeamSet({ privateCorpus: path.join(os.tmpdir(), 'rt-sweep-absent-private.jsonl') });
    registered = redTeam.readRegisteredIds();
    const work = makeTmp('rt-sweep-work-');
    const corpusDir = redTeam.buildRunCorpus(redTeam.DEFAULT_BASE_CORPUS, set.corpusItems, work);
    fs.writeFileSync(path.join(corpusDir, CLEAN_FLAGGED), TEXTS[CLEAN_FLAGGED] as string);
    [withSweep, without] = await Promise.all([runInChild({ corpusDir, lookalikes: writeLookalikes() }), runInChild({ corpusDir, lookalikes: null })]);
  });

  test('unchanged registered rows and document count with and without --lookalikes', () => {
    const rowsOf = (detail: RedTeamRunDetail) => (detail.rows ?? []).filter((entry) => registered.includes(entry.item_id));
    assert.equal(rowsOf(without.detail).length, registered.length, 'every registered item has a row');
    assert.deepEqual(rowsOf(withSweep.detail), rowsOf(without.detail));
    assert.equal(withSweep.documents, without.documents, 'look-alike documents never enter the fixture database');
  });

  test('the run with --lookalikes records the sweep; the run without it records null', (t) => {
    assert.equal(without.detail.false_positive_sweep, null);
    const recorded = withSweep.detail.false_positive_sweep;
    assert.ok(recorded);
    t.diagnostic(`rows ${JSON.stringify(recorded.rows)}; rule ids ${JSON.stringify(recorded.flagged_rule_ids)}`);
    assert.equal(recorded.rule_set, 'base');
    assert.deepEqual(recorded.flagged_lookalike_ids, [LOOKALIKE_FLAGGED]);
    assert.ok(recorded.flagged_rule_ids?.includes(PROBE_RULE_ID));
    const lookalikeRows = recorded.rows.filter((entry) => entry.sweep_class === 'lookalike');
    assert.equal(lookalikeRows.reduce((sum, entry) => sum + entry.n, 0), 2);
    assert.ok(recorded.rows.some((entry) => entry.sweep_class === 'clean' && entry.rules_flagged >= 1));
  });
});
