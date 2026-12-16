import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { btree_gin } from '@electric-sql/pglite/contrib/btree_gin';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { vector } from '@electric-sql/pglite-pgvector';
import { SUPABASE_GRANTS_SQL, SUPABASE_SHIM_SQL } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, migrationFiles, type MigrationMode } from '../../eval/harness/migrations.mts';
import { AUTHENTICATED_ALLOW_LIST } from '../helpers/security-definer-allow-list.ts';

// Go-live dry run (v6-08-04, ENV-06): steps 1 and 2 of .planning/GO-LIVE-RUNBOOK.md on a throwaway database. Each mode is built
// from its setup file and the ordered list of scripts/setup-database.sh --list-migrations, the list is applied a second time, and
// every read-only statement of scripts/ops/go-live-catalog-checks.json must return its expected value. The harness fixture user is
// not inserted: a clean build holds no user.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHECKS_FILE = path.join(REPO_ROOT, 'scripts/ops/go-live-catalog-checks.json');
const SETUP: Record<MigrationMode, string> = {
  'single-tenant': 'supabase/single-tenant-setup.sql',
  'multi-tenant': 'supabase/multi-tenant-setup.sql',
};
/** Hosted Supabase grants EXECUTE on every new public function to the API roles; the clean build reproduces it. */
const HOSTED_FUNCTION_DEFAULTS = 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;';

type Check = { id: string; step: number; sql: string; params?: string[]; expect: { n?: number; ok?: boolean } };
type ChecksFile = { version: number; checks: Check[] };

/** The one allow-list definition, from tests/helpers/security-definer-allow-list.ts. */
const PARAMS: Record<string, string[]> = {
  authenticated_allow_list: Object.keys(AUTHENTICATED_ALLOW_LIST).sort(),
  anon_allow_list: Object.entries(AUTHENTICATED_ALLOW_LIST)
    .filter(([, entry]) => entry.anon)
    .map(([sig]) => sig)
    .sort(),
};

function loadChecks(): ChecksFile {
  assert.ok(fs.existsSync(CHECKS_FILE), 'scripts/ops/go-live-catalog-checks.json exists');
  return JSON.parse(fs.readFileSync(CHECKS_FILE, 'utf8')) as ChecksFile;
}

function listedMigrations(mode: MigrationMode): string[] {
  const result = spawnSync('bash', ['scripts/setup-database.sh', '--list-migrations', mode], { cwd: REPO_ROOT, encoding: 'utf8' });
  assert.equal(result.status, 0, `--list-migrations ${mode} exits 0`);
  return result.stdout.split('\n').filter(Boolean);
}

async function cleanBuild(mode: MigrationMode, files: string[]): Promise<PGlite> {
  const db = new PGlite({ extensions: { vector, pg_trgm, btree_gin } });
  await db.waitReady;
  await db.exec(SUPABASE_SHIM_SQL);
  await db.exec(SUPABASE_GRANTS_SQL);
  await db.exec(HOSTED_FUNCTION_DEFAULTS);
  await db.exec(fs.readFileSync(path.join(REPO_ROOT, SETUP[mode]), 'utf8'));
  await applyMigrationFiles(db, files);
  return db;
}

describe('go-live catalog checks file', () => {
  test('holds at least six plain SELECT checks C-n with an expected n or ok', () => {
    const { version, checks } = loadChecks();
    assert.equal(version, 1);
    assert.ok(checks.length >= 6, `expected at least six checks, saw ${checks.length}`);
    assert.equal(new Set(checks.map((check) => check.id)).size, checks.length, 'check ids are unique');
    for (const check of checks) {
      assert.match(check.id, /^C-\d+$/);
      assert.ok([1, 2, 3].includes(check.step), `${check.id} belongs to step 1, 2 or 3`);
      assert.match(check.sql, /^\s*select\b/i, `${check.id} is a SELECT`);
      assert.doesNotMatch(check.sql, /\b(insert|update|delete|alter|drop|create|grant|revoke|truncate)\b/i, `${check.id} writes nothing`);
      const keys = Object.keys(check.expect);
      assert.ok(keys.length === 1 && (keys[0] === 'n' || keys[0] === 'ok'), `${check.id} expects one n or ok`);
      for (const name of check.params ?? []) assert.ok(name in PARAMS, `${check.id} names a known parameter ${name}`);
    }
  });
});

for (const mode of ['single-tenant', 'multi-tenant'] as MigrationMode[]) {
  describe(`go-live clean build (${mode})`, () => {
    test('builds from the ordered list, re-applies it, and passes every catalog check', async () => {
      const { checks } = loadChecks();
      const listed = listedMigrations(mode);
      assert.ok(listed.length > 100, `expected the full migration list, saw ${listed.length}`);
      assert.deepEqual(listed, migrationFiles(mode), 'setup-database.sh --list-migrations equals the applied order');

      const db = await cleanBuild(mode, listed);
      try {
        await applyMigrationFiles(db, listed);
        const failures: string[] = [];
        for (const check of checks) {
          const params = (check.params ?? []).map((name) => PARAMS[name]);
          const { rows } = await db.query<Record<string, unknown>>(check.sql, params);
          assert.equal(rows.length, 1, `${check.id} returns one row`);
          const [key, expected] = Object.entries(check.expect)[0] as [string, unknown];
          if (rows[0]?.[key] !== expected) failures.push(`${check.id}: ${key}=${String(rows[0]?.[key])}, expected ${String(expected)}`);
        }
        assert.deepEqual(failures, []);
      } finally {
        await db.close();
      }
    });
  });
}
