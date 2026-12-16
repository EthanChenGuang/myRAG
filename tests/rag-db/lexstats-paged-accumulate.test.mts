import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import {
  MEMBER,
  RUN_TABLES,
  SECOND_USER_ID,
  assertShadowExact,
  count,
  createDocument,
  cursorOf,
  dumpLive,
  idBeside,
  insertChunks,
  page,
  pageToFinal,
  recomputeRaw,
  reset,
  rpc,
  runRow,
  seedCorpus,
  shadow,
  sqlError,
  startRun,
  words,
  type Row,
} from '../helpers/lexstats-paged.mts';

/**
 * 1057 (plan 04-54 Task 1): paged lexical statistics runs, scan and queue. A run reads the tenant's chunks in id-keyset pages into
 * shadow tables; the run triggers stage every change made while the run is open with its chunk id; the drain applies a change at or
 * behind the cursor and drops one ahead of it. The shadow then equals the recompute over the tenant's chunks however the changes fall
 * around the cursor. Tokens are neutral generated words (D-41).
 */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATION = path.join(REPO_ROOT, 'supabase/migrations/1057_lexstats_paged_runs.sql');
const MIGRATION_0905 = path.join(REPO_ROOT, 'supabase/migrations/0905_lexical_cluster_df.sql');
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const TRIGGER_FUNCTIONS = ['rag_lexstats_run_chunks_delete()', 'rag_lexstats_run_chunks_insert()', 'rag_lexstats_run_chunks_update()'];
const RUN_FUNCTIONS = [
  'rag_lexstats_run_abort(text)',
  'rag_lexstats_run_page(text,uuid)',
  'rag_lexstats_run_start(text,text,integer,boolean)',
  'rag_lexstats_run_status(text)',
];

type Side = 'behind' | 'ahead';
type Change = (db: PGlite, tenantKey: string, cursor: string, side: Side, k: number) => Promise<boolean>;

/** Picks one chunk on the given side of the cursor (closest to it) matching the predicate; null when there is none. */
async function pick(db: PGlite, tenantKey: string, cursor: string, side: Side, where: string): Promise<string | null> {
  const cmp = side === 'behind' ? 'c.id <= $2::uuid' : 'c.id > $2::uuid';
  const order = side === 'behind' ? 'DESC' : 'ASC';
  const r = await db.query<{ id: string }>(
    `SELECT c.id FROM public.document_chunks c WHERE c.tenant_key = $1 AND ${cmp} AND (${where}) ORDER BY c.id ${order} LIMIT 1`,
    [tenantKey, cursor],
  );
  return r.rows[0]?.id ?? null;
}

const M = MEMBER;

async function update(db: PGlite, id: string | null, set: string, params: unknown[] = []): Promise<boolean> {
  if (!id) return false;
  await db.query(`UPDATE public.document_chunks SET ${set} WHERE id = $1`, [id, ...params]);
  return true;
}

/** The changes of the plan's interleaving list; each returns false when no chunk fits on that side. */
const CHANGES: Record<string, Change> = {
  insert_member: async (db, tenantKey, cursor, side, k) => {
    const docId = (await db.query<{ id: string }>('SELECT document_id AS id FROM public.document_chunks WHERE tenant_key = $1 LIMIT 1', [tenantKey])).rows[0]!.id;
    await insertChunks(db, docId, [{ text: words(40 + k, 4), language: 'it' }], [idBeside(cursor, side)]);
    return true;
  },
  edit_text: async (db, t, cur, side, k) => update(db, await pick(db, t, cur, side, M), 'lexical_text = $2', [words(50 + k, 5)]),
  current_off: async (db, t, cur, side) => update(db, await pick(db, t, cur, side, M), 'is_current = false'),
  current_on: async (db, t, cur, side) =>
    update(db, await pick(db, t, cur, side, "NOT c.is_current AND c.status = 'ready' AND c.lexical_tsv <> ''::tsvector"), 'is_current = true'),
  status_off: async (db, t, cur, side) => update(db, await pick(db, t, cur, side, M), "status = 'pending_review'"),
  status_on: async (db, t, cur, side) =>
    update(db, await pick(db, t, cur, side, "c.is_current AND c.status = 'pending_review' AND c.lexical_tsv <> ''::tsvector"), "status = 'ready'"),
  language: async (db, t, cur, side) =>
    update(db, await pick(db, t, cur, side, M), "language = CASE WHEN language = 'en' THEN 'it' WHEN language = 'it' THEN NULL ELSE 'en' END"),
  profile: async (db, t, cur, side) =>
    update(db, await pick(db, t, cur, side, M), "chunking_profile_id = CASE WHEN chunking_profile_id = 'legacy' THEN 'probe-profile' ELSE 'legacy' END"),
  delete_member: async (db, t, cur, side) => {
    const id = await pick(db, t, cur, side, M);
    if (!id) return false;
    await db.query('DELETE FROM public.document_chunks WHERE id = $1', [id]);
    return true;
  },
  cluster_set: async (db, t, cur, side) => {
    const target = (await db.query<{ id: string }>('SELECT id FROM public.rag_dup_clusters WHERE tenant_key = $1 ORDER BY id LIMIT 1', [t])).rows[0]!.id;
    return update(db, await pick(db, t, cur, side, `${M} AND c.dup_cluster_id IS NULL`), 'dup_cluster_id = $2::uuid', [target]);
  },
  cluster_clear: async (db, t, cur, side) => update(db, await pick(db, t, cur, side, `${M} AND c.dup_cluster_id IS NOT NULL`), 'dup_cluster_id = NULL'),
  cluster_move: async (db, t, cur, side) => {
    const id = await pick(db, t, cur, side, `${M} AND c.dup_cluster_id IS NOT NULL`);
    if (!id) return false;
    await db.query(
      `UPDATE public.document_chunks c SET dup_cluster_id = (
         SELECT d.id FROM public.rag_dup_clusters d WHERE d.tenant_key = c.tenant_key AND d.id <> c.dup_cluster_id ORDER BY d.id DESC LIMIT 1)
        WHERE c.id = $1`,
      [id],
    );
    return true;
  },
  delete_smallest: async (db, t, cur, side) => {
    const cmp = side === 'behind' ? 'm.id <= $2::uuid' : 'm.id > $2::uuid';
    const r = await db.query<{ id: string }>(
      `SELECT m.id FROM (
         SELECT DISTINCT ON (c.dup_cluster_id) c.id, c.dup_cluster_id FROM public.document_chunks c
          WHERE ${M} AND c.dup_cluster_id IS NOT NULL ORDER BY c.dup_cluster_id, c.id) m
        WHERE ${cmp} ORDER BY m.id LIMIT 1`,
      [t, cur],
    );
    const id = r.rows[0]?.id;
    if (!id) return false;
    await db.query('DELETE FROM public.document_chunks WHERE id = $1', [id]);
    return true;
  },
};
// delete_smallest first: the late cluster's smallest member is ahead of the cursor only until a move puts an earlier chunk into it.
const CHANGE_NAMES = ['delete_smallest', ...Object.keys(CHANGES).filter((n) => n !== 'delete_smallest')];

for (const mode of MODES) {
  const tenantA = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';
  const tenantB = mode === 'multi-tenant' ? `u:${SECOND_USER_ID}` : null;
  const otherModeKey = mode === 'multi-tenant' ? 's:default' : `u:${FIXTURE_USER_ID}`;

  describe(`1057 paged lexical statistics runs, scan and queue (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      if (mode === 'multi-tenant') await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'second-user@example.invalid')", [SECOND_USER_ID]);
      else await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'fixture-user@example.invalid') ON CONFLICT DO NOTHING", [FIXTURE_USER_ID]);
    });

    after(async () => {
      await db.close();
    });

    beforeEach(async () => {
      await reset(db);
    });

    async function enable(tenantKey: string, cluster: boolean): Promise<void> {
      await rpc(db, 'public.rag_lexstats_enable($1)', [tenantKey]);
      if (cluster) await rpc(db, 'public.rag_lexstats_cluster_enable($1)', [tenantKey]);
      await rpc(db, 'public.rag_lexstats_rebuild($1)', [tenantKey]);
    }

    async function runTables(): Promise<number[]> {
      const out: number[] = [];
      for (const table of RUN_TABLES) out.push(await count(db, table));
      return out;
    }

    test('default off: with no open run, chunk writes of an enabled tenant leave the five run tables empty (a done run stages nothing)', async () => {
      for (const withDone of [false, true]) {
        await reset(db);
        await enable(tenantA, true);
        if (withDone) {
          await db.query("INSERT INTO public.rag_lexical_stats_runs (tenant_key, kind, cluster, phase, page_size) VALUES ($1, 'check', true, 'done', 10)", [tenantA]);
        }
        const docId = await createDocument(db, FIXTURE_USER_ID);
        const [a] = await insertChunks(db, docId, [{ text: words(1, 5) }, { text: words(2, 4), language: null }]);
        await db.query('UPDATE public.document_chunks SET lexical_text = $2 WHERE id = $1', [a, words(3, 3)]);
        await db.query("UPDATE public.document_chunks SET status = 'pending_review'");
        await db.query('DELETE FROM public.document_chunks');
        assert.deepEqual(await runTables(), [withDone ? 1 : 0, 0, 0, 0, 0], `run tables (done run: ${withDone})`);
        assert.ok((await count(db, 'rag_lexical_stats_pending', 'tenant_key = $1', [tenantA])) > 0, 'the 0901 and 0905 staging still runs');
      }
    });

    test('start: not enabled 55000, bad page size, kind and other-mode key 22023, resume of the same kind, run_open for the other, restart', async () => {
      assert.equal((await sqlError(startRun(db, tenantA, 'rebuild'))).message, 'lexical_stats_not_enabled');
      await enable(tenantA, false);
      for (const size of [0, 20001]) assert.equal((await sqlError(startRun(db, tenantA, 'rebuild', size))).code, '22023', `page size ${size}`);
      assert.equal((await sqlError(rpc(db, "public.rag_lexstats_run_start($1, 'other')", [tenantA]))).code, '22023');
      assert.equal((await sqlError(startRun(db, otherModeKey, 'rebuild'))).code, '22023');
      const first = await startRun(db, tenantA, 'rebuild', 7);
      assert.equal(first.resumed, false);
      assert.equal(first.phase, 'settling');
      const again = await startRun(db, tenantA, 'rebuild', 99);
      assert.equal(again.run_id, first.run_id);
      assert.equal(again.resumed, true);
      assert.equal(again.page_size, 7, 'the stored page size wins');
      const open = await sqlError(startRun(db, tenantA, 'check'));
      assert.equal(open.code, '55000');
      assert.equal(open.message, 'lexical_stats_run_open');
      await seedCorpus(db, tenantA, FIXTURE_USER_ID, 20);
      await pageToFinal(db, tenantA, first.run_id as string);
      assert.ok((await count(db, 'rag_lexical_stats_run_df')) > 0);
      const restarted = await startRun(db, tenantA, 'check', 5, true);
      assert.notEqual(restarted.run_id, first.run_id);
      assert.equal(restarted.kind, 'check');
      assert.equal(await count(db, 'rag_lexical_stats_run_df'), 0, 'restart empties the shadow');
      assert.equal(await count(db, 'rag_lexical_stats_run_corpus'), 0);
    });

    test('settle: the first call arms and waits, the next one scans; the body compares the snapshot xmin with the armed xmax', async () => {
      const sql = fs.readFileSync(MIGRATION, 'utf8');
      assert.match(sql, /pg_catalog\.pg_snapshot_xmin\(v_now_snapshot\) >= pg_catalog\.pg_snapshot_xmax\(v_run\.armed_snapshot::pg_catalog\.pg_snapshot\)/);
      await enable(tenantA, false);
      await seedCorpus(db, tenantA, FIXTURE_USER_ID, 12);
      const run = await startRun(db, tenantA, 'rebuild', 5);
      const r1 = await page(db, tenantA, run.run_id as string);
      assert.equal(r1.outcome, 'waiting');
      assert.equal(r1.phase, 'settling');
      assert.ok((await runRow(db, tenantA))?.armed_snapshot, 'armed');
      const r2 = await page(db, tenantA, run.run_id as string);
      assert.equal(r2.outcome, 'more');
      assert.equal(r2.phase, 'scanning');
      assert.equal(r2.chunks_scanned, 5);
    });

    for (const cluster of [false, true]) {
      for (const size of [1, 3, 7, 10000]) {
        test(`quiet tenant: the shadow equals the recompute (cluster ${cluster ? 'on' : 'off'}, page size ${size})`, async () => {
          await enable(tenantA, cluster);
          await seedCorpus(db, tenantA, FIXTURE_USER_ID, 48);
          const run = await startRun(db, tenantA, 'rebuild', size);
          const r = await pageToFinal(db, tenantA, run.run_id as string);
          assert.equal(r.chunks_scanned, 48);
          assert.equal(r.members, (await recomputeRaw(db, tenantA)).corpus.reduce((s, x) => s + Number(x.chunk_count), 0));
          await assertShadowExact(db, tenantA, cluster, `size ${size}`);
        });
      }

      test(`interleaved changes on both sides of the cursor leave the shadow exact (cluster ${cluster ? 'on' : 'off'})`, async () => {
        await enable(tenantA, cluster);
        await seedCorpus(db, tenantA, FIXTURE_USER_ID, 160);
        const run = await startRun(db, tenantA, 'rebuild', 5);
        // Ahead of the cursor first (most chunks are still ahead), then behind it.
        const plan: Array<[string, Side]> = [...CHANGE_NAMES.map((n) => [n, 'ahead'] as [string, Side]), ...CHANGE_NAMES.map((n) => [n, 'behind'] as [string, Side])];
        const done = new Set<string>();
        let k = 0;
        await pageToFinal(db, tenantA, run.run_id as string, async (cursor) => {
          // Try the next planned changes until one applies; a change without a fitting chunk now is retried on the next page.
          for (const [name, side] of plan) {
            const key = `${name}:${side}`;
            if (done.has(key)) continue;
            if (await CHANGES[name]!(db, tenantA, cursor, side, k++)) {
              done.add(key);
              return;
            }
          }
        });
        assert.deepEqual([...done].sort(), plan.map(([n, s]) => `${n}:${s}`).sort(), 'every change ran on both sides of the cursor');
        await assertShadowExact(db, tenantA, cluster, 'interleaved');
        const row = await runRow(db, tenantA);
        assert.ok(Number(row?.queue_applied) > 0 && Number(row?.queue_dropped) > 0, 'some staged rows applied, some dropped');
      });

      test(`changes after the last page reach the shadow in phase final (cluster ${cluster ? 'on' : 'off'})`, async () => {
        await enable(tenantA, cluster);
        const { ids } = await seedCorpus(db, tenantA, FIXTURE_USER_ID, 30);
        const run = await startRun(db, tenantA, 'rebuild', 100);
        await pageToFinal(db, tenantA, run.run_id as string);
        const docId = (await db.query<{ id: string }>('SELECT document_id AS id FROM public.document_chunks LIMIT 1')).rows[0]!.id;
        // An id above every scanned id: the drain must apply it although it is ahead of the cursor.
        await insertChunks(db, docId, [{ text: words(77, 4) }], [idBeside(ids[ids.length - 1]!, 'ahead')]);
        await db.query('UPDATE public.document_chunks SET lexical_text = $2 WHERE id = $1', [ids[1], words(78, 3)]);
        const cl = (await db.query<{ id: string }>('SELECT id FROM public.rag_dup_clusters ORDER BY id LIMIT 1')).rows[0]!.id;
        await db.query('UPDATE public.document_chunks SET dup_cluster_id = $2 WHERE id = $1', [ids[0], cl]);
        const r = await page(db, tenantA, run.run_id as string);
        assert.equal(r.outcome, 'final');
        assert.equal(r.queue_left, 0);
        await assertShadowExact(db, tenantA, cluster, 'after final');
      });
    }

    test('negative control: a change behind the cursor with the run trigger disabled is missed, and the comparison detects it', async () => {
      await enable(tenantA, false);
      await seedCorpus(db, tenantA, FIXTURE_USER_ID, 30);
      const run = await startRun(db, tenantA, 'rebuild', 10);
      await page(db, tenantA, run.run_id as string);
      await page(db, tenantA, run.run_id as string);
      const cursor = (await cursorOf(db, tenantA))!;
      const id = (await db.query<{ id: string }>(`SELECT c.id FROM public.document_chunks c WHERE ${MEMBER} AND c.id <= $2::uuid ORDER BY c.id LIMIT 1`, [tenantA, cursor])).rows[0]!.id;
      await db.exec('ALTER TABLE public.document_chunks DISABLE TRIGGER rag_lexstats_run_chunks_update');
      try {
        await db.query('UPDATE public.document_chunks SET lexical_text = $2 WHERE id = $1', [id, words(90, 6)]);
      } finally {
        await db.exec('ALTER TABLE public.document_chunks ENABLE TRIGGER rag_lexstats_run_chunks_update');
      }
      await pageToFinal(db, tenantA, run.run_id as string);
      assert.notDeepEqual(await shadow(db, tenantA, 'chunks'), await recomputeRaw(db, tenantA), 'the missed change shows');
    });

    test('bounds: a call scans at most page_size chunks; with 20,000 staged rows one call consumes 15,000; the scan abstains while a row is staged', async () => {
      await enable(tenantA, false);
      const docId = await createDocument(db, FIXTURE_USER_ID);
      const ids = await insertChunks(db, docId, Array.from({ length: 2000 }, (_, i) => ({ text: words(i % 13, 3) })));
      const run = await startRun(db, tenantA, 'rebuild', 50);
      await page(db, tenantA, run.run_id as string);
      const scanned = await page(db, tenantA, run.run_id as string);
      assert.equal(scanned.chunks_scanned, 50);
      const cursor = await cursorOf(db, tenantA);
      for (let i = 0; i < 5; i++) await db.query('UPDATE public.document_chunks SET lexical_text = $2 WHERE id = ANY ($1::uuid[])', [ids, words(i + 20, 3)]);
      assert.equal(await count(db, 'rag_lexical_stats_run_queue'), 20000);
      const r = await page(db, tenantA, run.run_id as string);
      assert.equal(r.outcome, 'more');
      assert.equal(await count(db, 'rag_lexical_stats_run_queue'), 5000, 'three drains of 5,000');
      assert.equal(await cursorOf(db, tenantA), cursor, 'the scan abstained');
      assert.equal(r.chunks_scanned, 50);
      const sql = fs.readFileSync(MIGRATION, 'utf8');
      assert.match(sql, /FOR v_round IN 1\.\.3 LOOP/);
      assert.match(sql, /LIMIT 5000/);
    });

    test('run id: a page call with another run id or after abort returns gone and changes nothing', async () => {
      await enable(tenantA, false);
      await seedCorpus(db, tenantA, FIXTURE_USER_ID, 10);
      const run = await startRun(db, tenantA, 'rebuild', 3);
      await page(db, tenantA, run.run_id as string);
      const before = { row: await runRow(db, tenantA), live: await dumpLive(db, tenantA), tables: await runTables() };
      assert.deepEqual(await page(db, tenantA, crypto.randomUUID()), { outcome: 'gone' });
      assert.deepEqual({ row: await runRow(db, tenantA), live: await dumpLive(db, tenantA), tables: await runTables() }, before);
      await rpc(db, 'public.rag_lexstats_run_abort($1)', [tenantA]);
      assert.deepEqual(await page(db, tenantA, run.run_id as string), { outcome: 'gone' });
      assert.deepEqual(await runTables(), [0, 0, 0, 0, 0]);
    });

    test('abort: true then false; run rows gone; live statistics byte-equal to before the run', async () => {
      await enable(tenantA, true);
      const { ids } = await seedCorpus(db, tenantA, FIXTURE_USER_ID, 30);
      await db.query('UPDATE public.document_chunks SET lexical_text = $2 WHERE id = $1', [ids[2], words(60, 4)]);
      const before = await dumpLive(db, tenantA);
      const run = await startRun(db, tenantA, 'rebuild', 4);
      await page(db, tenantA, run.run_id as string);
      await page(db, tenantA, run.run_id as string);
      await page(db, tenantA, run.run_id as string);
      assert.ok((await count(db, 'rag_lexical_stats_run_df')) > 0);
      assert.equal(await rpc<boolean>(db, 'public.rag_lexstats_run_abort($1)', [tenantA]), true);
      assert.equal(await rpc<boolean>(db, 'public.rag_lexstats_run_abort($1)', [tenantA]), false);
      assert.deepEqual(await runTables(), [0, 0, 0, 0, 0]);
      assert.deepEqual(await dumpLive(db, tenantA), before);
    });

    test('disable during a run removes the run and its rows; cluster enable during a non-cluster run makes the next page stale', async () => {
      await enable(tenantA, false);
      await seedCorpus(db, tenantA, FIXTURE_USER_ID, 12);
      let run = await startRun(db, tenantA, 'rebuild', 4);
      await page(db, tenantA, run.run_id as string);
      await page(db, tenantA, run.run_id as string);
      await rpc(db, 'public.rag_lexstats_disable($1)', [tenantA]);
      assert.deepEqual(await runTables(), [0, 0, 0, 0, 0]);
      await rpc(db, 'public.rag_lexstats_enable($1)', [tenantA]);
      run = await startRun(db, tenantA, 'rebuild', 4);
      await page(db, tenantA, run.run_id as string);
      await rpc(db, 'public.rag_lexstats_cluster_enable($1)', [tenantA]);
      const stale = await sqlError(page(db, tenantA, run.run_id as string));
      assert.equal(stale.code, '55000');
      assert.equal(stale.message, 'lexical_stats_run_stale');
    });

    test('status: NULL without a run; the run fields, queue and age without the armed snapshot or cursor', async () => {
      await enable(tenantA, false);
      assert.equal(await rpc(db, 'public.rag_lexstats_run_status($1)', [tenantA]), null);
      const run = await startRun(db, tenantA, 'check', 9);
      const s = await rpc<Row>(db, 'public.rag_lexstats_run_status($1)', [tenantA]);
      assert.equal(s.run_id, run.run_id);
      assert.equal(s.kind, 'check');
      assert.equal(s.queue, 0);
      assert.equal(typeof s.age_s, 'number');
      assert.equal('armed_snapshot' in s, false);
      assert.equal('cursor_id' in s, false);
    });

    if (tenantB) {
      test('isolation: tenant A runs while tenant B changes chunks; nothing of B reaches the run tables', async () => {
        await enable(tenantA, true);
        await enable(tenantB, true);
        await seedCorpus(db, tenantA, FIXTURE_USER_ID, 20);
        const { ids: idsB } = await seedCorpus(db, tenantB, SECOND_USER_ID, 20);
        const run = await startRun(db, tenantA, 'rebuild', 3);
        await pageToFinal(db, tenantA, run.run_id as string, async () => {
          await db.query('UPDATE public.document_chunks SET lexical_text = $2 WHERE id = $1', [idsB[3], words(Math.floor(Math.random() * 20), 4)]);
        });
        assert.equal(await count(db, 'rag_lexical_stats_run_queue', 'tenant_key = $1', [tenantB]), 0);
        for (const table of RUN_TABLES) assert.equal(await count(db, table, 'tenant_key <> $1', [tenantA]), 0, table);
        await assertShadowExact(db, tenantA, true, 'tenant A');
        assert.equal(await rpc(db, 'public.rag_lexstats_run_status($1)', [tenantB]), null);
      });
    }

    test('catalog: RLS on, no policy, no client privilege and the tenant-key guard on the five tables; functions and proconfig', async () => {
      for (const table of RUN_TABLES) {
        const rls = await db.query<{ on: boolean }>("SELECT relrowsecurity AS on FROM pg_class WHERE oid = ('public.' || $1)::regclass", [table]);
        assert.equal(rls.rows[0]?.on, true, `${table}: RLS`);
        assert.equal(await count(db, 'rag_lexical_stats_runs', 'false'), 0);
        const policies = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM pg_policies WHERE schemaname = 'public' AND tablename = $1", [table]);
        assert.equal(policies.rows[0]?.n, 0, `${table}: policies`);
        for (const role of ['public', 'anon', 'authenticated']) {
          for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
            const ok = await db.query<{ ok: boolean }>('SELECT has_table_privilege($1, $2, $3) AS ok', [role, `public.${table}`, privilege]);
            assert.equal(ok.rows[0]?.ok, false, `${role} ${privilege} ${table}`);
          }
        }
        const guard = await db.query<{ n: number }>(
          "SELECT count(*)::int AS n FROM pg_trigger WHERE tgrelid = ('public.' || $1)::regclass AND tgname = $1 || '_tenant_key_guard'",
          [table],
        );
        assert.equal(guard.rows[0]?.n, 1, `${table}: guard trigger`);
      }
      const fns = await db.query<{ sig: string; definer: boolean; cfg: string[] | null; src: string }>(
        `SELECT p.oid::regprocedure::text AS sig, p.prosecdef AS definer, p.proconfig AS cfg, p.prosrc AS src
           FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname LIKE 'rag\\_lexstats\\_run\\_%'`,
      );
      const bySig = new Map(fns.rows.map((r) => [r.sig.replace(/\s*,\s*/g, ','), r]));
      for (const sig of [...TRIGGER_FUNCTIONS, ...RUN_FUNCTIONS]) {
        const row = bySig.get(sig);
        assert.ok(row, sig);
        assert.equal(row.definer, TRIGGER_FUNCTIONS.includes(sig), `${sig}: prosecdef`);
        const expected = sig.startsWith('rag_lexstats_run_page(') ? ['search_path=""', 'statement_timeout=30s'] : ['search_path=""'];
        assert.deepEqual([...(row.cfg ?? [])].sort(), expected, `${sig}: proconfig`);
        assert.doesNotMatch(row.src, /\bEXECUTE\b/, `${sig}: no dynamic SQL`);
        for (const role of ['public', 'anon', 'authenticated']) {
          const ok = await db.query<{ ok: boolean }>("SELECT has_function_privilege($1, $2, 'EXECUTE') AS ok", [role, `public.${sig}`]);
          assert.equal(ok.rows[0]?.ok, false, `${role} EXECUTE ${sig}`);
        }
        const svc = await db.query<{ ok: boolean }>("SELECT has_function_privilege('service_role', $1, 'EXECUTE') AS ok", [`public.${sig}`]);
        assert.equal(svc.rows[0]?.ok, true, `service_role EXECUTE ${sig}`);
      }
    });

    test('the run triggers repeat the 0905 membership predicate character for character; applying 1057 twice is a no-op', async () => {
      const predicate = "n.is_current AND n.status IN ('ready', 'variant')\n     AND n.lexical_tsv IS NOT NULL AND n.lexical_tsv <> ''::pg_catalog.tsvector";
      const changeTest = `COALESCE(o.is_current AND o.status IN ('ready', 'variant') AND o.lexical_tsv IS NOT NULL\n                    AND o.lexical_tsv <> ''::pg_catalog.tsvector, false) AS o_member`;
      for (const text of [predicate, changeTest]) {
        assert.ok(fs.readFileSync(MIGRATION_0905, 'utf8').includes(text), '0905 holds the predicate');
        assert.ok(fs.readFileSync(MIGRATION, 'utf8').includes(text), '1057 holds the same predicate');
      }
      await enable(tenantA, false);
      const run = await startRun(db, tenantA, 'check', 3);
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      assert.equal((await runRow(db, tenantA))?.run_id, run.run_id, 'the run survives a re-apply');
      const triggers = await db.query<{ name: string }>(
        "SELECT tgname AS name FROM pg_trigger WHERE tgrelid = 'public.document_chunks'::regclass AND tgname LIKE 'rag\\_lexstats\\_run\\_%' ORDER BY 1",
      );
      assert.deepEqual(triggers.rows.map((r) => r.name), ['rag_lexstats_run_chunks_delete', 'rag_lexstats_run_chunks_insert', 'rag_lexstats_run_chunks_update']);
    });
  });
}
