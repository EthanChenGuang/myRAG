import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { FakeEdge } from '../../eval/harness/fake-edge.mts';
import { fixtureProcessEnv, startFakeEdge } from '../../eval/harness/fake-edge.mts';
import type { DeploymentMode, FixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { createFixture, helpers, type Tenant } from '../helpers/chunking-profile-fixture.mts';

// Plan 09-01 (CAP-13): the retire, hold, release, usage and purge subcommands against PGlite. The two-tenant block calls main() in-process;
// the single-tenant block runs the real script as a child process. Fixtures are neutral generated tokens (D-41).

const GENERAL = 'general';
const TECH = 'product_technical';
const HOLD_REASON = 'reasonzq4token';

async function spawnCli(
  args: string[],
  env: Record<string, string | undefined>,
): Promise<{ code: number | null; stdout: string; stderr: string; text: string }> {
  const { spawn } = await import('node:child_process');
  const merged: Record<string, string | undefined> = { ...process.env, ...env };
  for (const key of Object.keys(merged)) if (merged[key] === undefined) delete merged[key];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', 'src/lib/rag/chunking/cli.ts', ...args], {
      env: merged as NodeJS.ProcessEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString('utf8')));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString('utf8')));
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('the CLI did not finish in 90 s'));
    }, 90_000);
    child.on('error', reject);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, text: `${stdout}\n${stderr}` });
    });
  });
}

type Runner = (argv: string[]) => Promise<{ code: number | null; text: string }>;

interface Context {
  fixture: FixtureDatabase;
  a: Tenant;
  b: Tenant | null;
  h: ReturnType<typeof helpers>;
  host: string;
  run: Runner;
}

/** The retire, hold and release assertions shared by both blocks. */
function retireSuite(mode: DeploymentMode, ctx: () => Context): void {
  test(`retire is report first: exit 2 without --apply, 2 with a wrong host, 0 with the right one (${mode})`, async () => {
    const { h, run, host } = ctx();
    await h.create('p-rp-a', GENERAL);
    const before = await h.profileRow('p-rp-a', GENERAL);

    const report = await run(['retire', 'p-rp-a']);
    assert.equal(report.code, 2, report.text);
    assert.match(report.text, new RegExp(`target database host: ${host.replace(/[.]/g, '\\.')} mode=${mode}`));
    assert.match(report.text, /retire p-rp-a doc_type=general status=building decision=none running_build_runs=0 hold=no/);
    assert.match(report.text, /retire blockers: none/);
    assert.match(report.text, /report only, nothing written/);
    assert.deepEqual(await h.profileRow('p-rp-a', GENERAL), before);

    const dry = await run(['retire', '--profile', 'p-rp-a', '--dry-run']);
    assert.equal(dry.code, 2, dry.text);
    const wrong = await run(['retire', 'p-rp-a', '--apply', '--database-host', 'other.example.invalid']);
    assert.equal(wrong.code, 2, wrong.text);
    assert.match(wrong.text, /does not match the host of the report/);
    assert.deepEqual(await h.profileRow('p-rp-a', GENERAL), before);

    const applied = await run(['retire', 'p-rp-a', '--apply', '--database-host', host]);
    assert.equal(applied.code, 0, applied.text);
    assert.match(applied.text, /retired p-rp-a for general \(build runs cancelled: 0\)/);
    assert.equal((await h.profileRow('p-rp-a', GENERAL))?.status, 'retired');

    const again = await run(['retire', 'p-rp-a', '--apply', '--database-host', host]);
    assert.equal(again.code, 0, again.text);
    assert.match(again.text, /p-rp-a was already retired for general/);
  });

  test(`retire refuses legacy and the active profile with exit 3 (${mode})`, async () => {
    const { h, run, fixture } = ctx();
    const legacy = await run(['retire', 'legacy', '--doc-type', GENERAL]);
    assert.equal(legacy.code, 3, legacy.text);
    assert.match(legacy.text, /refused: legacy/);

    await h.create('p-rp-c', TECH);
    // Activation needs a full build and evidence; the fixture moves the pointer directly.
    await fixture.db.query(`UPDATE chunking_profiles SET status = 'ready' WHERE doc_type = $1 AND id = 'legacy'`, [TECH]);
    await fixture.db.query(`UPDATE chunking_profiles SET status = 'active' WHERE doc_type = $1 AND id = 'p-rp-c'`, [TECH]);
    const active = await run(['retire', 'p-rp-c', '--apply', '--database-host', ctx().host]);
    assert.equal(active.code, 3, active.text);
    assert.match(active.text, /refused: active/);
    assert.equal((await h.profileRow('p-rp-c', TECH))?.status, 'active');
  });

  test(`hold and release exit 0 and never print the reason; a held profile is refused (${mode})`, async () => {
    const { h, run, host } = ctx();
    await h.create('p-rp-b', GENERAL);
    const held = await run(['hold', 'p-rp-b', '--reason', HOLD_REASON]);
    assert.equal(held.code, 0, held.text);
    assert.match(held.text, /hold set on p-rp-b for general/);
    assert.ok(!held.text.includes(HOLD_REASON), 'the hold reason was printed');

    const refused = await run(['retire', 'p-rp-b', '--apply', '--database-host', host]);
    assert.equal(refused.code, 3, refused.text);
    assert.match(refused.text, /refused: held/);
    assert.ok(!refused.text.includes(HOLD_REASON), 'the hold reason was printed');
    assert.equal((await h.profileRow('p-rp-b', GENERAL))?.status, 'building');

    const released = await run(['release', '--profile', 'p-rp-b']);
    assert.equal(released.code, 0, released.text);
    assert.match(released.text, /hold released on p-rp-b for general/);
    const report = await run(['retire', 'p-rp-b']);
    assert.equal(report.code, 2, report.text);
    assert.match(report.text, /retire blockers: none/);
  });
}

const TOTALS = [
  /inactive profile rows: profiles=\d+ rows=\d+/,
  /not-current rows: \d+ with vector=\d+ overlap=\d+/,
  /parents of inactive profiles: \d+/,
  /vector index bytes: \d+/,
  /database bytes: \d+/,
];

function usageSuite(mode: DeploymentMode, ctx: () => Context): void {
  test(`usage exits 0, prints the five totals and tenant hashes only (${mode})`, async () => {
    const { run, a, b, h } = ctx();
    const { tenantHash } = await import('@/lib/rag/lexical/stats-cli');
    const result = await run(['usage', '--batch-size', '2']);
    assert.equal(result.code, 0, result.text);
    for (const pattern of TOTALS) assert.match(result.text, pattern);
    const keys = (await h.query('SELECT DISTINCT tenant_key FROM documents ORDER BY 1')).map((row) => String(row.tenant_key));
    for (const key of keys) {
      assert.ok(!result.text.includes(key), 'a raw tenant key was printed');
      assert.ok(result.text.includes(tenantHash(key)), 'a tenant hash is missing');
    }
    if (mode === 'multi-tenant') {
      assert.ok(b, 'the multi-tenant fixture has a second tenant');
      assert.ok(result.text.includes(tenantHash(a.key)) && result.text.includes(tenantHash(b.key)));
    } else {
      const hashes = new Set(result.text.match(/tenant ([0-9a-f]{12}) /g) ?? []);
      assert.deepEqual([...hashes], [`tenant ${tenantHash(a.key)} `]);
    }
    const one = await run(['usage', '--tenant', a.key]);
    assert.equal(one.code, 0, one.text);
    assert.ok(!one.text.includes(a.key), 'the named tenant key was printed');
    assert.ok(one.text.includes(tenantHash(a.key)));
  });

  test(`the retire report carries the rows of the profile (${mode})`, async () => {
    const { run, h, a } = ctx();
    await h.create('p-rp-r', GENERAL);
    const docs = await h.query(`SELECT id FROM documents WHERE tenant_key = $1 AND is_current ORDER BY id LIMIT 1`, [a.key]);
    await h.fillNeutral(String(docs[0]?.id), a, 'p-rp-r', 'tok8r1');
    const report = await run(['retire', 'p-rp-r']);
    assert.equal(report.code, 2, report.text);
    assert.match(report.text, /rows of this profile: tenants=1 documents=1 chunks=2 with_vector=0 parents=1/);
    const applied = await run(['retire', 'p-rp-r', '--apply', '--database-host', ctx().host]);
    assert.equal(applied.code, 0, applied.text);
    assert.match(applied.text, /rows left to purge: chunks=2 parents=1/);
    assert.match(applied.text, /next: npm run rag:chunking -- purge --profile p-rp-r --doc-type general/);
  });
}

describe('chunking retire CLI, in-process on the two-tenant database', () => {
  let fixture: FixtureDatabase;
  let a: Tenant;
  let b: Tenant | null;
  let h: ReturnType<typeof helpers>;
  let edge: FakeEdge;
  let cliModule: typeof import('@/lib/rag/chunking/cli');
  let host = '';

  before(async () => {
    ({ fixture, a, b } = await createFixture('multi-tenant'));
    h = helpers(fixture, 'cli-mt');
    edge = await startFakeEdge({ db: fixture.db });
    Object.assign(process.env, fixtureProcessEnv(edge.url));
    process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'multi-tenant';
    process.env.MYRAG_DEPLOYMENT_MODE = 'multi-tenant';
    host = new URL(edge.url).host;
    cliModule = await import('@/lib/rag/chunking/cli');
    assert.ok(b, 'the multi-tenant fixture has a second tenant');
    await h.seedNeutral(a, 'tok8m1', GENERAL);
    await h.seedNeutral(b, 'tok8m2', GENERAL);
  });

  after(async () => {
    await edge?.close();
    await fixture?.db.close();
  });

  const run: Runner = async (argv) => {
    const lines: string[] = [];
    const code = await cliModule.main(argv, { out: (line) => lines.push(line), err: (line) => lines.push(line) });
    return { code, text: lines.join('\n') };
  };

  retireSuite('multi-tenant', () => ({ fixture, a, b, h, host, run }));
  usageSuite('multi-tenant', () => ({ fixture, a, b, h, host, run }));
});

describe('chunking retire CLI, child process on a single-tenant database', () => {
  let fixture: FixtureDatabase;
  let a: Tenant;
  let h: ReturnType<typeof helpers>;
  let edge: FakeEdge;
  let env: Record<string, string> = {};
  let host = '';

  before(async () => {
    ({ fixture, a } = await createFixture('single-tenant'));
    h = helpers(fixture, 'cli-st');
    edge = await startFakeEdge({ db: fixture.db });
    env = { ...fixtureProcessEnv(edge.url), NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: 'single-tenant', MYRAG_DEPLOYMENT_MODE: 'single-tenant' };
    host = new URL(edge.url).host;
    await h.seedNeutral(a, 'tok8s1', GENERAL);
  });

  after(async () => {
    await edge?.close();
    await fixture?.db.close();
  });

  const run: Runner = (argv) => spawnCli(argv, env);

  retireSuite('single-tenant', () => ({ fixture, a, b: null, h, host, run }));
  usageSuite('single-tenant', () => ({ fixture, a, b: null, h, host, run }));
});
