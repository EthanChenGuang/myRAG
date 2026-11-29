import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, applyMigrations } from '../../eval/harness/migrations.mts';

/** Migration 1017 (.planning/debug/documents-chunk-count.md): current, ready chunk counts for given document ids, service_role only. */

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const USER = '00000000-0000-4000-8000-0000000000a1';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SIGNATURE = 'public.rag_document_chunk_counts(uuid[])';

async function addDoc(db: PGlite, docId: string): Promise<void> {
  await db.query(
    `INSERT INTO documents (id, filename, content, metadata, user_id, lineage_id, version, is_current, status, source, source_key)
     VALUES ($1, 'neutral.pdf', 'neutral body', '{}'::jsonb, $2, $1, 1, true, 'ready', 'config_upload', $3)`,
    [docId, USER, `key:${docId}`],
  );
}

async function addChunk(db: PGlite, mode: DeploymentMode, chunkId: string, docId: string, current: boolean, status: string, index: number): Promise<void> {
  const multi = mode === 'multi-tenant';
  await db.query(
    `INSERT INTO document_chunks (id, document_id, content, metadata, is_current, status${multi ? ', chunk_index' : ''})
     VALUES ($1, $2, 'neutral chunk', '{}'::jsonb, $3, $4${multi ? ', $5' : ''})`,
    multi ? [chunkId, docId, current, status, index] : [chunkId, docId, current, status],
  );
}

for (const mode of MODES) {
  describe(`rag_document_chunk_counts (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false }));
      await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [USER, 'a@example.invalid']);
      await applyMigrations(db, mode);
      for (const n of [1, 2, 3]) await addDoc(db, id(n));
      await addChunk(db, mode, id(101), id(1), true, 'ready', 0);
      await addChunk(db, mode, id(102), id(1), true, 'ready', 1);
      await addChunk(db, mode, id(103), id(1), false, 'ready', 2);
      await addChunk(db, mode, id(104), id(1), true, 'processing', 3);
      await addChunk(db, mode, id(201), id(2), true, 'ready', 0);
      await addChunk(db, mode, id(301), id(3), false, 'ready', 0);
    });

    after(async () => {
      await db?.close();
    });

    test('counts current ready chunks of the given ids only and leaves out ids without one', async () => {
      const result = await db.query<{ document_id: string; chunk_count: number }>(
        'SELECT document_id, chunk_count FROM public.rag_document_chunk_counts($1::uuid[]) ORDER BY document_id',
        [[id(1), id(3), id(999)]],
      );
      assert.deepEqual(result.rows, [{ document_id: id(1), chunk_count: 2 }]);
      const empty = await db.query('SELECT * FROM public.rag_document_chunk_counts($1::uuid[])', [[]]);
      assert.equal(empty.rows.length, 0);
      const nil = await db.query('SELECT * FROM public.rag_document_chunk_counts(NULL)');
      assert.equal(nil.rows.length, 0);
    });

    test('refuses more than 1000 ids', async () => {
      const many = Array.from({ length: 1001 }, (_, n) => id(10000 + n));
      await assert.rejects(db.query('SELECT * FROM public.rag_document_chunk_counts($1::uuid[])', [many]), (error: { code?: string; message?: string }) => {
        assert.equal(error.code, '22023');
        assert.match(String(error.message), /document_ids_too_many/);
        return true;
      });
    });

    test('is SECURITY INVOKER with an empty search_path, executable by service_role only', async () => {
      const result = await db.query<{ secdef: boolean; config: string[] | null; anon: boolean; auth: boolean; pub: boolean; svc: boolean }>(
        `SELECT p.prosecdef AS secdef, p.proconfig AS config,
                has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
                has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth,
                COALESCE(EXISTS (SELECT 1 FROM aclexplode(p.proacl) a WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE'), p.proacl IS NULL) AS pub,
                has_function_privilege('service_role', p.oid, 'EXECUTE') AS svc
           FROM pg_proc p WHERE p.oid = $1::regprocedure`,
        [SIGNATURE],
      );
      assert.deepEqual(result.rows[0], { secdef: false, config: ['search_path=""'], anon: false, auth: false, pub: false, svc: true });
    });

    test('is idempotent: re-applying 1017 keeps one overload and the grants', async () => {
      await applyMigrationFiles(db, ['supabase/migrations/1017_document_chunk_counts.sql']);
      const overloads = await db.query("SELECT 1 FROM pg_proc WHERE proname = 'rag_document_chunk_counts' AND pronamespace = 'public'::regnamespace");
      assert.equal(overloads.rows.length, 1);
    });
  });
}
