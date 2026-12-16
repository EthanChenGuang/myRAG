import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { applyMigrationFiles, migrationFiles } from '../../eval/harness/migrations.mts';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { assertNoClientCallableRagFunctions } from '../helpers/rag-client-grants';

/**
 * Phase 5.4 blocking schema step (plan 05.4-06, SEC-17, D-23, R-17): the phase's one migration, the verdict store, applies on the
 * in-process database in single-tenant and multi-tenant mode, is idempotent, service_role only and not folded into the setup files.
 */

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const SETUP_FILES = ['supabase/single-tenant-setup.sql', 'supabase/multi-tenant-setup.sql'];
/** The harness file-name pattern (eval/harness/migrations.mts). */
const HARNESS_FILE = /^(\d{4}_[a-z0-9_]+)(?:\.(single-tenant|multi-tenant))?\.sql$/;
const PHASE_FILE = /^(\d{4})_injection_verdicts(?:\.(?:single|multi)-tenant)?\.sql$/;
const TABLE = 'rag_injection_verdicts';
const FUNCTIONS = [
  { signature: 'rag_injection_verdicts_write(text,jsonb)', call: "SELECT public.rag_injection_verdicts_write('s:default', '[]'::jsonb)" },
  {
    signature: 'rag_injection_verdicts_read(text,text[],text,text)',
    call: "SELECT * FROM public.rag_injection_verdicts_read('s:default', ARRAY[]::text[], 'semantic', 'v1')",
  },
  {
    signature: 'rag_purge_hook_injection_verdicts(text,uuid,uuid[])',
    call: "SELECT public.rag_purge_hook_injection_verdicts('s:default', '00000000-0000-4000-8000-000000000001'::uuid, NULL::uuid[])",
  },
];
const FUNCTION_NAMES = FUNCTIONS.map((fn) => fn.signature.slice(0, fn.signature.indexOf('(')));

function phaseFileNames(): string[] {
  return fs.readdirSync(path.join(REPO_ROOT, 'supabase/migrations')).filter((name) => PHASE_FILE.test(name));
}

function phaseFile(): string {
  const names = phaseFileNames();
  assert.equal(names.length, 1, `exactly one Phase 5.4 migration, found ${names.join(', ')}`);
  return `supabase/migrations/${names[0]}`;
}

/**
 * Files after the phase file that redefine rag_purge_store_inventory() on its body (1038, Phase 9): their re-run rule says to re-run them
 * after the phase file, so the without-build leaves them out too and they are applied after it, as an operator re-run does.
 */
function laterInventoryFiles(mode: DeploymentMode, own: string): string[] {
  const files = migrationFiles(mode);
  return files
    .slice(files.indexOf(own) + 1)
    .filter((file) => /CREATE OR REPLACE FUNCTION public\.rag_purge_store_inventory\(\)/.test(fs.readFileSync(path.join(REPO_ROOT, file), 'utf8')));
}

function codeOf(error: unknown): string {
  return typeof (error as { code?: string }).code === 'string' ? (error as { code: string }).code : '';
}

interface Inventory {
  tables: string[];
  functions: string[];
  policies: string[];
  triggers: string[];
}

async function inventory(db: PGlite): Promise<Inventory> {
  const list = async (sql: string): Promise<string[]> => (await db.query<{ name: string }>(sql)).rows.map((row) => row.name).sort();
  return {
    tables: await list("SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm')"),
    functions: await list("SELECT p.oid::regprocedure::text AS name FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'"),
    policies: await list("SELECT tablename || '.' || policyname AS name FROM pg_policies WHERE schemaname = 'public'"),
    triggers: await list(
      "SELECT c.relname || '.' || t.tgname AS name FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND NOT t.tgisinternal",
    ),
  };
}

async function asRole<T>(db: PGlite, role: 'anon' | 'authenticated', run: () => Promise<T>): Promise<T> {
  await db.exec(`SET ROLE ${role}`);
  try {
    return await run();
  } finally {
    await db.exec('RESET ROLE');
  }
}

async function purgeWiring(db: PGlite): Promise<{ inventory: boolean; call: boolean; line: boolean }> {
  const result = await db.query<{ inventory: boolean; call: boolean; line: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM public.rag_purge_store_inventory() WHERE relation = '${TABLE}' AND handling = 'purge_step') AS inventory,
            (SELECT prosrc FROM pg_proc WHERE oid = 'public.rag_purge_foreign_stores(text,uuid,uuid[])'::regprocedure) LIKE '%rag_purge_hook_injection_verdicts%' AS call,
            (SELECT prosrc FROM pg_proc WHERE oid = 'public.rag_purge_verify(text,uuid)'::regprocedure) LIKE '%''injection_verdicts''%' AS line`,
  );
  return result.rows[0]!;
}

test('the phase has exactly one migration, named on the harness pattern and numbered above 1019', () => {
  const names = phaseFileNames();
  assert.equal(names.length, 1, names.join(', '));
  const name = names[0]!;
  assert.match(name, HARNESS_FILE);
  assert.ok(!/\.(single|multi)-tenant\.sql$/.test(name), 'one common file, no mode variant');
  assert.ok(Number(name.slice(0, 4)) > 1019, `${name} must be numbered above the reserved 1019`);
  for (const mode of MODES) assert.ok(migrationFiles(mode).includes(`supabase/migrations/${name}`), `${mode} applies ${name}`);
});

test('neither setup file contains the verdict table or one of its functions (not folded)', () => {
  for (const setup of SETUP_FILES) {
    const text = fs.readFileSync(path.join(REPO_ROOT, setup), 'utf8');
    for (const name of [TABLE, ...FUNCTION_NAMES, 'injection_verdicts']) {
      assert.ok(!new RegExp(`\\b${name}\\b`).test(text), `${name} is folded into ${setup}`);
    }
  }
});

for (const mode of MODES) {
  describe(`Phase 5.4 verdict-store migration (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
    });

    after(async () => {
      await db?.close();
    });

    test('executing the file a second time raises no error and changes no table, function, policy or trigger', async () => {
      const before = await inventory(db);
      assert.ok(before.tables.includes(TABLE), 'the full build has the verdict table');
      await applyMigrationFiles(db, [phaseFile()]);
      assert.deepEqual(await inventory(db), before);
    });

    test('the three functions are SECURITY INVOKER with an empty search_path and service_role only', async () => {
      const rows = await db.query<{
        signature: string;
        prosecdef: boolean;
        proconfig: string[] | null;
        anon: boolean;
        authenticated: boolean;
        service_role: boolean;
        public_exec: boolean;
      }>(
        `SELECT p.oid::regprocedure::text AS signature, p.prosecdef, p.proconfig,
                has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
                has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
                has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role,
                COALESCE((SELECT bool_or(a.grantee = 0) FROM aclexplode(p.proacl) a WHERE a.privilege_type = 'EXECUTE'), true) AS public_exec
           FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname = ANY ($1::text[])`,
        [FUNCTION_NAMES],
      );
      const bySignature = new Map(rows.rows.map((row) => [row.signature.replace(/\s+/g, ''), row]));
      assert.equal(rows.rows.length, FUNCTIONS.length, 'one overload each');
      for (const { signature } of FUNCTIONS) {
        const row = bySignature.get(signature);
        assert.ok(row, `${signature} is missing`);
        assert.equal(row.prosecdef, false, `${signature} is SECURITY DEFINER`);
        assert.deepEqual(row.proconfig, ['search_path=""'], `${signature} search_path`);
        assert.deepEqual([row.anon, row.authenticated, row.service_role, row.public_exec], [false, false, true, false], signature);
      }
      await assertNoClientCallableRagFunctions(db);
    });

    test('anon and authenticated are refused SELECT on the table (42501) and EXECUTE on each function', async () => {
      for (const role of ['anon', 'authenticated'] as const) {
        await assert.rejects(
          () => asRole(db, role, () => db.query(`SELECT 1 FROM public.${TABLE} LIMIT 1`)),
          (error: unknown) => codeOf(error) === '42501',
          `${role} read ${TABLE}`,
        );
        for (const fn of FUNCTIONS) {
          await assert.rejects(
            () => asRole(db, role, () => db.query(fn.call)),
            (error: unknown) => codeOf(error) === '42501',
            `${role} executed ${fn.signature}`,
          );
        }
      }
      const rls = await db.query<{ on: boolean }>(`SELECT relrowsecurity AS on FROM pg_class WHERE oid = 'public.${TABLE}'::regclass`);
      assert.equal(rls.rows[0]?.on, true);
      const policies = await db.query(`SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = '${TABLE}'`);
      assert.equal(policies.rows.length, 0, 'no policy');
    });

    test('a database built without the file accepts it applied last; re-running 0747 and then the file restores the purge wiring', async () => {
      const own = phaseFile();
      const { db: without } = await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false });
      try {
        const later = laterInventoryFiles(mode, own);
        // Every file from the first later inventory file on waits too: a later file may need it (1040 needs 1038).
        const files = migrationFiles(mode);
        const deferredFrom = later.length > 0 ? files.indexOf(later[0]) : files.length;
        const deferred = files.slice(deferredFrom);
        await applyMigrationFiles(without, files.slice(0, deferredFrom).filter((file) => file !== own));
        const missing = await without.query<{ t: string | null }>(`SELECT to_regclass('public.${TABLE}')::text AS t`);
        assert.equal(missing.rows[0]?.t, null);
        assert.deepEqual(await purgeWiring(without), { inventory: false, call: false, line: false });
        await applyMigrationFiles(without, [own, ...deferred]);
        assert.deepEqual(await purgeWiring(without), { inventory: true, call: true, line: true });
        const full = await inventory(db);
        assert.deepEqual(await inventory(without), full, 'applied last, the file yields the same catalog as the ordered build');

        await applyMigrationFiles(without, ['supabase/migrations/0747_purge_gap_closure.sql', `supabase/migrations/0747_purge_gap_closure.${mode}.sql`]);
        assert.deepEqual(await purgeWiring(without), { inventory: false, call: false, line: false }, 're-running 0747 drops the additions');
        await applyMigrationFiles(without, [own, ...later]);
        assert.deepEqual(await purgeWiring(without), { inventory: true, call: true, line: true }, 'the file, then the later inventory files, restore them');
      } finally {
        await without.close();
      }
    });

    test('a database without 0747 stops the file with 55000', async () => {
      const own = phaseFile();
      const { db: early } = await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false });
      try {
        await applyMigrationFiles(early, migrationFiles(mode).filter((file) => path.basename(file).slice(0, 4) < '0728'));
        await assert.rejects(() => applyMigrationFiles(early, [own]), (error: unknown) => codeOf(error) === '55000');
        await early.exec('ROLLBACK');
        const absent = await early.query<{ t: string | null }>(`SELECT to_regclass('public.${TABLE}')::text AS t`);
        assert.equal(absent.rows[0]?.t, null, 'nothing of the file is left behind');
      } finally {
        await early.close();
      }
    });
  });
}
