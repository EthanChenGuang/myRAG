import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DeploymentMode, FixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { ACTOR, createFixture, helpers, type Tenant } from '../helpers/chunking-profile-fixture.mts';

// Plan 09-01 (CAP-13): retire, hold and release of a chunking profile, in both deployment modes. Fixtures are neutral generated tokens,
// profile ids of the form p-rp-<x> and the doc types general and product_technical (D-41).

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const MIGRATION = path.resolve('supabase/migrations/1027_chunking_profile_retire_purge.sql');
const TASK1_FUNCTIONS = [
  'rag_chunking_retire_check(text,text)',
  'rag_retire_chunking_profile(text,text,text)',
  'rag_chunking_set_hold(text,text,text)',
];
const GENERAL = 'general';
const TECH = 'product_technical';

for (const mode of MODES) {
  describe(`chunking profile retire and hold (${mode})`, () => {
    let fixture: FixtureDatabase;
    let a: Tenant;
    let b: Tenant | null;
    let h: ReturnType<typeof helpers>;
    let docGeneral = '';
    let docTech = '';

    const n = async (sql: string, params: unknown[] = []): Promise<number> => Number((await h.query(sql, params))[0]?.n);
    const refused = async (id: string, docType: string | null, code: string): Promise<void> => {
      const before = await h.profileRow(id, docType ?? GENERAL);
      const error = await h.retireError(id, docType);
      assert.ok(error, `retire of ${id} succeeded, expected ${code}`);
      assert.equal(error.code, '55000', `${id}: ${error.message}`);
      assert.match(error.message, new RegExp(`chunking_retire_refused:${code}\\b`), `${id}: ${error.message}`);
      if (before) assert.deepEqual(await h.profileRow(id, docType ?? GENERAL), before, `a refused retire changed ${id}`);
    };
    const ready = (id: string, docType: string) =>
      // No product function moves a profile to ready without a full rechunk run; the fixture sets it directly.
      fixture.db.query(`UPDATE chunking_profiles SET status = 'ready' WHERE id = $1 AND doc_type = $2`, [id, docType]);

    before(async () => {
      ({ fixture, a, b } = await createFixture(mode));
      h = helpers(fixture, mode);
      docGeneral = await h.seedNeutral(a, 'tok7q1', GENERAL);
      docTech = await h.seedNeutral(a, 'tok7q2', TECH);
      if (b) await h.seedNeutral(b, 'tok7q3', GENERAL);
    });

    after(async () => {
      await fixture?.db.close();
    });

    test('the three functions are invoker functions with an empty search_path that only service_role may execute', async () => {
      for (const signature of TASK1_FUNCTIONS) {
        const rows = await h.query(
          `SELECT has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
                  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
                  has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role,
                  COALESCE((SELECT bool_or(g.grantee = 0) FROM aclexplode(p.proacl) g WHERE g.privilege_type = 'EXECUTE'), true) AS public_exec,
                  p.prosecdef AS definer,
                  COALESCE((SELECT c FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'), '') AS search_path
           FROM pg_proc p WHERE p.oid = to_regprocedure($1)`,
          [signature],
        );
        assert.ok(rows[0], `${signature} does not exist`);
        assert.deepEqual(
          { ...rows[0], search_path: String(rows[0]?.search_path).replace(/\s/g, '') },
          { anon: false, authenticated: false, service_role: true, public_exec: false, definer: false, search_path: 'search_path=""' },
          signature,
        );
      }
      for (const role of ['anon', 'authenticated']) {
        await fixture.db.exec(`SET ROLE ${role}`);
        try {
          for (const sql of [
            `SELECT * FROM rag_chunking_retire_check('legacy', 'general')`,
            `SELECT * FROM rag_retire_chunking_profile('p-rp-x', NULL, 'general')`,
            `SELECT * FROM rag_chunking_set_hold('p-rp-x', 'general', NULL)`,
          ]) {
            const error = await h.errorOf(sql);
            assert.equal(error?.code, '42501', `${role} ran ${sql}: ${error?.message ?? 'no error'}`);
          }
        } finally {
          await fixture.db.exec('RESET ROLE');
        }
      }
    });

    test('hold sets and clears the reason through rag_chunking_set_hold; legacy, retired and bad reasons are refused', async () => {
      await h.create('p-rp-h', GENERAL);
      const held = await h.hold('p-rp-h', GENERAL, '  arm in progress  ');
      assert.deepEqual({ held: held[0]?.held, changed: held[0]?.changed }, { held: true, changed: true });
      const row = await h.profileRow('p-rp-h', GENERAL);
      assert.equal(row?.hold_reason, 'arm in progress');
      assert.ok(row?.held_at);
      const released = await h.release('p-rp-h', GENERAL);
      assert.deepEqual({ held: released[0]?.held, changed: released[0]?.changed }, { held: false, changed: true });
      const cleared = await h.profileRow('p-rp-h', GENERAL);
      assert.equal(cleared?.hold_reason, null);
      assert.equal(cleared?.held_at, null);

      const legacy = await h.holdError('legacy', GENERAL, 'x');
      assert.equal(legacy?.code, '55000');
      assert.match(String(legacy?.message), /chunking_retire_refused:legacy\b/);
      for (const reason of ['', '   ', 'x'.repeat(201), 'line\nbreak', `tab\there`]) {
        const error = await h.holdError('p-rp-h', GENERAL, reason);
        assert.equal(error?.code, '22023', `reason ${JSON.stringify(reason)}: ${error?.message ?? 'no error'}`);
      }
      assert.equal((await h.profileRow('p-rp-h', GENERAL))?.hold_reason, null);

      await h.retire('p-rp-h', GENERAL);
      const retired = await h.holdError('p-rp-h', GENERAL, 'late');
      assert.equal(retired?.code, '55000');
      assert.match(String(retired?.message), /chunking_retire_refused:retired\b/);
    });

    test('retire of a ready profile sets retired, cancels its running build runs only, and a second retire changes nothing', async () => {
      await h.create('p-rp-a', GENERAL);
      await h.create('p-rp-z', GENERAL);
      await h.fillNeutral(docGeneral, a, 'p-rp-a', 'tok7q1');
      await ready('p-rp-a', GENERAL);
      const own = crypto.randomUUID();
      const other = crypto.randomUUID();
      await h.query(`INSERT INTO chunking_build_runs (id, profile_id, doc_type, status) VALUES ($1, 'p-rp-a', $2, 'running')`, [own, GENERAL]);
      await h.query(`INSERT INTO chunking_build_runs (id, profile_id, doc_type, status) VALUES ($1, 'p-rp-z', $2, 'running')`, [other, GENERAL]);
      const chunks = await n('SELECT count(*)::int AS n FROM document_chunks');
      const parents = await n('SELECT count(*)::int AS n FROM document_parents');

      const result = await h.retire('p-rp-a', GENERAL);
      assert.deepEqual(result[0], { retired_profile: 'p-rp-a', doc_type: GENERAL, changed: true, build_runs_cancelled: 1 });
      const row = await h.profileRow('p-rp-a', GENERAL);
      assert.equal(row?.status, 'retired');
      assert.ok(row?.retired_at);
      assert.equal(row?.retired_by, ACTOR);
      assert.equal((await h.query('SELECT status FROM chunking_build_runs WHERE id = $1', [own]))[0]?.status, 'cancelled');
      assert.equal((await h.query('SELECT status FROM chunking_build_runs WHERE id = $1', [other]))[0]?.status, 'running');
      assert.equal(await n('SELECT count(*)::int AS n FROM document_chunks'), chunks, 'retire deleted a chunk');
      assert.equal(await n('SELECT count(*)::int AS n FROM document_parents'), parents, 'retire deleted a parent');

      const again = await h.retire('p-rp-a', GENERAL);
      assert.deepEqual(again[0], { retired_profile: 'p-rp-a', doc_type: GENERAL, changed: false, build_runs_cancelled: 0 });
      assert.deepEqual(await h.profileRow('p-rp-a', GENERAL), row);

      const cli = await h.query('SELECT * FROM rag_retire_chunking_profile($1, NULL, $2)', ['p-rp-z', GENERAL]);
      assert.equal(cli[0]?.changed, true);
      assert.equal((await h.profileRow('p-rp-z', GENERAL))?.retired_by, 'cli');
    });

    test('executing the migration a second time raises nothing and keeps a retired row as it was', async () => {
      const before = await h.profileRow('p-rp-a', GENERAL);
      assert.equal(before?.status, 'retired');
      await fixture.db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      const after = await h.profileRow('p-rp-a', GENERAL);
      assert.deepEqual(
        { status: after?.status, retired_at: after?.retired_at, retired_by: after?.retired_by },
        { status: before?.status, retired_at: before?.retired_at, retired_by: before?.retired_by },
      );
    });

    test('retire refuses unknown, ambiguous, legacy, active, rollout, open rebuild and held, in that order', async () => {
      await refused('p-rp-none', GENERAL, 'unknown_profile');
      await refused('p-rp-none', null, 'unknown_profile');
      await h.create('p-rp-b', GENERAL);
      await h.create('p-rp-b', TECH);
      await refused('p-rp-b', null, 'ambiguous_profile');
      await refused('legacy', GENERAL, 'legacy');
      await refused('legacy', TECH, 'legacy');

      // A non-legacy active profile, so legacy reads ready: activation needs a full build and evidence, the fixture moves the pointer.
      await h.create('p-rp-c', TECH);
      await h.create('p-rp-d', TECH);
      await fixture.db.query(`UPDATE chunking_profiles SET status = 'ready' WHERE doc_type = $1 AND id = 'legacy'`, [TECH]);
      await fixture.db.query(`UPDATE chunking_profiles SET status = 'active', previous_active_id = 'p-rp-d' WHERE doc_type = $1 AND id = 'p-rp-c'`, [TECH]);
      assert.equal((await h.profileRow('legacy', TECH))?.status, 'ready');
      await refused('legacy', TECH, 'legacy');
      await refused('p-rp-c', TECH, 'active');

      await ready('p-rp-b', GENERAL);
      const rolloutId = String(
        (
          await h.query(`SELECT public.rag_rollout_start('chunking_profile', $1::jsonb, 'tenants', NULL, $2::text[], NULL) AS id`, [
            JSON.stringify({ chunking_profile_ids: [`${GENERAL}:p-rp-b`] }),
            [a.key],
          ])
        )[0]?.id,
      );
      await refused('p-rp-b', GENERAL, 'rollout_active');
      await h.query('SELECT public.rag_rollout_rollback($1::uuid, NULL)', [rolloutId]);
      for (const ref of [
        { candidate_ref: { chunking_profile_ids: ['p-rp-b'] }, incumbent_ref: null },
        { candidate_ref: { chunking_profile_ids: [`${GENERAL}:legacy`] }, incumbent_ref: { chunking_profile_ids: [`${GENERAL}:p-rp-b`] } },
        { candidate_ref: { chunking_profile_ids: [`${GENERAL}:legacy`] }, incumbent_ref: { chunking_profile_ids: ['p-rp-b'] } },
      ]) {
        // A bare id and an incumbent entry cannot be produced by rag_rollout_start for this fixture; the row is written directly.
        const inserted = await h.query(
          `INSERT INTO rag_rollouts (kind, candidate_ref, incumbent_ref, mode, salt) VALUES ('chunking_profile', $1::jsonb, $2::jsonb, 'tenants', 'saltsalt01') RETURNING id`,
          [JSON.stringify(ref.candidate_ref), ref.incumbent_ref === null ? null : JSON.stringify(ref.incumbent_ref)],
        );
        await refused('p-rp-b', GENERAL, 'rollout_active');
        await h.query('SELECT public.rag_rollout_rollback($1::uuid, NULL)', [inserted[0]?.id]);
      }

      // A rechunk rebuild run is opened by the rebuild CLI with a full plan; the fixture writes the run row directly.
      const run = await h.query(
        `INSERT INTO rag_rebuild_runs (mechanism, settings_hash, activation, state, plan)
         VALUES ('rechunk', $1, 'chunking_profiles', 'running', $2::jsonb) RETURNING id`,
        ['b'.repeat(64), JSON.stringify({ profiles: [{ id: 'p-rp-b', doc_type: GENERAL }] })],
      );
      await refused('p-rp-b', GENERAL, 'rebuild_open');
      await h.hold('p-rp-b', GENERAL, 'arm reads it');
      await refused('p-rp-b', GENERAL, 'rebuild_open');
      const check = await h.retireCheck('p-rp-b', GENERAL);
      assert.deepEqual(check[0]?.blockers, ['rebuild_open', 'held']);
      // The rebuild rollback needs the batch machinery; the fixture closes the run directly.
      await fixture.db.query(`UPDATE rag_rebuild_runs SET state = 'rolled_back' WHERE id = $1`, [run[0]?.id]);
      await refused('p-rp-b', GENERAL, 'held');
      await h.release('p-rp-b', GENERAL);
      assert.deepEqual((await h.retireCheck('p-rp-b', GENERAL))[0]?.blockers, []);

      const otherDocType = await h.profileRow('p-rp-b', TECH);
      const done = await h.retire('p-rp-b', GENERAL);
      assert.equal(done[0]?.changed, true);
      assert.deepEqual(await h.profileRow('p-rp-b', TECH), otherDocType, 'retire of (id, general) changed (id, product_technical)');

      const badActor = await h.retireError('p-rp-d', TECH, 'not-a-uuid');
      assert.equal(badActor?.code, '22023');
    });

    test('the check warns on previous_of_active, decision_passed and running build runs and never refuses for them', async () => {
      await fixture.db.query(
        `UPDATE chunking_profiles SET status = 'ready', eval_evidence = '{"gate_passed": true}'::jsonb WHERE id = 'p-rp-d' AND doc_type = $1`,
        [TECH],
      );
      await h.query(`INSERT INTO chunking_build_runs (id, profile_id, doc_type, status) VALUES ($1, 'p-rp-d', $2, 'running')`, [crypto.randomUUID(), TECH]);
      const check = (await h.retireCheck('p-rp-d', TECH))[0];
      assert.deepEqual(check?.blockers, []);
      assert.deepEqual(check?.warnings, ['previous_of_active', 'decision_passed', 'build_runs_running']);
      assert.equal(check?.decision, 'passed');
      assert.equal(check?.running_build_runs, 1);
      assert.equal(check?.held, false);
    });

    test('after retire nothing writes, maps, activates or restores the profile', async () => {
      const enabled = await h.query('SELECT target FROM rag_vector_sync_targets ORDER BY target LIMIT 1');
      await fixture.db.query('UPDATE rag_vector_sync_targets SET enabled = (target = $1)', [enabled[0]?.target]);
      const outbox = await n('SELECT count(*)::int AS n FROM vector_sync_outbox');
      const result = await h.retire('p-rp-d', TECH);
      assert.equal(result[0]?.changed, true);
      assert.equal(await n('SELECT count(*)::int AS n FROM vector_sync_outbox'), outbox, 'a retire enqueued an outbox row');
      await fixture.db.query('UPDATE rag_vector_sync_targets SET enabled = false');

      const write = await h.errorOf(
        `SELECT * FROM rag_write_profile_chunks(p_document_id => $1, p_tenant_key => $2, p_profile_id => 'p-rp-d', p_parents => '[]'::jsonb,
           p_children => '[]'::jsonb, p_embeddings => NULL, p_final => true, p_total => 0)`,
        [docTech, a.key],
      );
      assert.match(String(write?.message), /chunking_profile_unsupported/);
      const map = await h.query(`SELECT public.rag_rollout_chunking_map($1::jsonb) AS m`, [JSON.stringify({ chunking_profile_ids: ['p-rp-d', `${TECH}:p-rp-d`] })]);
      assert.deepEqual(map[0]?.m, {});
      const activate = await h.activateError('p-rp-d', TECH);
      assert.match(String(activate?.message), /chunking_activation_refused:not_ready/);
      const rolled = await h.rollback(TECH);
      assert.equal(rolled[0]?.restored_profile, 'legacy', 'a rollback restored a retired previous profile');
    });
  });
}
