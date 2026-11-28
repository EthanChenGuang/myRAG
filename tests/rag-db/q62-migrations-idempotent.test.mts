import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { applyMigrationFiles, migrationFiles } from '../../eval/harness/migrations.mts';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// Phase 6.2 plan 19 task 1 (D-02, schema push gate): the 0980 to 0983 block applies a second time on the fixture databases in both
// modes with no error and no duplicate object, keeps every new function service_role only and the two scope-gate tables closed to
// clients, and is not folded into the setup files.
// Two databases per mode: one stops at 0983 (the block applied twice in a row), one carries every migration. On the second, the re-apply
// of 0981 and 0983 brings back older bodies that 0986 and 0987 replaced, so the operator re-runs 0986 and 0987 after it and the state
// must equal the one before the re-apply.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const BLOCK = /\/098[0-3]_[a-z0-9_]+(\.(single|multi)-tenant)?\.sql$/;
const FOLLOW_UPS = /\/098[67]_[a-z0-9_]+(\.(single|multi)-tenant)?\.sql$/;
const LAST_BLOCK_STEM = '0983';
const SETUP_FILES = ['supabase/single-tenant-setup.sql', 'supabase/multi-tenant-setup.sql'];
const TABLES = ['rag_scope_centroids', 'rag_scope_negative_examples'];
const CLIENT_ROLES = ['anon', 'authenticated'] as const;

// Every function the four files create or re-create, as written in their REVOKE lines (checked against the files below).
const BLOCK_SIGNATURES = [
  'rag_term_list_entries(uuid, text, integer, integer, text, text, text, text)',
  'rag_tenant_doc_types(text)',
  'rag_scope_lock_key(text)',
  'rag_scope_profile_dims(text)',
  'rag_scope_centroids_rebuild(text, text)',
  'rag_scope_centroids_list(text, text)',
  'rag_scope_status(text, text)',
  'rag_scope_example_add(text, text, text, public.halfvec, uuid)',
  'rag_scope_examples_list(text, text)',
  'rag_scope_example_delete(text, uuid)',
  'rag_scope_centroids_invalidate(text[], text)',
  'rag_scope_centroids_on_documents_insert()',
  'rag_scope_centroids_on_documents_update()',
  'rag_scope_centroids_on_documents_delete()',
  'rag_scope_centroids_on_chunks_insert()',
  'rag_scope_centroids_on_chunks_update()',
  'rag_scope_centroids_on_chunks_delete()',
  'rag_scope_centroids_on_chunk_embeddings_change()',
];
const BLOCK_NAMES = [...new Set(BLOCK_SIGNATURES.map((signature) => signature.slice(0, signature.indexOf('('))))];
// On the full chain 0986 replaces rag_tenant_doc_types(text) with this signature and 0987 adds one trigger function.
const FULL_CHAIN_SIGNATURES = [
  ...BLOCK_SIGNATURES.filter((signature) => signature !== 'rag_tenant_doc_types(text)'),
  'rag_tenant_doc_types(text, text[], boolean)',
  'rag_scope_centroids_on_access_settings_change()',
];

function stemNumber(file: string): string {
  return path.basename(file).slice(0, 4);
}

function blockFiles(mode: DeploymentMode): string[] {
  return migrationFiles(mode).filter((file) => BLOCK.test(file));
}

function revokedSignatures(files: string[]): string[] {
  const found: string[] = [];
  for (const file of files) {
    const sql = fs.readFileSync(path.join(REPO_ROOT, file), 'utf8');
    for (const match of sql.matchAll(/REVOKE ALL ON FUNCTION public\.([a-z0-9_]+\([^)]*\))/g)) found.push(match[1] as string);
  }
  return found;
}

type Snapshot = Record<string, string>;

async function rows<T>(db: PGlite, sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows;
}

async function snapshot(db: PGlite): Promise<Snapshot> {
  const out: Snapshot = {};
  const names = [...BLOCK_NAMES, 'rag_scope_centroids_on_access_settings_change'];

  for (const row of await rows<{ sig: string; secdef: boolean; config: string; body: string; acl: string; volatility: string }>(
    db,
    `SELECT p.oid::regprocedure::text AS sig, p.prosecdef AS secdef, coalesce(array_to_string(p.proconfig, ','), '') AS config,
            md5(p.prosrc) AS body, coalesce(p.proacl::text, '') AS acl, p.provolatile::text AS volatility
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = ANY($1::text[])
      ORDER BY 1`,
    [names],
  )) {
    out[`function ${row.sig}`] = `secdef=${row.secdef} config=${row.config} volatility=${row.volatility} body=${row.body} acl=${row.acl}`;
  }
  for (const row of await rows<{ name: string; overloads: number }>(
    db,
    `SELECT p.proname AS name, count(*)::int AS overloads FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = ANY($1::text[]) GROUP BY p.proname ORDER BY 1`,
    [names],
  )) {
    out[`overloads ${row.name}`] = String(row.overloads);
  }

  const termColumns = await rows<{ n: number }>(
    db,
    `SELECT count(*)::int AS n FROM pg_attribute
      WHERE attrelid = 'public.rag_term_entries'::regclass AND attname = 'target_language' AND NOT attisdropped`,
  );
  out['rag_term_entries.target_language columns'] = String(termColumns[0]?.n);
  const termChecks = await rows<{ name: string; def: string }>(
    db,
    `SELECT conname AS name, md5(pg_get_constraintdef(oid)) AS def FROM pg_constraint
      WHERE conrelid = 'public.rag_term_entries'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%target_language%'
      ORDER BY 1, 2`,
  );
  out['rag_term_entries target_language CHECKs'] = termChecks.map((row) => `${row.name}:${row.def}`).join(' ');
  out['rag_term_entries_translation_check count'] = String(termChecks.filter((row) => row.name === 'rag_term_entries_translation_check').length);

  for (const table of TABLES) {
    const rel = await rows<{ rls: boolean; force: boolean; acl: string }>(
      db,
      `SELECT relrowsecurity AS rls, relforcerowsecurity AS force, coalesce(relacl::text, '') AS acl FROM pg_class
        WHERE oid = to_regclass($1)`,
      [`public.${table}`],
    );
    out[`table ${table}`] = rel.length === 0 ? 'missing' : `rls=${rel[0]!.rls} force=${rel[0]!.force} acl=${rel[0]!.acl}`;
    const constraints = await rows<{ name: string; def: string }>(
      db,
      `SELECT conname AS name, md5(pg_get_constraintdef(oid)) AS def FROM pg_constraint WHERE conrelid = to_regclass($1) ORDER BY 1, 2`,
      [`public.${table}`],
    );
    out[`constraints ${table}`] = constraints.map((row) => `${row.name}:${row.def}`).join(' ');
    const indexes = await rows<{ name: string }>(
      db,
      `SELECT indexrelid::regclass::text AS name FROM pg_index WHERE indrelid = to_regclass($1) ORDER BY 1`,
      [`public.${table}`],
    );
    out[`indexes ${table}`] = indexes.map((row) => row.name).join(' ');
    const columns = await rows<{ n: number }>(
      db,
      `SELECT count(*)::int AS n FROM pg_attribute WHERE attrelid = to_regclass($1) AND attnum > 0 AND NOT attisdropped`,
      [`public.${table}`],
    );
    out[`columns ${table}`] = String(columns[0]?.n);
    const policies = await rows<{ n: number }>(db, `SELECT count(*)::int AS n FROM pg_policy WHERE polrelid = to_regclass($1)`, [`public.${table}`]);
    out[`policies ${table}`] = String(policies[0]?.n);
  }

  const triggers = await rows<{ name: string; def: string }>(
    db,
    `SELECT t.tgrelid::regclass::text || '.' || t.tgname AS name, md5(pg_get_triggerdef(t.oid)) AS def FROM pg_trigger t
      WHERE NOT t.tgisinternal AND t.tgname LIKE 'rag_scope_centroids_%' ORDER BY 1`,
  );
  out['scope triggers'] = triggers.map((row) => `${row.name}:${row.def}`).join(' ');

  const general = await rows<{ procs: number; rels: number; cons: number; policies: number; triggers: number; target_language: number }>(
    db,
    `SELECT
       (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public') AS procs,
       (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public') AS rels,
       (SELECT count(*)::int FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public') AS cons,
       (SELECT count(*)::int FROM pg_policy) AS policies,
       (SELECT count(*)::int FROM pg_trigger WHERE NOT tgisinternal) AS triggers,
       (SELECT count(*)::int FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'target_language') AS target_language`,
  );
  const g = general[0]!;
  out['count public pg_proc'] = String(g.procs);
  out['count public pg_class'] = String(g.rels);
  out['count public pg_constraint'] = String(g.cons);
  out['count pg_policy'] = String(g.policies);
  out['count pg_trigger'] = String(g.triggers);
  out['count public target_language columns'] = String(g.target_language);
  return out;
}

function diffKeys(a: Snapshot, b: Snapshot): string[] {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((key) => a[key] !== b[key]).sort();
}

async function assertBlockShape(db: PGlite, signatures: string[]): Promise<void> {
  const state = await snapshot(db);
  assert.equal(state['rag_term_entries.target_language columns'], '1', 'one target_language column');
  assert.equal(state['rag_term_entries_translation_check count'], '1', 'one translation CHECK');
  for (const signature of signatures) {
    const found = await rows<{ n: number }>(
      db,
      `SELECT count(*)::int AS n FROM pg_proc WHERE oid = to_regprocedure($1)`,
      [`public.${signature}`],
    );
    assert.equal(found[0]?.n, 1, `one pg_proc row for ${signature}`);
  }
  for (const name of BLOCK_NAMES) assert.equal(state[`overloads ${name}`], '1', `one overload of ${name}`);
  for (const table of TABLES) {
    assert.match(state[`table ${table}`] ?? '', /^rls=true /, `${table} has RLS enabled`);
    assert.equal(state[`policies ${table}`], '0', `${table} has no policy`);
  }
}

async function assertServiceRoleOnly(db: PGlite): Promise<void> {
  const functions = await rows<{ sig: string; anon: boolean; authenticated: boolean; service: boolean }>(
    db,
    `SELECT p.oid::regprocedure::text AS sig,
            has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
            has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
            has_function_privilege('service_role', p.oid, 'EXECUTE') AS service
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = ANY($1::text[])
      ORDER BY 1`,
    [[...BLOCK_NAMES, 'rag_scope_centroids_on_access_settings_change']],
  );
  assert.ok(functions.length >= BLOCK_SIGNATURES.length, `found ${functions.length} block functions`);
  assert.deepEqual(functions.filter((row) => row.anon || row.authenticated).map((row) => row.sig), [], 'no client EXECUTE');
  assert.deepEqual(functions.filter((row) => !row.service).map((row) => row.sig), [], 'service_role EXECUTE');

  for (const table of TABLES) {
    for (const role of CLIENT_ROLES) {
      for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
        const granted = await rows<{ ok: boolean }>(db, `SELECT has_table_privilege($1, $2, $3) AS ok`, [role, `public.${table}`, privilege]);
        assert.equal(granted[0]?.ok, false, `${role} ${privilege} on ${table}`);
      }
    }
    const service = await rows<{ ok: boolean }>(db, `SELECT has_table_privilege('service_role', $1, 'SELECT') AS ok`, [`public.${table}`]);
    assert.equal(service[0]?.ok, true, `service_role SELECT on ${table}`);
  }
}

test('the hardcoded signatures are exactly the functions 0980 to 0983 revoke', () => {
  for (const mode of MODES) {
    const files = blockFiles(mode);
    assert.deepEqual(files.map(stemNumber), ['0980', '0981', '0982', '0983'], `${mode} block files`);
    assert.deepEqual(revokedSignatures(files).sort(), [...BLOCK_SIGNATURES].sort(), `${mode} signatures`);
  }
});

test('0980 to 0983 are not folded into either setup file', async () => {
  for (const setup of SETUP_FILES) {
    const sql = fs.readFileSync(path.join(REPO_ROOT, setup), 'utf8');
    for (const name of ['rag_tenant_doc_types', 'rag_scope_centroids', 'rag_scope_negative_examples', 'rag_scope_example', 'rag_scope_status', 'rag_scope_lock_key', 'rag_scope_profile_dims']) {
      assert.equal(sql.includes(name), false, `${setup} defines ${name}`);
    }
    // target_language itself is the 0471 column, folded with Phase 4.1.1; what 0980 adds is the eight-argument list function.
    assert.equal(/p_target_language/.test(sql), false, `${setup} carries the 0980 rag_term_list_entries filters`);
    assert.equal(/target_language text CONSTRAINT rag_term_entries_target_language_check/.test(sql), true, `${setup} keeps the 0471 column`);
  }
  for (const mode of MODES) {
    const { db } = await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false });
    try {
      const present = await rows<{ name: string }>(
        db,
        `SELECT p.oid::regprocedure::text AS name FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND (p.proname LIKE 'rag_scope_centroids%' OR p.proname LIKE 'rag_scope_example%'
            OR p.proname IN ('rag_tenant_doc_types', 'rag_scope_status', 'rag_scope_lock_key', 'rag_scope_profile_dims'))
         UNION ALL
         SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public' AND c.relname IN ('rag_scope_centroids', 'rag_scope_negative_examples')`,
      );
      assert.deepEqual(present.map((row) => row.name), [], `${mode} setup alone creates 098x objects`);
      const list = await rows<{ sig: string }>(
        db,
        `SELECT p.oid::regprocedure::text AS sig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname = 'rag_term_list_entries'`,
      );
      assert.deepEqual(list.map((row) => row.sig), ['rag_term_list_entries(uuid,text,integer,integer,text)'], `${mode} setup list signature`);
    } finally {
      await db.close();
    }
  }
});

for (const mode of MODES) {
  describe(`0980 to 0983 applied twice in a row (${mode})`, () => {
    let db: PGlite;
    let first: Snapshot;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false, supabaseGrants: true, supabaseFunctionDefaults: true })).db;
      await applyMigrationFiles(db, migrationFiles(mode).filter((file) => stemNumber(file) <= LAST_BLOCK_STEM));
      first = await snapshot(db);
    });

    after(async () => {
      await db?.close();
    });

    test('the second apply raises no error and leaves every object as it was', async () => {
      await applyMigrationFiles(db, blockFiles(mode));
      const second = await snapshot(db);
      assert.deepEqual(diffKeys(first, second), []);
      assert.deepEqual(second, first);
    });

    test('one column, one CHECK, one pg_proc row per signature, RLS on both tables', async () => {
      await assertBlockShape(db, BLOCK_SIGNATURES);
    });

    test('anon and authenticated lack EXECUTE and SELECT; service_role has them', async () => {
      await assertServiceRoleOnly(db);
    });
  });

  describe(`0980 to 0983 re-applied on every migration (${mode})`, () => {
    let db: PGlite;
    let full: Snapshot;
    let reapplied: Snapshot;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode, supabaseGrants: true, supabaseFunctionDefaults: true })).db;
      full = await snapshot(db);
    });

    after(async () => {
      await db?.close();
    });

    test('the re-apply raises no error and keeps the client grants closed', async () => {
      await applyMigrationFiles(db, blockFiles(mode));
      reapplied = await snapshot(db);
      await assertServiceRoleOnly(db);
    });

    test('before 0986 and 0987 re-run, only objects those two files own differ', () => {
      const owned = new Set([
        'function rag_tenant_doc_types(text)',
        'overloads rag_tenant_doc_types',
        'count public pg_proc',
        'function rag_scope_centroids_rebuild(text,text)',
        'function rag_scope_centroids_on_documents_update()',
        'function rag_scope_centroids_on_chunks_update()',
      ]);
      const changed = diffKeys(full, reapplied);
      assert.deepEqual(changed.filter((key) => !owned.has(key)), [], 'unexpected drift');
    });

    test('re-running 0986 and 0987 restores the state before the re-apply', async () => {
      const followUps = migrationFiles(mode).filter((file) => FOLLOW_UPS.test(file));
      assert.deepEqual(followUps.map(stemNumber), ['0986', '0987']);
      await applyMigrationFiles(db, followUps);
      const restored = await snapshot(db);
      assert.deepEqual(diffKeys(full, restored), []);
      assert.deepEqual(restored, full);
    });

    test('one column, one CHECK, one pg_proc row per signature, RLS on both tables, service_role only', async () => {
      await assertBlockShape(db, FULL_CHAIN_SIGNATURES);
      await assertServiceRoleOnly(db);
    });
  });
}
