import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, migrationFiles, type MigrationMode } from '../../eval/harness/migrations.mts';

/**
 * Plan 09-06 (CAP-06; D-25, D-26, D-39): the reference rule set of one tenant, the tenant-data delete, grants and the catalog of the eight
 * functions of the reference tenant data migration, in both deployment modes. Patterns and names are invented neutral nouns.
 */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATION_DIR = path.join(REPO_ROOT, 'supabase/migrations');
const MIGRATION = fs.readdirSync(MIGRATION_DIR).find((name) => name.endsWith('_reference_tenant_data.sql')) ?? '';

const ORG_A = '00000000-0000-4000-8000-0000000096c1';
const ORG_B = '00000000-0000-4000-8000-0000000096c2';
const A_ADMIN = '00000000-0000-4000-8000-0000000096f1';
const B_ADMIN = '00000000-0000-4000-8000-0000000096f2';
const A_MEMBER = '00000000-0000-4000-8000-0000000096f3';
const S_ADMIN = '00000000-0000-4000-8000-0000000096a1';
const S_USER = '00000000-0000-4000-8000-0000000096a2';

const FUNCTIONS = [
  'rag_reference_rule_sets_list(uuid, text)',
  'rag_reference_rule_set_upsert(uuid, text, jsonb)',
  'rag_reference_rule_set_delete(uuid, text)',
  'rag_reference_aliases_list(uuid, text, text, text, integer)',
  'rag_reference_alias_upsert(uuid, text, jsonb, boolean)',
  'rag_reference_alias_delete(uuid, text, text, text)',
  'rag_reference_rules_for(text, boolean)',
  'rag_reference_tenant_data_delete(text)',
] as const;

type Row = Record<string, unknown>;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  try {
    return (await db.query<Row>(sql, params)).rows;
  } catch (error) {
    return assert.fail(`${sql.slice(0, 80).replace(/\s+/g, ' ')} failed: ${messageOf(error)}`);
  }
}

interface Failure {
  message: string;
  code: string | null;
  detail: string | null;
}

async function failure(db: PGlite, sql: string, params: unknown[] = []): Promise<Failure | null> {
  try {
    await db.query(sql, params);
    return null;
  } catch (error) {
    const e = error as { code?: string; detail?: string };
    return { message: messageOf(error), code: e.code ?? null, detail: e.detail ?? null };
  }
}

const SET_UPSERT = 'SELECT * FROM rag_reference_rule_set_upsert(p_actor => $1, p_tenant_key => $2, p_rules => $3::jsonb)';
const SET_LIST = 'SELECT * FROM rag_reference_rule_sets_list(p_actor => $1, p_tenant_key => $2)';
const SET_DELETE = 'SELECT rag_reference_rule_set_delete(p_actor => $1, p_tenant_key => $2) AS version';
const ALIAS_UPSERT = 'SELECT * FROM rag_reference_alias_upsert(p_actor => $1, p_tenant_key => $2, p_rows => $3::jsonb, p_dry_run => $4)';
const RULES_FOR = 'SELECT * FROM rag_reference_rules_for(p_tenant_key => $1)';
const TENANT_DELETE = 'SELECT * FROM rag_reference_tenant_data_delete(p_tenant_key => $1)';
const ATTR_UPSERT = `SELECT * FROM rag_attribute_definition_upsert(p_actor => $1, p_tenant_key => $2, p_key => $3, p_type => $4,
  p_filterable => false, p_in_header => false, p_in_identifier_index => false, p_soft => false)`;

function rules(overrides: Row = {}): Row {
  return {
    key_template: '{doc}/{part}',
    document_key_attribute: 'zv_key',
    reference_patterns: [{ name: 'Zorvex part', pattern: '(?<doc>Zorvex [A-Z]+) part (?<part>[0-9]+)' }],
    unit_patterns: [{ name: 'Part heading', pattern: '^Part (?<part>[0-9]+)', flags: 'iu' }],
    ...overrides,
  };
}

async function save(db: PGlite, actor: string, key: string, body: Row): Promise<Row> {
  return (await rows(db, SET_UPSERT, [actor, key, JSON.stringify(body)]))[0] as Row;
}

async function count(db: PGlite, table: string, key?: string): Promise<number> {
  const found = key
    ? await rows(db, `SELECT count(*)::int AS n FROM public.${table} WHERE tenant_key = $1`, [key])
    : await rows(db, `SELECT count(*)::int AS n FROM public.${table}`);
  return Number(found[0]?.n);
}

interface Setup {
  db: PGlite;
  key: string;
  admin: string;
  outsiders: string[];
  otherKey: string | null;
  otherAdmin: string | null;
}

async function setup(mode: MigrationMode): Promise<Setup> {
  const { db } = await createEmptyFixtureDatabase({ deploymentMode: mode });
  if (mode === 'single-tenant') {
    await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4)', [S_ADMIN, 's-admin@example.invalid', S_USER, 's-user@example.invalid']);
    await db.query('INSERT INTO admin_users (id) VALUES ($1)', [S_ADMIN]);
    await rows(db, ATTR_UPSERT, [S_ADMIN, 's:default', 'zv_key', 'code']);
    return { db, key: 's:default', admin: S_ADMIN, outsiders: [S_USER], otherKey: null, otherAdmin: null };
  }
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4), ($5, $6)', [
    A_ADMIN,
    'a-admin@example.invalid',
    B_ADMIN,
    'b-admin@example.invalid',
    A_MEMBER,
    'a-member@example.invalid',
  ]);
  await db.query('INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, $2, $3, $4, false), ($5, $6, $7, $8, false)', [
    ORG_A,
    'Tenant A',
    'tenant-a-96',
    A_ADMIN,
    ORG_B,
    'Tenant B',
    'tenant-b-96',
    B_ADMIN,
  ]);
  await db.query("INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'admin'), ($3, $4, 'owner'), ($1, $5, 'member')", [
    ORG_A,
    A_ADMIN,
    ORG_B,
    B_ADMIN,
    A_MEMBER,
  ]);
  await rows(db, ATTR_UPSERT, [A_ADMIN, `o:${ORG_A}`, 'zv_key', 'code']);
  await rows(db, ATTR_UPSERT, [B_ADMIN, `o:${ORG_B}`, 'zv_key', 'code']);
  return { db, key: `o:${ORG_A}`, admin: A_ADMIN, outsiders: [A_MEMBER, B_ADMIN], otherKey: `o:${ORG_B}`, otherAdmin: B_ADMIN };
}

async function asRole<T>(db: PGlite, role: 'anon' | 'authenticated', run: () => Promise<T>): Promise<T> {
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [A_ADMIN]);
  await db.exec(`SET ROLE ${role}`);
  try {
    return await run();
  } finally {
    await db.exec('RESET ROLE');
  }
}

describe('reference tenant data migration file', () => {
  test('defines the eight functions as invoker code, matches no pattern and reads no content table', () => {
    assert.ok(MIGRATION, 'the *_reference_tenant_data.sql migration is missing');
    const sql = fs.readFileSync(path.join(MIGRATION_DIR, MIGRATION), 'utf8');
    assert.equal((sql.match(/SECURITY DEFINER/g) ?? []).length, 0);
    assert.doesNotMatch(sql, /pattern\s*(~|~\*|!~|SIMILAR TO|LIKE)/i);
    assert.doesNotMatch(sql, /EXECUTE\s+(format|'|\$)/i);
    assert.doesNotMatch(sql, /public\.(documents|document_chunks)\b/);
    for (const signature of FUNCTIONS) {
      assert.ok(sql.includes(`REVOKE ALL ON FUNCTION public.${signature} FROM PUBLIC, anon, authenticated;`), signature);
      assert.ok(sql.includes(`GRANT EXECUTE ON FUNCTION public.${signature} TO service_role;`), signature);
    }
  });
});

for (const mode of ['multi-tenant', 'single-tenant'] as const satisfies readonly MigrationMode[]) {
  describe(`reference rule sets (${mode})`, () => {
    let s: Setup;

    before(async () => {
      s = await setup(mode);
    });

    after(async () => {
      await s?.db.close();
    });

    test('the functions and tables exist; with nothing written both tables are empty', async () => {
      const found = await rows(
        s.db,
        `SELECT to_regprocedure('public.rag_reference_rule_set_upsert(uuid,text,jsonb)') IS NOT NULL AS fn,
                to_regclass('public.rag_reference_rule_sets') IS NOT NULL AS tbl`,
      );
      assert.equal(found[0]?.fn, true, 'rag_reference_rule_set_upsert is missing');
      assert.equal(found[0]?.tbl, true, 'rag_reference_rule_sets is missing');
      assert.equal(await count(s.db, 'rag_reference_rule_sets'), 0);
      assert.equal(await count(s.db, 'rag_reference_aliases'), 0);
    });

    test('an admin saves a rule set; it is rebuilt with four keys and flags filled; outsiders see nothing', async () => {
      const saved = await save(s.db, s.admin, s.key, rules());
      assert.equal(saved.version, 1);
      assert.equal(saved.changed, true);
      assert.match(String(saved.rules_digest), /^[0-9a-f]{64}$/);
      const stored = saved.rules as Row;
      assert.deepEqual(Object.keys(stored).sort(), ['document_key_attribute', 'key_template', 'reference_patterns', 'unit_patterns']);
      assert.deepEqual(stored.reference_patterns, [{ name: 'Zorvex part', pattern: '(?<doc>Zorvex [A-Z]+) part (?<part>[0-9]+)', flags: 'u' }]);
      assert.deepEqual(stored.unit_patterns, [{ name: 'Part heading', pattern: '^Part (?<part>[0-9]+)', flags: 'iu' }]);
      const listed = await rows(s.db, SET_LIST, [s.admin, s.key]);
      assert.equal(listed.length, 1);
      assert.equal(listed[0]?.rules_digest, saved.rules_digest);
      for (const outsider of s.outsiders) assert.deepEqual(await rows(s.db, SET_LIST, [outsider, s.key]), [], outsider);
      assert.deepEqual(await rows(s.db, SET_LIST, [null, s.key]), []);
    });

    test('an equal save changes nothing; a changed pattern raises the version and the digest', async () => {
      const first = (await rows(s.db, SET_LIST, [s.admin, s.key]))[0] as Row;
      const again = await save(s.db, s.admin, s.key, rules());
      assert.equal(again.changed, false);
      assert.equal(again.version, 1);
      assert.equal(again.rules_digest, first.rules_digest);
      assert.equal(String(again.updated_at), String(first.updated_at));
      const changed = await save(s.db, s.admin, s.key, rules({ unit_patterns: [{ name: 'Part heading', pattern: '^Section (?<part>[0-9]+)' }] }));
      assert.equal(changed.changed, true);
      assert.equal(changed.version, 2);
      assert.notEqual(changed.rules_digest, first.rules_digest);
      await save(s.db, s.admin, s.key, rules());
    });

    test('a non-admin writer raises not_admin (42501) and writes nothing', async () => {
      const before = (await rows(s.db, SET_LIST, [s.admin, s.key]))[0] as Row;
      for (const outsider of [...s.outsiders, null]) {
        const refused = await failure(s.db, SET_UPSERT, [outsider, s.key, JSON.stringify(rules({ key_template: '{doc}/{chapter}' }))]);
        assert.match(refused?.message ?? '', /^not_admin/);
        assert.equal(refused?.code, '42501');
        const deleted = await failure(s.db, SET_DELETE, [outsider, s.key]);
        assert.equal(deleted?.code, '42501');
      }
      const now = (await rows(s.db, SET_LIST, [s.admin, s.key]))[0] as Row;
      assert.equal(now.rules_digest, before.rules_digest);
      assert.equal(now.version, before.version);
    });

    test('malformed rule sets are refused with a code word and the field in DETAIL', async () => {
      const cases: Array<[Row | unknown, string, string, string]> = [
        ['not an object', 'invalid_argument', '22023', 'rules'],
        [{ ...rules(), extra: 1 }, 'invalid_argument', '22023', 'rules'],
        [{ ...rules(), key_template: undefined }, 'invalid_argument', '22023', 'rules'],
        [rules({ key_template: '{part}/{doc}' }), 'invalid_argument', '22023', 'key_template'],
        [rules({ key_template: '{doc}/{part}/{part}' }), 'invalid_argument', '22023', 'key_template'],
        [rules({ key_template: '{doc}/{doc}' }), 'invalid_argument', '22023', 'key_template'],
        [rules({ key_template: '{doc}/{Part}' }), 'invalid_argument', '22023', 'key_template'],
        [rules({ key_template: '{doc}/}' }), 'invalid_argument', '22023', 'key_template'],
        [rules({ key_template: '{doc}/{part' }), 'invalid_argument', '22023', 'key_template'],
        [rules({ key_template: '{doc}' + '/{a}/{b}/{c}/{d}/{e}/{f}/{g}/{h}/{i}' }), 'invalid_argument', '22023', 'key_template'],
        [rules({ key_template: '{doc}' + 'x'.repeat(196) }), 'invalid_argument', '22023', 'key_template'],
        [rules({ document_key_attribute: 'Zv' }), 'invalid_argument', '22023', 'document_key_attribute'],
        [rules({ document_key_attribute: 'zv_missing' }), 'unknown_attribute', '22023', 'document_key_attribute'],
        [rules({ reference_patterns: [] }), 'invalid_argument', '22023', 'reference_patterns'],
        [rules({ unit_patterns: 'x' }), 'invalid_argument', '22023', 'unit_patterns'],
        [
          rules({ reference_patterns: Array.from({ length: 21 }, (_, i) => ({ name: `p${i}`, pattern: `zv${i}` })) }),
          'limit_reached',
          '54000',
          'reference_patterns',
        ],
        [
          rules({ unit_patterns: Array.from({ length: 21 }, (_, i) => ({ name: `p${i}`, pattern: `zv${i}` })) }),
          'limit_reached',
          '54000',
          'unit_patterns',
        ],
        [rules({ unit_patterns: [{ name: 'a', pattern: 'x', other: 1 }] }), 'invalid_argument', '22023', 'unit_patterns'],
        [rules({ unit_patterns: [{ name: '', pattern: 'x' }] }), 'invalid_argument', '22023', 'name'],
        [rules({ unit_patterns: [{ name: 'n'.repeat(81), pattern: 'x' }] }), 'invalid_argument', '22023', 'name'],
        [rules({ unit_patterns: [{ name: 'a', pattern: 'x' }, { name: 'a', pattern: 'y' }] }), 'invalid_argument', '22023', 'name'],
        [rules({ unit_patterns: [{ name: 'a', pattern: '' }] }), 'invalid_argument', '22023', 'pattern'],
        [rules({ unit_patterns: [{ name: 'a', pattern: 'p'.repeat(201) }] }), 'invalid_argument', '22023', 'pattern'],
        [rules({ unit_patterns: [{ name: 'a', pattern: 'x' }, { name: 'b', pattern: 'x' }] }), 'invalid_argument', '22023', 'pattern'],
        [rules({ unit_patterns: [{ name: 'a', pattern: 'x', flags: 'g' }] }), 'invalid_argument', '22023', 'flags'],
      ];
      const before = (await rows(s.db, SET_LIST, [s.admin, s.key]))[0] as Row;
      for (const [body, word, code, detail] of cases) {
        const refused = await failure(s.db, SET_UPSERT, [s.admin, s.key, JSON.stringify(body)]);
        assert.ok(refused, JSON.stringify(body).slice(0, 120));
        assert.match(refused.message, new RegExp(`^${word}`), JSON.stringify(body).slice(0, 120));
        assert.equal(refused.code, code, JSON.stringify(body).slice(0, 120));
        assert.equal(refused.detail, detail, JSON.stringify(body).slice(0, 120));
      }
      const now = (await rows(s.db, SET_LIST, [s.admin, s.key]))[0] as Row;
      assert.equal(now.rules_digest, before.rules_digest);
    });

    test('limits at the boundary: 20 patterns per list and 200-character patterns are accepted', async () => {
      const twenty = Array.from({ length: 20 }, (_, i) => ({ name: `p${i}`, pattern: `${'q'.repeat(190)}zv${i}` }));
      const saved = await save(s.db, s.admin, s.key, rules({ reference_patterns: twenty, unit_patterns: twenty, key_template: '{doc}/{a}/{b}/{c}/{d}/{e}/{f}/{g}/{h}' }));
      assert.equal(saved.changed, true);
      await save(s.db, s.admin, s.key, rules());
    });

    test('the pipeline read returns the rule set and digests; the rule-set delete returns the version', async () => {
      const read = (await rows(s.db, RULES_FOR, [s.key]))[0] as Row;
      const listed = (await rows(s.db, SET_LIST, [s.admin, s.key]))[0] as Row;
      assert.equal(read.rules_digest, listed.rules_digest);
      assert.equal(read.version, listed.version);
      assert.equal(read.alias_count, 0);
      assert.match(String(read.aliases_digest), /^[0-9a-f]{64}$/);
      assert.equal(read.aliases, null);
      const version = (await rows(s.db, SET_DELETE, [s.admin, s.key]))[0]?.version;
      assert.equal(version, listed.version);
      assert.deepEqual(await rows(s.db, RULES_FOR, [s.key]), []);
      const missing = await failure(s.db, SET_DELETE, [s.admin, s.key]);
      assert.match(missing?.message ?? '', /^not_found/);
      assert.equal(missing?.code, 'P0002');
      const recreated = await save(s.db, s.admin, s.key, rules());
      assert.equal(recreated.version, 1);
    });

    test('the tenant-data delete removes the named tenant only and returns one row per table in order', async () => {
      await rows(s.db, ALIAS_UPSERT, [s.admin, s.key, JSON.stringify([{ alias: 'zorvex one', doc_key: 'Zorvex ONE' }]), false]);
      if (s.otherKey && s.otherAdmin) {
        await save(s.db, s.otherAdmin, s.otherKey, rules());
        await rows(s.db, ALIAS_UPSERT, [s.otherAdmin, s.otherKey, JSON.stringify([{ alias: 'zorvex two', doc_key: 'Zorvex TWO' }]), false]);
      }
      const first = await rows(s.db, TENANT_DELETE, [s.key]);
      assert.deepEqual(
        first.map((row) => [row.relation, Number(row.deleted)]),
        [
          ['rag_reference_rule_sets', 1],
          ['rag_reference_aliases', 1],
        ],
      );
      const second = await rows(s.db, TENANT_DELETE, [s.key]);
      assert.deepEqual(
        second.map((row) => [row.relation, Number(row.deleted)]),
        [
          ['rag_reference_rule_sets', 0],
          ['rag_reference_aliases', 0],
        ],
      );
      if (s.otherKey) {
        assert.equal(await count(s.db, 'rag_reference_rule_sets', s.otherKey), 1);
        assert.equal(await count(s.db, 'rag_reference_aliases', s.otherKey), 1);
      }
    });
  });

  describe(`grants, catalog, tenant keys and second application (${mode})`, () => {
    let s: Setup;

    before(async () => {
      s = await setup(mode);
    });

    after(async () => {
      await s?.db.close();
    });

    test('anon, authenticated and PUBLIC cannot execute the eight functions; service_role can; invoker with empty search_path; one overload each', async () => {
      const privileges = await rows(
        s.db,
        `SELECT p.oid::regprocedure::text AS signature,
                has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
                has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
                has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role,
                EXISTS (SELECT 1 FROM aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
                         WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE') AS public_exec,
                p.prosecdef AS definer,
                p.proconfig AS config
           FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname = ANY($1::text[])`,
        [FUNCTIONS.map((signature) => signature.slice(0, signature.indexOf('(')))],
      );
      assert.deepEqual(
        privileges.map((row) => String(row.signature).replace(/\s/g, '')).sort(),
        FUNCTIONS.map((signature) => signature.replace(/\s/g, '')).sort(),
      );
      for (const row of privileges) {
        assert.equal(row.anon, false, `${row.signature} anon`);
        assert.equal(row.authenticated, false, `${row.signature} authenticated`);
        assert.equal(row.public_exec, false, `${row.signature} PUBLIC`);
        assert.equal(row.service_role, true, `${row.signature} service_role`);
        assert.equal(row.definer, false, `${row.signature} definer`);
        assert.ok(Array.isArray(row.config) && (row.config as string[]).some((entry) => /^search_path=(""|)$/.test(entry)), `${row.signature} search_path`);
      }
      for (const role of ['anon', 'authenticated'] as const) {
        for (const call of [RULES_FOR, TENANT_DELETE]) {
          const outcome = await asRole(s.db, role, () => failure(s.db, call, [s.key]));
          assert.equal(outcome?.code, '42501', `${role}: ${outcome?.message}`);
        }
      }
    });

    test('every function asserts the tenant key before any other statement', async () => {
      const sources = await rows(
        s.db,
        `SELECT p.proname AS name, p.prosrc AS src FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname = ANY($1::text[])`,
        [FUNCTIONS.map((signature) => signature.slice(0, signature.indexOf('(')))],
      );
      assert.equal(sources.length, FUNCTIONS.length);
      for (const row of sources) {
        const body = String(row.src);
        const begin = body.search(/\bBEGIN\b/);
        assert.ok(begin >= 0, String(row.name));
        const firstStatement = body.slice(begin + 'BEGIN'.length).trim();
        assert.ok(firstStatement.startsWith('PERFORM public.rag_assert_tenant_key(p_tenant_key);'), String(row.name));
        assert.doesNotMatch(body, /\b(document_chunks|documents)\b/, String(row.name));
      }
    });

    test('a tenant key of the other deployment mode raises 22023 on every function and changes nothing', async () => {
      const foreignKeys = mode === 'single-tenant' ? [`o:${ORG_A}`, `u:${A_ADMIN}`] : ['s:default'];
      const actor = s.admin;
      for (const key of foreignKeys) {
        const calls: Array<[string, unknown[]]> = [
          [SET_LIST, [actor, key]],
          [SET_UPSERT, [actor, key, JSON.stringify(rules())]],
          [SET_DELETE, [actor, key]],
          ['SELECT * FROM rag_reference_aliases_list(p_actor => $1, p_tenant_key => $2)', [actor, key]],
          [ALIAS_UPSERT, [actor, key, JSON.stringify([{ alias: 'zorvex one', doc_key: 'Zorvex ONE' }]), false]],
          ['SELECT rag_reference_alias_delete(p_actor => $1, p_tenant_key => $2, p_alias => $3)', [actor, key, 'zorvex one']],
          [RULES_FOR, [key]],
          [TENANT_DELETE, [key]],
        ];
        for (const [sql, params] of calls) {
          const refused = await failure(s.db, sql, params);
          assert.equal(refused?.code, '22023', `${key} ${sql.slice(0, 60)}: ${refused?.message}`);
        }
      }
      assert.equal(await count(s.db, 'rag_reference_rule_sets'), 0);
      assert.equal(await count(s.db, 'rag_reference_aliases'), 0);
    });

    test('applying the migration file a second time keeps the stored data, the definitions and the grants', async () => {
      await save(s.db, s.admin, s.key, rules());
      await rows(s.db, ALIAS_UPSERT, [
        s.admin,
        s.key,
        JSON.stringify([
          { alias: 'zorvex one', doc_key: 'Zorvex ONE' },
          { alias: 'zorvex one', doc_key: 'Zorvex ONE-B' },
        ]),
        false,
      ]);
      const catalog = async () =>
        (
          await rows(
            s.db,
            `SELECT pg_get_functiondef(p.oid) AS def, p.proacl::text AS acl FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proname = ANY($1::text[]) ORDER BY 1`,
            [FUNCTIONS.map((signature) => signature.slice(0, signature.indexOf('(')))],
          )
        ).map((row) => `${row.def}|${row.acl}`);
      const state = async () => (await rows(s.db, 'SELECT * FROM rag_reference_rules_for(p_tenant_key => $1, p_with_aliases => true)', [s.key]))[0];
      const beforeCatalog = await catalog();
      const beforeState = await state();
      await applyMigrationFiles(s.db, [`supabase/migrations/${MIGRATION}`]);
      assert.deepEqual(await catalog(), beforeCatalog);
      assert.deepEqual(await state(), beforeState);
      await applyMigrationFiles(s.db, migrationFiles(mode));
      assert.deepEqual(await catalog(), beforeCatalog);
      assert.deepEqual(await state(), beforeState);
    });
  });
}
