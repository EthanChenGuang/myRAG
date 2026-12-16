import crypto from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

/**
 * CAP-09 one-hop expansion (1040 rag_reference_cited; D-12, D-26, D-27, D-35, G9-X-3): the units that visible chunks cite, under the
 * predicates of the lookup, and agreement with rag_source_recheck. Document keys and unit paths are invented neutral tokens.
 */
type Row = Record<string, unknown>;
type Call = { scope?: unknown; keys?: string[] | null; all?: boolean };
type Key = [chunkId: string, role: 'holds' | 'cites', docKey: string, unitPath: string[]];

const USER_B = '00000000-0000-4000-8000-0000000910c2';
const MODES: DeploymentMode[] = ['multi-tenant', 'single-tenant'];
const SIGNATURE = 'public.rag_reference_cited(text,uuid[],integer,jsonb,date,uuid[],jsonb,text[],text[],boolean)';
const CITED = `SELECT citing_chunk_id::text AS citing_chunk_id, cite_ordinal, match_kind, match_depth, doc_key, unit_path,
    chunk_id::text AS chunk_id, document_id::text AS document_id, content, is_current, document_version
  FROM public.rag_reference_cited(p_tenant_key => $1, p_chunk_ids => $2::uuid[], p_limit => $3, p_version_scope => $4::jsonb,
    p_access_keys => $5::text[], p_access_all => $6)`;
const RECHECK = 'SELECT chunk_id::text AS chunk_id FROM public.rag_source_recheck($1, $2::uuid[], $3::text[], $4)';
const GROUP_X = `g:${'9'.repeat(8)}-9102-4910-8910-${'9'.repeat(12)}`;

function sqlState(error: unknown): string {
  return typeof (error as { code?: unknown } | null)?.code === 'string' ? (error as { code: string }).code : '';
}

async function assertCitedFunction(db: PGlite): Promise<void> {
  const result = await db.query<{ ok: boolean }>('SELECT to_regprocedure($1) IS NOT NULL AS ok', [SIGNATURE]);
  assert.equal(result.rows[0]?.ok, true, '1040 rag_reference_cited exists');
}

for (const mode of MODES) {
  const multi = mode === 'multi-tenant';
  const tenantA = multi ? `u:${FIXTURE_USER_ID}` : 's:default';
  const tenantB = `u:${USER_B}`;
  const wrongModeKey = multi ? 's:default' : `u:${FIXTURE_USER_ID}`;

  describe(`1040 rag_reference_cited (${mode}, CAP-09, D-27, G9-X-3)`, () => {
    let db: PGlite;
    const docs: Record<string, string> = {};
    const chunks: Record<string, string> = {};

    async function insertDocument(
      owner: 'A' | 'B',
      options: {
        status?: string;
        isCurrent?: boolean;
        version?: number;
        supersededBy?: string | null;
        lineage?: string;
        effectiveFrom?: string | null;
        effectiveTo?: string | null;
      } = {},
    ): Promise<string> {
      const id = crypto.randomUUID();
      const columns = ['id', 'filename', 'content', 'status', 'is_current', 'version', 'provisional', 'superseded_by', 'lineage_id', 'content_hash', 'effective_from', 'effective_to'];
      const values: unknown[] = [
        id,
        'units.md',
        'neutral body',
        options.status ?? 'ready',
        options.isCurrent ?? true,
        options.version ?? 1,
        false,
        options.supersededBy ?? null,
        options.lineage ?? id,
        crypto.randomUUID(),
        options.effectiveFrom ?? null,
        options.effectiveTo ?? null,
      ];
      if (multi) {
        columns.push('user_id');
        values.push(owner === 'A' ? FIXTURE_USER_ID : USER_B);
      }
      await db.query(`INSERT INTO documents (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`, values);
      return id;
    }

    async function insertChunk(documentId: string, options: { index?: number; isCurrent?: boolean } = {}): Promise<string> {
      const id = crypto.randomUUID();
      await db.query(
        `INSERT INTO document_chunks (id, document_id, content, metadata, chunk_index, chunking_profile_id, is_current, status, provisional)
         VALUES ($1, $2, $3, '{}'::jsonb, $4, 'legacy', $5, 'ready', false)`,
        [id, documentId, `neutral unit ${id.slice(0, 8)}`, options.index ?? 0, options.isCurrent ?? true],
      );
      return id;
    }

    async function writeKeys(tenant: string, documentId: string, keys: Key[]): Promise<void> {
      const next: Record<string, number> = {};
      const rows = keys.map(([chunkId, role, docKey, unitPath]) => {
        const slot = `${chunkId}:${role}`;
        next[slot] = (next[slot] ?? -1) + 1;
        return { chunk_id: chunkId, role, ordinal: next[slot], doc_key: docKey, unit_path: unitPath };
      });
      await db.transaction(async (tx) => {
        await tx.exec('SET LOCAL ROLE service_role');
        await tx.query('SELECT * FROM public.rag_write_reference_keys($1, $2::uuid, $3, $4::jsonb, true, true, 0)', [tenant, documentId, 'test-1040', JSON.stringify(rows)]);
      });
    }

    async function cited(tenant: string, chunkIds: string[], limit = 10, call: Call = {}): Promise<Row[]> {
      return db.transaction(async (tx) => {
        await tx.exec('SET LOCAL ROLE service_role');
        return (
          await tx.query<Row>(CITED, [
            tenant,
            chunkIds,
            limit,
            call.scope === undefined || call.scope === null ? null : JSON.stringify(call.scope),
            call.keys ?? null,
            call.all ?? false,
          ])
        ).rows;
      });
    }

    async function recheck(tenant: string, chunkIds: string[], keys: string[]): Promise<string[]> {
      return db.transaction(async (tx) => {
        await tx.exec('SET LOCAL ROLE service_role');
        return (await tx.query<{ chunk_id: string }>(RECHECK, [tenant, chunkIds, keys, false])).rows.map((row) => row.chunk_id);
      });
    }

    const ids = (rows: Row[]): string[] => rows.map((row) => row.chunk_id as string);

    async function failure(run: () => Promise<unknown>): Promise<string | null> {
      try {
        await run();
        return null;
      } catch (error) {
        return sqlState(error) || 'unknown';
      }
    }

    async function restrict(documentId: string, groups: string[]): Promise<void> {
      await db.query('UPDATE documents SET access_groups = $2::text[] WHERE id = $1', [documentId, groups]);
      await db.query('UPDATE document_chunks SET access_groups = $2::text[] WHERE document_id = $1', [documentId, groups]);
    }

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
      if (multi) await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [USER_B, 'fixture-user-b@example.invalid']);

      docs.beta = await insertDocument('A');
      chunks.beta2 = await insertChunk(docs.beta, { index: 0 });
      chunks.beta7 = await insertChunk(docs.beta, { index: 1 });
      await writeKeys(tenantA, docs.beta, [
        [chunks.beta2, 'holds', 'zv-beta', ['part=2']],
        [chunks.beta7, 'holds', 'zv-beta', ['part=7']],
      ]);

      docs.source = await insertDocument('A');
      chunks.a = await insertChunk(docs.source, { index: 0 });
      chunks.a2 = await insertChunk(docs.source, { index: 1 });
      await writeKeys(tenantA, docs.source, [
        [chunks.a, 'cites', 'zv-beta', ['part=2']],
        [chunks.a, 'cites', 'zv-beta', ['part=7', 'item=1']],
        [chunks.a2, 'cites', 'zv-secret', ['part=1']],
      ]);

      docs.secret = await insertDocument('A');
      chunks.secret = await insertChunk(docs.secret);
      await writeKeys(tenantA, docs.secret, [[chunks.secret, 'holds', 'zv-secret', ['part=1']]]);
      await restrict(docs.secret, [GROUP_X]);

      docs.restrictedSource = await insertDocument('A');
      chunks.r = await insertChunk(docs.restrictedSource);
      await writeKeys(tenantA, docs.restrictedSource, [[chunks.r, 'cites', 'zv-beta', ['part=2']]]);
      await restrict(docs.restrictedSource, [GROUP_X]);

      docs.quarantined = await insertDocument('A', { status: 'quarantined' });
      chunks.q = await insertChunk(docs.quarantined);
      await writeKeys(tenantA, docs.quarantined, [[chunks.q, 'cites', 'zv-beta', ['part=2']]]);

      const gamma = crypto.randomUUID();
      docs.gamma3 = await insertDocument('A', { lineage: gamma, version: 3, effectiveFrom: '2025-01-01' });
      docs.gamma2 = await insertDocument('A', { lineage: gamma, version: 2, isCurrent: false, supersededBy: docs.gamma3, effectiveFrom: '2024-07-01', effectiveTo: '2024-12-31' });
      docs.gamma1 = await insertDocument('A', { lineage: gamma, version: 1, isCurrent: false, supersededBy: docs.gamma2, effectiveFrom: '2024-01-01', effectiveTo: '2024-06-30' });
      for (const v of ['gamma1', 'gamma2', 'gamma3'] as const) {
        chunks[v] = await insertChunk(docs[v]!, { isCurrent: v === 'gamma3' });
        await writeKeys(tenantA, docs[v]!, [[chunks[v]!, 'holds', 'zv-gamma', ['part=3']]]);
      }
      docs.timeSource = await insertDocument('A', { effectiveFrom: '2020-01-01' });
      chunks.c = await insertChunk(docs.timeSource);
      await writeKeys(tenantA, docs.timeSource, [[chunks.c, 'cites', 'zv-gamma', ['part=3']]]);

      if (multi) {
        docs.b = await insertDocument('B');
        chunks.b = await insertChunk(docs.b);
        await writeKeys(tenantB, docs.b, [[chunks.b, 'cites', 'zv-beta', ['part=2']]]);
      }
    });

    after(async () => {
      await db?.close();
    });

    test('a visible chunk returns the units it cites: exact, else the deepest stored ancestor, in cite order', async () => {
      await assertCitedFunction(db);
      const rows = await cited(tenantA, [chunks.a!]);
      assert.deepEqual(
        rows.map((r) => [r.citing_chunk_id, r.cite_ordinal, r.chunk_id, r.match_kind, r.match_depth, r.doc_key]),
        [
          [chunks.a, 0, chunks.beta2, 'exact', 1, 'zv-beta'],
          [chunks.a, 1, chunks.beta7, 'ancestor', 1, 'zv-beta'],
        ],
      );
      assert.deepEqual(rows[1]!.unit_path, ['part=7']);
      assert.equal(rows[0]!.document_id, docs.beta);
      assert.match(String(rows[0]!.content), /^neutral unit /);
    });

    test('every id returned for a current-version request is kept by rag_source_recheck with the same keys (G9-X-3)', async () => {
      await assertCitedFunction(db);
      for (const [citing, keys] of [
        [[chunks.a!], ['all']],
        [[chunks.a!, chunks.a2!], ['all', GROUP_X]],
        [[chunks.c!], ['all']],
      ] as const) {
        const returned = ids(await cited(tenantA, [...citing], 10, { keys: [...keys] }));
        assert.ok(returned.length > 0);
        assert.deepEqual((await recheck(tenantA, returned, [...keys])).sort(), [...returned].sort());
      }
    });

    test('a citing id the caller cannot see cites nothing; a restricted target never reaches an outsider', async () => {
      await assertCitedFunction(db);
      assert.deepEqual(await cited(tenantA, [chunks.r!], 10, { keys: ['all'] }), []);
      assert.deepEqual(ids(await cited(tenantA, [chunks.r!], 10, { keys: ['all', GROUP_X] })), [chunks.beta2]);
      assert.deepEqual(await cited(tenantA, [chunks.q!]), []);
      assert.deepEqual(await cited(tenantA, [chunks.q!], 10, { scope: { mode: 'all' } }), []);
      const outsider = await cited(tenantA, [chunks.a2!], 10, { keys: ['all'] });
      assert.deepEqual(outsider, []);
      assert.ok(!JSON.stringify(outsider).includes(chunks.secret!));
      assert.deepEqual(ids(await cited(tenantA, [chunks.a2!], 10, { keys: ['all', GROUP_X] })), [chunks.secret]);
      assert.deepEqual(ids(await cited(tenantA, [chunks.a2!], 10, { keys: ['all'], all: true })), [chunks.secret]);
    });

    test('a target that is itself a citing id is skipped; the limit caps the total; bad arguments raise 22023', async () => {
      await assertCitedFunction(db);
      assert.deepEqual(ids(await cited(tenantA, [chunks.a!, chunks.beta2!])), [chunks.beta7]);
      assert.deepEqual(ids(await cited(tenantA, [chunks.a!], 1)), [chunks.beta2]);
      assert.deepEqual(ids(await cited(tenantA, [chunks.a!, chunks.r!], 10, { keys: ['all', GROUP_X] })), [chunks.beta2, chunks.beta7], 'a unit already returned is not repeated');
      const eleven = Array.from({ length: 11 }, () => crypto.randomUUID());
      assert.equal(await failure(() => cited(tenantA, eleven)), '22023');
      assert.equal(await failure(() => cited(tenantA, [])), '22023');
      assert.equal(await failure(() => cited(tenantA, [chunks.a!], 51)), '22023');
      assert.equal(await failure(() => cited(tenantA, [chunks.a!], 0)), '22023');
      assert.equal(await failure(() => cited(tenantA, [chunks.a!], 10, { keys: [] })), '22023');
      assert.equal(await failure(() => cited(tenantA, [chunks.a!], 10, { scope: { mode: 'later' } })), '22023');
    });

    test('under a one-day range the cited unit of the version valid on that day is returned', async () => {
      await assertCitedFunction(db);
      const day = (d: string) => ({ mode: 'range', from: d, to: d });
      assert.deepEqual(ids(await cited(tenantA, [chunks.c!])), [chunks.gamma3]);
      assert.deepEqual(ids(await cited(tenantA, [chunks.c!], 10, { scope: day('2024-03-15') })), [chunks.gamma1]);
      assert.deepEqual(ids(await cited(tenantA, [chunks.c!], 10, { scope: day('2024-07-01') })), [chunks.gamma2]);
      assert.deepEqual(ids(await cited(tenantA, [chunks.c!], 10, { scope: day('2025-02-01') })), [chunks.gamma3]);
      assert.deepEqual(await cited(tenantA, [chunks.c!], 10, { scope: day('2019-02-01') }), [], 'the citing chunk itself is outside the day');
    });

    test('under enforcement a call without keys raises access_scope_required', async () => {
      await assertCitedFunction(db);
      await db.query('UPDATE public.rag_access_group_settings SET enforced = true WHERE id');
      try {
        await assert.rejects(
          () => cited(tenantA, [chunks.a!]),
          (error: unknown) => sqlState(error) === '42501' && /access_scope_required/.test(String((error as Error).message)),
        );
      } finally {
        await db.query('UPDATE public.rag_access_group_settings SET enforced = false WHERE id');
      }
    });

    test("a citing chunk of another tenant yields nothing", { skip: !multi }, async () => {
      await assertCitedFunction(db);
      assert.deepEqual(await cited(tenantA, [chunks.b!]), []);
      assert.deepEqual(await cited(tenantB, [chunks.a!]), []);
      assert.deepEqual(await cited(tenantB, [chunks.b!]), [], "tenant A's held units are not tenant B's");
    });

    test('a tenant key of the other deployment mode raises 22023', async () => {
      await assertCitedFunction(db);
      assert.equal(await failure(() => cited(wrongModeKey, [chunks.a!])), '22023');
    });

    test('catalog: SECURITY INVOKER, empty search_path, one overload, service_role only, access_groups in its source', async () => {
      await assertCitedFunction(db);
      const meta = await db.query<{ definer: boolean; config: string[] | null; src: string }>(
        'SELECT prosecdef AS definer, proconfig AS config, prosrc AS src FROM pg_proc WHERE oid = $1::regprocedure',
        [SIGNATURE],
      );
      assert.equal(meta.rows[0]!.definer, false);
      assert.deepEqual(meta.rows[0]!.config, ['search_path=""']);
      assert.match(meta.rows[0]!.src, /access_groups/);
      const overloads = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM pg_proc WHERE proname = 'rag_reference_cited'`);
      assert.equal(overloads.rows[0]!.n, 1);
      const privileges = await db.query<{ role: string; allowed: boolean }>(
        `SELECT r.role, has_function_privilege(r.role, $1, 'EXECUTE') AS allowed FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role)`,
        [SIGNATURE],
      );
      assert.deepEqual(Object.fromEntries(privileges.rows.map((row) => [row.role, row.allowed])), { anon: false, authenticated: false, service_role: true });
      for (const role of ['anon', 'authenticated']) {
        await db.exec(`SET ROLE ${role}`);
        try {
          await assert.rejects(
            () => db.query(`SELECT * FROM public.rag_reference_cited($1, $2::uuid[], 10)`, [tenantA, [chunks.a]]),
            (error: unknown) => sqlState(error) === '42501',
          );
        } finally {
          await db.exec('RESET ROLE');
        }
      }
    });
  });
}
