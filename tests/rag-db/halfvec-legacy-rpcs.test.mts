import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, migrationFiles } from '../../eval/harness/migrations.mts';

// Phase 12 plan 12-05 (migration 1049, role M3): the two legacy dense search RPCs the application calls (match_document_chunks in
// single-tenant mode, match_documents_by_workspace in multi-tenant mode) gain a trailing p_dense_storage text DEFAULT 'float4'. Without it
// (or with float4) each answers as its 0930 body; with halfvec a ready tenant is answered from rag_chunk_halfvec (1047) with every
// predicate of the body, and a tenant that is not ready (or an invalid copy index) is refused with halfvec_not_ready (55000). Vectors are
// seeded deterministic directions; no deployment, site or tenant value of a deployment appears.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const DIMS = 1536;
const COMMON = 'supabase/migrations/1049_halfvec_legacy_rpcs.sql';
const modeFile = (mode: DeploymentMode): string => `supabase/migrations/1049_halfvec_legacy_rpcs.${mode}.sql`;
const base0930 = (mode: DeploymentMode): string => `supabase/migrations/0930_access_retrieval_functions.${mode}.sql`;

const id = (kind: string, n: number): string => `00000000-0000-4000-8000-${kind}${String(n).padStart(8, '0')}`;
const IDS = {
  owner: id('1049', 1),
  other: id('1049', 2),
  org: id('1049', 3),
  otherOrg: id('1049', 4),
};

type Row = Record<string, unknown>;

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

async function one(db: PGlite, sql: string, params: unknown[] = []): Promise<Row> {
  const result = await rows(db, sql, params);
  assert.ok(result[0], `no row: ${sql.slice(0, 80)}`);
  return result[0];
}

async function errorOf(run: () => Promise<unknown>): Promise<{ code: string; message: string } | null> {
  try {
    await run();
    return null;
  } catch (error) {
    const e = error as { code?: string; message?: string };
    return { code: String(e.code ?? ''), message: String(e.message ?? error) };
  }
}

async function asServiceRole<T>(db: PGlite, run: () => Promise<T>): Promise<T> {
  await db.exec('SET ROLE service_role');
  try {
    return await run();
  } finally {
    await db.exec('RESET ROLE');
  }
}

/** A deterministic direction; seed picks it. */
function vector(seed: number): string {
  const values: string[] = [];
  let x = seed * 9301 + 49297;
  for (let i = 0; i < DIMS; i += 1) {
    x = (x * 9301 + 49297) % 233280;
    values.push((x / 233280 - 0.5).toFixed(5));
  }
  return `[${values.join(',')}]`;
}

interface Workspace {
  key: string;
  orgId: string | null;
  userId: string | null;
  docPrefix: string;
}

interface Seeded {
  ids: string[];
  restrictedChunk: string;
  staleChunk: string;
}

interface Caller {
  name: string;
  keys: string[] | null;
  all: boolean;
}

const CALLERS: Caller[] = [
  { name: 'switch off', keys: null, all: false },
  { name: 'outsider', keys: ['all', `u:${IDS.other}`], all: false },
  { name: 'member', keys: ['all', 'g:00000000-0000-4000-8000-104900000099'], all: false },
  { name: 'admin_all', keys: ['all'], all: true },
];

async function insertUsers(db: PGlite, multi: boolean): Promise<void> {
  for (const [user, email] of [
    [IDS.owner, 'legacy-owner@example.invalid'],
    [IDS.other, 'legacy-other@example.invalid'],
  ]) {
    await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [user, email]);
  }
  await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [IDS.owner]);
  if (multi) {
    for (const [org, slug] of [
      [IDS.org, 'legacy-halfvec-a'],
      [IDS.otherOrg, 'legacy-halfvec-b'],
    ]) {
      await db.query("INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, 'Workspace', $2, $3, false) ON CONFLICT DO NOTHING", [
        org,
        slug,
        IDS.owner,
      ]);
    }
  }
}

/**
 * One workspace's documents with fixed ids: an open document of six chunks, a restricted document of two chunks (group only), and one
 * chunk that is not current (filtered by the body). Same ids in every database, so results compare row by row.
 */
async function seed(db: PGlite, multi: boolean, ws: Workspace, salt: number): Promise<Seeded> {
  const docs = [
    { id: `${ws.docPrefix}0001`, groups: ['all'] },
    { id: `${ws.docPrefix}0002`, groups: ['g:00000000-0000-4000-8000-104900000099'] },
  ];
  for (const doc of docs) {
    const columns = ['id', 'filename', 'content', 'user_id', 'access_groups', ...(multi ? ['organization_id'] : [])];
    const values: unknown[] = [doc.id, `${doc.id}.md`, 'Neutral synthetic record.', ws.userId ?? IDS.owner, doc.groups, ...(multi ? [ws.orgId] : [])];
    await db.query(
      `INSERT INTO public.documents (${columns.join(', ')}) VALUES (${values.map((_, i) => (i === 4 ? `$${i + 1}::text[]` : `$${i + 1}`)).join(', ')})`,
      values,
    );
  }
  const ids: string[] = [];
  const chunk = async (docId: string, n: number, groups: string[] | null): Promise<string> => {
    const chunkId = `${docId.slice(0, 24)}${String(salt * 100 + n).padStart(12, '0')}`;
    await db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, chunk_index, embedding${groups ? ', access_groups' : ''})
       VALUES ($1, $2, $3, $4, $5::public.vector${groups ? ', $6::text[]' : ''})`,
      [chunkId, docId, `Neutral synthetic sentence ${salt}-${n}.`, n, vector(salt + n), ...(groups ? [groups] : [])],
    );
    ids.push(chunkId);
    return chunkId;
  };
  for (let n = 0; n < 6; n += 1) await chunk(docs[0]!.id, n, null);
  const restrictedChunk = await chunk(docs[1]!.id, 6, ['g:00000000-0000-4000-8000-104900000099']);
  await chunk(docs[1]!.id, 7, ['g:00000000-0000-4000-8000-104900000099']);
  const staleChunk = await chunk(docs[0]!.id, 8, null);
  await db.query('UPDATE public.document_chunks SET is_current = false WHERE id = $1', [staleChunk]);
  return { ids, restrictedChunk, staleChunk };
}

function legacySql(multi: boolean, ws: Workspace, caller: Caller, storage: string | undefined): { sql: string; extra: unknown[] } {
  const extra: unknown[] = [];
  let tail = '';
  if (caller.keys !== null) {
    extra.push(caller.keys, caller.all);
    tail += `, p_access_keys => $3::text[], p_access_all => $4`;
  }
  if (storage !== undefined) {
    extra.push(storage);
    tail += `, p_dense_storage => $${3 + extra.length - 1}`;
  }
  const sql = multi
    ? `SELECT id::text AS chunk_id, document_id::text, content, similarity, metadata FROM public.match_documents_by_workspace(
         p_query_embedding => $1::public.vector, p_match_count => $2, p_min_similarity => -2,
         p_org_id => ${ws.orgId ? `'${ws.orgId}'::uuid` : 'NULL'}, p_user_id => ${ws.userId ? `'${ws.userId}'::uuid` : 'NULL'}${tail})`
    : `SELECT chunk_id::text, document_id::text, content, similarity FROM public.match_document_chunks(
         query_embedding => $1::public.vector, similarity_threshold => -2, match_count => $2${tail})`;
  return { sql, extra };
}

async function search(db: PGlite, multi: boolean, ws: Workspace, caller: Caller, query: string, limit: number, storage?: string): Promise<Row[]> {
  const { sql, extra } = legacySql(multi, ws, caller, storage);
  return asServiceRole(db, () => rows(db, sql, [query, limit, ...extra]));
}

const idsOf = (result: Row[]): string[] => result.map((r) => String(r.chunk_id));
const sortedIds = (result: Row[]): string[] => idsOf(result).sort();

async function identity(db: PGlite, name: string): Promise<string[]> {
  return (
    await rows(
      db,
      `SELECT pg_get_function_identity_arguments(p.oid) AS args FROM pg_proc p
        WHERE p.pronamespace = 'public'::regnamespace AND p.proname = $1 ORDER BY 1`,
      [name],
    )
  ).map((r) => String(r.args));
}

async function makeReady(db: PGlite, key: string): Promise<void> {
  await db.query('SELECT * FROM public.rag_halfvec_enable($1)', [key]);
  await db.query(
    `INSERT INTO public.rag_chunk_halfvec (chunk_id, tenant_key, embedding)
     SELECT c.id, c.tenant_key, c.embedding::public.halfvec(1536) FROM public.document_chunks c
      WHERE c.tenant_key = $1 AND c.embedding IS NOT NULL
     ON CONFLICT (chunk_id) DO NOTHING`,
    [key],
  );
  await db.query("UPDATE public.rag_halfvec_state SET status = 'ready', converted_at = now(), ready_at = now() WHERE tenant_key = $1", [key]);
}

async function setStatus(db: PGlite, key: string, status: string | null): Promise<void> {
  if (status === null) await db.query('DELETE FROM public.rag_halfvec_state WHERE tenant_key = $1', [key]);
  else
    await db.query(
      `INSERT INTO public.rag_halfvec_state (tenant_key, status, enabled_at, updated_at) VALUES ($1, $2, now(), now())
       ON CONFLICT (tenant_key) DO UPDATE SET status = EXCLUDED.status`,
      [key, status],
    );
}

for (const mode of MODES) {
  const multi = mode === 'multi-tenant';
  const name = multi ? 'match_documents_by_workspace' : 'match_document_chunks';
  const NEW_ARGS = multi
    ? 'p_query_embedding vector, p_match_count integer, p_min_similarity double precision, p_org_id uuid, p_user_id uuid, p_access_keys text[], p_access_all boolean, p_dense_storage text'
    : 'query_embedding vector, similarity_threshold double precision, match_count integer, p_access_keys text[], p_access_all boolean, p_dense_storage text';
  const NEW_SIG = multi
    ? 'public.match_documents_by_workspace(public.vector, integer, double precision, uuid, uuid, text[], boolean, text)'
    : 'public.match_document_chunks(public.vector, double precision, integer, text[], boolean, text)';
  const A: Workspace = multi
    ? { key: `o:${IDS.org}`, orgId: IDS.org, userId: null, docPrefix: '00000000-0000-4000-8000-1049a000' }
    : { key: 's:default', orgId: null, userId: null, docPrefix: '00000000-0000-4000-8000-1049a000' };
  const B: Workspace | null = multi ? { key: `u:${IDS.other}`, orgId: null, userId: IDS.other, docPrefix: '00000000-0000-4000-8000-1049b000' } : null;

  describe(`1049 legacy dense RPC ${name} with p_dense_storage (${mode})`, () => {
    let db: PGlite;
    let baseDb: PGlite;
    let seededA: Seeded;
    let seededB: Seeded | null = null;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      const files = migrationFiles(mode);
      const stop = files.indexOf(base0930(mode));
      assert.ok(stop > 0, `${base0930(mode)} is in the ordered list`);
      baseDb = (await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false })).db;
      await applyMigrationFiles(baseDb, files.slice(0, stop + 1));
      for (const target of [db, baseDb]) {
        await insertUsers(target, multi);
        const a = await seed(target, multi, A, 100);
        if (target === db) seededA = a;
        if (B) {
          const b = await seed(target, multi, B, 500);
          if (target === db) seededB = b;
        }
      }
    });

    after(async () => {
      await db?.close();
      await baseDb?.close();
    });

    // ---- Task 1 / 2: the new signature, the copy served end to end ------------------------------------------------------------------

    test(`${name} takes p_dense_storage text as its last argument and has exactly one overload [${mode}]`, async () => {
      assert.deepEqual(await identity(db, name), [NEW_ARGS]);
    });

    test(`the seeded chunks carry the workspace key the body derives [${mode}]`, async () => {
      const keys = await rows(db, 'SELECT DISTINCT tenant_key FROM public.document_chunks WHERE id = ANY($1::uuid[])', [seededA.ids]);
      assert.deepEqual(keys.map((r) => r.tenant_key), [A.key]);
      if (B && seededB) {
        const bKeys = await rows(db, 'SELECT DISTINCT tenant_key FROM public.document_chunks WHERE id = ANY($1::uuid[])', [seededB.ids]);
        assert.deepEqual(bKeys.map((r) => r.tenant_key), [B.key]);
      }
    });

    test(`a ready tenant is answered from the copy under halfvec: same chunks as float4, and an overwritten copy row moves only halfvec [${mode}]`, async () => {
      await makeReady(db, A.key);
      const off = CALLERS[0]!;
      const query = vector(103);
      const float4 = await search(db, multi, A, off, query, 20);
      const half = await search(db, multi, A, off, query, 20, 'halfvec');
      assert.equal(float4.length, 8, 'six open chunks and two restricted ones (the stale chunk is not current)');
      assert.deepEqual(sortedIds(half), sortedIds(float4));
      assert.equal(idsOf(half)[0], idsOf(float4)[0], 'the nearest chunk is first in both forms');
      for (const r of half) {
        const f = float4.find((x) => x.chunk_id === r.chunk_id)!;
        assert.ok(Math.abs(Number(r.similarity) - Number(f.similarity)) < 1e-2, 'fp16 similarity is close to the float4 one');
      }
      assert.ok(!idsOf(half).includes(seededA.staleChunk), 'a chunk that is not current stays out on the copy path');

      const target = seededA.ids[3]!;
      const query2 = vector(900);
      const float4Before = await search(db, multi, A, off, query2, 20, 'float4');
      assert.notEqual(idsOf(float4Before)[0], target);
      await db.query('UPDATE public.rag_chunk_halfvec SET embedding = $1::public.halfvec(1536) WHERE chunk_id = $2', [query2, target]);
      try {
        const half2 = await search(db, multi, A, off, query2, 20, 'halfvec');
        const float2 = await search(db, multi, A, off, query2, 20, 'float4');
        assert.deepEqual(float2, float4Before, 'float4 ignores the copy');
        assert.equal(idsOf(half2)[0], target, 'the overwritten copy row is read under halfvec');
        assert.ok(Number(half2[0]!.similarity) > 0.999);
      } finally {
        await db.query(
          'UPDATE public.rag_chunk_halfvec h SET embedding = c.embedding::public.halfvec(1536) FROM public.document_chunks c WHERE c.id = h.chunk_id AND h.chunk_id = $1',
          [target],
        );
      }
    });

    test(`a copy row whose chunk has no float4 value is still served under halfvec (no embedding IS NOT NULL on the copy path) [${mode}]`, async () => {
      await makeReady(db, A.key);
      const target = seededA.ids[1]!;
      // Lift the sync trigger for this update only, so the copy survives a NULL float4 value (the state after float4 clearing).
      await db.exec('ALTER TABLE public.document_chunks DISABLE TRIGGER rag_chunk_halfvec_sync');
      try {
        await db.query('UPDATE public.document_chunks SET embedding = NULL WHERE id = $1', [target]);
        const half = await search(db, multi, A, CALLERS[0]!, vector(101), 20, 'halfvec');
        const float4 = await search(db, multi, A, CALLERS[0]!, vector(101), 20);
        assert.ok(idsOf(half).includes(target), 'the copy path reads the copy');
        assert.ok(!idsOf(float4).includes(target), 'the float4 path keeps its embedding IS NOT NULL test');
      } finally {
        await db.query('UPDATE public.document_chunks SET embedding = $1::public.vector WHERE id = $2', [vector(101), target]);
        await db.exec('ALTER TABLE public.document_chunks ENABLE TRIGGER rag_chunk_halfvec_sync');
      }
    });

    if (multi) {
      test(`a workspace of another organization or user gets none of the first workspace's chunks under halfvec [${mode}]`, async () => {
        await makeReady(db, A.key);
        await makeReady(db, B!.key);
        const off = CALLERS[0]!;
        const half = await search(db, multi, B!, off, vector(103), 50, 'halfvec');
        assert.equal(half.length, 8);
        for (const chunk of seededA.ids) assert.ok(!idsOf(half).includes(chunk), `chunk ${chunk} of workspace A leaked`);
        const otherOrg: Workspace = { key: `o:${IDS.otherOrg}`, orgId: IDS.otherOrg, userId: null, docPrefix: '' };
        await makeReady(db, otherOrg.key);
        assert.deepEqual(await search(db, multi, otherOrg, off, vector(103), 50, 'halfvec'), []);
        // A copy row moved under another workspace's key is not served to the chunk's own workspace, nor to the other one.
        const moved = seededA.ids[0]!;
        await db.query("ALTER TABLE public.rag_chunk_halfvec DISABLE TRIGGER USER");
        try {
          await db.query('UPDATE public.rag_chunk_halfvec SET tenant_key = $1 WHERE chunk_id = $2', [B!.key, moved]);
          assert.ok(!idsOf(await search(db, multi, A, off, vector(100), 50, 'halfvec')).includes(moved), 'h.tenant_key must equal the workspace key');
          assert.ok(!idsOf(await search(db, multi, B!, off, vector(100), 50, 'halfvec')).includes(moved), 'the workspace predicate still holds');
        } finally {
          await db.query('UPDATE public.rag_chunk_halfvec SET tenant_key = $1 WHERE chunk_id = $2', [A.key, moved]);
          await db.query('ALTER TABLE public.rag_chunk_halfvec ENABLE TRIGGER USER');
        }
      });
    }

    // ---- Task 2: refusals and access ------------------------------------------------------------------------------------------------

    test(`halfvec for a tenant converting, disabled or absent, or with the copy index invalid, raises 55000 halfvec_not_ready [${mode}]`, async () => {
      await makeReady(db, A.key);
      const off = CALLERS[0]!;
      try {
        for (const status of ['converting', 'disabled', null]) {
          await setStatus(db, A.key, status);
          const refused = await errorOf(() => search(db, multi, A, off, vector(1), 5, 'halfvec'));
          assert.equal(refused?.code, '55000', `status ${status}`);
          assert.match(refused!.message, /halfvec_not_ready/);
          assert.equal((await search(db, multi, A, off, vector(1), 5, 'float4')).length, 5, `float4 is served while ${status}`);
        }
        await makeReady(db, A.key);
        await db.query("UPDATE pg_index SET indisvalid = false WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass");
        try {
          const refused = await errorOf(() => search(db, multi, A, off, vector(1), 5, 'halfvec'));
          assert.equal(refused?.code, '55000');
          assert.match(refused!.message, /halfvec_not_ready/);
        } finally {
          await db.query("UPDATE pg_index SET indisvalid = true WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass");
        }
        if (multi) {
          const nobody: Workspace = { key: '', orgId: null, userId: null, docPrefix: '' };
          const refused = await errorOf(() => search(db, multi, nobody, off, vector(1), 5, 'halfvec'));
          assert.equal(refused?.code, '55000', 'no workspace key derives no ready tenant');
        }
      } finally {
        await makeReady(db, A.key);
      }
    });

    test(`a value other than float4 or halfvec raises 22023 invalid_dense_storage [${mode}]`, async () => {
      for (const value of ['HALFVEC', 'float8', '', 'halfvec ']) {
        const refused = await errorOf(() => search(db, multi, A, CALLERS[0]!, vector(1), 5, value));
        assert.equal(refused?.code, '22023', JSON.stringify(value));
        assert.match(refused!.message, /invalid_dense_storage/);
      }
      const nullValue = await errorOf(() =>
        asServiceRole(db, () =>
          rows(
            db,
            multi
              ? `SELECT * FROM public.match_documents_by_workspace($1::public.vector, 5, -2, '${IDS.org}'::uuid, NULL, p_dense_storage => NULL)`
              : 'SELECT * FROM public.match_document_chunks($1::public.vector, -2, 5, p_dense_storage => NULL)',
            [vector(1)],
          ),
        ),
      );
      assert.equal(nullValue?.code, '22023', 'NULL is not a storage form');
    });

    test(`with access keys (and with p_access_all) the halfvec chunk set equals the float4 one on the seeded data [${mode}]`, async () => {
      await makeReady(db, A.key);
      for (const caller of CALLERS) {
        const float4 = await search(db, multi, A, caller, vector(106), 20);
        const half = await search(db, multi, A, caller, vector(106), 20, 'halfvec');
        assert.deepEqual(sortedIds(half), sortedIds(float4), caller.name);
        if (caller.name === 'outsider') assert.ok(!idsOf(half).includes(seededA.restrictedChunk), 'restricted chunk hidden from the outsider');
        else assert.ok(idsOf(half).includes(seededA.restrictedChunk), `${caller.name} sees the restricted chunk`);
      }
    });

    test(`access enforcement and empty keys refuse the halfvec path as they refuse float4 [${mode}]`, async () => {
      await makeReady(db, A.key);
      await db.query('UPDATE public.rag_access_group_settings SET enforced = true');
      try {
        const refused = await errorOf(() => search(db, multi, A, CALLERS[0]!, vector(1), 5, 'halfvec'));
        assert.equal(refused?.code, '42501');
        assert.match(refused!.message, /access_scope_required/);
      } finally {
        await db.query('UPDATE public.rag_access_group_settings SET enforced = false');
      }
      const empty = await errorOf(() => search(db, multi, A, { name: 'empty', keys: [], all: false }, vector(1), 5, 'halfvec'));
      assert.equal(empty?.code, '22023');
      assert.match(empty!.message, /access_keys_empty/);
    });

    if (multi) {
      test(`above 1000 visible rows the restricted copy path takes the ANN branch and still returns only visible chunks [${mode}]`, async () => {
        const bulkDoc = '00000000-0000-4000-8000-1049c0000001';
        await db.query(
          `INSERT INTO public.documents (id, filename, content, user_id, access_groups, organization_id)
           VALUES ($1, 'bulk.md', 'Neutral synthetic record.', $2, '{all}'::text[], $3)`,
          [bulkDoc, IDS.owner, IDS.org],
        );
        await db.query(
          `INSERT INTO public.document_chunks (id, document_id, content, chunk_index, embedding)
           SELECT gen_random_uuid(), $1, 'Neutral synthetic bulk sentence ' || g, g,
                  (SELECT ('[' || string_agg(((((g * 7919 + i * 104729) % 1000)::float8 / 1000.0) - 0.5)::text, ',') || ']') FROM generate_series(1, ${DIMS}) i)::public.vector
             FROM generate_series(1, 1100) g`,
          [bulkDoc],
        );
        try {
          await makeReady(db, A.key);
          const outsider = CALLERS[1]!;
          const half = await search(db, multi, A, outsider, vector(102), 5, 'halfvec');
          assert.equal(half.length, 5);
          assert.equal(idsOf(half)[0], seededA.ids[2], 'the exact direction is found first');
          assert.ok(!idsOf(half).includes(seededA.restrictedChunk));
          const sims = half.map((r) => Number(r.similarity));
          assert.deepEqual([...sims].sort((x, y) => y - x), sims, 'hits are re-sorted by exact distance');
        } finally {
          await db.query('DELETE FROM public.document_chunks WHERE document_id = $1', [bulkDoc]);
          await db.query('DELETE FROM public.documents WHERE id = $1', [bulkDoc]);
        }
      });
    }

    // ---- Task 3: off equality, grants, overloads, statement timeout, re-run -------------------------------------------------------

    test(`without p_dense_storage (and with float4) ${name} returns the 0930 body's rows, with and without access keys [${mode}]`, async () => {
      await makeReady(db, A.key);
      for (const ws of B ? [A, B] : [A]) {
        for (const caller of CALLERS) {
          for (const [query, limit] of [
            [vector(104), 4],
            [vector(107), 50],
          ] as const) {
            const expected = await search(baseDb, multi, ws, caller, query, limit);
            assert.ok(expected.length > 0, 'the base database answers');
            assert.deepEqual(await search(db, multi, ws, caller, query, limit), expected, `${ws.key} ${caller.name} default`);
            assert.deepEqual(await search(db, multi, ws, caller, query, limit, 'float4'), expected, `${ws.key} ${caller.name} float4`);
          }
        }
      }
    });

    test(`anon and authenticated cannot execute the new signature; service_role can; the old signature is gone [${mode}]`, async () => {
      const r = await one(
        db,
        `SELECT has_function_privilege('anon', to_regprocedure($1), 'EXECUTE') AS anon,
                has_function_privilege('authenticated', to_regprocedure($1), 'EXECUTE') AS authenticated,
                has_function_privilege('service_role', to_regprocedure($1), 'EXECUTE') AS service_role,
                COALESCE((SELECT bool_or(a.grantee = 0) FROM pg_proc p, aclexplode(p.proacl) a
                           WHERE p.oid = to_regprocedure($1) AND a.privilege_type = 'EXECUTE'), true) AS public_exec,
                (SELECT prosecdef FROM pg_proc WHERE oid = to_regprocedure($1)) AS definer`,
        [NEW_SIG],
      );
      assert.deepEqual(r, { anon: false, authenticated: false, service_role: true, public_exec: false, definer: multi });
      const old = multi
        ? 'public.match_documents_by_workspace(public.vector, integer, double precision, uuid, uuid, text[], boolean)'
        : 'public.match_document_chunks(public.vector, double precision, integer, text[], boolean)';
      assert.equal((await one(db, 'SELECT to_regprocedure($1) IS NULL AS gone', [old])).gone, true);
      for (const role of ['anon', 'authenticated']) {
        await db.exec(`SET ROLE ${role}`);
        try {
          const refused = await errorOf(() =>
            rows(db, multi ? `SELECT 1 FROM public.match_documents_by_workspace($1::public.vector, 1, -2, NULL, NULL)` : 'SELECT 1 FROM public.match_document_chunks($1::public.vector, -2, 1)', [
              vector(1),
            ]),
          );
          assert.equal(refused?.code, '42501', role);
        } finally {
          await db.exec('RESET ROLE');
        }
      }
    });

    test(`${name} keeps an empty search_path and statement_timeout=15s in proconfig, and its security mode [${mode}]`, async () => {
      const r = await one(db, 'SELECT proconfig, prosecdef FROM pg_proc WHERE oid = to_regprocedure($1)', [NEW_SIG]);
      assert.deepEqual([...(r.proconfig as string[])].sort(), ['search_path=""', 'statement_timeout=15s']);
      assert.equal(r.prosecdef, multi);
    });

    if (multi) {
      test(`the multi-tenant three-argument match_document_chunks is not changed by 1049 [${mode}]`, async () => {
        assert.deepEqual(await identity(db, 'match_document_chunks'), await identity(baseDb, 'match_document_chunks'));
      });
    }

    test(`re-applying the 0930 mode file and then 1049 leaves one overload with the new signature, its grants and its timeout [${mode}]`, async () => {
      await applyMigrationFiles(db, [base0930(mode)]);
      assert.equal((await identity(db, name)).length, 1);
      await applyMigrationFiles(db, [COMMON, modeFile(mode)]);
      await applyMigrationFiles(db, [COMMON, modeFile(mode)]);
      assert.deepEqual(await identity(db, name), [NEW_ARGS]);
      const r = await one(
        db,
        `SELECT proconfig, has_function_privilege('anon', oid, 'EXECUTE') AS anon, has_function_privilege('service_role', oid, 'EXECUTE') AS service_role
           FROM pg_proc WHERE oid = to_regprocedure($1)`,
        [NEW_SIG],
      );
      assert.deepEqual([...(r.proconfig as string[])].sort(), ['search_path=""', 'statement_timeout=15s']);
      assert.equal(r.anon, false);
      assert.equal(r.service_role, true);
      await makeReady(db, A.key);
      assert.equal((await search(db, multi, A, CALLERS[0]!, vector(103), 3, 'halfvec')).length, 3);
    });
  });
}
