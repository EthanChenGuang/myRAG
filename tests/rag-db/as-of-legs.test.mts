import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { createFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { TWO_TENANT_IDS, createTwoTenantDatabase } from '../../eval/harness/two-tenant.mts';

/**
 * Plan 09-22 (CAP-05, CAP-10, rule G9-B-2): rag_as_of_valid_chunks (migration 1041) in both deployment modes. All text is synthetic
 * and neutral; the dates are fixture values.
 */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CORPUS = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const MIGRATION = path.join(REPO_ROOT, 'supabase/migrations/1041_as_of_valid_chunks.sql');
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const CHECK_SQL = 'SELECT chunk_id::text AS id FROM rag_as_of_valid_chunks($1, $2::uuid[], $3::date) ORDER BY 1';
const ACCESS_SQL = 'SELECT chunk_id::text AS id FROM rag_as_of_valid_chunks($1, $2::uuid[], $3::date, $4::text[], $5) ORDER BY 1';
const GROUP_X = `g:${'5'.repeat(8)}-5555-4555-8555-${'5'.repeat(12)}`;

interface Tenant {
  key: string;
  userId: string | null;
}

interface VersionSpec {
  text: string;
  current: boolean;
  status?: string;
  provisional?: boolean;
  contentHash?: string;
  createdAt: string;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  accessGroups?: string[];
}

interface Lineage {
  docIds: string[];
  chunkIds: string[];
}

function vec(text: string): string {
  return `[${embedText(text).join(',')}]`;
}

function codeOf(error: unknown): string | undefined {
  return (error as { code?: string } | null)?.code;
}

async function errorOf(db: PGlite, sql: string, params: unknown[] = []): Promise<{ code?: string; message: string } | null> {
  try {
    await db.query(sql, params);
    return null;
  } catch (error) {
    return { code: codeOf(error), message: error instanceof Error ? error.message : String(error) };
  }
}

/** One lineage, oldest version first; every version but the last points at its successor through superseded_by. */
async function seedLineage(db: PGlite, tenant: Tenant, versions: VersionSpec[]): Promise<Lineage> {
  const lineage = crypto.randomUUID();
  const docIds = versions.map(() => crypto.randomUUID());
  const chunkIds = versions.map(() => crypto.randomUUID());
  for (let i = versions.length - 1; i >= 0; i -= 1) {
    const v = versions[i] as VersionSpec;
    const status = v.status ?? 'ready';
    const groups = v.accessGroups ?? ['all'];
    const columns: [string, unknown, string?][] = [
      ['id', docIds[i]],
      ['filename', `asof-${lineage.slice(0, 8)}-v${i + 1}.md`],
      ['content', v.text],
      ['lineage_id', lineage],
      ['version', i + 1],
      ['is_current', v.current],
      ['status', status],
      ['superseded_by', v.current ? null : docIds[i + 1]],
      ['provisional', v.provisional ?? false],
      ['content_hash', v.contentHash ?? crypto.randomUUID()],
      ['created_at', v.createdAt, 'timestamptz'],
      ['effective_from', v.effectiveFrom ?? null, 'date'],
      ['effective_to', v.effectiveTo ?? null, 'date'],
      ['access_groups', groups, 'text[]'],
      ...(tenant.userId ? [['user_id', tenant.userId] as [string, unknown]] : []),
    ];
    await db.query(
      `INSERT INTO documents (${columns.map(([name]) => name).join(', ')})
       VALUES (${columns.map(([, , cast], index) => (cast ? `$${index + 1}::${cast}` : `$${index + 1}`)).join(', ')})`,
      columns.map(([, value]) => value),
    );
    await db.query(
      `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, chunk_index, provisional)
       VALUES ($1, $2, $3, $4::vector, $3, $5, $6, $7, 0, $8)`,
      [chunkIds[i], docIds[i], v.text, v.current ? vec(v.text) : null, tenant.key, v.current, status, v.provisional ?? false],
    );
    await db.query('UPDATE document_chunks SET access_groups = $2::text[] WHERE id = $1', [chunkIds[i], groups]);
  }
  return { docIds, chunkIds };
}

/** The three dated versions of the registered fixture: v1 2024-01-01..2024-12-31, v2 2025-01-01..2025-06-30, v3 from 2025-07-01. */
function threeVersions(marker: string, groups?: string[]): VersionSpec[] {
  return [
    { text: `${marker} alpha period note`, current: false, createdAt: '2023-12-01T00:00:00Z', effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', accessGroups: groups },
    { text: `${marker} beta period note`, current: false, createdAt: '2024-12-01T00:00:00Z', effectiveFrom: '2025-01-01', effectiveTo: '2025-06-30', accessGroups: groups },
    { text: `${marker} gamma period note`, current: true, createdAt: '2025-06-01T00:00:00Z', effectiveFrom: '2025-07-01', accessGroups: groups },
  ];
}

/** Asked date → index of the version valid on it, in the three-version fixture. */
const ASKED: Array<[string, number]> = [
  ['2024-06-15', 0],
  ['2024-12-31', 0],
  ['2025-01-01', 1],
  ['2025-03-15', 1],
  ['2025-06-30', 1],
  ['2025-07-01', 2],
  ['2025-09-01', 2],
];

async function openMode(mode: DeploymentMode): Promise<{ db: PGlite; a: Tenant; b: Tenant | null; wrongModeKey: string }> {
  if (mode === 'multi-tenant') {
    const { db } = await createTwoTenantDatabase();
    return {
      db,
      a: { key: `u:${TWO_TENANT_IDS.userA}`, userId: TWO_TENANT_IDS.userA },
      b: { key: `u:${TWO_TENANT_IDS.userB}`, userId: TWO_TENANT_IDS.userB },
      wrongModeKey: 's:default',
    };
  }
  const { db } = await createFixtureDatabase({ deploymentMode: mode, corpusDir: CORPUS });
  return { db, a: { key: 's:default', userId: null }, b: null, wrongModeKey: `u:${TWO_TENANT_IDS.userA}` };
}

for (const mode of MODES) {
  describe(`rag_as_of_valid_chunks SQL (${mode})`, () => {
    let db: PGlite;
    let a: Tenant;
    let b: Tenant | null;
    let wrongModeKey: string;
    let main: Lineage;
    let foreign: Lineage | null = null;

    const check = async (key: string, ids: string[], asOf: string): Promise<string[]> =>
      (await db.query<{ id: string }>(CHECK_SQL, [key, ids, asOf])).rows.map((row) => row.id);

    before(async () => {
      ({ db, a, b, wrongModeKey } = await openMode(mode));
      main = await seedLineage(db, a, threeVersions('asofquill'));
      if (b) {
        const exists = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM auth.users WHERE id = $1', [b.userId]);
        assert.equal(exists.rows[0]?.n, 1, 'the second tenant exists');
        foreign = await seedLineage(db, b, threeVersions('asofquill'));
      }
    });

    after(async () => {
      await db?.close();
    });

    test('for each asked date exactly the chunk of the version valid on it is kept (inside, first and last days)', async () => {
      for (const [asOf, index] of ASKED) {
        assert.deepEqual(await check(a.key, main.chunkIds, asOf), [main.chunkIds[index]], asOf);
      }
    });

    test('a version without effective_from starts on its creation date', async () => {
      const undated = await seedLineage(db, a, [{ text: 'asofquill undated note', current: true, createdAt: '2025-03-01T12:00:00Z' }]);
      assert.deepEqual(await check(a.key, undated.chunkIds, '2025-02-28'), []);
      assert.deepEqual(await check(a.key, undated.chunkIds, '2025-03-01'), undated.chunkIds);
    });

    test('provisional, quarantined, pending_review, failed, deleted and unchanged superseded versions are never kept', async () => {
      const dated = (extra: Partial<VersionSpec>): VersionSpec[] => [
        { text: 'asofquill old note', current: false, createdAt: '2023-12-01T00:00:00Z', effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', ...extra },
        { text: 'asofquill new note', current: true, createdAt: '2024-12-01T00:00:00Z', effectiveFrom: '2025-01-01' },
      ];
      const cases: Array<[string, Partial<VersionSpec>]> = [
        ['provisional', { provisional: true }],
        ['quarantined', { status: 'quarantined' }],
        ['pending_review', { status: 'pending_review' }],
        ['failed', { status: 'failed' }],
        ['deleted', { status: 'deleted' }],
      ];
      for (const [name, extra] of cases) {
        const lineage = await seedLineage(db, a, dated(extra));
        assert.deepEqual(await check(a.key, lineage.chunkIds, '2024-06-15'), [], name);
      }
      const same = await seedLineage(db, a, [
        { ...dated({})[0]!, contentHash: 'asof-same-hash' },
        { ...dated({})[1]!, contentHash: 'asof-same-hash' },
      ]);
      assert.deepEqual(await check(a.key, same.chunkIds, '2024-06-15'), [], 'content equal to the successor');
    });

    test('a malformed key and a key of the other deployment mode raise 22023', async () => {
      for (const key of [wrongModeKey, null, '', 'tenant']) {
        assert.equal((await errorOf(db, CHECK_SQL, [key, main.chunkIds, '2025-03-15']))?.code, '22023', String(key));
      }
    });

    test("the second tenant's ids are never kept for the first tenant, nor the first's for the second", { skip: mode === 'single-tenant' }, async () => {
      assert.ok(b && foreign);
      for (const [asOf, index] of ASKED) {
        assert.deepEqual(await check(a.key, [...main.chunkIds, ...foreign.chunkIds], asOf), [main.chunkIds[index]], asOf);
        assert.deepEqual(await check(b.key, main.chunkIds, asOf), [], asOf);
      }
    });

    test('access: enforcement without keys raises access_scope_required; empty keys raise 22023; a restricted copy needs the group or p_access_all', async () => {
      const restricted = await seedLineage(db, a, threeVersions('asofquill', [GROUP_X]));
      const run = async (keys: string[] | null, all: boolean) =>
        (await db.query<{ id: string }>(ACCESS_SQL, [a.key, [...main.chunkIds, ...restricted.chunkIds], '2025-03-15', keys, all])).rows.map((r) => r.id);
      assert.deepEqual(await run(['all'], false), [main.chunkIds[1]]);
      assert.deepEqual(await run(['all', GROUP_X], false), [main.chunkIds[1], restricted.chunkIds[1]].sort());
      assert.deepEqual(await run(['all'], true), [main.chunkIds[1], restricted.chunkIds[1]].sort());
      await db.query('UPDATE public.rag_access_group_settings SET enforced = true WHERE id');
      try {
        const error = await errorOf(db, CHECK_SQL, [a.key, main.chunkIds, '2025-03-15']);
        assert.equal(error?.code, '42501');
        assert.match(String(error?.message), /access_scope_required/);
      } finally {
        await db.query('UPDATE public.rag_access_group_settings SET enforced = false WHERE id');
      }
      for (const keys of [[], [null]]) {
        assert.equal((await errorOf(db, ACCESS_SQL, [a.key, main.chunkIds, '2025-03-15', keys, false]))?.code, '22023', JSON.stringify(keys));
      }
    });

    test('more than 500 ids and a NULL date raise 22023; zero ids return no row', async () => {
      const many = Array.from({ length: 501 }, () => crypto.randomUUID());
      const error = await errorOf(db, CHECK_SQL, [a.key, many, '2025-03-15']);
      assert.equal(error?.code, '22023');
      assert.match(String(error?.message), /rag_as_of_valid_chunks takes at most 500 ids/);
      assert.deepEqual(await check(a.key, many.slice(0, 500), '2025-03-15'), []);
      assert.deepEqual(await check(a.key, [], '2025-03-15'), []);
      assert.equal((await errorOf(db, CHECK_SQL, [a.key, main.chunkIds, null]))?.code, '22023');
    });

    test('anon and authenticated get 42501; service_role succeeds', async () => {
      for (const role of ['anon', 'authenticated']) {
        await db.exec(`SET ROLE ${role}`);
        try {
          assert.equal((await errorOf(db, CHECK_SQL, [a.key, main.chunkIds, '2025-03-15']))?.code, '42501', role);
        } finally {
          await db.exec('RESET ROLE');
        }
      }
      await db.exec('SET ROLE service_role');
      try {
        assert.deepEqual(await check(a.key, main.chunkIds, '2025-03-15'), [main.chunkIds[1]]);
      } finally {
        await db.exec('RESET ROLE');
      }
    });

    test('SECURITY INVOKER, empty search_path, no PUBLIC execute, one overload, the tenant guard first', async () => {
      const rows = (
        await db.query<Record<string, unknown>>(
          `SELECT p.prosecdef AS definer, p.prosrc AS src,
                  COALESCE((SELECT c FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'), '') AS search_path,
                  COALESCE((SELECT bool_or(g.grantee = 0) FROM aclexplode(p.proacl) g WHERE g.privilege_type = 'EXECUTE'), true) AS public_exec
             FROM pg_proc p WHERE p.oid = to_regprocedure('public.rag_as_of_valid_chunks(text,uuid[],date,text[],boolean)')`,
        )
      ).rows;
      assert.equal(rows.length, 1);
      const row = rows[0]!;
      assert.equal(row.definer, false);
      assert.equal(String(row.search_path).replace(/\s/g, ''), 'search_path=""');
      assert.equal(row.public_exec, false);
      const src = String(row.src);
      assert.ok(src.indexOf('rag_assert_tenant_key') >= 0 && src.indexOf('rag_assert_tenant_key') < src.indexOf('RETURN QUERY'));
      const overloads = (await db.query<{ n: number }>("SELECT count(*)::int AS n FROM pg_proc WHERE proname = 'rag_as_of_valid_chunks'")).rows[0]?.n;
      assert.equal(overloads, 1);
    });

    test('executing the migration a second time raises nothing', async () => {
      await db.exec(fs.readFileSync(MIGRATION, 'utf8'));
      assert.deepEqual(await check(a.key, main.chunkIds, '2025-03-15'), [main.chunkIds[1]]);
    });
  });
}
