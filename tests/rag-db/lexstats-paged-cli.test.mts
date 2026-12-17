import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { pgliteClient } from '../helpers/pglite-rest-client.ts';
import { runLexstatsCli, type LexstatsDeps } from '../../src/lib/rag/lexical/stats-cli.ts';
import type { LexstatsDb } from '../../src/lib/rag/lexical/stats-admin.ts';
import { SECOND_USER_ID, count, dumpLive, dumpStats, reset, rpc, runRow, seedCorpus, type Row } from '../helpers/lexstats-paged.mts';

/**
 * `npm run rag:lexstats -- ... --paged` (plan 04-55, migration 1057) against a PGlite fixture database, both deployment modes. Neutral
 * generated words only (D-41). Small page sizes make a run take several pages on the fixture corpus.
 */
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const N = 40;

function capture() {
  const out: string[] = [];
  const err: string[] = [];
  return { io: { out: (l: string) => out.push(l), err: (l: string) => err.push(l) }, out, err };
}

for (const mode of MODES) {
  describe(`rag:lexstats --paged (${mode})`, () => {
    let db: PGlite;
    let client: LexstatsDb;
    let pageAnswers: Row[];
    const tenant = mode === 'single-tenant' ? 's:default' : `u:${FIXTURE_USER_ID}`;

    const deps = (scoringMode: LexstatsDeps['scoringMode'] = 'ts_rank_cd'): LexstatsDeps => ({ db: client, scoringMode, sleep: async () => undefined });
    const run = async (argv: string[], scoringMode: LexstatsDeps['scoringMode'] = 'ts_rank_cd') => {
      const c = capture();
      const code = await runLexstatsCli(argv, c.io, deps(scoringMode));
      return { code, ...c };
    };
    const oneShotCheck = () => rpc<Row>(db, 'public.rag_lexstats_check($1)', [tenant]);
    const state = async () => (await db.query<{ status: string; cluster_status: string | null }>('SELECT status, cluster_status FROM public.rag_lexical_stats_state WHERE tenant_key = $1', [tenant])).rows[0];

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'fixture-user@example.invalid') ON CONFLICT DO NOTHING", [FIXTURE_USER_ID]);
      if (mode === 'multi-tenant') await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'second-user@example.invalid') ON CONFLICT DO NOTHING", [SECOND_USER_ID]);
      const inner = pgliteClient(db, { role: 'service_role', label: 'lexstats-paged', calls: [] }) as unknown as LexstatsDb;
      client = {
        from: (table) => inner.from(table),
        rpc: async (fn, args) => {
          const response = await inner.rpc(fn, args);
          if (fn === 'rag_lexstats_run_page' && !response.error) pageAnswers.push(response.data as Row);
          return response;
        },
      };
    });

    after(async () => {
      await db.close();
    });

    beforeEach(async () => {
      pageAnswers = [];
      await reset(db);
      await seedCorpus(db, tenant, FIXTURE_USER_ID, N);
      if (mode === 'multi-tenant') await seedCorpus(db, `u:${SECOND_USER_ID}`, SECOND_USER_ID, 12);
    });

    test('rebuild --paged: exit 0, ready, one-shot check clean, run=rebuild:done with its pages', async () => {
      assert.equal((await run(['enable', '--tenant', tenant])).code, 0);
      await db.exec("UPDATE public.rag_lexical_df SET df = df + 3 WHERE ctid IN (SELECT ctid FROM public.rag_lexical_df LIMIT 2)");
      const r = await run(['rebuild', '--tenant', tenant, '--paged', '--page-size', '7']);
      assert.equal(r.code, 0, r.err.join('\n'));
      assert.equal((await state())!.status, 'ready');
      assert.equal((await oneShotCheck()).clean, true);
      assert.match(r.out[0]!, /run=rebuild:done pages=\d+ scanned=\d+/);
      assert.match(r.out[0]!, /clean=true/);
      assert.ok(Number(/pages=(\d+)/.exec(r.out[0]!)![1]) >= Math.ceil(N / 7));
      assert.equal(await count(db, 'rag_lexical_stats_run_queue'), 0);
    });

    test('check --paged: exit 0 clean, exit 1 tampered, --repair ends clean; bm25 fails a building tenant', async () => {
      assert.equal((await run(['enable', '--tenant', tenant])).code, 0);
      const clean = await run(['check', '--tenant', tenant, '--paged', '--page-size', '9']);
      assert.equal(clean.code, 0, clean.err.join('\n'));
      assert.match(clean.out[0]!, /run=check:done/);
      await db.exec("UPDATE public.rag_lexical_df SET df = df + 1 WHERE ctid IN (SELECT ctid FROM public.rag_lexical_df LIMIT 1)");
      const tampered = await run(['check', '--tenant', tenant, '--paged', '--page-size', '9']);
      assert.equal(tampered.code, 1);
      assert.match(tampered.out[0]!, /clean=false/);
      const repaired = await run(['check', '--tenant', tenant, '--paged', '--page-size', '9', '--repair']);
      assert.equal(repaired.code, 0, repaired.err.join('\n'));
      assert.match(repaired.out[0]!, /repaired=true/);
      assert.equal((await oneShotCheck()).clean, true);

      await reset(db);
      await seedCorpus(db, tenant, FIXTURE_USER_ID, N);
      await rpc(db, 'public.rag_lexstats_enable($1)', [tenant]);
      assert.equal((await run(['check', '--tenant', tenant, '--paged'], 'bm25')).code, 1);
    });

    test('enable --paged and enable --paged --cluster on a tenant without statistics: ready, rebuilds=1', async () => {
      const raw = await run(['enable', '--tenant', tenant, '--paged', '--page-size', '6']);
      assert.equal(raw.code, 0, raw.err.join('\n'));
      assert.match(raw.out[0]!, /rebuilds=1/);
      assert.equal((await state())!.status, 'ready');
      await reset(db);
      await seedCorpus(db, tenant, FIXTURE_USER_ID, N);
      const cluster = await run(['enable', '--tenant', tenant, '--paged', '--cluster', '--page-size', '6']);
      assert.equal(cluster.code, 0, cluster.err.join('\n'));
      assert.match(cluster.out[0]!, /rebuilds=1/);
      assert.deepEqual(await state(), { status: 'ready', cluster_status: 'ready' });
      assert.equal((await oneShotCheck()).clean, true);
    });

    test('an interrupted run continues from its cursor and ends with the tables of an uninterrupted run', async () => {
      await run(['enable', '--tenant', tenant, '--cluster']);
      assert.equal((await run(['rebuild', '--tenant', tenant, '--cluster', '--paged', '--page-size', '4'])).code, 0);
      const reference = await dumpStats(db, tenant);

      await db.exec("UPDATE public.rag_lexical_df SET df = df + 5 WHERE ctid IN (SELECT ctid FROM public.rag_lexical_df LIMIT 3)");
      const stopped = await run(['rebuild', '--tenant', tenant, '--cluster', '--paged', '--page-size', '4', '--max-pages', '2']);
      assert.equal(stopped.code, 3);
      assert.ok(stopped.err.some((l) => l.includes('max_pages') && l.includes(`rebuild --tenant ${tenant} --cluster --paged --page-size 4`)));
      const open = (await runRow(db, tenant))!;
      assert.equal(open.phase, 'scanning');
      const storedPages = Number(open.pages);

      pageAnswers = [];
      const continued = await run(['rebuild', '--tenant', tenant, '--cluster', '--paged', '--page-size', '4']);
      assert.equal(continued.code, 0, continued.err.join('\n'));
      assert.equal(Number(pageAnswers[0]!.pages), storedPages + 1);
      assert.equal(pageAnswers[0]!.run_id, open.run_id);
      assert.deepEqual(await dumpStats(db, tenant), reference);
    });

    test('--resume without an open run exits 1; --restart starts a new run from page 1; check while a rebuild run is open exits 1', async () => {
      await run(['enable', '--tenant', tenant]);
      const none = await run(['rebuild', '--tenant', tenant, '--paged', '--resume']);
      assert.equal(none.code, 1);
      assert.ok(none.err.some((l) => l.includes('no_open_run')));

      assert.equal((await run(['rebuild', '--tenant', tenant, '--paged', '--page-size', '3', '--max-pages', '4'])).code, 3);
      const first = (await runRow(db, tenant))!;
      assert.ok(Number(first.pages) >= 2);

      const blocked = await run(['check', '--tenant', tenant, '--paged']);
      assert.equal(blocked.code, 1);
      assert.ok(blocked.err.some((l) => l.includes('run_open')));

      const resumed = await run(['rebuild', '--tenant', tenant, '--paged', '--resume', '--max-pages', '1']);
      assert.equal(resumed.code, 3);
      assert.equal((await runRow(db, tenant))!.run_id, first.run_id);

      pageAnswers = [];
      const restarted = await run(['rebuild', '--tenant', tenant, '--paged', '--page-size', '3', '--restart', '--max-pages', '2']);
      assert.equal(restarted.code, 3);
      const second = (await runRow(db, tenant))!;
      assert.notEqual(second.run_id, first.run_id);
      assert.ok(Number(pageAnswers[0]!.pages) <= 1);
    });

    test('abort --tenant: aborted=true then aborted=false; live rows unchanged', async () => {
      await run(['enable', '--tenant', tenant]);
      assert.equal((await run(['rebuild', '--tenant', tenant, '--paged', '--page-size', '3', '--max-pages', '3'])).code, 3);
      const before = await dumpLive(db, tenant);
      const a = await run(['abort', '--tenant', tenant]);
      assert.equal(a.code, 0);
      assert.match(a.out[0]!, /aborted=true/);
      const b = await run(['abort', '--tenant', tenant]);
      assert.equal(b.code, 0);
      assert.match(b.out[0]!, /aborted=false/);
      assert.deepEqual(await dumpLive(db, tenant), before);
      assert.equal(await count(db, 'rag_lexical_stats_runs'), 0);
    });

    test('--all output carries hashes and counts only', async () => {
      const r = await run(['enable', '--all', '--paged', '--page-size', '5']);
      assert.equal(r.code, 0, r.err.join('\n'));
      const text = [...r.out, ...r.err].join('\n');
      assert.ok(!text.includes(tenant));
      assert.ok(!/\bw\d+\b/.test(text));
    });
  });
}
