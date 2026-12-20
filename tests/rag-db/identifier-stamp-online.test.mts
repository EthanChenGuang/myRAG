import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, migrationFiles } from '../../eval/harness/migrations.mts';

// Online apply path for migration 1064 (supabase/ops/1064-online). The steps split 1064 into short transactions that never DROP TRIGGER on
// documents (AccessExclusiveLock) and never scan documents under an AccessExclusiveLock. This test applies 1064 plainly on one database
// and the online steps on an identical one, and asserts the same end state: every public function definition and ACL, the triggers,
// columns, constraints and indexes of documents and document_chunks, and the document rows. It checks that re-running the steps is a no-op,
// that the optional VALIDATE step changes only convalidated, that the steps refuse out of order, and that the preflight and check read as
// they should. Neutral values only.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OPS_DIR = path.join(REPO_ROOT, 'supabase/ops/1064-online');
const STEPS = ['01-column.sql', '02-check-not-valid.sql', '03-guard-trigger.sql', '04-functions.sql'] as const;
const ALL_STEPS = [...STEPS, '05-validate.sql'] as const;
const STAMP = `v1:${'b'.repeat(64)}`;

type Row = Record<string, unknown>;

const readOps = (name: string): string => fs.readFileSync(path.join(OPS_DIR, name), 'utf8');

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

const uuidFor = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

async function buildDatabase(mode: DeploymentMode, files: string[]): Promise<PGlite> {
  const db = (await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false, supabaseFunctionDefaults: true })).db;
  await applyMigrationFiles(db, files);
  await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'stamp-online@example.invalid') ON CONFLICT DO NOTHING", [FIXTURE_USER_ID]);
  for (let n = 1; n <= 6; n += 1) {
    await db.query(
      `INSERT INTO public.documents (id, filename, content, metadata, user_id, status, is_current, version, created_at)
       VALUES ($1, $2, 'neutral sample', '{}'::jsonb, $3::uuid, 'ready', true, 1, '2024-01-10T00:00:00Z')`,
      [uuidFor(n), `stamp-online-${n}.txt`, FIXTURE_USER_ID],
    );
  }
  return db;
}

async function snapshot(db: PGlite): Promise<Row> {
  const functions = await rows(
    db,
    `SELECT p.oid::regprocedure::text AS sig, md5(pg_get_functiondef(p.oid)) AS def, coalesce(p.proacl::text, '') AS acl
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.prokind IN ('f', 'p') ORDER BY 1`,
  );
  const triggers = await rows(
    db,
    `SELECT tgrelid::regclass::text AS rel, tgname, tgenabled, pg_get_triggerdef(oid) AS def FROM pg_trigger
      WHERE NOT tgisinternal AND tgrelid IN ('public.documents'::regclass, 'public.document_chunks'::regclass) ORDER BY 1, 2`,
  );
  const columns = await rows(
    db,
    `SELECT attrelid::regclass::text AS rel, attname, format_type(atttypid, atttypmod) AS type, attnotnull, atthasdef FROM pg_attribute
      WHERE attrelid IN ('public.documents'::regclass, 'public.document_chunks'::regclass) AND attnum > 0 AND NOT attisdropped
      ORDER BY 1, attname`,
  );
  const constraints = await rows(
    db,
    `SELECT conrelid::regclass::text AS rel, conname, pg_get_constraintdef(oid) AS def, convalidated FROM pg_constraint
      WHERE conrelid IN ('public.documents'::regclass, 'public.document_chunks'::regclass) ORDER BY 1, 2`,
  );
  const indexes = await rows(
    db,
    `SELECT indexrelid::regclass::text AS name, pg_get_indexdef(indexrelid) AS def FROM pg_index
      WHERE indrelid IN ('public.documents'::regclass, 'public.document_chunks'::regclass) ORDER BY 1`,
  );
  const docs = await rows(db, 'SELECT id::text, identifiers_patterns_stamp AS s FROM public.documents ORDER BY id');
  return { functions, triggers, columns, constraints, indexes, docs };
}

async function runCheck(db: PGlite): Promise<Row> {
  return (await rows(db, readOps('check.sql')))[0] as Row;
}

async function runPreflight(db: PGlite): Promise<Row> {
  return (await rows(db, readOps('00-preflight.sql')))[0] as Row;
}

describe('1064 online step files', () => {
  test('no step drops a trigger or locks a table explicitly, every step bounds its lock wait and runtime, no DDL on document_chunks', () => {
    for (const name of ALL_STEPS) {
      const code = readOps(name).replace(/^--.*$/gm, '');
      assert.doesNotMatch(code, /DROP\s+TRIGGER/i, `${name}: no DROP TRIGGER`);
      assert.doesNotMatch(code, /LOCK\s+TABLE/i, `${name}: no explicit table lock`);
      assert.match(code, /SET LOCAL lock_timeout = '5s'/, `${name}: lock_timeout`);
      assert.match(code, /SET LOCAL statement_timeout = '(30|60)s'/, `${name}: statement_timeout of at most 60 s`);
      assert.doesNotMatch(code, /(ALTER\s+TABLE|CREATE\s+TRIGGER[\s\S]*?ON)\s+public\.document_chunks\b/i, `${name}: no DDL on document_chunks`);
      assert.equal(/VALIDATE\s+CONSTRAINT/i.test(code), name === '05-validate.sql', `${name}: VALIDATE only in step 05`);
    }
    for (const name of ['00-preflight.sql', 'check.sql']) {
      const code = readOps(name).replace(/^--.*$/gm, '').replace(/'(?:[^']|'')*'/g, "''");
      assert.doesNotMatch(code, /\b(BEGIN|COMMIT|SET|INSERT|UPDATE|DELETE|ALTER|CREATE|DROP|GRANT|REVOKE)\b/, `${name}: read only`);
    }
  });

  test('the function text and grants of step 04 are the 1064 text', () => {
    const original = fs.readFileSync(path.join(REPO_ROOT, 'supabase/migrations/1064_identifier_pattern_stamp.sql'), 'utf8');
    const fnBlocks = (text: string): string[] => text.replace(/^--.*\n/gm, '').match(/CREATE OR REPLACE FUNCTION[\s\S]*?\n\$fn\$;\n/g) ?? [];
    const grants = (text: string): string[] => text.match(/^(REVOKE|GRANT) .*;$/gm) ?? [];
    const step = readOps('04-functions.sql');
    assert.equal(fnBlocks(original).length, 2);
    assert.deepEqual(fnBlocks(step), fnBlocks(original));
    assert.deepEqual(grants(step), grants(original));
  });
});

for (const mode of ['multi-tenant', 'single-tenant'] as DeploymentMode[]) {
  describe(`1064 online apply equals a plain 1064 apply (${mode})`, () => {
    const files = migrationFiles(mode);
    const i1064 = files.findIndex((f) => f.includes('/1064_'));
    const pre = files.slice(0, i1064);
    const file1064 = files[i1064] as string;
    const rest = files.slice(i1064 + 1);
    let plain: PGlite;
    let online: PGlite;

    before(async () => {
      assert.ok(i1064 > 0, '1064 is in the migration list');
      plain = await buildDatabase(mode, pre);
      online = await buildDatabase(mode, pre);
    });

    test('preflight before 1064: prerequisites present, nothing applied, go', async () => {
      const pf = await runPreflight(online);
      for (const key of ['prereq_0320', 'prereq_0854', 'prereq_0858', 'prereq_0860', 'prereq_tenant_assert', 'go']) {
        assert.equal(pf[key], true, `${key}: ${JSON.stringify(pf)}`);
      }
      for (const key of ['applied_column', 'applied_check', 'applied_trigger', 'applied_functions', 'already_applied']) {
        assert.equal(pf[key], false, key);
      }
      assert.equal((await runCheck(online)).ok, false, 'check reads not applied');
    });

    test('plain 1064 apply reads ok', async () => {
      await applyMigrationFiles(plain, [file1064]);
      const check = await runCheck(plain);
      assert.equal(check.ok, true, JSON.stringify(check));
      assert.equal(check.check_validated, false);
      assert.equal((await runPreflight(plain)).already_applied, true);
    });

    test('online steps reach the same end state; partial states read not ok', async () => {
      for (const [i, name] of STEPS.entries()) {
        await online.exec(readOps(name));
        if (i < STEPS.length - 1) assert.equal((await runCheck(online)).ok, false, `after ${name}: not yet ok`);
      }
      const check = await runCheck(online);
      assert.equal(check.ok, true, JSON.stringify(check));
      assert.equal(check.check_validated, false);
      assert.deepEqual(await snapshot(online), await snapshot(plain));
    });

    test('re-running every step is a no-op', async () => {
      const once = await snapshot(online);
      for (const name of STEPS) await online.exec(readOps(name));
      assert.deepEqual(await snapshot(online), once);
    });

    test('the optional VALIDATE step changes only convalidated and is idempotent', async () => {
      const beforeValidate = await snapshot(online);
      await online.exec(readOps('05-validate.sql'));
      const afterValidate = await snapshot(online);
      const check = await runCheck(online);
      assert.equal(check.ok, true);
      assert.equal(check.check_validated, true);
      await online.exec(readOps('05-validate.sql'));
      for (const name of STEPS) await online.exec(readOps(name));
      assert.deepEqual(await snapshot(online), afterValidate);
      const strip = (s: Row): Row => ({
        ...s,
        constraints: (s.constraints as Row[]).map((c) => ({ ...c, def: String(c.def).replace(' NOT VALID', ''), convalidated: null })),
      });
      assert.deepEqual(strip(afterValidate), strip(beforeValidate));
      await plain.exec(readOps('05-validate.sql'));
      assert.deepEqual(await snapshot(online), await snapshot(plain));
    });

    test('the functions, the CHECK and the guard behave as after 1064', async () => {
      const tenant = String((await rows(online, 'SELECT tenant_key AS k FROM public.documents WHERE id = $1', [uuidFor(1)]))[0]?.k);
      for (const db of [plain, online]) {
        const stamped = await rows(db, 'SELECT public.rag_stamp_document_identifiers($1, $2, $3) AS r', [tenant, uuidFor(1), STAMP]);
        assert.equal(stamped[0]?.r, true);
        await assert.rejects(db.query("UPDATE public.documents SET identifiers_patterns_stamp = 'bad' WHERE id = $1", [uuidFor(2)]), /check/i);
        const listed = await rows(db, 'SELECT document_id::text AS id, reason FROM public.rag_identifier_backfill_documents($1, $2, NULL, 100)', [
          tenant,
          STAMP,
        ]);
        assert.ok(!listed.some((r) => r.id === uuidFor(1) && r.reason === 'stale'), 'the stamped version is not stale');
      }
      assert.deepEqual(await snapshot(online), await snapshot(plain));
    });

    test('the rest of the chain applies on top of both', async () => {
      await applyMigrationFiles(plain, rest);
      await applyMigrationFiles(online, rest);
      assert.equal((await runCheck(online)).ok, true);
      assert.deepEqual(await snapshot(online), await snapshot(plain));
      await plain.close();
      await online.close();
    });
  });
}

describe('1064 online steps refuse out of order', () => {
  test('steps 02 to 05 refuse before step 01; step 04 refuses before steps 02 and 03', async () => {
    const files = migrationFiles('multi-tenant');
    const pre = files.slice(0, files.findIndex((f) => f.includes('/1064_')));
    const db = await buildDatabase('multi-tenant', pre);
    for (const name of ['02-check-not-valid.sql', '03-guard-trigger.sql', '04-functions.sql', '05-validate.sql']) {
      await assert.rejects(db.exec(readOps(name)), /run step/, name);
      await db.exec('ROLLBACK');
    }
    await db.exec(readOps('01-column.sql'));
    await assert.rejects(db.exec(readOps('04-functions.sql')), /run steps 01 to 03 first/);
    await db.exec('ROLLBACK');
    assert.equal((await rows(db, "SELECT to_regprocedure('public.rag_stamp_document_identifiers(text, uuid, text)') IS NULL AS n"))[0]?.n, true);
    const pf = await runPreflight(db);
    assert.equal(pf.applied_column, true);
    assert.equal(pf.already_applied, false);
    await db.close();
  });

  test('step 03 stops when a trigger of that name has another definition', async () => {
    const files = migrationFiles('multi-tenant');
    const pre = files.slice(0, files.findIndex((f) => f.includes('/1064_')));
    const db = await buildDatabase('multi-tenant', pre);
    await db.exec(readOps('01-column.sql'));
    await db.exec(readOps('02-check-not-valid.sql'));
    await db.exec(
      "CREATE TRIGGER rag_guard_identifier_stamp BEFORE UPDATE ON public.documents FOR EACH ROW EXECUTE FUNCTION public.rag_guard_ingest_state('filename')",
    );
    await assert.rejects(db.exec(readOps('03-guard-trigger.sql')), /another definition/);
    await db.exec('ROLLBACK');
    await db.close();
  });
});
