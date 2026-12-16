import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// 1055: connector_config.oauth_client_secret is not readable by anon or authenticated (the connector_config_read policy is USING (true));
// the other columns stay readable by both, and service_role (the only role the app reads connector_config with) still reads every column.

type Role = 'anon' | 'authenticated' | 'service_role';

const USER = '00000000-0000-4000-8000-0000000c0fa1';
const PLACEHOLDER_SECRET = 'placeholder-not-a-secret';

async function attempt<T>(db: PGlite, role: Role, sql: string): Promise<{ ok: boolean; rows: T[]; message: string }> {
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', $2, false)", [role === 'authenticated' ? USER : '', role]);
  await db.exec(`SET ROLE ${role}`);
  try {
    const result = await db.query<T>(sql);
    return { ok: true, rows: result.rows, message: '' };
  } catch (error) {
    return { ok: false, rows: [], message: error instanceof Error ? error.message : String(error) };
  } finally {
    await db.exec('RESET ROLE');
    await db.query("SELECT set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', '', false)");
  }
}

for (const mode of ['single-tenant', 'multi-tenant'] as DeploymentMode[]) {
  describe(`connector_config.oauth_client_secret is service-role only (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode, supabaseGrants: true })).db;
      await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'c1@example.invalid') ON CONFLICT DO NOTHING", [USER]);
      await db.query("UPDATE connector_config SET oauth_client_id = 'placeholder-client', oauth_client_secret = $1 WHERE provider = 'notion'", [PLACEHOLDER_SECRET]);
    });

    after(async () => {
      await db?.close();
    });

    for (const role of ['anon', 'authenticated'] as const) {
      test(`${role} cannot read oauth_client_secret`, async () => {
        const named = await attempt<{ oauth_client_secret: string | null }>(db, role, 'SELECT oauth_client_secret FROM connector_config');
        assert.equal(named.ok, false, `secret readable: ${JSON.stringify(named.rows)}`);
        assert.match(named.message, /permission denied/);
        const star = await attempt(db, role, 'SELECT * FROM connector_config');
        assert.equal(star.ok, false, 'SELECT * must not reach the secret column');
        const json = await attempt(db, role, 'SELECT to_jsonb(c) FROM connector_config c');
        assert.equal(json.ok, false, 'a whole-row read must not reach the secret column');
      });

      test(`${role} still reads the public connector columns`, async () => {
        const result = await attempt<{ provider: string }>(
          db,
          role,
          'SELECT id, provider, enabled, show_on_dashboard, button_label, description, icon_url, supported_file_types, max_files_per_sync, oauth_client_id, oauth_scopes, config_metadata, created_at, updated_at FROM connector_config ORDER BY provider',
        );
        assert.equal(result.ok, true, result.message);
        assert.deepEqual(result.rows.map((row) => row.provider), ['dropbox', 'google-drive', 'notion']);
      });
    }

    test('service_role reads every column, the secret included', async () => {
      const result = await attempt<{ oauth_client_secret: string | null }>(db, 'service_role', "SELECT * FROM connector_config WHERE provider = 'notion'");
      assert.equal(result.ok, true, result.message);
      assert.equal(result.rows[0]?.oauth_client_secret, PLACEHOLDER_SECRET);
    });

    test('1055 is idempotent', async () => {
      const sql = fs.readFileSync(new URL('../../supabase/migrations/1055_connector_secret_column.sql', import.meta.url), 'utf8');
      await db.exec(sql);
      await db.exec(sql);
      const named = await attempt(db, 'anon', 'SELECT oauth_client_secret FROM connector_config');
      assert.equal(named.ok, false);
      const open = await attempt(db, 'anon', 'SELECT provider FROM connector_config');
      assert.equal(open.ok, true, open.message);
    });
  });
}
