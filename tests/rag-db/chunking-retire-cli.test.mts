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

const PURGE_TOKEN = 'zqpurgetok';

function purgeSuite(mode: DeploymentMode, ctx: () => Context): void {
  const seedProfile = async (profileId: string, tenants: Tenant[]): Promise<void> => {
    const { h } = ctx();
    await h.create(profileId, GENERAL);
    for (const tenant of tenants) {
      const doc = await h.seedNeutral(tenant, `${PURGE_TOKEN}${profileId.slice(-1)}`, GENERAL);
      await h.fillNeutral(doc, tenant, profileId, `${PURGE_TOKEN}${profileId.slice(-1)}`);
    }
    await h.retire(profileId, GENERAL);
  };
  const centroid = (tenant: Tenant) =>
    ctx().h.query(
      `INSERT INTO rag_scope_centroids (tenant_key, embedding_profile_id, group_kind, group_key, centroid, dims, member_count)
       VALUES ($1, 'openai-3-small-1536', 'tenant', 'tenant/all', '[1,0,0]'::halfvec, 3, 1) ON CONFLICT DO NOTHING`,
      [tenant.key],
    );
  const count = async (sql: string, params: unknown[] = []) => Number((await ctx().h.query(sql, params))[0]?.n);

  test(`purge --profile is report first, prints the effects, then deletes with --apply (${mode})`, async () => {
    const { run, a, h, host, fixture } = ctx();
    const { tenantHash } = await import('@/lib/rag/lexical/stats-cli');
    await seedProfile('p-rp-p', [a]);
    const inScope = await count(`SELECT count(*)::int AS n FROM document_chunks WHERE tenant_key = $1 AND chunking_profile_id = 'p-rp-p'`, [a.key]);
    assert.equal(inScope, 2);

    const quiet = await run(['purge', '--profile', 'p-rp-p', '--tenant', a.key]);
    assert.equal(quiet.code, 2, quiet.text);
    assert.ok(!/effect: scope centroids=/.test(quiet.text), 'no centroid line without centroid rows');

    await centroid(a);
    const target = String((await h.query('SELECT target FROM rag_vector_sync_targets ORDER BY target LIMIT 1'))[0]?.target);
    await fixture.db.query('UPDATE rag_vector_sync_targets SET enabled = (target = $1)', [target]);
    try {
      const report = await run(['purge', '--profile', 'p-rp-p', '--tenant', a.key]);
      assert.equal(report.code, 2, report.text);
      assert.match(report.text, new RegExp(`tenant ${tenantHash(a.key)} before: documents=1 chunks=2 with_vector=0 chunk_embeddings=0 parents=1`));
      assert.match(report.text, new RegExp(`tenant ${tenantHash(a.key)} effect: scope centroids=1 are all cleared`));
      assert.match(report.text, /effect: vector sync targets enabled=1;/);
      assert.match(report.text, /report only, nothing written/);
      assert.equal(await count('SELECT count(*)::int AS n FROM rag_scope_centroids WHERE tenant_key = $1', [a.key]), 1, 'a report-only run deleted a centroid');
      assert.equal(await count(`SELECT count(*)::int AS n FROM document_chunks WHERE chunking_profile_id = 'p-rp-p'`), 2);

      const applied = await run(['purge', '--profile', 'p-rp-p', '--tenant', a.key, '--apply', '--database-host', host]);
      assert.equal(applied.code, 0, applied.text);
      const lines = applied.text.split('\n');
      const firstBatch = lines.findIndex((line) => / batch 1: /.test(line));
      const effect = lines.findIndex((line) => /effect: scope centroids=/.test(line));
      assert.ok(effect >= 0 && firstBatch > effect, 'the effect lines come before the first batch line');
      assert.match(applied.text, new RegExp(`tenant ${tenantHash(a.key)} deleted: documents=1 chunks=2 with_vector=0 chunk_embeddings=0 parents=1`));
      assert.match(applied.text, /remaining: 0/);
      assert.match(applied.text, /REINDEX INDEX CONCURRENTLY public\.idx_document_chunks_embedding;/);
      assert.match(applied.text, /VACUUM \(ANALYZE\) public\.document_chunks;/);
      assert.ok(!applied.text.includes(a.key), 'a raw tenant key was printed');
      assert.ok(!applied.text.includes(PURGE_TOKEN), 'chunk text was printed');
      assert.equal(await count(`SELECT count(*)::int AS n FROM document_chunks WHERE chunking_profile_id = 'p-rp-p'`), 0);
    } finally {
      await fixture.db.query('UPDATE rag_vector_sync_targets SET enabled = false');
    }
  });

  test(`purge refuses a profile that is not retired with exit 3 (${mode})`, async () => {
    const { run, a, h } = ctx();
    await h.create('p-rp-q', GENERAL);
    const refused = await run(['purge', '--profile', 'p-rp-q', '--tenant', a.key, '--apply', '--database-host', ctx().host]);
    assert.equal(refused.code, 3, refused.text);
    assert.match(refused.text, /refused: not_retired/);
  });

  test(`purge --all-tenants covers every tenant and prints hashes only (${mode})`, async () => {
    const { run, a, b, host } = ctx();
    const { tenantHash } = await import('@/lib/rag/lexical/stats-cli');
    await seedProfile('p-rp-s', b ? [a, b] : [a]);
    const all = await run(['purge', '--profile', 'p-rp-s', '--all-tenants', '--apply', '--database-host', host]);
    assert.equal(all.code, 0, all.text);
    assert.equal(await count(`SELECT count(*)::int AS n FROM document_chunks WHERE chunking_profile_id = 'p-rp-s'`), 0);
    const deleted = new Set((all.text.match(/tenant ([0-9a-f]{12}) deleted: documents=1/g) ?? []).map((line) => line.slice(7, 19)));
    if (mode === 'multi-tenant') {
      assert.ok(b, 'the multi-tenant fixture has a second tenant');
      assert.deepEqual(deleted, new Set([tenantHash(a.key), tenantHash(b.key)]));
      assert.ok(!all.text.includes(b.key));
    } else {
      assert.deepEqual(deleted, new Set([tenantHash(a.key)]));
      await seedProfile('p-rp-t', [a]);
      const named = await run(['purge', '--profile', 'p-rp-t', '--tenant', 's:default', '--apply', '--database-host', host]);
      assert.equal(named.code, 0, named.text);
      assert.match(named.text, /tenant [0-9a-f]{12} deleted: documents=1 chunks=2/);
      const wrong = await run(['purge', '--profile', 'p-rp-t', '--tenant', `u:${'0'.repeat(8)}-0000-4000-8000-${'0'.repeat(12)}`]);
      assert.equal(wrong.code, 2, wrong.text);
    }
    assert.ok(!all.text.includes(a.key));
  });
}

function staleSuite(mode: DeploymentMode, ctx: () => Context): void {
  const count = async (sql: string, params: unknown[] = []) => Number((await ctx().h.query(sql, params))[0]?.n);

  test(`purge --stale is report first and deletes the failed class only (${mode})`, async () => {
    const { run, a, h, host, fixture } = ctx();
    const { tenantHash } = await import('@/lib/rag/lexical/stats-cli');
    const failed = await h.seedNeutral(a, 'zqstalefail', GENERAL, { publish: false });
    // No product function fails a version outside the job ledger; the fixture sets the status directly.
    await fixture.db.query(`UPDATE documents SET status = 'failed' WHERE id = $1`, [failed]);
    const sourceKey = `${mode}-cli-stale-sup.md`;
    const older = await h.seedNeutral(a, 'zqstaleold', GENERAL, { sourceKey });
    await h.seedNeutral(a, 'zqstalenew', GENERAL, { sourceKey });
    await h.query(
      `INSERT INTO rag_scope_centroids (tenant_key, embedding_profile_id, group_kind, group_key, centroid, dims, member_count)
       VALUES ($1, 'openai-3-small-1536', 'tenant', 'tenant/all', '[1,0,0]'::halfvec, 3, 1) ON CONFLICT DO NOTHING`,
      [a.key],
    );

    const report = await run(['purge', '--stale', '--tenant', a.key]);
    assert.equal(report.code, 2, report.text);
    assert.match(report.text, /not-current class failed documents=\d+ chunks=\d+ with_vector=\d+ parents=\d+ purge=yes excluded=0/);
    assert.match(report.text, /not-current class superseded documents=\d+ chunks=\d+ with_vector=\d+ parents=\d+ purge=no excluded=0/);
    assert.match(report.text, /in scope: documents=1 chunks=1 /);
    const lines = report.text.split('\n');
    const effect = lines.findIndex((line) => line.includes(`tenant ${tenantHash(a.key)} effect: scope centroids=`));
    assert.ok(effect >= 0 && effect < lines.indexOf('[RAG Chunking] report only, nothing written'), 'the centroid line comes before the report-only line');
    assert.equal(await count('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1', [failed]), 1);

    const applied = await run(['purge', '--stale', '--tenant', a.key, '--apply', '--database-host', host]);
    assert.equal(applied.code, 0, applied.text);
    assert.equal(await count('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1', [failed]), 0);
    assert.equal(await count('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1', [older]), 1, 'the superseded version stays');
    assert.ok(!applied.text.includes('zqstale'), 'chunk text was printed');

    const opted = await run(['purge', '--stale', '--tenant', a.key, '--include-superseded']);
    assert.equal(opted.code, 2, opted.text);
    const warning = opted.text.indexOf('warning: superseded versions are read by history retrieval');
    assert.ok(warning >= 0 && warning < opted.text.indexOf('report only, nothing written'), 'the history warning comes first');
    assert.match(opted.text, /not-current class superseded .* purge=yes excluded=0/);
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
  purgeSuite('multi-tenant', () => ({ fixture, a, b, h, host, run }));
  staleSuite('multi-tenant', () => ({ fixture, a, b, h, host, run }));

  test('purge --stale keeps a failed version whose job can be retried, and the retried job reaches its queued context', async () => {
    const { getIngestDeps } = await import('@/lib/rag/ingest/deps');
    const ledger = await import('@/lib/rag/ingest/ledger');
    const { buildQueuedContext } = await import('@/lib/rag/ingest/queued-context');
    const { scopeFromIngestionJob } = await import('@/lib/rag/tenant/ingestion-job');
    const { nullStateStore } = await import('@/lib/rag/ingest/state-store');
    const signal = new AbortController().signal;
    const { buildJobSettings } = await import('@/lib/rag/ingest/routing/settings-snapshot');
    const { loadQueueConfig } = await import('@/lib/rag/ingest/queue-config');
    const { loadRoutingConfig } = await import('@/lib/rag/ingest/routing/config');
    const { getProcessingProfile } = await import('@/lib/rag/ingest/profiles/load');
    const settings = buildJobSettings({
      queueConfig: loadQueueConfig({}),
      profile: getProcessingProfile('general'),
      bounds: { min_tier: 'fast', max_tier: 'premium' },
      routingConfig: loadRoutingConfig(),
    });
    await h.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [a.userId]);
    const doc = await h.seedNeutral(a, 'zqguardjob', GENERAL, { publish: false });
    const job = String(
      (
        await h.query(
          `SELECT id FROM rag_enqueue_ingestion_job($1, 'ingest', 'config_upload', 'cli-guard-job.md', NULL, NULL, NULL, NULL, $3::jsonb, 100, $2, NULL, 'queued')`,
          [a.key, doc, JSON.stringify(settings)],
        )
      )[0]?.id,
    );
    await h.query('SELECT id FROM rag_claim_ingestion_job($1, $2)', [job, 'guard-worker']);
    // Exhausting the retries takes as many failed attempts as max_retries; the fixture sets the counter directly.
    await fixture.db.query('UPDATE ingestion_jobs SET retries = max_retries WHERE id = $1', [job]);
    await h.query(`SELECT * FROM rag_fail_ingestion_job($1, 'guard-worker', 'transient', true, 'boom')`, [job]);
    assert.equal((await h.query('SELECT status FROM documents WHERE id = $1', [doc]))[0]?.status, 'failed');
    const chunksBefore = Number((await h.query('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1', [doc]))[0]?.n);

    const purged = await run(['purge', '--stale', '--tenant', a.key, '--apply', '--database-host', host]);
    assert.equal(purged.code, 0, purged.text);
    const retried = await ledger.retryJob(job, String(a.userId), { signal });
    assert.equal(retried.status, 'queued');
    const row = await ledger.getJobInternal(job, { signal });
    assert.ok(row);
    const scope = await scopeFromIngestionJob(job, { db: getIngestDeps().db, signal });
    assert.ok(scope);
    const built = await buildQueuedContext({ job: row, scope, signal, deadlineMs: 5_000, withOriginal: false, store: nullStateStore });
    // 1028: the retry resumes the version (processing) with the rows the purge kept; the fixture stores no queued input artifact.
    assert.deepEqual(built, { ok: false, reason: 'queued_input_missing' });
    assert.equal((await h.query('SELECT status FROM documents WHERE id = $1', [doc]))[0]?.status, 'processing');
    assert.equal(Number((await h.query('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1', [doc]))[0]?.n), chunksBefore);
  });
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
  purgeSuite('single-tenant', () => ({ fixture, a, b: null, h, host, run }));
  staleSuite('single-tenant', () => ({ fixture, a, b: null, h, host, run }));
});
