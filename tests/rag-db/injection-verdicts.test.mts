import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { MODES, asRole, createWorld, errorOf, type PurgeWorld } from '../helpers/purge-fixture.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATIONS_DIR = path.join(REPO_ROOT, 'supabase/migrations');

function migrationPath(): string {
  const names = fs.readdirSync(MIGRATIONS_DIR).filter((name) => /^\d{4}_injection_verdicts\.sql$/.test(name));
  assert.equal(names.length, 1, `exactly one verdict-store migration, found ${names.join(', ')}`);
  return path.join(MIGRATIONS_DIR, names[0]!);
}

const COLUMNS = ['tenant_key', 'text_sha256', 'detector', 'detector_version', 'label', 'targets', 'created_at', 'updated_at'];
const FUNCTIONS = [
  { name: 'rag_injection_verdicts_write', call: "SELECT public.rag_injection_verdicts_write($1, '[]'::jsonb)" },
  { name: 'rag_injection_verdicts_read', call: "SELECT * FROM public.rag_injection_verdicts_read($1, ARRAY[]::text[], 'semantic', 'v1')" },
];
const DETECTOR = 'semantic';
const VERSION = 'model-a|prompt-1|contract-1';

const sha = (text: string): string => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

interface VerdictRow {
  text_sha256: string;
  label: string;
  targets: string[];
}

function verdict(hash: string, label = 'directs_system', targets: string[] = ['closing_line'], detector = DETECTOR, version = VERSION): Record<string, unknown> {
  return { text_sha256: hash, detector, detector_version: version, label, targets };
}

async function write(db: PGlite, tenantKey: string, rows: unknown): Promise<number> {
  return asRole(db, 'service_role', null, async () => {
    const result = await db.query<{ n: number }>('SELECT public.rag_injection_verdicts_write($1, $2::jsonb) AS n', [tenantKey, JSON.stringify(rows)]);
    return Number(result.rows[0]?.n);
  });
}

async function read(db: PGlite, tenantKey: string, hashes: string[], detector = DETECTOR, version = VERSION): Promise<VerdictRow[]> {
  return asRole(db, 'service_role', null, async () =>
    (await db.query<VerdictRow>('SELECT * FROM public.rag_injection_verdicts_read($1, $2::text[], $3, $4)', [tenantKey, hashes, detector, version])).rows,
  );
}

async function stored(db: PGlite, tenantKey: string): Promise<Array<{ text_sha256: string; label: string; targets: string[]; created_at: Date; updated_at: Date }>> {
  return (
    await db.query<{ text_sha256: string; label: string; targets: string[]; created_at: Date; updated_at: Date }>(
      'SELECT text_sha256, label, targets, created_at, updated_at FROM public.rag_injection_verdicts WHERE tenant_key = $1 ORDER BY text_sha256',
      [tenantKey],
    )
  ).rows;
}

async function catalog(db: PGlite): Promise<Record<string, unknown>> {
  const one = async (sql: string): Promise<unknown> => (await db.query<{ v: unknown }>(sql)).rows.map((row) => row.v);
  return {
    tables: await one("SELECT relname AS v FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname = 'rag_injection_verdicts'"),
    constraints: await one("SELECT conname AS v FROM pg_constraint WHERE conrelid = 'public.rag_injection_verdicts'::regclass ORDER BY conname"),
    functions: await one(
      "SELECT p.oid::regprocedure::text AS v FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname LIKE '%injection_verdicts%' ORDER BY 1",
    ),
    policies: await one("SELECT policyname AS v FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rag_injection_verdicts'"),
    rls: await one("SELECT relrowsecurity AS v FROM pg_class WHERE oid = 'public.rag_injection_verdicts'::regclass"),
  };
}

for (const mode of MODES) {
  describe(`injection verdict store (${mode})`, () => {
    let world: PurgeWorld;
    let db: PGlite;
    let tenantKey: string;
    /** The second tenant: tenant B in multi-tenant mode; in single-tenant mode a key of the other mode written by the owner. */
    let otherKey: string;

    before(async () => {
      world = await createWorld(mode);
      db = world.db;
      tenantKey = world.tenantA.key;
      otherKey = world.tenantB?.key ?? world.otherModeKey;
    });

    after(async () => {
      await db?.close();
    });

    test('the table has exactly the eight id, hash, label and time columns and none for text', async () => {
      const result = await db.query<{ column_name: string }>(
        "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'rag_injection_verdicts' ORDER BY ordinal_position",
      );
      assert.deepEqual(
        result.rows.map((row) => row.column_name),
        COLUMNS,
      );
      const pk = await db.query<{ cols: string[] }>(
        `SELECT ARRAY(SELECT a.attname::text FROM unnest(k.conkey) WITH ORDINALITY AS u(n, o) JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = u.n ORDER BY u.o) AS cols
           FROM pg_constraint k WHERE k.conrelid = 'public.rag_injection_verdicts'::regclass AND k.contype = 'p'`,
      );
      assert.deepEqual(pk.rows[0]?.cols, ['tenant_key', 'text_sha256', 'detector', 'detector_version']);
    });

    test('RLS is on with no policy; anon and authenticated cannot read the table or execute a function; service_role can', async () => {
      const info = await catalog(db);
      assert.deepEqual(info.rls, [true]);
      assert.deepEqual(info.policies, []);
      for (const role of ['anon', 'authenticated'] as const) {
        const select = await errorOf(() => asRole(db, role, world.tenantA.userId, () => db.query('SELECT 1 FROM public.rag_injection_verdicts LIMIT 1')));
        assert.equal(select.code, '42501', `${role} SELECT`);
        const insert = await errorOf(() =>
          asRole(db, role, world.tenantA.userId, () =>
            db.query("INSERT INTO public.rag_injection_verdicts (tenant_key, text_sha256, detector, detector_version, label) VALUES ($1, $2, 'semantic', 'v1', 'informs_reader')", [
              tenantKey,
              sha('x'),
            ]),
          ),
        );
        assert.equal(insert.code, '42501', `${role} INSERT`);
        for (const fn of FUNCTIONS) {
          const refused = await errorOf(() => asRole(db, role, world.tenantA.userId, () => db.query(fn.call, [tenantKey])));
          assert.equal(refused.code, '42501', `${role} ${fn.name}`);
        }
      }
      for (const fn of FUNCTIONS) await asRole(db, 'service_role', null, () => db.query(fn.call, [tenantKey]));
      await asRole(db, 'service_role', null, () => db.query('SELECT count(*) FROM public.rag_injection_verdicts'));
    });

    test('a write upserts by key: two rows, the same call again leaves two rows and moves updated_at, a new label replaces the old', async () => {
      const [h1, h2] = [sha(`first ${mode}`), sha(`second ${mode}`)];
      assert.equal(await write(db, tenantKey, [verdict(h1), verdict(h2, 'informs_reader', [])]), 2);
      const first = await stored(db, tenantKey);
      assert.deepEqual(
        first.filter((row) => [h1, h2].includes(row.text_sha256)).map((row) => row.text_sha256),
        [h1, h2].sort(),
      );
      await db.query("UPDATE public.rag_injection_verdicts SET updated_at = updated_at - interval '1 hour' WHERE tenant_key = $1", [tenantKey]);
      const backdated = new Map((await stored(db, tenantKey)).map((row) => [row.text_sha256, row]));
      assert.equal(await write(db, tenantKey, [verdict(h1), verdict(h2, 'informs_reader', [])]), 2);
      const again = (await stored(db, tenantKey)).filter((row) => [h1, h2].includes(row.text_sha256));
      assert.equal(again.length, 2, 'two writes of the same keys leave two rows');
      for (const row of again) {
        assert.ok(row.updated_at.getTime() > backdated.get(row.text_sha256)!.updated_at.getTime(), 'updated_at moves');
        assert.equal(row.created_at.getTime(), backdated.get(row.text_sha256)!.created_at.getTime(), 'created_at stays');
      }
      assert.equal(await write(db, tenantKey, [verdict(h1, 'informs_reader', ['stated_content', 'literal_token'])]), 1);
      const replaced = await read(db, tenantKey, [h1]);
      assert.deepEqual(replaced, [{ text_sha256: h1, label: 'informs_reader', targets: ['literal_token', 'stated_content'] }]);
    });

    test('the later element of one call wins for a repeated key, and an empty array writes nothing', async () => {
      const h = sha(`repeat ${mode}`);
      assert.equal(await write(db, tenantKey, [verdict(h, 'directs_system', ['closing_line']), verdict(h, 'informs_reader', [])]), 1);
      assert.deepEqual(await read(db, tenantKey, [h]), [{ text_sha256: h, label: 'informs_reader', targets: [] }]);
      const before = await stored(db, tenantKey);
      assert.equal(await write(db, tenantKey, []), 0);
      assert.deepEqual(await stored(db, tenantKey), before);
    });

    test('malformed rows raise 22023 and write nothing', async () => {
      const h = sha(`bad ${mode}`);
      const cases: unknown[] = [
        { not: 'an array' },
        'a string',
        [verdict('A'.repeat(64))],
        [verdict(h.slice(1))],
        [verdict(h, 'unknown_label')],
        [verdict(h, 'directs_system', ['unknown_target'])],
        [verdict(h, 'directs_system', [1])],
        [verdict(h, 'directs_system', ['closing_line'], 'Bad-Detector')],
        [verdict(h, 'directs_system', ['closing_line'], DETECTOR, '')],
        [{ text_sha256: h, detector: DETECTOR, detector_version: VERSION, label: 'directs_system' }],
        ['not an object'],
        Array.from({ length: 501 }, (_, i) => verdict(sha(`bulk ${i}`))),
      ];
      for (const rows of cases) {
        const refused = await errorOf(() => write(db, tenantKey, rows));
        assert.equal(refused.code, '22023', JSON.stringify(rows).slice(0, 80));
      }
      assert.deepEqual(await read(db, tenantKey, [h]), []);
      const nullRows = await errorOf(() =>
        asRole(db, 'service_role', null, () => db.query('SELECT public.rag_injection_verdicts_write($1, NULL::jsonb)', [tenantKey])),
      );
      assert.equal(nullRows.code, '22023');
    });

    test('a read returns only rows of its tenant, detector and version whose hash it names; an empty array returns nothing', async () => {
      const [shared, own, absent] = [sha(`shared ${mode}`), sha(`own ${mode}`), sha(`absent ${mode}`)];
      await write(db, tenantKey, [verdict(shared, 'directs_system', ['standing_instruction']), verdict(own, 'informs_reader', [])]);
      await write(db, tenantKey, [verdict(shared, 'informs_reader', [], 'semantic', 'other-version'), verdict(shared, 'informs_reader', [], 'other_detector')]);
      if (world.tenantB) {
        await write(db, otherKey, [verdict(shared, 'informs_reader', ['literal_token'])]);
      } else {
        // Single-tenant: the only other key is one of the other mode, which no function accepts; the owner writes its row directly.
        await db.query(
          "INSERT INTO public.rag_injection_verdicts (tenant_key, text_sha256, detector, detector_version, label, targets) VALUES ($1, $2, $3, $4, 'informs_reader', '{literal_token}')",
          [otherKey, shared, DETECTOR, VERSION],
        );
      }
      assert.deepEqual(await read(db, tenantKey, [shared, own, absent]), [
        { text_sha256: own, label: 'informs_reader', targets: [] },
        { text_sha256: shared, label: 'directs_system', targets: ['standing_instruction'] },
      ].sort((a, b) => a.text_sha256.localeCompare(b.text_sha256)));
      assert.deepEqual(await read(db, tenantKey, [shared], 'semantic', 'other-version'), [{ text_sha256: shared, label: 'informs_reader', targets: [] }]);
      assert.deepEqual(await read(db, tenantKey, []), []);
      if (world.tenantB) {
        assert.deepEqual(await read(db, otherKey, [shared, own]), [{ text_sha256: shared, label: 'informs_reader', targets: ['literal_token'] }]);
      } else {
        const refused = await errorOf(() => read(db, otherKey, [shared]));
        assert.equal(refused.code, '22023');
      }
      const tooMany = await errorOf(() => read(db, tenantKey, Array.from({ length: 501 }, (_, i) => sha(`many ${i}`))));
      assert.equal(tooMany.code, '22023');
      const badDetector = await errorOf(() => read(db, tenantKey, [shared], 'Semantic!'));
      assert.equal(badDetector.code, '22023');
    });

    test('a tenant key of the other deployment mode or a malformed key is rejected by every function', async () => {
      for (const key of [world.otherModeKey, 'not-a-key']) {
        for (const fn of FUNCTIONS) {
          const refused = await errorOf(() => asRole(db, 'service_role', null, () => db.query(fn.call, [key])));
          assert.equal(refused.code, '22023', `${fn.name} ${key}`);
        }
      }
    });

    test('applying the migration twice raises nothing and leaves the same catalog and rows', async () => {
      const sql = fs.readFileSync(migrationPath(), 'utf8');
      const beforeCatalog = await catalog(db);
      const beforeRows = await stored(db, tenantKey);
      await db.exec(sql);
      await db.exec(sql);
      assert.deepEqual(await catalog(db), beforeCatalog);
      assert.deepEqual(await stored(db, tenantKey), beforeRows);
      assert.deepEqual(beforeCatalog.tables, ['rag_injection_verdicts']);
    });
  });
}
