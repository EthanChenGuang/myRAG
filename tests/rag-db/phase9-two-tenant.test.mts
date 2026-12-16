import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import type { TenantScope } from '@/lib/rag/tenant/scope';

/**
 * CAP-10 (rules G9-X-2, G9-X-4; D-26; plan 09-30): nothing Phase 9 added crosses a tenant, in both deployment modes. The parent process
 * covers the SQL surface of the phase's migrations (found by slug, never by number): catalog and grants, key-mode refusal, tenant data,
 * the key store and the in-process rebuild of plan 09-14, versions and validity, the lineage purge. One child process per mode (the app
 * reads the deployment mode once at import) runs the eval route with RAG_REFERENCE_KEYS on and prints one JSON report of ids and counts.
 * A group about a second tenant runs in multi-tenant mode, asserts first that the second tenant exists, and has the key-mode refusal as
 * its single-tenant counterpart. Every group carries a negative control that shows it can fail. Test data is invented and neutral.
 */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SELF = fileURLToPath(import.meta.url);
const CHILD = process.env.PHASE9_MATRIX_CHILD as DeploymentMode | undefined;
/** The child process registers no test; it only prints its report. */
const suite = CHILD ? describe.skip : describe;
const MODES: DeploymentMode[] = ['multi-tenant', 'single-tenant'];

/** The phase's migrations, by slug: roles 1 to 5 plus the import origin of the validity setter. */
const PHASE9_SLUGS = ['reference_tenant_data', 'reference_key_store', 'effective_dates_import_origin', 'reference_read_functions', 'as_of_valid_chunks'];
const PHASE9_TABLES = ['rag_reference_rule_sets', 'rag_reference_aliases', 'rag_reference_keys', 'rag_reference_key_state'];
/** The names fixed at planning time (09-PLAN-INDEX.md); the catalog group asserts each is among the parsed names. */
const FIXED_NAMES = [
  'rag_reference_lookup',
  'rag_reference_cited',
  'rag_write_reference_keys',
  'rag_reference_key_state_for',
  'rag_reference_rules_for',
  'rag_reference_tenant_data_delete',
  'rag_as_of_valid_chunks',
];
const SETTER = 'rag_set_document_effective_dates';

const ORG_A = '00000000-0000-4000-8000-000000093001';
const ORG_B = '00000000-0000-4000-8000-000000093002';
const ADMIN_A = '00000000-0000-4000-8000-000000093011';
const ADMIN_B = '00000000-0000-4000-8000-000000093012';
const ADMIN_SINGLE = '00000000-0000-4000-8000-000000093013';
const USER_B = '00000000-0000-4000-8000-000000093021';
const SOURCE = 'config_upload';
const LEGACY_EMBED_PROFILE = 'openai-3-small-1536';
const ATTRIBUTE = 'quorvel_code';
const DOC_KEY_RAW = 'Quorvel Handbook';
const DOC_KEY = 'quorvel handbook';
const OTHER_KEY_RAW = 'Quorvel Ledger';
const ALIAS_B = 'qb quorvel';
const ALIAS_A = 'qa quorvel';
const UNIT = ['block=2', 'item=2.1'];

const RULES = {
  key_template: '{doc}/{block}/{item}',
  document_key_attribute: ATTRIBUTE,
  unit_patterns: [
    { name: 'Block heading', pattern: '^Block (?<block>[0-9][0-9.]*)', flags: 'u' },
    { name: 'Item heading', pattern: '^Item (?<item>[0-9][0-9.]*)', flags: 'u' },
  ],
  reference_patterns: [{ name: 'Item of block', pattern: 'item (?<item>[0-9][0-9.]*) of block (?<block>[0-9][0-9.]*)', flags: 'iu' }],
};

type Row = Record<string, unknown>;

interface Tenant {
  key: string;
  actor: string;
  userId: string | null;
  orgId: string | null;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function codeOf(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : null;
}

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  try {
    return (await db.query<Row>(sql, params)).rows;
  } catch (error) {
    return assert.fail(`${sql.slice(0, 80).replace(/\s+/g, ' ')} failed: ${messageOf(error)}`);
  }
}

async function failure(db: PGlite, sql: string, params: unknown[] = []): Promise<{ message: string; code: string | null } | null> {
  try {
    await db.query(sql, params);
    return null;
  } catch (error) {
    return { message: messageOf(error), code: codeOf(error) };
  }
}

async function asRole<T>(db: PGlite, role: 'anon' | 'authenticated' | 'service_role', run: () => Promise<T>): Promise<T> {
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [FIXTURE_USER_ID]);
  await db.exec(`SET ROLE ${role}`);
  try {
    return await run();
  } finally {
    await db.exec('RESET ROLE');
  }
}

/** The phase's migration files, found by slug. */
function phase9Migrations(): string[] {
  const dir = path.join(REPO_ROOT, 'supabase/migrations');
  const files = fs.readdirSync(dir).filter((file) => PHASE9_SLUGS.some((slug) => file.replace(/\.(single|multi)-tenant/, '').endsWith(`_${slug}.sql`)));
  for (const slug of PHASE9_SLUGS) assert.ok(files.some((file) => file.includes(`_${slug}`)), `a migration with the slug ${slug} exists`);
  return files.map((file) => path.join(dir, file));
}

/** Every new function of the phase: rag_reference_*, rag_write_reference_keys and rag_as_of_valid_chunks, parsed from the files. */
function phase9FunctionNames(): string[] {
  const names = new Set<string>();
  for (const file of phase9Migrations()) {
    const sql = fs.readFileSync(file, 'utf8');
    for (const match of sql.matchAll(/CREATE (?:OR REPLACE )?FUNCTION public\.([a-z0-9_]+)\s*\(/g)) {
      if (/^rag_(reference_|write_reference_keys$|as_of_valid_chunks$)/.test(match[1]!)) names.add(match[1]!);
    }
  }
  return [...names].sort();
}

interface FunctionInfo {
  name: string;
  signature: string;
  args: { name: string; type: string }[];
}

async function functionsOf(db: PGlite, names: string[]): Promise<FunctionInfo[]> {
  const found = await rows(
    db,
    `SELECT p.proname AS name, p.oid::regprocedure::text AS signature,
       COALESCE(p.proargnames, '{}'::text[]) AS arg_names, p.proargtypes::regtype[]::text[] AS arg_types, p.pronargs AS nargs
     FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = ANY ($1::text[]) ORDER BY 2`,
    [names],
  );
  return found.map((row) => {
    const argNames = (row.arg_names as string[]).slice(0, Number(row.nargs));
    const argTypes = row.arg_types as string[];
    return { name: String(row.name), signature: String(row.signature), args: argNames.map((name, index) => ({ name, type: argTypes[index]! })) };
  });
}

/** A call naming only the tenant key; the setter also gets a document id and the import origin so its tenant check is reached. */
function tenantCall(fn: FunctionInfo): string {
  const parts = fn.args.map((arg) => {
    if (arg.name === 'p_tenant_key') return 'p_tenant_key => $1';
    if (fn.name === SETTER && arg.name === 'p_document_id') return `p_document_id => '${crypto.randomUUID()}'::uuid`;
    if (fn.name === SETTER && arg.name === 'p_origin') return "p_origin => 'import'";
    return `${arg.name} => NULL::${arg.type}`;
  });
  return `SELECT * FROM public.${fn.name}(${parts.join(', ')})`;
}

const foreignModeKeys = (mode: DeploymentMode): string[] => (mode === 'multi-tenant' ? ['s:default'] : [`u:${ADMIN_A}`, `o:${ORG_A}`]);
const MALFORMED_KEY = 'x:not-a-tenant';

let sequence = 0;
const nextName = (label: string): string => `${label}-${++sequence}`;

const asParam = (value: unknown): unknown =>
  value !== null && typeof value === 'object' && !(Array.isArray(value) && value.every((item) => typeof item !== 'object' || item === null))
    ? JSON.stringify(value)
    : value;

/** Service-role RPC over PGlite, as tests/rag-db/reference-rebuild.test.mts builds it. */
function pgliteRpc(db: PGlite): RpcClient {
  return {
    rpc(fn, args) {
      const keys = Object.keys(args);
      const sql = `SELECT * FROM ${fn}(${keys.map((key, index) => `${key} => $${index + 1}`).join(', ')})`;
      const run = db
        .query<Row>(sql, keys.map((key) => asParam(args[key])))
        .then((result): RpcResponse => ({ data: result.rows, error: null }))
        .catch((error: unknown): RpcResponse => ({ data: null, error: { code: codeOf(error) ?? 'P0001', message: messageOf(error) } }));
      const request: RpcRequest = { abortSignal: () => request, then: (onFulfilled, onRejected) => run.then(onFulfilled, onRejected) };
      return request;
    },
  };
}

const passage = (seed: string) => `The ${seed} passage holds ordinary neutral sentences about a plain process.`;

interface Seeded {
  doc: string;
  chunks: string[];
  lineage: string;
}

async function publishedDocument(db: PGlite, tenant: Tenant, sourceKey: string, documentKey: string): Promise<Seeded> {
  const begun = (
    await rows(
      db,
      `SELECT outcome, document_id FROM rag_begin_document_version($1, $2::uuid, $3::uuid, $4, $5, $6, $7, 'general', 'fallback', 'general-1', 1)`,
      [tenant.key, tenant.userId, tenant.orgId, SOURCE, sourceKey, `${sourceKey}.md`, crypto.createHash('sha256').update(nextName('sha')).digest('hex')],
    )
  )[0];
  assert.equal(begun?.outcome, 'created');
  const id = String(begun?.document_id);
  const chunks = [
    { section_path: ['Quorvel Book', 'Block 1'], content: passage(nextName('first')) },
    { section_path: ['Quorvel Book', 'Block 2'], content: `${passage(nextName('second'))} See item 2.1 of block 2 for the steps.` },
    { section_path: ['Quorvel Book', 'Block 2', 'Item 2.1'], content: passage(nextName('item')) },
  ].map((chunk, index) => ({ chunk_index: index, content: chunk.content, lexical_text: chunk.content, section_path: chunk.section_path, metadata: {} }));
  const vector = (seed: number) => Array.from({ length: 1536 }, (_, index) => (index === seed % 1536 ? 1 : 0));
  await rows(
    db,
    'SELECT * FROM rag_write_chunks(p_document_id => $1, p_tenant_key => $2, p_chunks => $3::jsonb, p_embeddings => $4::jsonb, p_final => true, p_total => 3)',
    [id, tenant.key, JSON.stringify(chunks), JSON.stringify({ [LEGACY_EMBED_PROFILE]: [vector(1), vector(2), vector(3)] })],
  );
  await rows(db, 'SELECT * FROM rag_set_document_attributes($1, $2::uuid, $3::jsonb)', [tenant.key, id, JSON.stringify({ [ATTRIBUTE]: documentKey })]);
  await rows(db, 'SELECT * FROM rag_publish_document_version(p_document_id => $1, p_tenant_key => $2)', [id, tenant.key]);
  const chunkIds = (await rows(db, 'SELECT id::text AS id FROM document_chunks WHERE document_id = $1 ORDER BY chunk_index', [id])).map((row) => String(row.id));
  const lineage = String((await rows(db, 'SELECT lineage_id::text AS lineage FROM documents WHERE id = $1', [id]))[0]?.lineage);
  return { doc: id, chunks: chunkIds, lineage };
}

async function database(mode: DeploymentMode): Promise<{ db: PGlite; a: Tenant; b: Tenant | null }> {
  const db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
  if (mode === 'single-tenant') {
    await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [ADMIN_SINGLE, 'phase9-admin@example.invalid']);
    await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [ADMIN_SINGLE]);
    return { db, a: { key: 's:default', actor: ADMIN_SINGLE, userId: null, orgId: null }, b: null };
  }
  await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4) ON CONFLICT DO NOTHING', [
    ADMIN_A,
    'phase9-a@example.invalid',
    ADMIN_B,
    'phase9-b@example.invalid',
  ]);
  await db.query(
    'INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, $2, $3, $4, false), ($5, $6, $7, $8, false) ON CONFLICT DO NOTHING',
    [ORG_A, 'Tenant A', 'tenant-a-0930', ADMIN_A, ORG_B, 'Tenant B', 'tenant-b-0930', ADMIN_B],
  );
  await db.query("INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'owner'), ($3, $4, 'owner') ON CONFLICT DO NOTHING", [
    ORG_A,
    ADMIN_A,
    ORG_B,
    ADMIN_B,
  ]);
  return {
    db,
    a: { key: `o:${ORG_A}`, actor: ADMIN_A, userId: ADMIN_A, orgId: ORG_A },
    b: { key: `o:${ORG_B}`, actor: ADMIN_B, userId: ADMIN_B, orgId: ORG_B },
  };
}

/** md5 of every row of a tenant in the four new tables and of its documents' validity columns, in a fixed order. */
async function tenantDigest(db: PGlite, tenantKey: string): Promise<string[]> {
  const out: string[] = [];
  const orders: Record<string, string> = {
    rag_reference_rule_sets: 'tenant_key',
    rag_reference_aliases: 'alias_norm, doc_key',
    rag_reference_keys: 'chunk_id, role, ordinal',
    rag_reference_key_state: 'document_id',
  };
  for (const table of PHASE9_TABLES) {
    const found = await rows(db, `SELECT md5(row_to_json(t)::text) AS h FROM public.${table} t WHERE tenant_key = $1 ORDER BY ${orders[table]}`, [tenantKey]);
    out.push(...found.map((row) => `${table}:${String(row.h)}`));
  }
  const dates = await rows(
    db,
    `SELECT md5(concat_ws('|', id, effective_from, effective_to, effective_dates_origin, status, is_current)) AS h FROM public.documents WHERE tenant_key = $1 ORDER BY id`,
    [tenantKey],
  );
  out.push(...dates.map((row) => `documents:${String(row.h)}`));
  return out;
}

const LOOKUP = `SELECT chunk_id::text AS chunk_id, doc_key FROM public.rag_reference_lookup(p_tenant_key => $1, p_refs => $2::jsonb, p_limit => 10)`;
const CITED = `SELECT chunk_id::text AS chunk_id, citing_chunk_id::text AS citing FROM public.rag_reference_cited(p_tenant_key => $1, p_chunk_ids => $2::uuid[], p_limit => 10)`;
const STATE_FOR = 'SELECT document_id::text AS document_id FROM public.rag_reference_key_state_for(p_tenant_key => $1, p_after => NULL, p_limit => 1000)';
const WRITE = 'SELECT * FROM public.rag_write_reference_keys($1, $2::uuid, $3, $4::jsonb, true, true, 0)';
const AS_OF = 'SELECT chunk_id::text AS chunk_id FROM public.rag_as_of_valid_chunks(p_tenant_key => $1, p_chunk_ids => $2::uuid[], p_as_of => $3::date)';
const SET_DATES = 'SELECT * FROM public.rag_set_document_effective_dates($1::uuid, $2, $3::date, $4::date, $5, NULL::real, NULL::uuid)';
const RULE_UPSERT = 'SELECT * FROM rag_reference_rule_set_upsert(p_actor => $1, p_tenant_key => $2, p_rules => $3::jsonb)';
const ALIAS_UPSERT = 'SELECT * FROM rag_reference_alias_upsert(p_actor => $1, p_tenant_key => $2, p_rows => $3::jsonb, p_dry_run => false)';

const ref = (names: string[], unitPath: string[] = UNIT) => JSON.stringify([{ names, unit_path: unitPath }]);
const ids = (found: Row[]): string[] => found.map((row) => String(row.chunk_id)).sort();

if (!CHILD) {
  // The rebuild of plan 09-14 runs in this process; its modules read placeholder env at import (no request leaves the process).
  process.env.OPENAI_API_KEY ||= 'placeholder-openai-key';
  process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'placeholder-service-role-key';
  process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://127.0.0.1:9';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'placeholder-anon-key';
}

for (const mode of MODES) {
  const multi = mode === 'multi-tenant';
  /** A group about a second tenant is registered in multi-tenant mode only, so it can never show as a skip there. */
  const multiOnly = (name: string, fn: () => Promise<void>): void => {
    if (multi) test(name, fn);
  };
  const singleOnly = (name: string, fn: () => Promise<void>): void => {
    if (!multi) test(name, fn);
  };

  suite(`Phase 9 two tenants (${mode}, G9-X-2, G9-X-4)`, () => {
    let db: PGlite;
    let a: Tenant;
    let b: Tenant | null;
    let functions: FunctionInfo[];
    const names = phase9FunctionNames();
    const seeded: { a1?: Seeded; a2?: Seeded; b1?: Seeded } = {};
    let modules: {
      rebuild: typeof import('@/lib/rag/references/rebuild');
      mintScope: typeof import('@/lib/rag/tenant/scope').mintScope;
      ragDeps: typeof import('@/lib/rag/deps');
      ingestDeps: typeof import('@/lib/rag/ingest/deps');
      load: typeof import('@/lib/rag/references/load');
      worker: typeof import('@/lib/rag/identifiers/probe-worker');
    };

    const scopeOf = (tenant: Tenant): TenantScope =>
      tenant.orgId ? modules.mintScope('org', null, tenant.orgId) : modules.mintScope('single', null, null);

    async function rebuildTenant(tenant: Tenant): Promise<number> {
      modules.load.resetReferenceRulesCacheForTests();
      const client = pgliteRpc(db);
      const scope = scopeOf(tenant);
      const plan = await modules.rebuild.planReferenceRebuild({ db: client, scope });
      const lines: string[] = [];
      const code = await modules.rebuild.runReferenceRebuild({
        db: client,
        scope,
        plan,
        io: { out: (line) => lines.push(line), err: (line) => lines.push(line) },
        tenantHash: 'phase9-two-tenant',
      });
      assert.equal(code, 0, lines.join('\n'));
      return plan.documents;
    }

    const service = <T,>(run: () => Promise<T>) => asRole(db, 'service_role', run);

    before(async () => {
      ({ db, a, b } = await database(mode));
      functions = await functionsOf(db, [...names, SETTER]);
      modules = {
        rebuild: await import('@/lib/rag/references/rebuild'),
        mintScope: (await import('@/lib/rag/tenant/scope')).mintScope,
        ragDeps: await import('@/lib/rag/deps'),
        ingestDeps: await import('@/lib/rag/ingest/deps'),
        load: await import('@/lib/rag/references/load'),
        worker: await import('@/lib/rag/identifiers/probe-worker'),
      };
      modules.ragDeps.setRagDepsForTests({ ragEnv: () => ({ RAG_PIPELINE: 'v2', RAG_REFERENCE_KEYS: 'true' }) });
      modules.ingestDeps.setIngestDepsForTests({
        db: () => null,
        embedDocuments: async () => {
          throw new Error('embedder called');
        },
        embedQuery: async () => {
          throw new Error('embedder called');
        },
      } as never);
      const { Worker } = await import('node:worker_threads');
      modules.worker.setPatternWorkerFactoryForTests((source, options) => new Worker(source, options));

      for (const tenant of [a, ...(b ? [b] : [])]) {
        await rows(
          db,
          `SELECT * FROM rag_attribute_definition_upsert(p_actor => $1, p_tenant_key => $2, p_key => $3, p_type => 'code',
            p_filterable => false, p_in_header => false, p_in_identifier_index => false, p_soft => false)`,
          [tenant.actor, tenant.key, ATTRIBUTE],
        );
        await rows(db, RULE_UPSERT, [tenant.actor, tenant.key, JSON.stringify(RULES)]);
        await rows(db, ALIAS_UPSERT, [tenant.actor, tenant.key, JSON.stringify([{ alias: tenant === b ? ALIAS_B : ALIAS_A, doc_key: DOC_KEY }])]);
      }
      seeded.a1 = await publishedDocument(db, a, 'refs/one', DOC_KEY_RAW);
      seeded.a2 = await publishedDocument(db, a, 'refs/two', OTHER_KEY_RAW);
      if (b) seeded.b1 = await publishedDocument(db, b, 'refs/one', DOC_KEY_RAW);
    });

    after(async () => {
      modules?.worker.setPatternWorkerFactoryForTests(null);
      modules?.ingestDeps.resetIngestDepsForTests();
      modules?.ragDeps.resetRagDepsForTests();
      modules?.load.resetReferenceRulesCacheForTests();
      await db?.close();
    });

    // --- Catalog ------------------------------------------------------------------------------------------------------------------------

    test('catalog: the fixed names are among the parsed functions, each exists once', () => {
      for (const name of FIXED_NAMES) assert.ok(names.includes(name), `${name} is a function of the phase`);
      assert.deepEqual(
        functions.filter((fn) => fn.name !== SETTER).map((fn) => fn.name).sort(),
        names,
        'one function per parsed name',
      );
      assert.equal(functions.filter((fn) => fn.name === SETTER).length, 1);
    });

    test('catalog: empty search_path, no EXECUTE for anon, authenticated or PUBLIC, EXECUTE for service_role; the setter stays SECURITY DEFINER', async () => {
      for (const fn of functions) {
        const found = (
          await rows(
            db,
            `SELECT p.proconfig AS config, p.prosecdef AS definer,
               has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
               has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authed,
               has_function_privilege('service_role', p.oid, 'EXECUTE') AS service,
               EXISTS (SELECT 1 FROM aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) acl WHERE acl.grantee = 0) AS public_exec
             FROM pg_proc p WHERE p.oid = to_regprocedure($1)`,
            [`public.${fn.signature}`],
          )
        )[0]!;
        assert.ok(Array.isArray(found.config) && (found.config as string[]).some((entry) => /^search_path=("")?$/.test(entry)), `${fn.name} search_path`);
        assert.deepEqual(
          { anon: found.anon, authed: found.authed, public_exec: found.public_exec, service: found.service },
          { anon: false, authed: false, public_exec: false, service: true },
          fn.name,
        );
        assert.equal(found.definer, fn.name === SETTER, `${fn.name} security`);
      }
    });

    test('catalog: a call as anon and as authenticated raises 42501 for every function', async () => {
      const key = a.key;
      for (const fn of functions) {
        for (const role of ['anon', 'authenticated'] as const) {
          const failed = await asRole(db, role, () => failure(db, tenantCall(fn), [key]));
          assert.equal(failed?.code, '42501', `${fn.name} as ${role}: ${failed?.message ?? 'no error'}`);
        }
      }
    });

    test('catalog negative control: a grant to anon inside a rolled-back transaction is seen by the same privilege query', async () => {
      const lookup = functions.find((fn) => fn.name === 'rag_reference_lookup')!;
      await db.exec('BEGIN');
      try {
        await db.exec(`GRANT EXECUTE ON FUNCTION public.${lookup.signature} TO anon`);
        const seen = (await rows(db, "SELECT has_function_privilege('anon', to_regprocedure($1), 'EXECUTE') AS ok", [`public.${lookup.signature}`]))[0];
        assert.equal(seen?.ok, true, 'the privilege query detects a grant');
      } finally {
        await db.exec('ROLLBACK');
      }
      const after = (await rows(db, "SELECT has_function_privilege('anon', to_regprocedure($1), 'EXECUTE') AS ok", [`public.${lookup.signature}`]))[0];
      assert.equal(after?.ok, false);
    });

    // --- Key mode -----------------------------------------------------------------------------------------------------------------------

    test('key mode: every function taking p_tenant_key raises 22023 for a key of the other mode and a malformed key, and changes nothing', async () => {
      const keyed = functions.filter((fn) => fn.args.some((arg) => arg.name === 'p_tenant_key'));
      assert.ok(keyed.length >= FIXED_NAMES.length, `keyed functions ${keyed.length}`);
      const before = await tenantDigest(db, a.key);
      const beforeB = b ? await tenantDigest(db, b.key) : [];
      for (const fn of keyed) {
        for (const key of [...foreignModeKeys(mode), MALFORMED_KEY]) {
          const failed = await failure(db, tenantCall(fn), [key]);
          assert.equal(failed?.code, '22023', `${fn.name} with ${key.slice(0, 2)}: ${failed?.message ?? 'no error'}`);
        }
      }
      assert.deepEqual(await tenantDigest(db, a.key), before);
      if (b) assert.deepEqual(await tenantDigest(db, b.key), beforeB);
    });

    test('key mode negative control: the same reads with the own key do not raise', async () => {
      for (const name of ['rag_reference_rules_for', 'rag_reference_key_state_for']) {
        const fn = functions.find((entry) => entry.name === name)!;
        const sql = name === 'rag_reference_key_state_for' ? STATE_FOR : tenantCall(fn);
        assert.equal(await failure(db, sql, [a.key]), null, name);
      }
    });

    // --- Keys and the rebuild -----------------------------------------------------------------------------------------------------------

    let bDigestAfterOwnRebuild: string[] = [];

    multiOnly('rebuild (multi-tenant): tenant B gets its own keys first; the second tenant exists', async () => {
      assert.ok(b && seeded.b1, 'the second tenant exists');
      assert.equal(Number((await rows(db, 'SELECT count(*)::int AS n FROM documents WHERE tenant_key = $1', [b!.key]))[0]?.n), 1);
      await rebuildTenant(b!);
      bDigestAfterOwnRebuild = await tenantDigest(db, b!.key);
      assert.ok(bDigestAfterOwnRebuild.some((entry) => entry.startsWith('rag_reference_keys:')), 'tenant B holds key rows');
    });

    test("rebuild: A's in-process rebuild with apply gives A the expected key rows and changes no row of B", async () => {
      const documents = await rebuildTenant(a);
      assert.equal(documents, 2);
      const held = await rows(
        db,
        "SELECT doc_key, unit_path FROM rag_reference_keys WHERE document_id = $1 AND role = 'holds' ORDER BY unit_path::text",
        [seeded.a1!.doc],
      );
      assert.deepEqual(
        held.map((row) => `${row.doc_key}|${(row.unit_path as string[]).join('/')}`).sort(),
        [`${DOC_KEY}|block=1`, `${DOC_KEY}|block=2`, `${DOC_KEY}|block=2/item=2.1`],
      );
      const cited = await rows(db, "SELECT chunk_id::text AS chunk_id FROM rag_reference_keys WHERE document_id = $1 AND role = 'cites'", [seeded.a1!.doc]);
      assert.deepEqual(ids(cited), [seeded.a1!.chunks[1]]);
      if (multi) assert.deepEqual(await tenantDigest(db, b!.key), bDigestAfterOwnRebuild, "A's rebuild changed a row of B");
    });

    multiOnly('rebuild negative control: the digest of B moves when a row of B is changed in a rolled-back transaction', async () => {
      await db.exec('BEGIN');
      try {
        await db.query("UPDATE rag_reference_key_state SET stamp = 'changed-in-control' WHERE tenant_key = $1", [b!.key]);
        assert.notDeepEqual(await tenantDigest(db, b!.key), bDigestAfterOwnRebuild);
      } finally {
        await db.exec('ROLLBACK');
      }
      assert.deepEqual(await tenantDigest(db, b!.key), bDigestAfterOwnRebuild);
    });

    // --- Lookup (Task 1, SQL half) ------------------------------------------------------------------------------------------------------

    test("lookup: A's key returns only A's chunk for the shared key string; B's key only B's", async () => {
      const own = await service(() => rows(db, LOOKUP, [a.key, ref([DOC_KEY])]));
      assert.deepEqual(ids(own), [seeded.a1!.chunks[2]]);
      if (multi) {
        assert.ok(seeded.b1, 'the second tenant exists');
        const other = await service(() => rows(db, LOOKUP, [b!.key, ref([DOC_KEY])]));
        assert.deepEqual(ids(other), [seeded.b1!.chunks[2]]);
        assert.ok(!own.some((row) => seeded.b1!.chunks.includes(String(row.chunk_id))));
      }
    });

    multiOnly('lookup: an alias that only B holds resolves nothing for A; B resolves it (negative control)', async () => {
      assert.ok(b && seeded.b1, 'the second tenant exists');
      assert.deepEqual(await service(() => rows(db, LOOKUP, [a.key, ref([ALIAS_B])])), []);
      assert.deepEqual(ids(await service(() => rows(db, LOOKUP, [b!.key, ref([ALIAS_B])]))), [seeded.b1!.chunks[2]], 'the control resolves');
      assert.deepEqual(ids(await service(() => rows(db, LOOKUP, [a.key, ref([ALIAS_A])]))), [seeded.a1!.chunks[2]]);
    });

    singleOnly('lookup single-tenant counterpart: s:default returns its chunk; an o: or u: key raises 22023', async () => {
      assert.deepEqual(ids(await service(() => rows(db, LOOKUP, [a.key, ref([DOC_KEY])]))), [seeded.a1!.chunks[2]]);
      for (const key of foreignModeKeys(mode)) {
        const failed = await service(() => failure(db, LOOKUP, [key, ref([DOC_KEY])]));
        assert.equal(failed?.code, '22023');
      }
    });

    // --- Keys across tenants (multi-tenant) ---------------------------------------------------------------------------------------------

    multiOnly("keys: A's writer naming B's chunk or document is refused and writes nothing", async () => {
      assert.ok(b && seeded.b1, 'the second tenant exists');
      const before = await tenantDigest(db, b!.key);
      const beforeA = await tenantDigest(db, a.key);
      const intoBChunk = [{ chunk_id: seeded.b1!.chunks[0], role: 'holds', ordinal: 0, doc_key: DOC_KEY, unit_path: ['block=9'] }];
      const failedChunk = await service(() => failure(db, WRITE, [a.key, seeded.a1!.doc, 'test-0930', JSON.stringify(intoBChunk)]));
      assert.equal(failedChunk?.code, '42501', failedChunk?.message);
      const failedDoc = await service(() => failure(db, WRITE, [a.key, seeded.b1!.doc, 'test-0930', JSON.stringify(intoBChunk)]));
      assert.equal(failedDoc?.code, '42501', failedDoc?.message);
      assert.deepEqual(await tenantDigest(db, b!.key), before);
      assert.deepEqual(await tenantDigest(db, a.key), beforeA);
    });

    multiOnly("keys: the cited and state reads with A's key return no row of B; with B's key they do (negative control)", async () => {
      assert.ok(b && seeded.b1, 'the second tenant exists');
      const citingB = [seeded.b1!.chunks[1]!];
      assert.deepEqual(await service(() => rows(db, CITED, [a.key, citingB])), []);
      assert.deepEqual(ids(await service(() => rows(db, CITED, [b!.key, citingB]))), [seeded.b1!.chunks[2]], 'the control returns the cited unit');
      assert.deepEqual(ids(await service(() => rows(db, CITED, [a.key, [seeded.a1!.chunks[1]!]]))), [seeded.a1!.chunks[2]]);
      const listedA = (await service(() => rows(db, STATE_FOR, [a.key]))).map((row) => String(row.document_id));
      const listedB = (await service(() => rows(db, STATE_FOR, [b!.key]))).map((row) => String(row.document_id));
      assert.ok(!listedA.includes(seeded.b1!.doc), "A's state read listed B's document");
      assert.ok(listedB.includes(seeded.b1!.doc), 'the control lists it');
    });

    // --- Versions and validity (multi-tenant) -------------------------------------------------------------------------------------------

    multiOnly("validity: A's setter on B's document answers not_found and leaves B's dates; B's own call writes (negative control)", async () => {
      assert.ok(b && seeded.b1, 'the second tenant exists');
      const before = await tenantDigest(db, b!.key);
      const refused = await service(() => failure(db, SET_DATES, [seeded.b1!.doc, a.key, '2024-01-01', '2030-12-31', 'import']));
      assert.match(refused?.message ?? '', /not_found/);
      assert.deepEqual(await tenantDigest(db, b!.key), before);
      const written = await service(() => rows(db, SET_DATES, [seeded.b1!.doc, b!.key, '2024-01-01', '2030-12-31', 'import']));
      assert.equal(written[0]?.effective_dates_origin, 'import');
      assert.notDeepEqual(await tenantDigest(db, b!.key), before, 'the control changes B');
    });

    multiOnly("validity: rag_as_of_valid_chunks with A's key and B's chunk ids returns none although B's version is valid on the date", async () => {
      assert.ok(b && seeded.b1, 'the second tenant exists');
      const date = '2025-06-01';
      assert.deepEqual(await service(() => rows(db, AS_OF, [a.key, seeded.b1!.chunks, date])), []);
      assert.deepEqual(ids(await service(() => rows(db, AS_OF, [b!.key, seeded.b1!.chunks, date]))), [...seeded.b1!.chunks].sort(), 'the control keeps them');
    });

    // --- Purge --------------------------------------------------------------------------------------------------------------------------

    test("purge: a lineage purge of A's document removes its keys, key state and validity; B (or A's other document) is unchanged", async () => {
      const target = seeded.a1!;
      await service(() => rows(db, SET_DATES, [target.doc, a.key, '2024-01-01', '2030-12-31', 'import']));
      const count = async (table: string, documentId: string) =>
        Number((await rows(db, `SELECT count(*)::int AS n FROM public.${table} WHERE document_id = $1`, [documentId]))[0]?.n);
      // Negative control: before the purge each store holds rows of the target, so the zero checks below can fail.
      assert.ok((await count('rag_reference_keys', target.doc)) > 0);
      assert.equal(await count('rag_reference_key_state', target.doc), 1);
      assert.ok((await rows(db, 'SELECT effective_from FROM documents WHERE id = $1', [target.doc]))[0]?.effective_from);
      const otherDoc = seeded.a2!.doc;
      const otherKeys = await count('rag_reference_keys', otherDoc);
      assert.ok(otherKeys > 0);
      const bBefore = multi ? await tenantDigest(db, b!.key) : [];
      if (multi) assert.ok(bBefore.length > 0, 'the second tenant exists');

      await db.query('INSERT INTO public.admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [a.actor]);
      await rows(db, 'SELECT counts FROM public.rag_purge_lineage($1, $2, $3::jsonb, $4::jsonb)', [
        a.key,
        target.lineage,
        JSON.stringify({ kind: 'admin', id: a.actor }),
        JSON.stringify({ code: 'added_in_error', note: 'synthetic test purge' }),
      ]);
      assert.equal(await count('rag_reference_keys', target.doc), 0);
      assert.equal(await count('rag_reference_key_state', target.doc), 0);
      const left = await rows(db, 'SELECT effective_from, effective_to FROM documents WHERE lineage_id = $1 AND (effective_from IS NOT NULL OR effective_to IS NOT NULL)', [
        target.lineage,
      ]);
      assert.deepEqual(left, [], 'no validity of the purged lineage is left');
      assert.equal(await count('rag_reference_keys', otherDoc), otherKeys, "A's other document keeps its keys");
      assert.equal(await count('rag_reference_key_state', otherDoc), 1);
      if (multi) assert.deepEqual(await tenantDigest(db, b!.key), bBefore, "the purge changed a row of B");
    });

    // --- Tenant data (multi-tenant; last, it deletes A's rule data) ---------------------------------------------------------------------

    multiOnly("tenant data: A's list, upsert and delete never return, change or delete B's rows; A's admin naming B gets nothing", async () => {
      assert.ok(b, 'the second tenant exists');
      const bRules = await rows(db, 'SELECT count(*)::int AS n FROM rag_reference_rule_sets WHERE tenant_key = $1', [b!.key]);
      assert.equal(bRules[0]?.n, 1, 'B holds a rule set');
      const before = await tenantDigest(db, b!.key);

      const listed = await rows(db, 'SELECT * FROM rag_reference_aliases_list(p_actor => $1, p_tenant_key => $2)', [a.actor, a.key]);
      assert.deepEqual(listed.map((row) => row.alias), [ALIAS_A]);
      assert.deepEqual(await rows(db, 'SELECT * FROM rag_reference_aliases_list(p_actor => $1, p_tenant_key => $2)', [a.actor, b!.key]), []);
      assert.deepEqual(await rows(db, 'SELECT * FROM rag_reference_rule_sets_list(p_actor => $1, p_tenant_key => $2)', [a.actor, b!.key]), []);
      const refusedRules = await failure(db, RULE_UPSERT, [a.actor, b!.key, JSON.stringify({ ...RULES, unit_patterns: [RULES.unit_patterns[0]] })]);
      assert.match(refusedRules?.message ?? '', /^not_admin/);
      const refusedAlias = await failure(db, ALIAS_UPSERT, [a.actor, b!.key, JSON.stringify([{ alias: 'qx quorvel', doc_key: DOC_KEY }])]);
      assert.match(refusedAlias?.message ?? '', /^not_admin/);

      await rows(db, RULE_UPSERT, [a.actor, a.key, JSON.stringify({ ...RULES, unit_patterns: [RULES.unit_patterns[0]] })]);
      await rows(db, ALIAS_UPSERT, [a.actor, a.key, JSON.stringify([{ alias: ALIAS_B, doc_key: DOC_KEY }])]);
      await rows(db, 'SELECT rag_reference_alias_delete(p_actor => $1, p_tenant_key => $2, p_alias => $3)', [a.actor, a.key, ALIAS_B]);
      assert.deepEqual(await tenantDigest(db, b!.key), before, "A's writers changed a row of B");

      const forA = (await rows(db, 'SELECT * FROM rag_reference_rules_for(p_tenant_key => $1, p_with_aliases => true)', [a.key]))[0];
      assert.deepEqual(forA?.aliases, [[ALIAS_A, DOC_KEY]]);
      assert.equal((forA?.rules as { unit_patterns: unknown[] }).unit_patterns.length, 1, "A's rule set is A's");
      // Negative control: B's read holds B's alias and B's two patterns, so the checks on A's read can fail.
      const forB = (await rows(db, 'SELECT * FROM rag_reference_rules_for(p_tenant_key => $1, p_with_aliases => true)', [b!.key]))[0];
      assert.deepEqual(forB?.aliases, [[ALIAS_B, DOC_KEY]]);
      assert.equal((forB?.rules as { unit_patterns: unknown[] }).unit_patterns.length, 2);

      const deleted = await rows(db, 'SELECT * FROM rag_reference_tenant_data_delete(p_tenant_key => $1)', [a.key]);
      assert.deepEqual(deleted.map((row) => [row.relation, Number(row.deleted)]), [
        ['rag_reference_rule_sets', 1],
        ['rag_reference_aliases', 1],
      ]);
      assert.deepEqual(await tenantDigest(db, b!.key), before, "A's tenant-data delete changed a row of B");
      assert.equal((await rows(db, 'SELECT * FROM rag_reference_rules_for(p_tenant_key => $1, p_with_aliases => true)', [b!.key])).length, 1);
    });
  });
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// Child process: one deployment mode, the eval route over the fixture edge.
// ---------------------------------------------------------------------------------------------------------------------------------------

interface TenantRun {
  resolved: number;
  refLeg: number;
  refLegOwn: number;
  refLegForeign: number;
  candidatesForeign: number;
  stages: string[];
}

interface ChildReport {
  mode: DeploymentMode;
  ownA: TenantRun;
  crossB?: TenantRun;
  aliasBUnderA?: TenantRun;
  aliasBUnderB?: TenantRun;
  tenants: number;
}

function runChild(mode: DeploymentMode): ChildReport {
  const out = spawnSync(process.execPath, ['--import', 'tsx', SELF], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    // Without the parent's test-runner context, so the child's node:test import stays inert and its stdout holds the report only.
    env: { ...(Object.fromEntries(Object.entries(process.env).filter(([name]) => name !== 'NODE_TEST_CONTEXT')) as NodeJS.ProcessEnv), PHASE9_MATRIX_CHILD: mode },
    timeout: 300_000,
  });
  assert.equal(out.status, 0, `child (${mode}) failed: ${out.stderr.slice(-3000)}`);
  const line = out.stdout.trim().split('\n').filter((entry) => entry.startsWith('{"mode"')).pop() ?? '';
  return JSON.parse(line) as ChildReport;
}

if (!CHILD) {
  for (const mode of MODES) {
    describe(`Phase 9 reference leg through the eval route (${mode}, child process)`, () => {
      let report: ChildReport;

      before(() => {
        report = runChild(mode);
      });

      test("A's reference resolves under A's scope and ref:0 holds only A's chunk ids", () => {
        assert.equal(report.ownA.resolved, 1);
        assert.ok(report.ownA.stages.includes('reference_resolve'));
        assert.ok(report.ownA.refLeg > 0 && report.ownA.refLegOwn === report.ownA.refLeg, JSON.stringify(report.ownA));
        assert.equal(report.ownA.refLegForeign, 0);
        assert.equal(report.ownA.candidatesForeign, 0);
      });

      if (mode === 'multi-tenant') {
        test("under B's scope the same question gives B's ids only; an alias only B holds resolves for B and not for A", () => {
          assert.equal(report.tenants, 2, 'the second tenant exists');
          const crossed = report.crossB!;
          assert.equal(crossed.resolved, 1);
          assert.ok(crossed.refLeg > 0 && crossed.refLegOwn === crossed.refLeg, JSON.stringify(crossed));
          assert.equal(crossed.refLegForeign, 0, "B's ref:0 held a chunk of A");
          assert.equal(crossed.candidatesForeign, 0);
          assert.equal(report.aliasBUnderA!.resolved, 0, "B's alias resolved under A's scope");
          assert.equal(report.aliasBUnderA!.refLegForeign, 0);
          // Negative control: the same alias resolves under B's scope, so the check above can fail.
          assert.equal(report.aliasBUnderB!.resolved, 1);
          assert.ok(report.aliasBUnderB!.refLegOwn > 0);
        });
      }
    });
  }
}

async function childMain(mode: DeploymentMode): Promise<ChildReport> {
  const captured: string[] = [];
  const capture = (...args: unknown[]) => {
    captured.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
  };
  console.log = capture;
  console.info = capture;
  console.warn = capture;
  console.error = capture;
  console.debug = capture;

  const multi = mode === 'multi-tenant';
  const { prepareInProcessEval } = await import('../../eval/harness/run-eval.mts');
  const { embedText } = await import('../../eval/harness/fixture-embedder.mts');
  const { NextRequest } = await import('next/server');
  const env = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_REFERENCE_KEYS: 'true' };
  const prepared = await prepareInProcessEval({
    corpusDir: path.join(REPO_ROOT, 'eval/fixtures/corpus'),
    deploymentMode: mode,
    allowedScopes: multi ? [`user:${USER_B}`] : [],
    envOverrides: env,
  });
  try {
    const db = prepared.fixtureDb;
    const { resetRagConfigForTests } = await import('../../src/lib/rag/config.ts');
    const { resetV2StartupForTests, verifyV2Startup } = await import('../../src/lib/rag/v2/startup.ts');
    const { resetReferenceRulesCacheForTests } = await import('../../src/lib/rag/references/load.ts');
    const tenantA = multi ? `u:${FIXTURE_USER_ID}` : 's:default';
    const tenantB = multi ? `u:${USER_B}` : null;
    const actorA = multi ? FIXTURE_USER_ID : ADMIN_SINGLE;
    if (!multi) await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [ADMIN_SINGLE, 'phase9-child@example.invalid']);
    else await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [USER_B, 'phase9-child-b@example.invalid']);
    await db.query('INSERT INTO public.admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [actorA]);
    if (multi) await db.query('INSERT INTO public.admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [USER_B]);

    const childRules = {
      key_template: '{doc}/{block}/{item}',
      document_key_attribute: ATTRIBUTE,
      reference_patterns: [
        { name: 'forward', pattern: 'block (?<block>[0-9][0-9.]*), item (?<item>[0-9][0-9.]*) of (?:the )?(?<doc>[A-Z][a-z]+ [A-Z][a-z]+|[A-Z]{2,4})', flags: 'u' },
      ],
      unit_patterns: RULES.unit_patterns,
    };
    const units: Array<{ text: string; unit: string[] }> = [
      { text: 'Block 2. The Quorvel Handbook opening block about the copper rail and the oak frame.', unit: ['block=2'] },
      { text: 'Item 3.1. The lantern of the Quorvel Handbook rests on the lower shelf beside the copper rail.', unit: ['block=2', 'item=3.1'] },
      { text: 'Item 3.2. The kettle sits on the upper shelf beside the oak frame.', unit: ['block=2', 'item=3.2'] },
    ];
    const owned = new Map<string, Set<string>>();
    const seed = async (tenantKey: string, owner: string | null, actor: string, alias: string): Promise<void> => {
      await db.query("INSERT INTO public.rag_attribute_definitions (tenant_key, key, type, filterable) VALUES ($1, $2, 'code', false) ON CONFLICT DO NOTHING", [tenantKey, ATTRIBUTE]);
      await db.query(RULE_UPSERT, [actor, tenantKey, JSON.stringify(childRules)]);
      await db.query(ALIAS_UPSERT, [actor, tenantKey, JSON.stringify([{ alias, doc_key: DOC_KEY }])]);
      const docId = crypto.randomUUID();
      const body = units.map((unit) => unit.text).join('\n');
      await db.query(
        `INSERT INTO documents (id, filename, content, metadata, lineage_id, source_key, status, is_current, doc_type, language${owner ? ', user_id' : ''})
         VALUES ($1, $2, $3, '{}'::jsonb, $1, $4, 'ready', true, 'general', 'en'${owner ? ', $5' : ''})`,
        owner ? [docId, `quorvel-${docId}.md`, body, `legacy:${docId}`, owner] : [docId, `quorvel-${docId}.md`, body, `legacy:${docId}`],
      );
      const chunkIds: string[] = [];
      for (const [index, unit] of units.entries()) {
        const chunkId = crypto.randomUUID();
        await db.query(
          `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, source, doc_type, language, chunk_index)
           VALUES ($1, $2, $3, $4::vector, $3, $5, true, 'ready', 'manual', 'general', 'en', $6)`,
          [chunkId, docId, unit.text, `[${embedText(unit.text).join(',')}]`, tenantKey, index],
        );
        chunkIds.push(chunkId);
      }
      const keyRows = units.map((unit, index) => ({ chunk_id: chunkIds[index], role: 'holds', ordinal: 0, doc_key: DOC_KEY, unit_path: unit.unit }));
      await db.transaction(async (tx) => {
        await tx.exec('SET LOCAL ROLE service_role');
        await tx.query(WRITE, [tenantKey, docId, 'test-0930', JSON.stringify(keyRows)]);
      });
      owned.set(tenantKey, new Set(chunkIds));
    };
    await seed(tenantA, multi ? FIXTURE_USER_ID : null, actorA, ALIAS_A);
    if (tenantB) await seed(tenantB, USER_B, USER_B, 'qb');

    Object.assign(process.env, env, { RAG_EXACT_SCAN_CUTOFF: '0' });
    resetRagConfigForTests();
    resetV2StartupForTests();
    await verifyV2Startup();

    interface Candidate {
      chunk_id: string;
      legs?: Record<string, number>;
    }
    const post = async (query: string, tenant: 'a' | 'b'): Promise<TenantRun> => {
      resetReferenceRulesCacheForTests();
      const userId = tenant === 'b' ? USER_B : multi ? FIXTURE_USER_ID : undefined;
      const req = new NextRequest('http://localhost/api/internal/rag/run', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-rag-eval-secret': prepared.secret },
        body: JSON.stringify({ schema_version: 1, query, rag_mode: 'strict', options: userId ? { user_id: userId } : {} }),
      });
      const res = await prepared.POST(req);
      const json = (await res.json()) as {
        candidates: Candidate[];
        reference?: { resolve?: { resolved?: number }; leg?: { chunk_ids?: string[] } };
        stage_counts?: Record<string, unknown>;
        error?: string;
      };
      if (res.status !== 200) throw new Error(`eval route answered ${res.status}: ${json.error ?? 'unknown'}`);
      const own = owned.get(tenant === 'a' ? tenantA : tenantB!) ?? new Set<string>();
      const foreign = owned.get(tenant === 'a' ? (tenantB ?? '') : tenantA) ?? new Set<string>();
      const leg = json.reference?.leg?.chunk_ids ?? json.candidates.filter((row) => row.legs && 'ref:0' in row.legs).map((row) => row.chunk_id);
      return {
        resolved: json.reference?.resolve?.resolved ?? 0,
        refLeg: leg.length,
        refLegOwn: leg.filter((id) => own.has(id)).length,
        refLegForeign: leg.filter((id) => foreign.has(id)).length,
        candidatesForeign: json.candidates.filter((row) => foreign.has(row.chunk_id)).length,
        stages: Object.keys(json.stage_counts ?? {}),
      };
    };
    const question = 'What does block 2, item 3.1 of the Quorvel Handbook say about the lantern?';
    const aliasQuestion = 'What does block 2, item 3.1 of QB say about the lantern?';
    const report: ChildReport = {
      mode,
      ownA: await post(question, 'a'),
      tenants: Number((await db.query<{ n: number }>('SELECT count(DISTINCT tenant_key)::int AS n FROM rag_reference_keys')).rows[0]?.n),
    };
    if (tenantB) {
      report.crossB = await post(question, 'b');
      report.aliasBUnderA = await post(aliasQuestion, 'a');
      report.aliasBUnderB = await post(aliasQuestion, 'b');
    }
    return report;
  } finally {
    await prepared.close();
  }
}

if (CHILD) {
  childMain(CHILD).then(
    (report) => {
      process.stdout.write(`${JSON.stringify(report)}\n`);
      process.exit(0);
    },
    (error: unknown) => {
      process.stderr.write(`[phase9-two-tenant child] ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
      process.exit(1);
    },
  );
}
