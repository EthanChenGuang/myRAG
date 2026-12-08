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

// ---------------------------------------------------------------------------------------------------------------------------------
// Block 2 (Task 2, rule G9-B-2): every leg the search stage runs, called with the arguments it sends under an as-of date.

type RetrievalBackend = import('@/lib/rag/backend/types').RetrievalBackend;
type RankedHit = import('@/lib/rag/backend/types').RankedHit;
type ScopeAccessFilter = import('@/lib/rag/tenant/access').ScopeAccessFilter;
type TenantScopeT = import('@/lib/rag/tenant/scope').TenantScope;

const LEGACY_PROFILE_ID = 'openai-3-small-1536';
const WORDS = 'quillet harbor ledger';
const IDENT = 'QZ-40417';
const TABLE_WORD = 'quilletcell';
const DOC_KEY = 'zv-quillet';
const UNIT = ['part=3'];
const TRANSLATION_LANG = 'en';
/** The ten list families of rule G9-B-2; an id outside them fails the test. */
const LIST_FAMILIES = ['dense:', 'lexical:', 'term:0', 'attr:0', 'dense_domain:', 'dense_tr:', 'lexical_tr:', 'exact_id', 'table:0', 'ref:0'] as const;

function familyOf(listId: string): string {
  const family = LIST_FAMILIES.find((prefix) => (prefix.endsWith(':') ? listId.startsWith(prefix) : listId === prefix));
  assert.ok(family, `unknown list id ${listId}`);
  return family;
}

interface DatedVersion {
  docId: string;
  chunkId: string;
  from: string;
  to: string | null;
  successorFrom: string | null;
}

/** The registered period rule (09-GATES.md), written once: [effective_from or creation date, effective_to or the day before the successor starts]. */
function validOn(version: DatedVersion, asOf: string): boolean {
  if (version.from > asOf) return false;
  if (version.to !== null) return version.to >= asOf;
  return version.successorFrom === null || version.successorFrom > asOf;
}

async function service(db: PGlite, sql: string, params: unknown[] = []): Promise<Record<string, unknown>[]> {
  await db.exec('SET ROLE service_role');
  try {
    return (await db.query<Record<string, unknown>>(sql, params)).rows;
  } finally {
    await db.exec('RESET ROLE');
  }
}

for (const mode of MODES) {
  describe(`as-of purity per leg (${mode})`, () => {
    let db: PGlite;
    let a: Tenant;
    let b: Tenant | null;
    let scope: TenantScopeT;
    let backend: RetrievalBackend;
    let rpc: import('@/lib/rag/backend/supabase-rpc').RpcClient;
    const versions: DatedVersion[] = [];
    const wrongIds = new Set<string>();
    let undatedChunk = '';
    let access: ScopeAccessFilter;
    const seen = new Set<string>();
    const undatedTranslationReturns: number[] = [];

    const vecOf = (text: string): number[] => embedText(text);

    async function writeVersionExtras(version: DatedVersion, text: string, tenant: Tenant): Promise<void> {
      await db.query('UPDATE document_chunks SET effective_from = $2::date, effective_to = $3::date, identifiers_norm = $4::text[], doc_type = $5 WHERE id = $1', [
        version.chunkId,
        version.from,
        version.to,
        [IDENT.toLowerCase().replace(/[-_./]/g, '')],
        'general',
      ]);
      const row = (await db.query<{ version: number; is_current: boolean; status: string }>('SELECT version, is_current, status FROM documents WHERE id = $1', [version.docId])).rows[0]!;
      await db.query(
        `INSERT INTO rag_table_rows (tenant_key, document_id, version, is_current, status, table_key, row_index, header, cells, cell_norm, cell_tokens, chunk_ids)
         VALUES ($1, $2, $3, $4, $5, 't0', 0, '{label,value}', $6::jsonb, $7::text[], '[["${TABLE_WORD}"],["seven"]]'::jsonb, $8::uuid[])`,
        [tenant.key, version.docId, row.version, row.is_current, row.status, JSON.stringify({ label: TABLE_WORD, value: 'seven' }), [TABLE_WORD, 'seven'], [version.chunkId]],
      );
      const translationId = crypto.randomUUID();
      await db.query(
        `INSERT INTO chunk_translations (id, chunk_id, tenant_key, language, content, lexical_text, source_content_hash, model) VALUES ($1, $2, $3, $4, $5, $5, 'h', 'm')`,
        [translationId, version.chunkId, tenant.key, TRANSLATION_LANG, text],
      );
      await db.query(
        `INSERT INTO chunk_translation_embeddings (translation_id, profile_id, tenant_key, embedding, embedding_model, dims)
         VALUES ($1, $2, $3, $4::halfvec, 'fixture', 1536)`,
        [translationId, LEGACY_PROFILE_ID, tenant.key, vec(text)],
      );
      await service(db, 'SELECT * FROM public.rag_write_reference_keys($1, $2::uuid, $3, $4::jsonb, true, true, 0)', [
        tenant.key,
        version.docId,
        `stamp-${version.docId.slice(0, 8)}`,
        JSON.stringify([{ chunk_id: version.chunkId, role: 'holds', ordinal: 0, doc_key: DOC_KEY, unit_path: UNIT }]),
      ]);
    }

    async function seedTenant(tenant: Tenant, groups?: string[]): Promise<{ lineage: Lineage; texts: string[] }> {
      const specs = threeVersions(`${WORDS} ${IDENT}`, groups).map((spec, index) => ({
        ...spec,
        text: `${spec.text} asofmark${index} ${TABLE_WORD}`,
        accessGroups: groups,
      }));
      const lineage = await seedLineage(db, tenant, specs);
      // Language: every chunk is in a language other than the translation target, so its translation is usable.
      await db.query("UPDATE document_chunks SET language = 'und' WHERE id = ANY($1::uuid[])", [lineage.chunkIds]);
      return { lineage, texts: specs.map((spec) => spec.text) };
    }

    before(async () => {
      // Fixture placeholders only: env.ts validates them at import; no request leaves the process (every leg runs on PGlite).
      const { fixtureProcessEnv } = await import('../../eval/harness/fake-edge.mts');
      for (const [name, value] of Object.entries(fixtureProcessEnv('http://127.0.0.1:9'))) process.env[name] ??= value;
      ({ db, a, b } = await openMode(mode));
      const { createPgvectorBackend } = await import('@/lib/rag/backend/pgvector');
      const { loadRagConfig } = await import('@/lib/rag/config');
      const { serviceRoleRpc } = await import('../../eval/harness/two-tenant-v2.mts');
      const { mintScope, withAccess } = await import('@/lib/rag/tenant/scope');
      const { mintAccessScope } = await import('@/lib/rag/tenant/access-brand');
      const { scopeAccessFilter } = await import('@/lib/rag/tenant/access');
      // PostgREST sends a numeric array as JSON text, which pgvector parses; the PGlite adapter would send an array literal instead.
      const direct = serviceRoleRpc(db);
      rpc = {
        rpc: (fn, args) =>
          direct.rpc(
            fn,
            Object.fromEntries(
              Object.entries(args ?? {}).map(([key, value]) => [
                key,
                Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'number') ? JSON.stringify(value) : value,
              ]),
            ),
          ),
      };
      // The caller holds only the 'all' key, so a copy restricted to GROUP_X is outside its groups.
      const bare = mode === 'multi-tenant' ? mintScope('personal', a.userId, null) : mintScope('single', null, null);
      scope = withAccess(bare, mintAccessScope('keys', ['all']));
      access = scopeAccessFilter(scope);
      const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_VERSION_SCOPE: 'true' });
      backend = createPgvectorBackend({ adminClient: () => rpc, getConfig: () => config, pgvectorVersion: () => null });

      const main = await seedTenant(a);
      const spec = threeVersions('x');
      main.lineage.docIds.forEach((docId, index) => {
        versions.push({
          docId,
          chunkId: main.lineage.chunkIds[index]!,
          from: spec[index]!.effectiveFrom!,
          to: spec[index]!.effectiveTo ?? null,
          successorFrom: spec[index + 1]?.effectiveFrom ?? null,
        });
      });
      for (const [index, version] of versions.entries()) await writeVersionExtras(version, main.texts[index]!, a);

      // A copy restricted to a group the caller lacks, and (multi-tenant) the second tenant's copy: never a candidate.
      const restricted = await seedTenant(a, [GROUP_X]);
      for (const id of restricted.lineage.chunkIds) wrongIds.add(id);
      if (b) {
        const exists = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM auth.users WHERE id = $1', [b.userId]);
        assert.equal(exists.rows[0]?.n, 1, 'the second tenant exists');
        const foreign = await seedTenant(b);
        for (const id of foreign.lineage.chunkIds) wrongIds.add(id);
      }

      // An undated current document created after the earliest asked date: its translation leg may return it, the check removes it.
      const undatedText = `${WORDS} ${IDENT} asofmarklate ${TABLE_WORD}`;
      const undated = await seedLineage(db, a, [{ text: undatedText, current: true, createdAt: '2025-08-01T00:00:00Z' }]);
      undatedChunk = undated.chunkIds[0]!;
      await db.query("UPDATE document_chunks SET language = 'und' WHERE id = $1", [undatedChunk]);
      const tid = crypto.randomUUID();
      await db.query(
        `INSERT INTO chunk_translations (id, chunk_id, tenant_key, language, content, lexical_text, source_content_hash, model) VALUES ($1, $2, $3, $4, $5, $5, 'h', 'm')`,
        [tid, undatedChunk, a.key, TRANSLATION_LANG, undatedText],
      );
      await db.query(
        `INSERT INTO chunk_translation_embeddings (translation_id, profile_id, tenant_key, embedding, embedding_model, dims)
         VALUES ($1, $2, $3, $4::halfvec, 'fixture', 1536)`,
        [tid, LEGACY_PROFILE_ID, a.key, vec(undatedText)],
      );
      await service(db, 'SELECT public.rag_lexstats_enable($1)', [a.key]);
      await service(db, 'SELECT * FROM public.rag_lexstats_rebuild($1)', [a.key]);
    });

    after(async () => {
      await db?.close();
      console.log(`[As-of legs] ${mode}: list families seen`, [...seen].sort(), 'undated translation returns removed by the check', undatedTranslationReturns);
    });

    /** Every leg, for one asked date and one effective-on setting; returns list id → chunk ids. */
    async function runEveryLeg(asOf: string, effectiveDates: boolean): Promise<Map<string, string[]>> {
      const { queryLexicalTokens } = await import('@/lib/rag/lexical/tokenize');
      const { runBindingLegs } = await import('@/lib/rag/v2/stages/binding-legs');
      const { LEGACY_PROFILE } = await import('@/lib/rag/embeddings/active-profile');
      const { exactIdStage } = await import('@/lib/rag/retrieval/exact-id');
      const { tableLookupStage } = await import('@/lib/rag/retrieval/table-lookup');
      const { lookupReferences } = await import('@/lib/rag/references/lookup');
      const signal = new AbortController().signal;
      const query = `${WORDS} ${TABLE_WORD} ${IDENT}`;
      const versionScope = { from: asOf, to: asOf };
      const filters = { currentOnly: true as const, ...(effectiveDates ? { effectiveOn: asOf } : {}) };
      const base = {
        scope,
        embeddingProfileId: LEGACY_PROFILE_ID,
        lexicalLanguages: null,
        filters,
        access,
        signal,
        versionScope,
      };
      const lists = new Map<string, string[]>();
      const put = (id: string, hits: readonly { chunkId: string }[]) => lists.set(id, hits.map((h) => h.chunkId));
      const dense = await backend.search({ ...base, denseVector: vecOf(query), lexicalTokens: [], denseLimit: 50, lexicalLimit: 0 });
      put('dense:0', dense.dense);
      const tokens = queryLexicalTokens(query);
      const lexical = await backend.search({ ...base, denseVector: null, lexicalTokens: tokens, denseLimit: 0, lexicalLimit: 50 });
      put('lexical:0', lexical.lexical);
      const bm25 = await backend.search({
        ...base,
        denseVector: null,
        lexicalTokens: tokens,
        denseLimit: 0,
        lexicalLimit: 50,
        lexicalScoring: { mode: 'bm25', k1: 1.2, b: 0.75 },
      } as never);
      assert.equal(bm25.meta?.lexicalScoring, 'bm25', 'the BM25 leg served');
      put('lexical:1', bm25.lexical);
      const binding = await runBindingLegs({
        backend,
        scope,
        filters,
        params: { candidate_pool_size: 50 } as never,
        // One bound doc type served by a profile with stored vectors (the legacy one): the dense-only binding call of the stage.
        plan: { legs: [{ docType: 'general', profileId: LEGACY_PROFILE_ID, profile: LEGACY_PROFILE, source: 'binding' }], controlLeg: null, failures: [] },
        embeds: [Promise.resolve({ vector: vecOf(query) })],
        globalEmbedding: { vector: vecOf(query), profile: null },
        signal,
        timeoutMs: 10_000,
        access,
        versionScope,
      });
      assert.equal(binding.failures.length, 0, 'the binding leg ran');
      for (const list of binding.lists) put(list.id, list.hits);
      assert.ok(backend.searchTranslations, 'pgvector serves translations');
      const translated = await backend.searchTranslations({
        scope,
        embeddingProfileId: LEGACY_PROFILE_ID,
        language: TRANSLATION_LANG,
        denseVector: vecOf(query),
        lexicalTokens: tokens,
        filters: { ...filters, effectiveOn: asOf },
        denseLimit: 50,
        lexicalLimit: 50,
        signal,
      });
      put(`dense_tr:${TRANSLATION_LANG}`, translated.filter((t) => t.leg === 'dense').map((t) => t.hit));
      put(`lexical_tr:${TRANSLATION_LANG}`, translated.filter((t) => t.leg === 'lexical').map((t) => t.hit));
      const exact = await exactIdStage(query, scope, { client: rpc, signal, access, limit: 50, versionScope });
      lists.set('exact_id', exact.rows.map((row) => row.chunk_id));
      const table = await tableLookupStage(query, scope, { min_cells: 1, limit: 20 }, { client: rpc, signal, versionScope, access });
      lists.set('table:0', table.rows.flatMap((row) => row.chunk_ids));
      const refs = await lookupReferences({
        client: rpc,
        scope,
        access,
        signal,
        refs: [{ names: [DOC_KEY], unit_path: UNIT }],
        limit: 10,
        versionScope,
        ...(effectiveDates ? { effectiveOn: asOf } : {}),
      });
      lists.set('ref:0', refs.map((row) => row.chunk_id));
      return lists;
    }

    /** The dated version of any chunk, read from its document row and its successor's (the period rule's inputs). */
    async function versionsOf(ids: string[]): Promise<Map<string, DatedVersion>> {
      const rows = await db.query<{ chunk: string; doc: string; from: string; to: string | null; next: string | null }>(
        `SELECT c.id::text AS chunk, d.id::text AS doc,
                COALESCE(d.effective_from, (d.created_at AT TIME ZONE 'UTC')::date)::text AS "from",
                d.effective_to::text AS "to",
                (SELECT COALESCE(s.effective_from, (s.created_at AT TIME ZONE 'UTC')::date)::text FROM documents s WHERE s.id = d.superseded_by) AS next
           FROM document_chunks c JOIN documents d ON d.id = c.document_id WHERE c.id = ANY($1::uuid[])`,
        [ids],
      );
      return new Map(rows.rows.map((row) => [row.chunk, { docId: row.doc, chunkId: row.chunk, from: row.from, to: row.to, successorFrom: row.next }]));
    }

    for (const effectiveDates of [false, true]) {
      test(`RAG_EFFECTIVE_DATES ${effectiveDates ? 'on' : 'off'}: no leg returns a chunk of a version not valid on the asked date; the check removes the rest`, async () => {
        const byChunk = new Map(versions.map((v) => [v.chunkId, v]));
        for (const [asOf, index] of ASKED) {
          const lists = await runEveryLeg(asOf, effectiveDates);
          const dated = await versionsOf([...new Set([...lists.values()].flat())]);
          const union = new Set<string>();
          for (const [listId, ids] of lists) {
            const family = familyOf(listId);
            for (const id of ids) {
              union.add(id);
              assert.ok(!wrongIds.has(id), `${listId} on ${asOf}: another tenant's or group's chunk`);
              const version = dated.get(id);
              assert.ok(version, `${listId}: chunk ${id} has no document`);
              // The translation legs see chunk dates only (part B, pitfall 3): an undated later document may appear there; the check removes it.
              const translationOnly = family === 'dense_tr:' || family === 'lexical_tr:';
              if (!(translationOnly && id === undatedChunk)) {
                assert.ok(validOn(version, asOf), `${listId} on ${asOf}: a chunk of a version not valid on that date`);
              }
              if (byChunk.has(id)) seen.add(family);
            }
            // D-58: superseded versions keep no vector, so the dense legs find a valid version only when it is the current one.
            const denseOnly = family === 'dense:' && listId === 'dense:0';
            if (family !== 'dense_tr:' && family !== 'lexical_tr:' && ((!denseOnly && family !== 'dense_domain:') || index === 2)) {
              assert.ok(ids.includes(versions[index]!.chunkId), `${listId} on ${asOf}: the valid version was not found`);
            }
          }
          const kept = (await service(db, ACCESS_SQL, [a.key, [...union], asOf, ['all'], false])).map((row) => String(row.id));
          for (const id of kept) {
            assert.ok(validOn(dated.get(id)!, asOf), `the check kept ${id} on ${asOf}`);
            assert.ok(!wrongIds.has(id));
          }
          assert.ok(kept.includes(versions[index]!.chunkId), `the check dropped the valid version on ${asOf}`);
          if (union.has(undatedChunk) && asOf < '2025-08-01') undatedTranslationReturns.push(kept.includes(undatedChunk) ? 0 : 1);
        }
      });
    }

    test('every SQL list family appeared (attr:0 and term:0 run as variant searches over the same SQL: see the runRetrieval note)', () => {
      for (const family of ['dense:', 'lexical:', 'dense_domain:', 'dense_tr:', 'lexical_tr:', 'exact_id', 'table:0', 'ref:0']) {
        assert.ok(seen.has(family), `list family ${family} never returned the valid version`);
      }
    });
  });
}
