import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import type { MigrationMode } from '../../eval/harness/migrations.mts';

/**
 * Plan 09-06 (CAP-06; D-26, D-39): the document-key alias table of one tenant. Batch writes with a dry run and the ambiguity count, the
 * keyset list, deletes, the pipeline read with content digests, limits and tenant isolation, in both deployment modes. Spellings are
 * invented neutral nouns.
 */
const ORG_A = '00000000-0000-4000-8000-0000000097c1';
const ORG_B = '00000000-0000-4000-8000-0000000097c2';
const A_ADMIN = '00000000-0000-4000-8000-0000000097f1';
const B_ADMIN = '00000000-0000-4000-8000-0000000097f2';
const A_MEMBER = '00000000-0000-4000-8000-0000000097f3';
const S_ADMIN = '00000000-0000-4000-8000-0000000097a1';
const S_USER = '00000000-0000-4000-8000-0000000097a2';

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
const ALIAS_UPSERT = 'SELECT * FROM rag_reference_alias_upsert(p_actor => $1, p_tenant_key => $2, p_rows => $3::jsonb, p_dry_run => $4)';
const ALIAS_LIST =
  'SELECT * FROM rag_reference_aliases_list(p_actor => $1, p_tenant_key => $2, p_after_alias => $3, p_after_doc_key => $4, p_limit => $5)';
const ALIAS_DELETE = 'SELECT rag_reference_alias_delete(p_actor => $1, p_tenant_key => $2, p_alias => $3, p_doc_key => $4) AS deleted';
const RULES_FOR = 'SELECT * FROM rag_reference_rules_for(p_tenant_key => $1, p_with_aliases => $2)';
const ATTR_UPSERT = `SELECT * FROM rag_attribute_definition_upsert(p_actor => $1, p_tenant_key => $2, p_key => $3, p_type => $4,
  p_filterable => false, p_in_header => false, p_in_identifier_index => false, p_soft => false)`;

const RULES = {
  key_template: '{doc}/{part}',
  document_key_attribute: 'zv_key',
  reference_patterns: [{ name: 'Zorvex part', pattern: '(?<doc>Zorvex [A-Z]+) part (?<part>[0-9]+)' }],
  unit_patterns: [{ name: 'Part heading', pattern: '^Part (?<part>[0-9]+)' }],
};

const BATCH = [
  { alias: 'zorvex alpha', doc_key: 'Zorvex ALPHA' },
  { alias: 'zorvex beta', doc_key: 'Zorvex BETA' },
  { alias: 'zorvex beta', doc_key: 'Zorvex BETA-2' },
];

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
    'tenant-a-97',
    A_ADMIN,
    ORG_B,
    'Tenant B',
    'tenant-b-97',
    B_ADMIN,
  ]);
  await db.query("INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'admin'), ($3, $4, 'owner'), ($1, $5, 'member')", [
    ORG_A,
    A_ADMIN,
    ORG_B,
    B_ADMIN,
    A_MEMBER,
  ]);
  return { db, key: `o:${ORG_A}`, admin: A_ADMIN, outsiders: [A_MEMBER, B_ADMIN], otherKey: `o:${ORG_B}`, otherAdmin: B_ADMIN };
}

async function count(db: PGlite, key: string): Promise<number> {
  return Number((await rows(db, 'SELECT count(*)::int AS n FROM public.rag_reference_aliases WHERE tenant_key = $1', [key]))[0]?.n);
}

async function write(s: Setup, batch: Row[], dryRun = false, actor = s.admin, key = s.key): Promise<Row> {
  return (await rows(s.db, ALIAS_UPSERT, [actor, key, JSON.stringify(batch), dryRun]))[0] as Row;
}

async function read(s: Setup, withAliases = false, key = s.key): Promise<Row | undefined> {
  return (await rows(s.db, RULES_FOR, [key, withAliases]))[0];
}

function counts(row: Row): number[] {
  return ['received', 'inserted', 'existing', 'ambiguous', 'stored_before', 'stored_after'].map((name) => Number(row[name]));
}

for (const mode of ['multi-tenant', 'single-tenant'] as const satisfies readonly MigrationMode[]) {
  describe(`reference aliases (${mode})`, () => {
    let s: Setup;

    before(async () => {
      s = await setup(mode);
    });

    after(async () => {
      await s?.db.close();
    });

    test('the alias writer exists', async () => {
      const found = await rows(s.db, "SELECT to_regprocedure('public.rag_reference_alias_upsert(uuid,text,jsonb,boolean)') IS NOT NULL AS fn");
      assert.equal(found[0]?.fn, true, 'rag_reference_alias_upsert is missing');
    });

    test('the pipeline read answers no row for a tenant without a rule set', async () => {
      assert.equal(await read(s), undefined);
      await rows(s.db, ATTR_UPSERT, [s.admin, s.key, 'zv_key', 'code']);
      await rows(s.db, SET_UPSERT, [s.admin, s.key, JSON.stringify(RULES)]);
      const empty = await read(s);
      assert.equal(empty?.alias_count, 0);
      assert.match(String(empty?.aliases_digest), /^[0-9a-f]{64}$/);
    });

    test('a dry run counts like a write and changes nothing', async () => {
      const before = await read(s);
      const dry = await write(s, BATCH, true);
      assert.deepEqual(counts(dry), [3, 3, 0, 1, 0, 3]);
      assert.equal(await count(s.db, s.key), 0);
      assert.equal((await read(s))?.aliases_digest, before?.aliases_digest);
    });

    test('a write stores the batch and counts the alias with two document keys; a repeat counts existing rows', async () => {
      const empty = await read(s);
      assert.deepEqual(counts(await write(s, BATCH)), [3, 3, 0, 1, 0, 3]);
      assert.deepEqual(counts(await write(s, BATCH)), [3, 0, 3, 1, 3, 3]);
      assert.deepEqual(counts(await write(s, BATCH, true)), [3, 0, 3, 1, 3, 3]);
      const duplicate = await write(s, [BATCH[0] as Row, BATCH[0] as Row], true);
      assert.equal(Number(duplicate.received), 1);
      const full = await read(s);
      assert.equal(full?.alias_count, 3);
      assert.notEqual(full?.aliases_digest, empty?.aliases_digest);
      assert.equal(full?.aliases, null);
      const withAliases = await read(s, true);
      assert.deepEqual(withAliases?.aliases, [
        ['zorvex alpha', 'Zorvex ALPHA'],
        ['zorvex beta', 'Zorvex BETA'],
        ['zorvex beta', 'Zorvex BETA-2'],
      ]);
      const ambiguousWithStored = await write(s, [{ alias: 'zorvex alpha', doc_key: 'Zorvex ALPHA-2' }], true);
      assert.deepEqual(counts(ambiguousWithStored), [1, 1, 0, 1, 3, 4]);
    });

    test('the aliases digest changes with a row and returns when it is deleted', async () => {
      const before = await read(s);
      await write(s, [{ alias: 'zorvex gamma', doc_key: 'Zorvex GAMMA' }]);
      const added = await read(s);
      assert.notEqual(added?.aliases_digest, before?.aliases_digest);
      assert.equal((await rows(s.db, ALIAS_DELETE, [s.admin, s.key, 'zorvex gamma', null]))[0]?.deleted, 1);
      assert.equal((await read(s))?.aliases_digest, before?.aliases_digest);
    });

    test('the keyset list orders by alias then document key and continues after a row', async () => {
      const page = await rows(s.db, ALIAS_LIST, [s.admin, s.key, null, null, 2]);
      assert.deepEqual(
        page.map((row) => [row.alias, row.doc_key]),
        [
          ['zorvex alpha', 'Zorvex ALPHA'],
          ['zorvex beta', 'Zorvex BETA'],
        ],
      );
      const rest = await rows(s.db, ALIAS_LIST, [s.admin, s.key, 'zorvex beta', 'Zorvex BETA', 500]);
      assert.deepEqual(
        rest.map((row) => [row.alias, row.doc_key]),
        [['zorvex beta', 'Zorvex BETA-2']],
      );
      for (const params of [
        ['zorvex beta', null, 10],
        [null, 'Zorvex BETA', 10],
        [null, null, 0],
        [null, null, 1001],
      ]) {
        const refused = await failure(s.db, ALIAS_LIST, [s.admin, s.key, ...params]);
        assert.equal(refused?.code, '22023', JSON.stringify(params));
      }
      for (const outsider of s.outsiders) assert.deepEqual(await rows(s.db, ALIAS_LIST, [outsider, s.key, null, null, 10]), [], outsider);
    });

    test('malformed rows and oversized batches raise 22023 and write nothing', async () => {
      const before = await count(s.db, s.key);
      const bad: unknown[] = [
        'not an array',
        [{ alias: 'zorvex x' }],
        [{ alias: 'zorvex x', doc_key: 'Zorvex X', extra: 1 }],
        [{ alias: '', doc_key: 'Zorvex X' }],
        [{ alias: 'a'.repeat(201), doc_key: 'Zorvex X' }],
        [{ alias: 'zorvex\u0001x', doc_key: 'Zorvex X' }],
        [{ alias: ' zorvex x', doc_key: 'Zorvex X' }],
        [{ alias: 'zorvex x', doc_key: 'Zorvex X ' }],
        [{ alias: 'zorvex x', doc_key: 7 }],
        [{ alias: 'zorvex ok', doc_key: 'Zorvex OK' }, 'row'],
        Array.from({ length: 1001 }, (_, i) => ({ alias: `zorvex ${i}`, doc_key: `Zorvex ${i}` })),
      ];
      for (const batch of bad) {
        const refused = await failure(s.db, ALIAS_UPSERT, [s.admin, s.key, JSON.stringify(batch), false]);
        assert.equal(refused?.code, '22023', `${JSON.stringify(batch).slice(0, 80)}: ${refused?.message}`);
      }
      assert.equal(await count(s.db, s.key), before);
    });

    test('a non-admin is refused not_admin on every writer and writes nothing', async () => {
      const before = await count(s.db, s.key);
      for (const outsider of [...s.outsiders, null]) {
        const refused = await failure(s.db, ALIAS_UPSERT, [outsider, s.key, JSON.stringify(BATCH), false]);
        assert.match(refused?.message ?? '', /^not_admin/);
        assert.equal(refused?.code, '42501');
        const dry = await failure(s.db, ALIAS_UPSERT, [outsider, s.key, JSON.stringify(BATCH), true]);
        assert.equal(dry?.code, '42501');
        const deleted = await failure(s.db, ALIAS_DELETE, [outsider, s.key, 'zorvex alpha', null]);
        assert.equal(deleted?.code, '42501');
      }
      assert.equal(await count(s.db, s.key), before);
    });

    test('delete by alias removes every row of it, by pair one row; an unknown alias raises not_found', async () => {
      assert.equal((await rows(s.db, ALIAS_DELETE, [s.admin, s.key, 'zorvex beta', 'Zorvex BETA-2']))[0]?.deleted, 1);
      await write(s, [{ alias: 'zorvex beta', doc_key: 'Zorvex BETA-2' }]);
      assert.equal((await rows(s.db, ALIAS_DELETE, [s.admin, s.key, 'zorvex beta', null]))[0]?.deleted, 2);
      const missing = await failure(s.db, ALIAS_DELETE, [s.admin, s.key, 'zorvex unknown', null]);
      assert.match(missing?.message ?? '', /^not_found/);
      assert.equal(missing?.code, 'P0002');
      const missingPair = await failure(s.db, ALIAS_DELETE, [s.admin, s.key, 'zorvex alpha', 'Zorvex OTHER']);
      assert.equal(missingPair?.code, 'P0002');
      await write(s, BATCH);
    });

    test('the tenant limit: 5,000 rows are stored; one more raises limit_reached and writes nothing; its dry run counts 5,001', async () => {
      const stored = await count(s.db, s.key);
      const fill = Array.from({ length: 5000 - stored }, (_, i) => ({ alias: `zorvex fill ${String(i).padStart(4, '0')}`, doc_key: `Zorvex F${i}` }));
      for (let start = 0; start < fill.length; start += 1000) await write(s, fill.slice(start, start + 1000));
      assert.equal(await count(s.db, s.key), 5000);
      const extra = [{ alias: 'zorvex extra', doc_key: 'Zorvex EXTRA' }];
      const refused = await failure(s.db, ALIAS_UPSERT, [s.admin, s.key, JSON.stringify(extra), false]);
      assert.match(refused?.message ?? '', /^limit_reached/);
      assert.equal(refused?.code, '54000');
      assert.equal(refused?.detail, 'aliases');
      assert.equal(await count(s.db, s.key), 5000);
      const dry = await write(s, extra, true);
      assert.equal(Number(dry.stored_after), 5001);
      assert.deepEqual(counts(await write(s, BATCH)), [3, 0, 3, 1, 5000, 5000]);
    });

    if (mode === 'multi-tenant') {
      test("rows of tenant B are not listed, counted, digested or deleted through tenant A; B's admin is refused on A", async () => {
        const other = s.otherKey as string;
        const otherAdmin = s.otherAdmin as string;
        await rows(s.db, ATTR_UPSERT, [otherAdmin, other, 'zv_key', 'code']);
        await rows(s.db, SET_UPSERT, [otherAdmin, other, JSON.stringify(RULES)]);
        const aBefore = await read(s);
        await write(s, [{ alias: 'zorvex alpha', doc_key: 'Zorvex OTHER' }], false, otherAdmin, other);
        const aAfter = await read(s);
        assert.equal(aAfter?.aliases_digest, aBefore?.aliases_digest);
        assert.equal(aAfter?.alias_count, aBefore?.alias_count);
        const dry = await write(s, [{ alias: 'zorvex alpha', doc_key: 'Zorvex ALPHA' }], true);
        assert.equal(Number(dry.ambiguous), 0);
        const listed = await rows(s.db, ALIAS_LIST, [s.admin, s.key, 'zorvex alpha', 'Zorvex ALPHA', 1000]);
        assert.ok(listed.every((row) => row.doc_key !== 'Zorvex OTHER'));
        const deleted = await failure(s.db, ALIAS_DELETE, [s.admin, s.key, 'zorvex alpha', 'Zorvex OTHER']);
        assert.equal(deleted?.code, 'P0002');
        assert.equal(await count(s.db, other), 1);
        const foreign = await failure(s.db, ALIAS_UPSERT, [otherAdmin, s.key, JSON.stringify(BATCH), false]);
        assert.equal(foreign?.code, '42501');
        assert.deepEqual(await rows(s.db, ALIAS_LIST, [otherAdmin, s.key, null, null, 10]), []);
      });
    } else {
      test('a key of the other deployment mode raises 22023 on the alias functions', async () => {
        for (const key of [`o:${ORG_A}`, `u:${A_ADMIN}`]) {
          assert.equal((await failure(s.db, ALIAS_UPSERT, [s.admin, key, JSON.stringify(BATCH), true]))?.code, '22023', key);
          assert.equal((await failure(s.db, ALIAS_LIST, [s.admin, key, null, null, 10]))?.code, '22023', key);
          assert.equal((await failure(s.db, ALIAS_DELETE, [s.admin, key, 'zorvex alpha', null]))?.code, '22023', key);
          assert.equal((await failure(s.db, RULES_FOR, [key, true]))?.code, '22023', key);
        }
      });
    }
  });
}
