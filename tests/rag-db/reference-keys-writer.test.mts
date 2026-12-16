import crypto from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

type Row = Record<string, unknown>;
type KeyRow = { chunk_id: string; role: 'holds' | 'cites'; ordinal: number; doc_key: string; unit_path: string[] };

const USER_B = '00000000-0000-4000-8000-0000000019b2';
const MODES: DeploymentMode[] = ['multi-tenant', 'single-tenant'];
const WRITER_SIG = 'public.rag_write_reference_keys(text,uuid,text,jsonb,boolean,boolean,integer)';
const STATE_SIG = 'public.rag_reference_key_state_for(text,uuid,integer)';
const WRITE = 'SELECT * FROM public.rag_write_reference_keys($1, $2::uuid, $3, $4::jsonb, $5, $6, $7)';
const STATE_FOR = 'SELECT * FROM public.rag_reference_key_state_for($1, $2::uuid, $3)';

/** RED guard: the 1038 writer and table exist, so a missing migration fails on an assertion. */
async function assertStore(db: PGlite): Promise<void> {
  const r = await db.query<{ w: boolean; t: boolean; s: boolean }>(
    `SELECT to_regprocedure('${WRITER_SIG}') IS NOT NULL AS w, to_regclass('public.rag_reference_keys') IS NOT NULL AS t,
            to_regprocedure('${STATE_SIG}') IS NOT NULL AS s`,
  );
  assert.deepEqual(r.rows[0], { w: true, t: true, s: true }, '1038 writer, state read and key table exist');
}

function sqlState(error: unknown): string {
  return typeof (error as { code?: unknown } | null)?.code === 'string' ? (error as { code: string }).code : '';
}

async function service(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  await db.exec('SET ROLE service_role');
  try {
    return (await db.query<Row>(sql, params)).rows;
  } finally {
    await db.exec('RESET ROLE');
  }
}

async function failure(db: PGlite, sql: string, params: unknown[] = []): Promise<string | null> {
  try {
    await service(db, sql, params);
    return null;
  } catch (error) {
    return sqlState(error) || 'unknown';
  }
}

const key = (chunk: string, role: 'holds' | 'cites', ordinal: number, docKey = 'zv-alpha', unitPath = ['part=3', 'item=2a']): KeyRow => ({
  chunk_id: chunk,
  role,
  ordinal,
  doc_key: docKey,
  unit_path: unitPath,
});

for (const mode of MODES) {
  const multi = mode === 'multi-tenant';
  const tenantA = multi ? `u:${FIXTURE_USER_ID}` : 's:default';
  const tenantB = `u:${USER_B}`;

  describe(`1038 reference key writer and state read (${mode}, CAP-07, D-26, D-39)`, () => {
    let db: PGlite;

    async function insertDocument(
      owner: 'A' | 'B',
      options: { status?: string; isCurrent?: boolean; lineage?: string; version?: number; supersededBy?: string; provisional?: boolean } = {},
    ): Promise<string> {
      const id = crypto.randomUUID();
      const columns = ['id', 'filename', 'content', 'status', 'is_current', 'lineage_id', 'version', 'superseded_by', 'provisional'];
      const values: unknown[] = [
        id,
        'keys.md',
        'neutral body',
        options.status ?? 'ready',
        options.isCurrent ?? true,
        options.lineage ?? id,
        options.version ?? 1,
        options.supersededBy ?? null,
        options.provisional ?? false,
      ];
      if (multi) {
        columns.push('user_id');
        values.push(owner === 'A' ? FIXTURE_USER_ID : USER_B);
      }
      await db.query(`INSERT INTO documents (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`, values);
      return id;
    }

    async function insertChunk(documentId: string, index: number): Promise<string> {
      const id = crypto.randomUUID();
      await db.query(
        `INSERT INTO document_chunks (id, document_id, content, metadata, chunk_index, chunking_profile_id)
         VALUES ($1, $2, 'neutral chunk text', '{}'::jsonb, $3, 'legacy')`,
        [id, documentId, index],
      );
      return id;
    }

    const write = (tenant: string, doc: string, stamp: string, rows: unknown, first = true, last = true, truncated = 0) =>
      service(db, WRITE, [tenant, doc, stamp, JSON.stringify(rows), first, last, truncated]);
    const keyRows = async (doc: string): Promise<Row[]> =>
      (await db.query<Row>('SELECT chunk_id, role, ordinal, doc_key, unit_path FROM rag_reference_keys WHERE document_id = $1 ORDER BY chunk_id, role, ordinal', [doc])).rows;
    const stateRow = async (doc: string): Promise<Row | undefined> =>
      (await db.query<Row>('SELECT stamp, held_keys, cited_keys, truncated_keys FROM rag_reference_key_state WHERE document_id = $1', [doc])).rows[0];
    const xmins = async (doc: string): Promise<string[]> =>
      (await db.query<{ x: string }>('SELECT xmin::text AS x FROM document_chunks WHERE document_id = $1 ORDER BY id', [doc])).rows.map((r) => r.x);
    const outboxCount = async (): Promise<number> =>
      Number((await db.query<{ n: number }>('SELECT count(*)::int AS n FROM vector_sync_outbox')).rows[0]?.n);

    async function threeChunkDocument(): Promise<{ doc: string; chunks: string[] }> {
      const doc = await insertDocument('A');
      const chunks = [await insertChunk(doc, 0), await insertChunk(doc, 1), await insertChunk(doc, 2)];
      return { doc, chunks };
    }

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
      if (multi) await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [USER_B, 'fixture-user-b@example.invalid']);
    });

    after(async () => {
      await db?.close();
    });

    test('one call writes the rows and the state; a second call replaces the whole document; no chunk row or outbox row is touched', async () => {
      await assertStore(db);
      const { doc, chunks } = await threeChunkDocument();
      const target = (await db.query<{ target: string }>('SELECT target FROM rag_vector_sync_targets ORDER BY target LIMIT 1')).rows[0]?.target;
      assert.ok(target, 'a vector sync target row exists');
      await db.query('UPDATE rag_vector_sync_targets SET enabled = (target = $1)', [target]);
      try {
        const xminBefore = await xmins(doc);
        const outboxBefore = await outboxCount();

        const first = await write(tenantA, doc, 'test.s1', [key(chunks[0]!, 'holds', 0), key(chunks[0]!, 'holds', 1, 'zv-beta'), key(chunks[1]!, 'cites', 0)]);
        assert.deepEqual(first, [{ keys_written: 3, keys_removed: 0, state_written: true }]);
        assert.equal((await keyRows(doc)).length, 3);
        const stored = (await keyRows(doc)).find((r) => r.role === 'holds' && r.ordinal === 0);
        assert.deepEqual(stored?.unit_path, ['part=3', 'item=2a']);
        assert.deepEqual(await stateRow(doc), { stamp: 'test.s1', held_keys: 2, cited_keys: 1, truncated_keys: 0 });

        const second = await write(tenantA, doc, 'test.s2', [key(chunks[0]!, 'holds', 0)], true, true, 4);
        assert.deepEqual(second, [{ keys_written: 1, keys_removed: 3, state_written: true }]);
        assert.deepEqual((await keyRows(doc)).map((r) => [r.chunk_id, r.role, r.ordinal]), [[chunks[0], 'holds', 0]]);
        assert.deepEqual(await stateRow(doc), { stamp: 'test.s2', held_keys: 1, cited_keys: 0, truncated_keys: 4 });

        assert.deepEqual(await xmins(doc), xminBefore, 'no chunk row was updated');
        assert.equal(await outboxCount(), outboxBefore, 'no vector sync outbox row was written');
      } finally {
        await db.query('UPDATE rag_vector_sync_targets SET enabled = false');
      }
    });

    test('paging: the first page replaces, the last page adds and writes the state; a first page alone keeps the old stamp', async () => {
      await assertStore(db);
      const { doc, chunks } = await threeChunkDocument();
      await write(tenantA, doc, 'test.p0', [key(chunks[2]!, 'holds', 0)]);
      const xminBefore = await xmins(doc);

      const page1 = await write(tenantA, doc, 'test.p1', [key(chunks[0]!, 'holds', 0)], true, false);
      assert.deepEqual(page1, [{ keys_written: 1, keys_removed: 1, state_written: false }]);
      assert.equal((await stateRow(doc))?.stamp, 'test.p0', 'an interrupted run leaves the old stamp');

      const page2 = await write(tenantA, doc, 'test.p1', [key(chunks[1]!, 'cites', 0), key(chunks[1]!, 'holds', 0)], false, true);
      assert.deepEqual(page2, [{ keys_written: 2, keys_removed: 0, state_written: true }]);
      assert.equal((await keyRows(doc)).length, 3);
      assert.deepEqual(await stateRow(doc), { stamp: 'test.p1', held_keys: 2, cited_keys: 1, truncated_keys: 0 });

      assert.equal(await failure(db, WRITE, [tenantA, doc, 'test.p1', JSON.stringify([key(chunks[0]!, 'holds', 0)]), false, true, 0]), '22023', 'a later page may not rewrite a written key');
      assert.deepEqual(await xmins(doc), xminBefore, 'no chunk row was updated');
    });

    test('an empty row list with both flags records a document indexed with no keys and removes what it held', async () => {
      await assertStore(db);
      const { doc, chunks } = await threeChunkDocument();
      await write(tenantA, doc, 'test.e0', [key(chunks[0]!, 'holds', 0), key(chunks[1]!, 'cites', 0)]);
      const result = await write(tenantA, doc, 'test.e1', []);
      assert.deepEqual(result, [{ keys_written: 0, keys_removed: 2, state_written: true }]);
      assert.equal((await keyRows(doc)).length, 0);
      assert.deepEqual(await stateRow(doc), { stamp: 'test.e1', held_keys: 0, cited_keys: 0, truncated_keys: 0 });
    });

    test('shape and cap refusals raise 22023 and write nothing', async () => {
      await assertStore(db);
      const { doc, chunks } = await threeChunkDocument();
      await write(tenantA, doc, 'test.c0', [key(chunks[0]!, 'holds', 0)]);
      const before = await keyRows(doc);
      const c = chunks[0]!;
      const many = (n: number, role: 'holds' | 'cites') => Array.from({ length: n }, (_, i) => key(c, role, i % 100));
      const cases: Array<[string, unknown, string?]> = [
        ['duplicate chunk, role and ordinal', [key(c, 'holds', 0), key(c, 'holds', 0)]],
        ['held ordinal 64', [key(c, 'holds', 64)]],
        ['cited ordinal 32', [key(c, 'cites', 32)]],
        ['65 held keys on one chunk', many(65, 'holds')],
        ['33 cited keys on one chunk', many(33, 'cites')],
        ['more than 1000 rows', Array.from({ length: 1001 }, () => key(c, 'holds', 0))],
        ['empty document key', [key(c, 'holds', 0, '')]],
        ['201-character document key', [key(c, 'holds', 0, 'k'.repeat(201))]],
        ['empty unit path', [key(c, 'holds', 0, 'zv-alpha', [])]],
        ['nine path elements', [key(c, 'holds', 0, 'zv-alpha', Array.from({ length: 9 }, (_, i) => `part=${i}`))]],
        ['element without =', [key(c, 'holds', 0, 'zv-alpha', ['part3'])]],
        ['element with two =', [key(c, 'holds', 0, 'zv-alpha', ['part=3=4'])]],
        ['upper-case level', [key(c, 'holds', 0, 'zv-alpha', ['Part=3'])]],
        ['marker over 40 characters', [key(c, 'holds', 0, 'zv-alpha', [`part=${'m'.repeat(41)}`])]],
        ['control character in marker', [key(c, 'holds', 0, 'zv-alpha', ['part=a\u0001b'])]],
        ['unknown role', [{ ...key(c, 'holds', 0), role: 'owns' }]],
        ['extra field', [{ ...key(c, 'holds', 0), extra: 1 }]],
        ['rows not an array', { chunk_id: c }],
        ['malformed stamp', [key(c, 'holds', 0)], 'bad stamp!'],
      ];
      for (const [label, rows, stamp] of cases) {
        assert.equal(await failure(db, WRITE, [tenantA, doc, stamp ?? 'test.c1', JSON.stringify(rows), true, true, 0]), '22023', label);
      }
      assert.equal(await failure(db, WRITE, [tenantA, doc, 'test.c1', '[]', true, true, -1]), '22023', 'negative truncated count');
      assert.deepEqual(await keyRows(doc), before, 'nothing was written');
      assert.equal((await stateRow(doc))?.stamp, 'test.c0');
    });

    test('cross-document and cross-tenant refusals write nothing', async () => {
      await assertStore(db);
      const { doc, chunks } = await threeChunkDocument();
      const other = await threeChunkDocument();
      await write(tenantA, doc, 'test.t0', [key(chunks[0]!, 'holds', 0)]);
      const before = await keyRows(doc);

      assert.equal(await failure(db, WRITE, [tenantA, doc, 'test.t1', JSON.stringify([key(other.chunks[0]!, 'holds', 0)]), true, true, 0]), '42501', 'chunk of another document');
      assert.equal(await failure(db, WRITE, [tenantA, crypto.randomUUID(), 'test.t1', '[]', true, true, 0]), '42501', 'unknown document');
      if (multi) {
        const docB = await insertDocument('B');
        const chunkB = await insertChunk(docB, 0);
        assert.equal(await failure(db, WRITE, [tenantA, docB, 'test.t1', JSON.stringify([key(chunkB, 'holds', 0)]), true, true, 0]), '42501', 'document of another tenant');
        assert.equal(await failure(db, WRITE, [tenantB, doc, 'test.t1', '[]', true, true, 0]), '42501', 'tenant B naming tenant A document');
        assert.equal(await failure(db, WRITE, ['s:default', doc, 'test.t1', '[]', true, true, 0]), '22023', 'key of the other mode');
        assert.equal((await keyRows(docB)).length, 0);
      } else {
        assert.equal(await failure(db, WRITE, [tenantB, doc, 'test.t1', '[]', true, true, 0]), '22023', 'key of the other mode');
      }
      assert.deepEqual(await keyRows(doc), before);
      assert.equal((await stateRow(doc))?.stamp, 'test.t0');
    });

    test('the state read lists ready, non-provisional current and superseded documents by keyset with NULLs when never indexed', async () => {
      await assertStore(db);
      await db.exec('DELETE FROM rag_reference_key_state; DELETE FROM rag_reference_keys; DELETE FROM document_chunks; DELETE FROM documents');
      const lineage = crypto.randomUUID();
      const current = await insertDocument('A', { lineage, version: 2 });
      const superseded = await insertDocument('A', { lineage, version: 1, isCurrent: false, supersededBy: current });
      const indexed = await insertDocument('A');
      const failed = await insertDocument('A', { status: 'failed', isCurrent: false });
      const quarantined = await insertDocument('A', { status: 'quarantined', isCurrent: false });
      const provisional = await insertDocument('A', { provisional: true });
      const chunk = await insertChunk(indexed, 0);
      await write(tenantA, indexed, 'test.r1', [key(chunk, 'holds', 0)], true, true, 2);
      if (multi) await insertDocument('B');

      const listed = await service(db, STATE_FOR, [tenantA, null, 1000]);
      const ids = listed.map((r) => r.document_id as string);
      assert.deepEqual(ids, [current, superseded, indexed].sort(), 'keyset order, only indexable documents');
      for (const excluded of [failed, quarantined, provisional]) assert.ok(!ids.includes(excluded));
      const byId = new Map(listed.map((r) => [r.document_id as string, r]));
      assert.deepEqual(
        { stamp: byId.get(indexed)?.stamp, held: byId.get(indexed)?.held_keys, cited: byId.get(indexed)?.cited_keys, truncated: byId.get(indexed)?.truncated_keys },
        { stamp: 'test.r1', held: 1, cited: 0, truncated: 2 },
      );
      assert.equal(byId.get(current)?.stamp, null);
      assert.equal(byId.get(current)?.built_at, null);
      assert.equal(byId.get(superseded)?.is_current, false);
      assert.equal(byId.get(superseded)?.version, 1);

      const page1 = await service(db, STATE_FOR, [tenantA, null, 2]);
      const page2 = await service(db, STATE_FOR, [tenantA, page1[1]!.document_id, 2]);
      assert.deepEqual([...page1, ...page2].map((r) => r.document_id), ids);
      assert.equal(await failure(db, STATE_FOR, [tenantA, null, 0]), '22023');
      assert.equal(await failure(db, STATE_FOR, [tenantA, null, 1001]), '22023');
    });

    test('both functions are SECURITY INVOKER with an empty search_path, one overload, service_role only; the file applies twice', async () => {
      await assertStore(db);
      const procs = await db.query<{ proname: string; prosecdef: boolean; proconfig: string[] | null }>(
        "SELECT proname, prosecdef, proconfig FROM pg_proc WHERE proname IN ('rag_write_reference_keys', 'rag_reference_key_state_for') AND pronamespace = 'public'::regnamespace ORDER BY proname",
      );
      assert.equal(procs.rows.length, 2, 'one overload each');
      for (const p of procs.rows) {
        assert.equal(p.prosecdef, false, `${p.proname} is SECURITY INVOKER`);
        assert.ok(p.proconfig?.some((entry) => entry === 'search_path=' || entry === 'search_path=""'), `${p.proname} has an empty search_path`);
      }
      for (const role of ['anon', 'authenticated']) {
        for (const sig of [WRITER_SIG, STATE_SIG]) {
          const r = await db.query<{ ok: boolean }>(`SELECT has_function_privilege($1, '${sig}', 'EXECUTE') AS ok`, [role]);
          assert.equal(r.rows[0]?.ok, false, `${role} cannot execute ${sig}`);
        }
        for (const table of ['rag_reference_keys', 'rag_reference_key_state']) {
          const r = await db.query<{ ok: boolean }>(`SELECT has_table_privilege($1, 'public.${table}', 'SELECT') AS ok`, [role]);
          assert.equal(r.rows[0]?.ok, false, `${role} cannot read ${table}`);
        }
      }
      await db.exec('SET ROLE anon');
      try {
        await assert.rejects(db.query(STATE_FOR, [tenantA, null, 10]), (e: unknown) => sqlState(e) === '42501');
      } finally {
        await db.exec('RESET ROLE');
      }
      const fs = await import('node:fs');
      const path = await import('node:path');
      const file = fs.readdirSync(path.resolve('supabase/migrations')).find((n) => n.endsWith('_reference_key_store.sql'));
      assert.ok(file);
      const keysBefore = await db.query('SELECT count(*)::int AS n FROM rag_reference_keys');
      await db.exec(fs.readFileSync(path.resolve('supabase/migrations', file), 'utf8'));
      const keysAfter = await db.query('SELECT count(*)::int AS n FROM rag_reference_keys');
      assert.deepEqual(keysAfter.rows, keysBefore.rows, 'a second apply keeps the rows');
      const again = await db.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM pg_proc WHERE proname IN ('rag_write_reference_keys', 'rag_reference_key_state_for') AND pronamespace = 'public'::regnamespace",
      );
      assert.equal(again.rows[0]?.n, 2);
    });
  });
}
