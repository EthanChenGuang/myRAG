import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import {
  RUN_TABLES,
  SECOND_USER_ID,
  compactUntilZero,
  count,
  dumpLive,
  dumpStats,
  finishCheck,
  finishRebuild,
  idBeside,
  inRollback,
  insertChunks,
  page,
  pageToFinal,
  pagedRun,
  reset,
  rpc,
  runRow,
  seedCorpus,
  sqlError,
  startRun,
  words,
  type Row,
} from '../helpers/lexstats-paged.mts';

/**
 * 1057 (plan 04-54 Task 2): the final swap and the final compare of a paged run against the one-shot functions. The one-shot reference
 * runs on the same data inside a rolled-back transaction, so both sides read the same chunks. Tokens are neutral generated words (D-41).
 */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATION = path.join(REPO_ROOT, 'supabase/migrations/1057_lexstats_paged_runs.sql');
const MIGRATIONS = (n: string) => path.join(REPO_ROOT, 'supabase/migrations', fs.readdirSync(path.join(REPO_ROOT, 'supabase/migrations')).find((f) => f.startsWith(`${n}_`))!);
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const RAW_FIELDS = [
  'state',
  'pending',
  'df_mismatch',
  'df_mismatch_with_pending',
  'chunk_count_diff',
  'chunk_count_diff_with_pending',
  'total_len_diff',
  'total_len_diff_with_pending',
  'clean',
];
const CLUSTER_FIELDS = ['cluster_status', 'cluster_dirty', 'cluster_ledger_diff', 'cluster_df_diff', 'cluster_chunk_count_diff', 'cluster_total_len_diff'];
type StartState = 'building_empty' | 'building_junk' | 'ready_correct' | 'ready_tampered';
const START_STATES: StartState[] = ['building_empty', 'building_junk', 'ready_correct', 'ready_tampered'];

function pickFields(r: Row, fields: string[]): Row {
  return Object.fromEntries(fields.map((f) => [f, r[f]]));
}

for (const mode of MODES) {
  const tenantA = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`1057 paged lexical statistics runs, finals against the one-shot functions (${mode})`, () => {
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

    async function tamperCounters(cluster: boolean): Promise<void> {
      await db.exec(`
        UPDATE public.rag_lexical_df SET df = df + 3 WHERE ctid = (SELECT ctid FROM public.rag_lexical_df WHERE corpus = 'chunks' ORDER BY lexeme LIMIT 1);
        INSERT INTO public.rag_lexical_df (tenant_key, corpus, lexeme, chunking_profile_id, language, df) VALUES ('${tenantA}', 'chunks', 'zz9', 'legacy', 'en', 4);
        UPDATE public.rag_lexical_corpus SET chunk_count = chunk_count + 2 WHERE corpus = 'chunks';
      `);
      if (cluster) await db.exec("UPDATE public.rag_lexical_df SET df = df + 1 WHERE corpus = 'chunks_cluster'");
    }

    /** Builds the tenant's starting state on a seeded corpus. */
    async function prepare(state: StartState, cluster: boolean, n = 48): Promise<string[]> {
      await rpc(db, 'public.rag_lexstats_enable($1)', [tenantA]);
      if (cluster) await rpc(db, 'public.rag_lexstats_cluster_enable($1)', [tenantA]);
      const { ids } = await seedCorpus(db, tenantA, FIXTURE_USER_ID, n);
      if (state === 'building_junk') {
        await compactUntilZero(db, tenantA);
        await tamperCounters(cluster);
        await db.query('UPDATE public.document_chunks SET lexical_text = $2 WHERE id = $1', [ids[4], words(70, 4)]);
      }
      if (state === 'ready_correct' || state === 'ready_tampered') {
        await rpc(db, 'public.rag_lexstats_rebuild($1)', [tenantA]);
        await db.query('UPDATE public.document_chunks SET lexical_text = $2 WHERE id = $1', [ids[4], words(71, 4)]);
        if (state === 'ready_tampered') await tamperCounters(cluster);
      }
      return ids;
    }

    for (const cluster of [false, true]) {
      for (const state of START_STATES) {
        test(`rebuild from ${state}: the paged rebuild leaves the one-shot rows at every page size (cluster ${cluster ? 'on' : 'off'})`, async () => {
          for (const size of [1, 3, 7, 10000]) {
            await reset(db);
            await prepare(state, cluster);
            const reference = await inRollback(db, async () => {
              const ret = await rpc<Row>(db, 'public.rag_lexstats_rebuild($1)', [tenantA]);
              return { ret, dump: await dumpStats(db, tenantA) };
            });
            const before = await dumpLive(db, tenantA);
            const run = await startRun(db, tenantA, 'rebuild', size);
            await pageToFinal(db, tenantA, run.run_id as string);
            assert.deepEqual(await dumpLive(db, tenantA), before, `size ${size}: live rows and state unchanged before the final call`);
            const done = await finishRebuild(db, tenantA, run.run_id as string);
            assert.equal(done.outcome, 'done');
            assert.deepEqual(pickFields(done, ['chunk_count', 'lexeme_rows', 'corpus_rows']), reference.ret, `size ${size}: return value`);
            assert.deepEqual(await dumpStats(db, tenantA), reference.dump, `size ${size}: tables`);
            assert.deepEqual((await runRow(db, tenantA))?.result, reference.ret);
            for (const table of RUN_TABLES.slice(1)) assert.equal(await count(db, table), 0, `${table} emptied`);
          }
        });
      }

      test(`exact final under change; the pending rule; a later change is folded by compaction (cluster ${cluster ? 'on' : 'off'})`, async () => {
        const ids = await prepare('ready_correct', cluster);
        const run = await startRun(db, tenantA, 'rebuild', 5);
        const runId = run.run_id as string;
        await pageToFinal(db, tenantA, runId);
        const docId = (await db.query<{ id: string }>('SELECT document_id AS id FROM public.document_chunks LIMIT 1')).rows[0]!.id;
        await insertChunks(db, docId, [{ text: words(80, 5) }], [idBeside(ids[ids.length - 1]!, 'ahead')]);
        await db.query('UPDATE public.document_chunks SET lexical_text = $2 WHERE id = $1', [ids[1], words(81, 3)]);
        await db.query('UPDATE public.document_chunks SET dup_cluster_id = NULL WHERE id = $1', [ids[2]]);
        await db.query('DELETE FROM public.document_chunks WHERE id = $1', [ids[7]]);
        assert.ok((await count(db, 'rag_lexical_stats_pending', 'tenant_key = $1', [tenantA])) > 0, 'live pending rows staged');
        assert.equal((await finishRebuild(db, tenantA, runId)).outcome, 'more');
        await page(db, tenantA, runId);
        assert.equal((await finishRebuild(db, tenantA, runId)).outcome, 'done');
        assert.equal(await count(db, 'rag_lexical_stats_pending', 'tenant_key = $1', [tenantA]), 0, 'the visible pending rows are gone');
        assert.equal(await count(db, 'rag_lexical_cluster_dirty', 'tenant_key = $1', [tenantA]), 0, 'the visible markers are gone');
        const settled = await rpc<Row>(db, 'public.rag_lexstats_check($1)', [tenantA]);
        assert.equal(settled.clean, true);
        if (cluster) assert.equal(settled.cluster_ledger_diff, 0);
        const before = await dumpStats(db, tenantA);
        assert.deepEqual(await inRollback(db, async () => {
          await rpc(db, 'public.rag_lexstats_rebuild($1)', [tenantA]);
          return dumpStats(db, tenantA);
        }), before, 'a one-shot rebuild changes no row');
        await db.query('UPDATE public.document_chunks SET lexical_text = $2 WHERE id = $1', [ids[10], words(82, 4)]);
        assert.ok((await count(db, 'rag_lexical_stats_pending', 'tenant_key = $1', [tenantA])) > 0, 'a later change keeps its pending row');
        await compactUntilZero(db, tenantA);
        assert.equal((await rpc<Row>(db, 'public.rag_lexstats_check($1)', [tenantA])).clean, true);
      });

      test(`check: the paged check equals rag_lexstats_check on clean and tampered statistics and writes nothing live (cluster ${cluster ? 'on' : 'off'})`, async () => {
        const fields = cluster ? [...RAW_FIELDS, ...CLUSTER_FIELDS] : RAW_FIELDS;
        const tampers: Array<[string, string]> = [
          ['clean', ''],
          ['df value', "UPDATE public.rag_lexical_df SET df = df + 2 WHERE ctid = (SELECT ctid FROM public.rag_lexical_df WHERE corpus = 'chunks' ORDER BY lexeme LIMIT 1)"],
          ['df missing', "DELETE FROM public.rag_lexical_df WHERE ctid = (SELECT ctid FROM public.rag_lexical_df WHERE corpus = 'chunks' ORDER BY lexeme DESC LIMIT 1)"],
          ['df extra', `INSERT INTO public.rag_lexical_df (tenant_key, corpus, lexeme, chunking_profile_id, language, df) VALUES ('${tenantA}', 'chunks', 'zz8', 'legacy', 'it', 1)`],
          ['corpus count', "UPDATE public.rag_lexical_corpus SET chunk_count = chunk_count + 1 WHERE corpus = 'chunks'"],
          ['corpus length', "UPDATE public.rag_lexical_corpus SET total_len = total_len - 3 WHERE corpus = 'chunks'"],
          ['pending', `UPDATE public.document_chunks SET lexical_text = '${words(90, 4)}' WHERE id = (SELECT id FROM public.document_chunks ORDER BY id LIMIT 1 OFFSET 3)`],
          ['building', "UPDATE public.rag_lexical_stats_state SET status = 'building'"],
        ];
        if (cluster) {
          tampers.push(
            ['ledger row', "UPDATE public.rag_lexical_cluster_units SET lexemes = lexemes || ARRAY['zz7'] WHERE ctid = (SELECT ctid FROM public.rag_lexical_cluster_units ORDER BY dup_cluster_id LIMIT 1)"],
            ['marker', `INSERT INTO public.rag_lexical_cluster_dirty (tenant_key, dup_cluster_id) SELECT '${tenantA}', id FROM public.rag_dup_clusters ORDER BY id LIMIT 1`],
            ['cluster df', "UPDATE public.rag_lexical_df SET df = df + 1 WHERE corpus = 'chunks_cluster'"],
            ['cluster corpus', "UPDATE public.rag_lexical_corpus SET chunk_count = chunk_count + 1, total_len = total_len + 5 WHERE corpus = 'chunks_cluster'"],
            ['cluster pending', `UPDATE public.document_chunks SET lexical_text = '${words(91, 3)}' WHERE id = (SELECT id FROM public.document_chunks WHERE dup_cluster_id IS NULL AND is_current AND status = 'ready' AND lexical_tsv <> ''::tsvector ORDER BY id LIMIT 1)`],
            ['cluster marker staged', `UPDATE public.document_chunks SET lexical_text = '${words(92, 3)}' WHERE id = (SELECT id FROM public.document_chunks WHERE dup_cluster_id IS NOT NULL AND is_current AND status = 'ready' AND lexical_tsv <> ''::tsvector ORDER BY id DESC LIMIT 1)`],
          );
        }
        const detected = new Set(['df value', 'df missing', 'df extra', 'corpus count', 'corpus length', 'ledger row', 'cluster df', 'cluster corpus']);
        for (const [label, sql] of tampers) {
          await reset(db);
          await prepare('ready_correct', cluster);
          await compactUntilZero(db, tenantA);
          if (sql) await db.exec(sql);
          const oneShot = await rpc<Row>(db, 'public.rag_lexstats_check($1)', [tenantA]);
          const before = await dumpLive(db, tenantA);
          const paged = await pagedRun(db, tenantA, 'check', 7);
          assert.equal(paged.outcome, 'done', label);
          assert.deepEqual(pickFields(paged, fields), pickFields(oneShot, fields), `${label}: check fields`);
          if (label === 'clean') assert.equal(paged.clean, true);
          if (detected.has(label)) assert.equal(paged.clean, false, `${label}: detected`);
          assert.deepEqual(await dumpLive(db, tenantA), before, `${label}: nothing live written`);
          const status = await rpc<Row>(db, 'public.rag_lexstats_run_status($1)', [tenantA]);
          assert.equal(status.phase, 'done');
          assert.deepEqual(pickFields(status.result as Row, fields), pickFields(oneShot, fields), `${label}: stored result`);
        }
      });
    }

    test('compact_first: more than 50,000 visible pending rows make the rebuild final write nothing', async () => {
      await prepare('ready_correct', false, 12);
      const run = await startRun(db, tenantA, 'rebuild', 100);
      await pageToFinal(db, tenantA, run.run_id as string);
      await db.query(
        `INSERT INTO public.rag_lexical_stats_pending (tenant_key, chunking_profile_id, language, sign, lexemes, dl)
         SELECT $1, 'legacy', 'en', CASE WHEN g % 2 = 0 THEN 1 ELSE -1 END, ARRAY['w1'], 1 FROM generate_series(1, 50002) g`,
        [tenantA],
      );
      const before = await dumpLive(db, tenantA);
      assert.equal((await finishRebuild(db, tenantA, run.run_id as string)).outcome, 'compact_first');
      assert.deepEqual(await dumpLive(db, tenantA), before);
      await compactUntilZero(db, tenantA, 50000);
      assert.equal((await finishRebuild(db, tenantA, run.run_id as string)).outcome, 'done');
      assert.equal((await rpc<Row>(db, 'public.rag_lexstats_check($1)', [tenantA])).clean, true);
    });

    test('kind and phase guards: each final refuses the other kind and a run before final with 55000 and writes nothing; a wrong run id is gone', async () => {
      await prepare('ready_correct', false, 12);
      const check = await startRun(db, tenantA, 'check', 4);
      const before = await dumpLive(db, tenantA);
      for (const call of [finishRebuild, finishCheck]) {
        const e = await sqlError(call(db, tenantA, check.run_id as string));
        assert.equal(e.code, '55000');
      }
      await pageToFinal(db, tenantA, check.run_id as string);
      const wrongKind = await sqlError(finishRebuild(db, tenantA, check.run_id as string));
      assert.equal(wrongKind.message, 'lexical_stats_run_kind');
      assert.deepEqual(await finishCheck(db, tenantA, crypto.randomUUID()), { outcome: 'gone' });
      assert.deepEqual(await finishRebuild(db, tenantA, crypto.randomUUID()), { outcome: 'gone' });
      assert.deepEqual(await dumpLive(db, tenantA), before);
      const rebuild = await startRun(db, tenantA, 'rebuild', 4, true);
      await pageToFinal(db, tenantA, rebuild.run_id as string);
      assert.equal((await sqlError(finishCheck(db, tenantA, rebuild.run_id as string))).message, 'lexical_stats_run_kind');
    });

    test('purge: the hook deletes an open run with its shadow and queue rows; a done run stays; the inventory lists the five tables', async () => {
      await prepare('ready_correct', true, 20);
      const run = await startRun(db, tenantA, 'rebuild', 3);
      await page(db, tenantA, run.run_id as string);
      await page(db, tenantA, run.run_id as string);
      await db.exec(
        "UPDATE public.document_chunks SET lexical_text = 'w1 w2' WHERE id = (SELECT id FROM public.document_chunks WHERE is_current AND status = 'ready' AND lexical_tsv <> ''::tsvector ORDER BY id DESC LIMIT 1)",
      );
      assert.ok((await count(db, 'rag_lexical_stats_run_df')) > 0);
      assert.ok((await count(db, 'rag_lexical_stats_run_queue')) > 0);
      await rpc(db, 'public.rag_purge_hook_lexical_stats($1, NULL, ARRAY[]::uuid[])', [tenantA]);
      for (const table of RUN_TABLES) assert.equal(await count(db, table), 0, table);
      await pagedRun(db, tenantA, 'check', 50);
      await rpc(db, 'public.rag_purge_hook_lexical_stats($1, NULL, ARRAY[]::uuid[])', [tenantA]);
      assert.equal((await runRow(db, tenantA))?.phase, 'done', 'a done run stays');
      const inventory = await rpc<Row[]>(db, "(SELECT jsonb_agg(to_jsonb(i)) FROM public.rag_purge_store_inventory() i WHERE i.relation LIKE 'rag\\_lexical\\_stats\\_run%')");
      const byRelation = Object.fromEntries(inventory.map((r) => [r.relation as string, r.handling]));
      assert.deepEqual(byRelation, {
        rag_lexical_stats_run_corpus: 'purge_step',
        rag_lexical_stats_run_df: 'purge_step',
        rag_lexical_stats_run_queue: 'purge_step',
        rag_lexical_stats_run_units: 'purge_step',
        rag_lexical_stats_runs: 'exempt',
      });
    });

    test('catalog: both finals carry 120 s; the hook keeps its config, invoker and service-role-only grant', async () => {
      const rows = await db.query<{ sig: string; definer: boolean; cfg: string[] | null }>(
        `SELECT p.oid::regprocedure::text AS sig, p.prosecdef AS definer, p.proconfig AS cfg FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname IN ('rag_lexstats_run_finish_rebuild', 'rag_lexstats_run_finish_check', 'rag_purge_hook_lexical_stats', 'rag_purge_store_inventory')`,
      );
      assert.equal(rows.rows.length, 4);
      for (const row of rows.rows) {
        const expected = row.sig.startsWith('rag_lexstats_run_finish') ? ['search_path=""', 'statement_timeout=120s'] : ['search_path=""'];
        assert.deepEqual([...(row.cfg ?? [])].sort(), expected, row.sig);
        assert.equal(row.definer, false, row.sig);
        for (const role of ['public', 'anon', 'authenticated']) {
          const ok = await db.query<{ ok: boolean }>("SELECT has_function_privilege($1, $2, 'EXECUTE') AS ok", [role, `public.${row.sig}`]);
          assert.equal(ok.rows[0]?.ok, false, `${role} ${row.sig}`);
        }
      }
    });

    test('re-run guards: re-applying 0905 drops the run delete from the hook; 1014, 1042, 1057 and 1058 put it back; 1057 and 1058 twice change nothing', async () => {
      const hookSrc = async () =>
        (await db.query<{ src: string }>("SELECT prosrc AS src FROM pg_proc WHERE proname = 'rag_purge_hook_lexical_stats'")).rows[0]!.src;
      const catalog = async () =>
        (
          await db.query<{ j: string }>(
            `SELECT p.oid::regprocedure::text || ':' || md5(p.prosrc) || ':' || coalesce(array_to_string(p.proconfig, ','), '') AS j
               FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND (p.proname LIKE 'rag\\_lexstats\\_%' OR p.proname IN ('rag_purge_hook_lexical_stats', 'rag_purge_store_inventory'))
              ORDER BY 1`,
          )
        ).rows.map((r) => r.j);
      assert.match(await hookSrc(), /rag_lexical_stats_runs/);
      const before = await catalog();
      await db.exec(fs.readFileSync(MIGRATIONS('0905'), 'utf8'));
      assert.doesNotMatch(await hookSrc(), /rag_lexical_stats_runs/, 'the 0905 body has no run delete');
      for (const n of ['1014', '1042']) await db.exec(fs.readFileSync(MIGRATIONS(n), 'utf8'));
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      assert.match(await hookSrc(), /rag_lexical_stats_runs/);
      // 1058 (quick 04-56) redefines the 1057 page body (its rule: after re-running 1057, re-run 1058).
      await db.exec(fs.readFileSync(MIGRATIONS('1058'), 'utf8'));
      assert.deepEqual(await catalog(), before, 'the catalog is back as it was');
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      await db.exec(fs.readFileSync(MIGRATIONS('1058'), 'utf8'));
      assert.deepEqual(await catalog(), before, '1057 and 1058 twice');
    });
  });
}
