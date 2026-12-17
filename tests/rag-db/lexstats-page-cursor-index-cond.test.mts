import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { SECOND_USER_ID, dumpStats, inRollback, pagedRun, reset, rpc, seedCorpus, sortedIds } from '../helpers/lexstats-paged.mts';

/**
 * 1058 (quick 04-56, finding 1 of 04-55): the page read of rag_lexstats_run_page bounds the cursor with an Index Cond under a generic
 * plan, and a paged rebuild gives the same df, corpus and cluster ledger rows as under the 1057 body and the one-shot rebuild. Neutral
 * generated words only (D-41).
 */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATIONS = (n: string) => path.join(REPO_ROOT, 'supabase/migrations', fs.readdirSync(path.join(REPO_ROOT, 'supabase/migrations')).find((f) => f.startsWith(`${n}_`))!);
const NIL = '00000000-0000-0000-0000-000000000000';
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const OLD_PREDICATE = '(v_run.cursor_id IS NULL OR c.id > v_run.cursor_id)';

function pageRead(predicate: string): string {
  return `SELECT c.id FROM public.document_chunks c
           WHERE c.tenant_key = $1
             AND ${predicate.replaceAll('v_run.cursor_id', '$2::uuid')}
           ORDER BY c.id
           LIMIT $3`;
}

for (const mode of MODES) {
  const tenantA = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`1058 page cursor predicate (${mode})`, () => {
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

    async function pageSrc(): Promise<string> {
      return (await db.query<{ src: string; cfg: string[] }>("SELECT prosrc AS src FROM pg_proc WHERE proname = 'rag_lexstats_run_page'")).rows[0]!.src;
    }

    async function newPredicate(): Promise<string> {
      const m = /AND (c\.id >= COALESCE\(v_run\.cursor_id, [^\n]+\))\n\s+AND (c\.id IS DISTINCT FROM v_run\.cursor_id)\n/.exec(await pageSrc());
      assert.ok(m, 'the 1058 body carries the index-bounded cursor test');
      return `${m[1]} AND ${m[2]}`;
    }

    async function explainGeneric(predicate: string, cursor: string): Promise<string> {
      await db.exec('DEALLOCATE ALL');
      await db.exec(`PREPARE lpc_page(text, uuid, integer) AS ${pageRead(predicate)}`);
      await db.exec('SET plan_cache_mode = force_generic_plan; SET enable_seqscan = off; SET enable_bitmapscan = off');
      try {
        const rows = await db.query<{ 'QUERY PLAN': string }>(`EXPLAIN (COSTS OFF) EXECUTE lpc_page('${tenantA}', '${cursor}'::uuid, 5)`);
        return rows.rows.map((r) => r['QUERY PLAN']).join('\n');
      } finally {
        await db.exec('RESET plan_cache_mode; RESET enable_seqscan; RESET enable_bitmapscan; DEALLOCATE lpc_page');
      }
    }

    test('the page read is an Index Cond on the cursor under force_generic_plan (the 1057 test was a Filter)', async () => {
      const { ids } = await seedCorpus(db, tenantA, FIXTURE_USER_ID, 300);
      await db.exec('ANALYZE public.document_chunks');
      const cursor = ids[150]!;
      assert.doesNotMatch(await pageSrc(), /cursor_id IS NULL OR c\.id > v_run\.cursor_id/, 'the 1057 predicate is gone from the page body');
      const plan = await explainGeneric(await newPredicate(), cursor);
      assert.match(plan, /Index Cond: .*id >= COALESCE\(\$2/, plan);
      assert.doesNotMatch(plan, /Sort/, plan);
      const old = await explainGeneric(OLD_PREDICATE, cursor);
      assert.doesNotMatch(old, /Index Cond: .*id > \$2/, old);
      assert.match(old, /Filter: .*\$2 IS NULL/, old);

      const read = async (predicate: string, c: string | null) =>
        (await db.query<{ id: string }>(pageRead(predicate), [tenantA, c, 7])).rows.map((r) => r.id);
      for (const c of [null, ids[0]!, ids[150]!, ids[298]!, ids[299]!]) {
        assert.deepEqual(await read(await newPredicate(), c), await read(OLD_PREDICATE, c), `same page rows at cursor ${c ?? 'null'}`);
      }
    });

    for (const pageSize of [1, 4]) {
      test(`a paged rebuild under force_generic_plan equals the 1057 body and the one-shot rebuild, nil uuid chunk included (page size ${pageSize})`, async () => {
        await rpc(db, 'public.rag_lexstats_enable($1)', [tenantA]);
        await rpc(db, 'public.rag_lexstats_cluster_enable($1)', [tenantA]);
        const ids = sortedIds(40);
        ids[0] = NIL;
        await seedCorpus(db, tenantA, FIXTURE_USER_ID, 40, ids);
        const oneShot = await inRollback(db, async () => {
          await rpc(db, 'public.rag_lexstats_rebuild($1)', [tenantA]);
          return dumpStats(db, tenantA);
        });
        await db.exec('SET plan_cache_mode = force_generic_plan');
        const src1058 = await pageSrc();
        try {
          assert.equal((await pagedRun(db, tenantA, 'rebuild', pageSize)).outcome, 'done');
          const paged1058 = await dumpStats(db, tenantA);
          await db.exec(fs.readFileSync(MIGRATIONS('1057'), 'utf8'));
          assert.match(await pageSrc(), /cursor_id IS NULL OR c\.id > v_run\.cursor_id/, 're-running 1057 restores its predicate');
          assert.equal((await pagedRun(db, tenantA, 'rebuild', pageSize)).outcome, 'done');
          const paged1057 = await dumpStats(db, tenantA);
          await db.exec(fs.readFileSync(MIGRATIONS('1058'), 'utf8'));
          assert.equal(await pageSrc(), src1058, 're-running 1058 after 1057 puts its body back');
          assert.deepEqual(paged1058, paged1057, 'df, corpus and cluster ledger equal the 1057 run');
          assert.deepEqual(paged1058, oneShot, 'df, corpus and cluster ledger equal the one-shot rebuild');
          const check = await pagedRun(db, tenantA, 'check', pageSize);
          assert.equal(check.clean, true, 'the paged check is clean');
        } finally {
          await db.exec('RESET plan_cache_mode');
        }
      });
    }

    test('1058 keeps the 30 s timeout, the empty search_path and the service-role-only grant, and applies twice unchanged', async () => {
      const cat = async () =>
        (
          await db.query<{ cfg: string[]; acl: string; src: string }>(
            "SELECT proconfig AS cfg, proacl::text AS acl, md5(prosrc) AS src FROM pg_proc WHERE proname = 'rag_lexstats_run_page'",
          )
        ).rows[0]!;
      const before = await cat();
      assert.deepEqual(before.cfg, ['search_path=""', 'statement_timeout=30s']);
      assert.match(before.acl, /service_role=X/);
      assert.doesNotMatch(before.acl, /(^|[{,])(anon|authenticated)?=X/);
      await db.exec(fs.readFileSync(MIGRATIONS('1058'), 'utf8'));
      assert.deepEqual(await cat(), before);
    });
  });
}
