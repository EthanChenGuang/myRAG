import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrations } from '../../eval/harness/migrations.mts';
import { LARGE_VERSION_WRITER_TIMEOUT, WHOLE_VERSION_WRITER_SIGNATURES } from '../helpers/large-version-writers.ts';

// 1032 (REVIEW HR-01, HR-02 of debug large-version-publish-timeout): the other whole-version chunk writers carry the 1031 timeout, every
// SQL caller of the publish carries one of its own, and rebuild activation and rollback and the rebuild rollout sync work in pages of
// at most rag.rebuild_page_chunks chunk rows (default 1000, at least one document a page): a page that stops early returns one row with
// outcome 'more', and the run changes state only on the page that finds no item left.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const ADMIN = '00000000-0000-4000-8000-0000000032a1';

type Row = Record<string, unknown>;

for (const mode of MODES) {
  describe(`1032 whole-version writer timeouts and paged multi-version publishes (${mode})`, () => {
    let db: PGlite;
    let key: string;
    let userId: string | null;
    const rows = async (sql: string, params: unknown[] = []): Promise<Row[]> => (await db.query<Row>(sql, params)).rows;
    const current = async (id: string): Promise<boolean> => (await rows('SELECT is_current FROM documents WHERE id = $1', [id]))[0]?.is_current === true;
    const runState = async (id: string): Promise<unknown> => (await rows('SELECT state FROM rag_rebuild_runs WHERE id = $1', [id]))[0]?.state;
    const outcomes = (result: Row[]): string[] => result.map((row) => String(row.outcome));

    before(async () => {
      const fixture = await createEmptyFixtureDatabase({ deploymentMode: mode });
      await applyMigrations(fixture.db, mode);
      db = fixture.db;
      await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [ADMIN, 'admin@example.invalid']);
      await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [ADMIN]);
      key = mode === 'single-tenant' ? 's:default' : `u:${ADMIN}`;
      userId = mode === 'single-tenant' ? null : ADMIN;
    });

    after(async () => {
      await db?.close();
    });

    async function version(sourceKey: string, chunks: number): Promise<string> {
      const begun = (
        await rows(
          `SELECT document_id FROM rag_begin_document_version($1, $2::uuid, NULL::uuid, 'config_upload', $3, $4, $5, 'general', 'fallback', 'general-1', 1)`,
          [key, userId, sourceKey, 'paged-neutral.md', crypto.createHash('sha256').update(crypto.randomUUID()).digest('hex')],
        )
      )[0];
      assert.ok(begun?.document_id);
      const documentId = String(begun.document_id);
      const list = Array.from({ length: chunks }, (_, i) => ({ chunk_index: i, content: `paged neutral sentence ${i}`, lexical_text: `paged neutral sentence ${i}`, metadata: {} }));
      await rows('SELECT * FROM rag_write_chunks(p_document_id => $1, p_tenant_key => $2, p_chunks => $3::jsonb, p_embeddings => NULL, p_final => true, p_total => $4::int)', [
        documentId,
        key,
        JSON.stringify(list),
        chunks,
      ]);
      return documentId;
    }

    /** A complete reparse run with passing evidence over `count` published documents, each with a held rebuilt version, in page order. */
    async function heldRun(label: string, count: number): Promise<{ runId: string; pairs: { v1: string; v2: string }[] }> {
      const runId = String(
        (
          await rows(
            `INSERT INTO rag_rebuild_runs (mechanism, settings_hash, activation, state, eval_evidence) VALUES ('reparse', $1, 'rebuild_batch', 'complete', '{"passed":true}'::jsonb) RETURNING id`,
            [crypto.createHash('sha256').update(`${mode}-${label}`).digest('hex')],
          )
        )[0]?.id,
      );
      const pairs: { v1: string; v2: string }[] = [];
      for (let i = 0; i < count; i += 1) {
        const sourceKey = `paged/${label}-${i}.md`;
        const v1 = await version(sourceKey, 3);
        await rows('SELECT * FROM rag_publish_document_version($1, $2)', [v1, key]);
        const v2 = await version(sourceKey, 3);
        const batchId = crypto.randomUUID();
        await rows(
          "UPDATE documents SET metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('publish_hold', jsonb_build_object('batch_id', $2::text)) WHERE id = $1",
          [v2, batchId],
        );
        await rows("INSERT INTO rag_rebuild_items (run_id, document_id, tenant_key, new_document_id, batch_id, state) VALUES ($1, $2, $3, $4, $5, 'done')", [
          runId,
          v1,
          key,
          v2,
          batchId,
        ]);
        pairs.push({ v1, v2 });
      }
      pairs.sort((a, b) => (a.v1 < b.v1 ? -1 : 1));
      return { runId, pairs };
    }

    test(`every whole-version writer and paged entry point carries ${LARGE_VERSION_WRITER_TIMEOUT} next to its empty search_path [${mode}]`, async () => {
      for (const signature of WHOLE_VERSION_WRITER_SIGNATURES) {
        const config = (await rows('SELECT proconfig FROM pg_proc WHERE oid = to_regprocedure($1)', [signature]))[0]?.proconfig as string[] | undefined;
        assert.ok(config, `${signature} exists`);
        assert.ok(config.includes(LARGE_VERSION_WRITER_TIMEOUT), `${signature}: ${JSON.stringify(config)}`);
        assert.ok(config.some((c) => c.replace(/\s/g, '') === 'search_path=""'), `${signature} keeps search_path: ${JSON.stringify(config)}`);
      }
    });

    test(`every function that calls the publish from SQL carries a statement_timeout of its own [${mode}]`, async () => {
      const callers = await rows(
        `SELECT p.oid::regprocedure::text AS signature, p.proconfig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname <> 'rag_publish_document_version' AND p.prosrc LIKE '%rag_publish_document_version(%'`,
      );
      assert.ok(callers.length >= 5, `found ${callers.length} callers`);
      const missing = callers
        .filter((row) => !((row.proconfig as string[] | null) ?? []).some((c) => c.startsWith('statement_timeout=')))
        .map((row) => String(row.signature));
      assert.deepEqual(missing, []);
    });

    test(`rebuild activation and rollback run in pages and change the run state only at the end [${mode}]`, async () => {
      const { runId, pairs } = await heldRun('activate', 3);
      await db.exec(`SET rag.rebuild_page_chunks = '1'`);
      try {
        const first = await rows('SELECT * FROM rag_rebuild_activate($1, $2)', [runId, 'test']);
        assert.deepEqual(outcomes(first), ['published', 'more']);
        assert.equal(await runState(runId), 'complete', 'a partly activated run is not yet activated');
        assert.equal(await current(pairs[0]!.v2), true);
        assert.equal(await current(pairs[1]!.v1), true, 'later documents keep their previous version until their page');
        assert.deepEqual(outcomes(await rows('SELECT * FROM rag_rebuild_activate($1, $2)', [runId, 'test'])), ['published', 'more']);
        assert.deepEqual(outcomes(await rows('SELECT * FROM rag_rebuild_activate($1, $2)', [runId, 'test'])), ['published']);
        assert.equal(await runState(runId), 'activated');
        for (const pair of pairs) assert.deepEqual([await current(pair.v1), await current(pair.v2)], [false, true]);
        await assert.rejects(rows('SELECT * FROM rag_rebuild_activate($1, $2)', [runId, 'test']), /already_activated/);

        assert.deepEqual(outcomes(await rows('SELECT * FROM rag_rebuild_rollback($1, $2)', [runId, 'test'])), ['restored', 'more']);
        assert.equal(await runState(runId), 'activated', 'a partly rolled back run stays activated');
        assert.deepEqual(outcomes(await rows('SELECT * FROM rag_rebuild_rollback($1, $2)', [runId, 'test'])), ['restored', 'more']);
        assert.deepEqual(outcomes(await rows('SELECT * FROM rag_rebuild_rollback($1, $2)', [runId, 'test'])), ['restored']);
        assert.equal(await runState(runId), 'rolled_back');
        for (const pair of pairs) assert.deepEqual([await current(pair.v1), await current(pair.v2)], [true, false]);
      } finally {
        await db.exec('RESET rag.rebuild_page_chunks');
      }
    });

    test(`with the default budget a small run activates in one call, as before [${mode}]`, async () => {
      const { runId, pairs } = await heldRun('default', 3);
      assert.deepEqual(outcomes(await rows('SELECT * FROM rag_rebuild_activate($1, $2)', [runId, 'test'])), ['published', 'published', 'published']);
      assert.equal(await runState(runId), 'activated');
      for (const pair of pairs) assert.equal(await current(pair.v2), true);
    });

    test(`a rebuild rollout publishes and restores in pages that rag_rollout_rebuild_sync_page continues [${mode}]`, async () => {
      const { runId, pairs } = await heldRun('rollout', 3);
      await db.exec(`SET rag.rebuild_page_chunks = '1'`);
      try {
        const id = String(
          (await rows(`SELECT rag_rollout_start('rebuild_run', $1::jsonb, 'tenants', NULL, $2::text[], NULL) AS id`, [JSON.stringify({ rebuild_run_id: runId }), [key]]))[0]?.id,
        );
        assert.deepEqual(
          await Promise.all(pairs.map((pair) => current(pair.v2))),
          [true, false, false],
          'the start publishes one page',
        );
        assert.deepEqual(outcomes(await rows('SELECT * FROM rag_rollout_rebuild_sync_page($1)', [id])), ['published', 'more']);
        assert.deepEqual(outcomes(await rows('SELECT * FROM rag_rollout_rebuild_sync_page($1)', [id])), ['published']);
        assert.deepEqual(outcomes(await rows('SELECT * FROM rag_rollout_rebuild_sync_page($1)', [id])), []);
        for (const pair of pairs) assert.equal(await current(pair.v2), true);

        await rows(`SELECT rag_rollout_set_tenant($1, $2, 'exclude', NULL)`, [id, key]);
        assert.deepEqual(await Promise.all(pairs.map((pair) => current(pair.v1))), [true, false, false], 'the exclusion restores one page');
        let pages = 0;
        for (;;) {
          pages += 1;
          assert.ok(pages < 10, 'the sync converges');
          if (!outcomes(await rows('SELECT * FROM rag_rollout_rebuild_sync_page($1)', [id])).includes('more')) break;
        }
        for (const pair of pairs) assert.deepEqual([await current(pair.v1), await current(pair.v2)], [true, false]);
        assert.equal((await rows('SELECT state FROM rag_rebuild_runs WHERE id = $1', [runId]))[0]?.state, 'complete', 'a rollout never activates the run');
      } finally {
        await db.exec('RESET rag.rebuild_page_chunks');
      }
    });

    test(`the sync page refuses an unknown rollout and does nothing for another kind [${mode}]`, async () => {
      await assert.rejects(rows('SELECT * FROM rag_rollout_rebuild_sync_page($1)', ['00000000-0000-4000-8000-000000000999']), /rollout_refused: not_found/);
    });

    test(`anon and authenticated cannot call the page functions [${mode}]`, async () => {
      for (const role of ['anon', 'authenticated']) {
        for (const sql of [
          `SELECT * FROM rag_rollout_rebuild_sync_page('00000000-0000-4000-8000-000000000999'::uuid)`,
          'SELECT rag_rebuild_page_begin()',
          'SELECT rag_rebuild_page_room()',
          'SELECT rag_rebuild_page_spend(1)',
        ]) {
          await db.exec(`SET ROLE ${role}`);
          try {
            await assert.rejects(db.query(sql), /permission denied/, `${role}: ${sql}`);
          } finally {
            await db.exec('RESET ROLE');
          }
        }
      }
    });
  });
}
