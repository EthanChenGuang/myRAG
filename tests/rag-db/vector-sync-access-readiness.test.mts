import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// Plan 07-54 (SEC-12, RET-06; IW-2): rag_vector_sync_access_readiness() (0748) reports from the catalog whether the 0742 effect is in place.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATIONS = path.join(REPO_ROOT, 'supabase/migrations');
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const SETUP: Record<DeploymentMode, string> = {
  'single-tenant': 'supabase/single-tenant-setup.sql',
  'multi-tenant': 'supabase/multi-tenant-setup.sql',
};
const SYNC_FUNCTIONS = [
  'rag_vector_sync_chunk_row',
  'rag_vector_sync_document_rows',
  'rag_vector_sync_chunks_update',
  'rag_vector_sync_documents_update',
  'rag_validate_chunks_for_groups',
];

interface Readiness {
  ready: boolean;
  reasons: string[];
  objects: string[];
}

function migration(prefix: string): string {
  const name = fs.readdirSync(MIGRATIONS).find((file) => file.startsWith(`${prefix}_`) && file.endsWith('.sql') && file.split('.').length === 2);
  assert.ok(name, `migration ${prefix} not found`);
  return fs.readFileSync(path.join(MIGRATIONS, name), 'utf8');
}

async function readiness(db: PGlite): Promise<Readiness> {
  await db.exec('SET ROLE service_role');
  try {
    return (await db.query<Readiness>('SELECT ready, reasons, objects FROM public.rag_vector_sync_access_readiness()')).rows[0]!;
  } finally {
    await db.exec('RESET ROLE');
  }
}

function pairs(answer: Readiness): string[] {
  assert.equal(answer.reasons.length, answer.objects.length);
  return answer.reasons.map((reason, i) => `${reason}:${answer.objects[i]}`);
}

const READY: Readiness = { ready: true, reasons: [], objects: [] };

async function fresh(mode: DeploymentMode): Promise<PGlite> {
  return (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
}

for (const mode of MODES) {
  describe(`rag_vector_sync_access_readiness (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = await fresh(mode);
    });

    after(async () => {
      await db?.close();
    });

    test('a full apply is ready', async () => {
      assert.deepEqual(await readiness(db), READY);
    });

    test('re-running 0702 names both trigger functions; re-running 0742 makes it ready again', async () => {
      await db.exec(migration('0702'));
      const answer = await readiness(db);
      assert.equal(answer.ready, false);
      assert.deepEqual(pairs(answer), [
        'trigger_ignores_access_groups:rag_vector_sync_chunks_update',
        'trigger_ignores_access_groups:rag_vector_sync_documents_update',
      ]);
      await db.exec(migration('0742'));
      assert.deepEqual(await readiness(db), READY);
    });

    test('re-running 0705 names both read functions; re-running 0742 makes it ready again', async () => {
      await db.exec(migration('0705'));
      const answer = await readiness(db);
      assert.equal(answer.ready, false);
      assert.deepEqual(pairs(answer), [
        'read_omits_access_groups:rag_vector_sync_chunk_row',
        'read_omits_access_groups:rag_vector_sync_document_rows',
      ]);
      await db.exec(migration('0742'));
      assert.deepEqual(await readiness(db), READY);
    });

    test('calling it writes nothing', async () => {
      const count = async () =>
        (
          await db.query<{ outbox: number; documents: number; chunks: number }>(
            `SELECT (SELECT count(*) FROM public.vector_sync_outbox)::int AS outbox,
                    (SELECT count(*) FROM public.documents)::int AS documents,
                    (SELECT count(*) FROM public.document_chunks)::int AS chunks`,
          )
        ).rows[0];
      const before = await count();
      await readiness(db);
      await readiness(db);
      assert.deepEqual(await count(), before);
    });

    test('dropping rag_validate_chunks_for_groups is reported as function_missing', async () => {
      await db.exec('BEGIN');
      try {
        await db.exec('DROP FUNCTION public.rag_validate_chunks_for_groups(text, uuid[], text, text[])');
        assert.deepEqual(pairs(await readiness(db)), ['function_missing:rag_validate_chunks_for_groups']);
      } finally {
        await db.exec('ROLLBACK');
      }
      assert.deepEqual(await readiness(db), READY);
    });

    test('without any Phase 7 sync function every one is function_missing, and the call does not raise', async () => {
      await db.exec('BEGIN');
      try {
        const rows = await db.query<{ sig: string }>(
          `SELECT p.oid::regprocedure::text AS sig FROM pg_catalog.pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace AND p.proname = ANY ($1::text[])`,
          [SYNC_FUNCTIONS],
        );
        for (const row of rows.rows) await db.exec(`DROP FUNCTION ${row.sig} CASCADE`);
        const answer = await readiness(db);
        assert.equal(answer.ready, false);
        assert.deepEqual(new Set(pairs(answer)), new Set(SYNC_FUNCTIONS.map((name) => `function_missing:${name}`)));
      } finally {
        await db.exec('ROLLBACK');
      }
    });

    test('only the service role may execute it; it is STABLE, SECURITY INVOKER, search_path empty', async () => {
      for (const role of ['anon', 'authenticated']) {
        await db.exec(`SET ROLE ${role}`);
        try {
          await assert.rejects(db.query('SELECT * FROM public.rag_vector_sync_access_readiness()'), (error: { code?: string }) => error.code === '42501');
        } finally {
          await db.exec('RESET ROLE');
        }
      }
      const meta = (
        await db.query<{ volatile: string; definer: boolean; config: string[] | null }>(
          `SELECT p.provolatile AS volatile, p.prosecdef AS definer, p.proconfig AS config FROM pg_catalog.pg_proc p
            WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'rag_vector_sync_access_readiness'`,
        )
      ).rows;
      assert.equal(meta.length, 1);
      assert.equal(meta[0]!.volatile, 's');
      assert.equal(meta[0]!.definer, false);
      assert.ok((meta[0]!.config ?? []).some((entry) => entry === 'search_path=' || entry === 'search_path=""'), String(meta[0]!.config));
    });

    test('a database built from the setup file names both drifts and the missing columns; applying 0742 then 0748 makes it ready', async () => {
      const bare = (await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false, setupSqlPath: SETUP[mode] })).db;
      try {
        await bare.exec(migration('0748'));
        const found = pairs(await readiness(bare));
        for (const expected of [
          'trigger_ignores_access_groups:rag_vector_sync_documents_update',
          'trigger_ignores_access_groups:rag_vector_sync_chunks_update',
          'read_omits_access_groups:rag_vector_sync_document_rows',
          'read_omits_access_groups:rag_vector_sync_chunk_row',
        ]) {
          assert.ok(found.includes(expected), `${expected} not in ${found.join(', ')}`);
        }
        await bare.exec(migration('0742'));
        assert.deepEqual(await readiness(bare), READY);
      } finally {
        await bare.close();
      }
    });
  });
}
