import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { DeploymentMode, FixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { TWO_TENANT_IDS } from '../../eval/harness/two-tenant.mts';
import { LEGACY_EMBEDDING, createFixture, helpers, vector, type Tenant } from '../helpers/chunking-profile-fixture.mts';

// Plan 09-01 (CAP-13): the stale purge deletes the chunk-level rows of not-current versions by named class, in both deployment modes.
// Fixtures are neutral generated tokens (D-41). Second-tenant assertions are multi-tenant only; the in-scope id list runs in both modes.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const GENERAL = 'general';
const SINGLE_ADMIN = '00000000-0000-4000-8000-0000000000c2';
const BATCH = 'SELECT * FROM rag_chunking_purge_batch($1, $2, $3, $4, $5::text[], $6::uuid, $7, $8)';
const CHILD_TABLES: Array<[string, string]> = [
  ['document_chunks', 'id::text'],
  ['document_parents', 'id::text'],
  ['rag_table_rows', 'id::text'],
  ['rag_rebuild_saved_vectors', "run_id::text || '/' || chunk_id::text"],
];

interface Versions {
  failed: string;
  superseded: string;
  current: string;
  linkOlder: string;
  linkNewer: string;
  linkCandidate: string;
  undoOlder: string;
  undoCandidate: string;
  intoRetired: string | null;
  candidateNamed: string;
  rebuildListed: string;
  inFlight: string;
  heldReview: string;
  heldPublish: string;
  deleted: string;
  other: string;
}

for (const mode of MODES) {
  describe(`chunking stale purge (${mode})`, () => {
    let fixture: FixtureDatabase;
    let a: Tenant;
    let b: Tenant | null;
    let h: ReturnType<typeof helpers>;
    const seeded = new Map<string, Versions>();
    let admin = '';

    const n = async (sql: string, params: unknown[] = []): Promise<number> => Number((await h.query(sql, params))[0]?.n);
    const args = (tenant: string, classes: string[] | null, over: Partial<{ apply: boolean | null; limit: number; after: string | null; profile: string | null; docType: string | null }> = {}) => [
      tenant,
      'stale',
      over.profile ?? null,
      over.docType ?? null,
      classes,
      over.after ?? null,
      over.limit ?? 200,
      over.apply === undefined ? false : over.apply,
    ];
    const run = async (tenant: string, classes: string[], apply: boolean, limit = 200) => {
      const totals: Record<string, number> = { documents: 0, chunks: 0, parents: 0, table_rows: 0, saved_vectors: 0, excluded: 0 };
      let after: string | null = null;
      for (let guard = 0; guard < 500; guard += 1) {
        const row: Record<string, unknown> | undefined = (await h.query(BATCH, args(tenant, classes, { apply, limit, after })))[0];
        for (const key of ['documents', 'chunks', 'parents', 'table_rows', 'saved_vectors']) totals[key] = (totals[key] ?? 0) + Number(row?.[key] ?? 0);
        const byClass = (row?.by_class ?? {}) as Record<string, Record<string, number>>;
        totals.excluded = (totals.excluded ?? 0) + Number(byClass.superseded?.excluded ?? 0);
        if (!row?.has_more) return totals;
        after = String(row.next_after);
      }
      return assert.fail('the purge did not end');
    };
    const digests = async (): Promise<Map<string, Map<string, string>>> => {
      const out = new Map<string, Map<string, string>>();
      for (const [table, key] of CHILD_TABLES) {
        const rows = await h.query(`SELECT ${key} AS k, md5(t::text) AS d FROM public.${table} t`);
        out.set(table, new Map(rows.map((row) => [String(row.k), String(row.d)])));
      }
      out.set('documents', new Map((await h.query('SELECT id::text AS k, md5(t::text) AS d FROM documents t')).map((row) => [String(row.k), String(row.d)])));
      return out;
    };
    const inScopeOf = async (tenant: string, versionIds: string[]): Promise<Map<string, Set<string>>> => {
      const out = new Map<string, Set<string>>();
      out.set('document_chunks', new Set((await h.query('SELECT id::text AS k FROM document_chunks WHERE tenant_key = $1 AND document_id = ANY($2::uuid[])', [tenant, versionIds])).map((r) => String(r.k))));
      out.set('document_parents', new Set((await h.query('SELECT id::text AS k FROM document_parents WHERE tenant_key = $1 AND document_id = ANY($2::uuid[])', [tenant, versionIds])).map((r) => String(r.k))));
      out.set('rag_table_rows', new Set((await h.query('SELECT id::text AS k FROM rag_table_rows WHERE tenant_key = $1 AND document_id = ANY($2::uuid[])', [tenant, versionIds])).map((r) => String(r.k))));
      out.set('rag_rebuild_saved_vectors', new Set((await h.query(`SELECT run_id::text || '/' || chunk_id::text AS k FROM rag_rebuild_saved_vectors WHERE tenant_key = $1 AND document_id = ANY($2::uuid[])`, [tenant, versionIds])).map((r) => String(r.k))));
      return out;
    };
    const assertPurged = async (before: Map<string, Map<string, string>>, wanted: Map<string, Set<string>>, label: string) => {
      const now = await digests();
      for (const [table] of CHILD_TABLES) {
        const was = before.get(table) as Map<string, string>;
        const is = now.get(table) as Map<string, string>;
        const missing = new Set([...was.keys()].filter((key) => !is.has(key)));
        assert.deepEqual(missing, wanted.get(table), `${label}: ${table} missing ids equal the in-scope ids`);
        for (const [key, digest] of was) if (!(wanted.get(table) as Set<string>).has(key)) assert.equal(is.get(key), digest, `${label}: ${table} ${key} changed`);
      }
      assert.deepEqual(now.get('documents'), before.get('documents'), `${label}: a documents row changed`);
    };
    const historyIds = async (tenant: string): Promise<string[]> =>
      (
        await h.query(
          `SELECT chunk_id::text AS id FROM hybrid_search_chunks(p_tenant_key => $1, p_profile_id => $2, p_query_embedding => $3::vector,
             p_lexical_tokens => ARRAY['lorem', 'ipsum']::text[], p_dense_limit => 100, p_lexical_limit => 100, p_version_scope => '{"mode":"all"}'::jsonb)
           ORDER BY leg, rank, chunk_id`,
          [tenant, LEGACY_EMBEDDING, JSON.stringify(vector(1536, 7))],
        )
      ).map((row) => String(row.id));
    const satellite = async (tenant: Tenant, documentId: string) => {
      // Table rows and saved rebuild vectors have no product writer for a single fixture row; they are written directly.
      await h.query(
        `INSERT INTO rag_table_rows (tenant_key, document_id, version, is_current, status, chunking_profile_id, table_key, row_index)
         SELECT $1, d.id, d.version, d.is_current, d.status, 'legacy', 't1', 0 FROM documents d WHERE d.id = $2`,
        [tenant.key, documentId],
      );
      const run = (await h.query(
        `INSERT INTO rag_rebuild_runs (mechanism, settings_hash, activation, state) VALUES ('reparse', $1, 'none', 'rolled_back') RETURNING id`,
        [crypto.createHash('sha256').update(`${documentId}`).digest('hex')],
      ))[0]?.id;
      const chunk = (await h.query('SELECT id FROM document_chunks WHERE document_id = $1 LIMIT 1', [documentId]))[0]?.id;
      await h.query(`INSERT INTO rag_rebuild_saved_vectors (run_id, chunk_id, document_id, tenant_key) VALUES ($1, $2, $3, $4)`, [run, chunk, documentId, tenant.key]);
    };

    async function seedTenant(tenant: Tenant, tag: string): Promise<Versions> {
      const profile = `p-rp-${tag.slice(-1)}`;
      const key = (name: string) => `${mode}-${tag}-${name}.md`;
      const failed = await h.seedNeutral(tenant, `${tag}f`, GENERAL, { publish: false });
      await h.fillNeutral(failed, tenant, profile, `${tag}f`);
      await satellite(tenant, failed);
      // No product function fails a version outside the job ledger; the job-made failed version is the retry test below.
      await fixture.db.query(`UPDATE documents SET status = 'failed' WHERE id = $1`, [failed]);

      const superseded = await h.seedNeutral(tenant, `${tag}s0`, GENERAL, { sourceKey: key('sup') });
      await satellite(tenant, superseded);
      const current = await h.seedNeutral(tenant, `${tag}s1`, GENERAL, { sourceKey: key('sup') });

      const linkOlder = await h.seedNeutral(tenant, `${tag}l0`, GENERAL, { sourceKey: key('link-old') });
      const linkNewer = await h.seedNeutral(tenant, `${tag}l1`, GENERAL, { sourceKey: key('link-new') });
      const raised = await h.query(
        `SELECT * FROM rag_supersession_raise(p_tenant_key => $1, p_document_id => $2, p_candidate_document_id => $3,
           p_signals => '{"title_match": true}'::jsonb, p_direction => 'document_newer', p_origin => 'detected')`,
        [tenant.key, linkNewer, linkOlder],
      );
      const linkCandidate = String(raised[0]?.candidate_id);
      await h.query('SELECT * FROM rag_confirm_supersession(p_candidate_id => $1, p_actor => $2)', [linkCandidate, tenant.userId ?? admin]);
      const intoRetired = await h.seedNeutral(tenant, `${tag}l2`, GENERAL, { sourceKey: key('link-old') });
      const undoOlder = await h.seedNeutral(tenant, `${tag}u0`, GENERAL, { sourceKey: key('undo-old') });
      const undoNewer = await h.seedNeutral(tenant, `${tag}u1`, GENERAL, { sourceKey: key('undo-new') });
      const undoRaised = await h.query(
        `SELECT * FROM rag_supersession_raise(p_tenant_key => $1, p_document_id => $2, p_candidate_document_id => $3,
           p_signals => '{"title_match": true}'::jsonb, p_direction => 'document_newer', p_origin => 'detected')`,
        [tenant.key, undoNewer, undoOlder],
      );
      const undoCandidate = String(undoRaised[0]?.candidate_id);
      await h.query('SELECT * FROM rag_confirm_supersession(p_candidate_id => $1, p_actor => $2)', [undoCandidate, tenant.userId ?? admin]);

      const named0 = await h.seedNeutral(tenant, `${tag}c0`, GENERAL, { sourceKey: key('cand') });
      await h.seedNeutral(tenant, `${tag}c1`, GENERAL, { sourceKey: key('cand') });
      // A pending candidate that names a superseded version cannot be raised for a version that is not current; it is written directly.
      await h.query(
        `INSERT INTO rag_supersession_candidates (tenant_key, document_id, candidate_document_id, origin) VALUES ($1, $2, $3, 'detected')`,
        [tenant.key, current, named0],
      );

      const listed0 = await h.seedNeutral(tenant, `${tag}r0`, GENERAL, { sourceKey: key('rebuild') });
      await h.seedNeutral(tenant, `${tag}r1`, GENERAL, { sourceKey: key('rebuild') });
      // A rebuild run with its items is written by the rebuild machinery; the fixture writes one activated run and one item directly.
      const run = (await h.query(
        `INSERT INTO rag_rebuild_runs (mechanism, settings_hash, activation, state) VALUES ('reparse', $1, 'rebuild_batch', 'activated') RETURNING id`,
        [crypto.createHash('sha256').update(`${mode}-${tag}-run`).digest('hex')],
      ))[0]?.id;
      await h.query(`INSERT INTO rag_rebuild_items (run_id, document_id, tenant_key, state) VALUES ($1, $2, $3, 'superseded')`, [run, listed0, tenant.key]);

      const inFlight = await h.seedNeutral(tenant, `${tag}p`, GENERAL, { publish: false });
      const heldReview = await h.seedNeutral(tenant, `${tag}h0`, GENERAL, { publish: false });
      await h.query('SELECT * FROM rag_hold_document_for_review($1, $2)', [heldReview, tenant.key]);
      const heldPublish = await h.seedNeutral(tenant, `${tag}h1`, GENERAL, { publish: false });
      await h.query(`SELECT * FROM rag_set_document_fields($1, $2, '{"metadata": {"publish_hold": {"batch_id": "x"}}}'::jsonb)`, [heldPublish, tenant.key]);
      const deleted = await h.seedNeutral(tenant, `${tag}d`, GENERAL, { publish: false });
      await h.query(`SELECT * FROM rag_set_document_fields($1, $2, '{"status": "deleted"}'::jsonb)`, [deleted, tenant.key]);
      const other = await h.seedNeutral(tenant, `${tag}o`, GENERAL, { publish: false });
      // A ready, not-current version without a successor has no writer; the fixture sets it directly.
      await fixture.db.query(`UPDATE documents SET status = 'ready' WHERE id = $1`, [other]);
      return {
        failed,
        superseded,
        current,
        linkOlder,
        linkNewer,
        linkCandidate,
        undoOlder,
        undoCandidate,
        intoRetired,
        candidateNamed: named0,
        rebuildListed: listed0,
        inFlight,
        heldReview,
        heldPublish,
        deleted,
        other,
      };
    }

    before(async () => {
      ({ fixture, a, b } = await createFixture(mode));
      h = helpers(fixture, mode);
      admin = mode === 'single-tenant' ? SINGLE_ADMIN : TWO_TENANT_IDS.userA;
      await h.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [admin, 'stale-admin@example.invalid']);
      await h.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [admin]);
      if (b) await h.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [b.userId]);
      for (const profile of ['p-rp-a', 'p-rp-b']) await h.create(profile, GENERAL);
      seeded.set(a.key, await seedTenant(a, 'tsa'));
      if (b) seeded.set(b.key, await seedTenant(b, 'tsb'));
    });

    after(async () => {
      await fixture?.db.close();
    });

    test('the usage page and the purge agree on the class of every seeded version', async () => {
      const own = seeded.get(a.key) as Versions;
      const expected: Record<string, string> = {
        failed: 'failed',
        superseded: 'superseded',
        current: 'current',
        linkOlder: 'superseded',
        candidateNamed: 'superseded',
        rebuildListed: 'superseded',
        inFlight: 'in_flight',
        heldReview: 'held',
        heldPublish: 'held',
        deleted: 'deleted',
        other: 'other',
      };
      for (const [name, cls] of Object.entries(expected)) {
        const id = own[name as keyof Versions] as string;
        const row = await h.query('SELECT public.rag_chunking_version_class(status, is_current, superseded_by, metadata) AS c FROM documents WHERE id = $1', [id]);
        assert.equal(row[0]?.c, cls, name);
      }
      const usage = (await h.query('SELECT groups FROM rag_chunking_usage_page($1, NULL, 500)', [a.key]))[0]?.groups as Array<Record<string, unknown>>;
      const failedChunks = usage.filter((group) => group.version_class === 'failed' && group.profile_id !== null).reduce((sum, group) => sum + Number(group.chunks), 0);
      const purgeDry = (await h.query(BATCH, args(a.key, ['failed'])))[0] as Record<string, unknown>;
      assert.equal(Number(purgeDry.chunks), failedChunks, 'the usage report and the purge count the same failed rows');
    });

    test('bad input raises 22023 and deletes nothing', async () => {
      const total = await n('SELECT count(*)::int AS n FROM document_chunks');
      for (const call of [
        args(a.key, ['held'], { apply: true }),
        args(a.key, ['failed', 'other'], { apply: true }),
        args(a.key, null, { apply: true }),
        args(a.key, [], { apply: true }),
        args(a.key, ['failed'], { apply: true, profile: 'p-rp-a' }),
        args(a.key, ['failed'], { apply: true, docType: GENERAL }),
      ]) {
        const error = await h.errorOf(BATCH, call);
        assert.equal(error?.code, '22023', `${JSON.stringify(call)}: ${error?.message ?? 'no error'}`);
      }
      assert.equal(await n('SELECT count(*)::int AS n FROM document_chunks'), total);
    });

    test('the default class purges the failed version only; history search and publish refusal are unchanged', async () => {
      const own = seeded.get(a.key) as Versions;
      const wanted = await inScopeOf(a.key, [own.failed]);
      assert.ok((wanted.get('document_chunks')?.size ?? 0) >= 3 && (wanted.get('document_parents')?.size ?? 0) === 1, 'the failed version has legacy and profile rows');
      assert.equal(wanted.get('rag_table_rows')?.size, 1);
      assert.equal(wanted.get('rag_rebuild_saved_vectors')?.size, 1);
      const before = await digests();
      const history = await historyIds(a.key);
      assert.ok(history.length > 0);
      const publishBefore = await h.errorOf('SELECT * FROM rag_publish_document_version($1, $2)', [own.failed, a.key]);
      assert.match(String(publishBefore?.message), /document_not_publishable/);

      const dry = await run(a.key, ['failed'], false);
      assert.deepEqual(await digests(), before, 'a dry call changed a row');
      const applied = await run(a.key, ['failed'], true);
      assert.deepEqual(applied, dry, 'the dry counts equal the deleted counts');
      await assertPurged(before, wanted, '{failed}');
      assert.equal((await h.query('SELECT status FROM documents WHERE id = $1', [own.failed]))[0]?.status, 'failed', 'the documents row stays');
      assert.deepEqual(await historyIds(a.key), history, 'a history search returns the same ids');
      const publishAfter = await h.errorOf('SELECT * FROM rag_publish_document_version($1, $2)', [own.failed, a.key]);
      assert.match(String(publishAfter?.message), /document_not_publishable/);
      if (mode === 'multi-tenant') {
        assert.ok(b, 'the multi-tenant fixture has a second tenant');
        const other = seeded.get(b.key) as Versions;
        assert.ok((await n('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1', [other.failed])) > 0, 'the second tenant keeps its failed rows');
      }
    });

    test('a purged failed version stays failed after its job is retried', async () => {
      const failedJobDoc = await h.seedNeutral(a, 'tsajob', GENERAL, { publish: false });
      const job = String(
        (
          await h.query(
            `SELECT id FROM rag_enqueue_ingestion_job($1, 'ingest', 'config_upload', $2, NULL, NULL, NULL, NULL, '{}'::jsonb, 100, $3, NULL, 'queued')`,
            [a.key, `${mode}-stale-job.md`, failedJobDoc],
          )
        )[0]?.id,
      );
      assert.equal((await h.query('SELECT id FROM rag_claim_ingestion_job($1, $2)', [job, 'stale-worker']))[0]?.id, job);
      // Exhausting the retries takes as many failed attempts as max_retries; the fixture sets the counter directly.
      await fixture.db.query('UPDATE ingestion_jobs SET retries = max_retries WHERE id = $1', [job]);
      const failedJob = (await h.query(`SELECT status, dead_letter_at FROM rag_fail_ingestion_job($1, 'stale-worker', 'transient', true, 'boom')`, [job]))[0];
      assert.equal(failedJob?.status, 'failed');
      assert.ok(failedJob?.dead_letter_at);
      assert.equal((await h.query('SELECT status FROM documents WHERE id = $1', [failedJobDoc]))[0]?.status, 'failed');

      await run(a.key, ['failed'], true);
      assert.equal(await n('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1', [failedJobDoc]), 0);
      const retried = (await h.query('SELECT status FROM rag_retry_ingestion_job($1, $2)', [job, admin]))[0];
      assert.equal(retried?.status, 'queued');
      const row = (await h.query('SELECT status, is_current, md5(t::text) AS d FROM documents t WHERE id = $1', [failedJobDoc]))[0];
      assert.deepEqual({ status: row?.status, current: row?.is_current }, { status: 'failed', current: false });
      for (const table of ['document_chunks', 'document_parents', 'rag_table_rows']) {
        assert.equal(await n(`SELECT count(*)::int AS n FROM public.${table} WHERE document_id = $1`, [failedJobDoc]), 0, table);
      }
      assert.match(String((await h.errorOf('SELECT * FROM rag_publish_document_version($1, $2)', [failedJobDoc, a.key]))?.message), /document_not_publishable/);
      const writeChunks = await h.errorOf(
        `SELECT * FROM rag_write_chunks(p_document_id => $1, p_tenant_key => $2, p_chunks => '[]'::jsonb, p_embeddings => '{}'::jsonb, p_final => true, p_total => 0)`,
        [failedJobDoc, a.key],
      );
      assert.match(String(writeChunks?.message), /document_not_writable/);
      const writeProfile = await h.errorOf(
        `SELECT * FROM rag_write_profile_chunks(p_document_id => $1, p_tenant_key => $2, p_profile_id => 'p-rp-a', p_parents => '[]'::jsonb,
           p_children => '[]'::jsonb, p_embeddings => NULL, p_final => true, p_total => 0)`,
        [failedJobDoc, a.key],
      );
      assert.match(String(writeProfile?.message), /document_not_writable/);
      await h.query('SELECT id FROM rag_claim_ingestion_job($1, $2)', [job, 'stale-worker-2']);
      assert.equal((await h.query('SELECT md5(t::text) AS d FROM documents t WHERE id = $1', [failedJobDoc]))[0]?.d, row?.d, 'a claim changed the documents row');
    });

    test('with superseded opted in, only the normally superseded version goes; the protected kinds are counted as excluded', async () => {
      const own = seeded.get(a.key) as Versions;
      const protectedIds = [own.linkOlder, own.undoOlder, own.intoRetired, own.candidateNamed, own.rebuildListed].filter((id): id is string => id !== null);
      const wanted = await inScopeOf(a.key, [own.superseded]);
      assert.ok((wanted.get('document_chunks')?.size ?? 0) > 0);
      const before = await digests();
      const dry = await run(a.key, ['failed', 'superseded'], false);
      const protectedSuperseded = await n(
        `SELECT count(*)::int AS n FROM documents WHERE id = ANY($1::uuid[])
           AND public.rag_chunking_version_class(status, is_current, superseded_by, metadata) = 'superseded'`,
        [protectedIds],
      );
      assert.ok(protectedSuperseded >= 3, 'the link, candidate and rebuild versions are superseded');
      assert.equal(dry.excluded, protectedSuperseded, 'every protected superseded version is counted as excluded');
      const applied = await run(a.key, ['failed', 'superseded'], true);
      assert.equal(applied.chunks, dry.chunks);
      await assertPurged(before, wanted, '{failed, superseded}');
      for (const id of protectedIds) assert.ok((await n('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1', [id])) > 0, `protected ${id} keeps its rows`);
      for (const id of [own.inFlight, own.heldReview, own.heldPublish, own.deleted, own.other]) {
        assert.ok((await n('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1', [id])) > 0, `${id} is counted only`);
      }

      const undone = await h.query('SELECT * FROM rag_undo_supersession(p_candidate_id => $1, p_actor => $2)', [own.undoCandidate, a.userId ?? admin]);
      assert.ok(undone.length > 0);
      const restored = (await h.query('SELECT is_current FROM documents WHERE id = $1', [own.undoOlder]))[0];
      assert.equal(restored?.is_current, true, 'the undo makes the older document current again');
      assert.ok((await n('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1 AND is_current AND embedding IS NOT NULL', [own.undoOlder])) > 0, 'with its chunks and vectors');
    });

    test('superseded is refused while a rebuild_run rollout is active; failed still runs', async () => {
      // An active rebuild_run rollout needs an evaluated batch run; the fixture writes the rollout row directly.
      const rollout = await h.query(
        `INSERT INTO rag_rollouts (kind, candidate_ref, mode, salt) VALUES ('rebuild_run', $1::jsonb, 'tenants', 'saltsalt02') RETURNING id`,
        [JSON.stringify({ rebuild_run_id: crypto.randomUUID() })],
      );
      try {
        const total = await n('SELECT count(*)::int AS n FROM document_chunks');
        const error = await h.errorOf(BATCH, args(a.key, ['failed', 'superseded'], { apply: true }));
        assert.equal(error?.code, '55000');
        assert.match(String(error?.message), /chunking_purge_refused:rollout_active\b/);
        assert.equal(await n('SELECT count(*)::int AS n FROM document_chunks'), total);
        const ok = await h.query(BATCH, args(a.key, ['failed'], { apply: true }));
        assert.ok(ok[0]);
      } finally {
        await fixture.db.query(`UPDATE rag_rollouts SET state = 'cancelled', ended_at = now() WHERE id = $1`, [rollout[0]?.id]);
      }
    });

    test('the second tenant is untouched: multi-tenant only, with the in-scope id list as the counterpart in both modes', async () => {
      if (mode !== 'multi-tenant') {
        assert.equal(b, null, 'single-tenant mode has one tenant; the in-scope id lists above are the counterpart');
        return;
      }
      assert.ok(b, 'the multi-tenant fixture has a second tenant');
      const other = seeded.get(b.key) as Versions;
      for (const id of Object.values(other).filter((value): value is string => typeof value === 'string' && /^[0-9a-f-]{36}$/.test(value))) {
        const rows = await n('SELECT count(*)::int AS n FROM document_chunks WHERE document_id = $1', [id]);
        if (id === other.linkCandidate || id === other.undoCandidate) continue;
        assert.ok(rows > 0, `second tenant version ${id} keeps its rows`);
      }
    });
  });
}
