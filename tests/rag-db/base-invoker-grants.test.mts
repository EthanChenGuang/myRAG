import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, migrationFiles, type MigrationMode } from '../../eval/harness/migrations.mts';

// Grant review (Legal 10-04): seven SECURITY INVOKER functions of the base schema kept the hosted default EXECUTE for anon.
// 1024 (and the matching 0410 entries) revoke it: none of them is called by a signed-out client.

const MIGRATION = 'supabase/migrations/1024_base_invoker_function_grants.sql';
const GRANTS_MIGRATION = 'supabase/migrations/0410_security_definer_rpc_grants.sql';

/** Callable helpers keep authenticated; trigger functions and the admin document helper are service_role only. */
const AUTHENTICATED_KEEPS = ['check_storage_quota(uuid,bigint)', 'get_user_workspace_summary()', 'get_workspace_type(uuid)'];
const SERVICE_ROLE_ONLY = [
  'set_last_updated_timestamp()',
  'update_document_url_by_filename(text,text)',
  'update_org_storage()',
  'update_updated_at_column()',
];
const EXPECTED: Record<MigrationMode, string[]> = {
  'single-tenant': ['set_last_updated_timestamp()', 'update_document_url_by_filename(text,text)', 'update_updated_at_column()'],
  'multi-tenant': [...AUTHENTICATED_KEEPS, ...SERVICE_ROLE_ONLY].sort(),
};
const ALL = [...AUTHENTICATED_KEEPS, ...SERVICE_ROLE_ONLY].map((sig) => sig.slice(0, sig.indexOf('(')));

type Row = { sig: string; anon: boolean; authenticated: boolean; service_role: boolean; public_exec: boolean };

async function grants(db: PGlite): Promise<Row[]> {
  const result = await db.query<Row>(
    `SELECT p.proname || '(' || COALESCE((SELECT string_agg(format_type(t, NULL), ',' ORDER BY ord) FROM unnest(p.proargtypes) WITH ORDINALITY u(t, ord)), '') || ')' AS sig,
            has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
            has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
            has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role,
            COALESCE((SELECT bool_or(a.grantee = 0) FROM aclexplode(p.proacl) a WHERE a.privilege_type = 'EXECUTE'), true) AS public_exec
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = ANY($1::text[])
      ORDER BY 1`,
    [ALL],
  );
  return result.rows;
}

function assertClosed(rows: Row[], mode: MigrationMode): void {
  assert.deepEqual(rows.map((row) => row.sig), EXPECTED[mode]);
  for (const row of rows) {
    assert.equal(row.anon, false, `${row.sig} executable by anon`);
    assert.equal(row.public_exec, false, `${row.sig} executable by PUBLIC`);
    assert.equal(row.service_role, true, `${row.sig} not executable by service_role`);
    assert.equal(row.authenticated, AUTHENTICATED_KEEPS.includes(row.sig), `${row.sig} authenticated grant`);
  }
}

const OPEN = `
DO $open$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.proname = ANY(ARRAY[${ALL.map((name) => `'${name}'`).join(',')}])
  LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO PUBLIC, anon, authenticated', f);
  END LOOP;
END
$open$;
`;

for (const mode of ['single-tenant', 'multi-tenant'] as const) {
  describe(`1024 base invoker function grants (${mode})`, () => {
    test('a fresh install with hosted default function grants leaves none of the seven open to anon or PUBLIC', async () => {
      const fixture = await createEmptyFixtureDatabase({ deploymentMode: mode, supabaseFunctionDefaults: true });
      try {
        assertClosed(await grants(fixture.db), mode);
      } finally {
        await fixture.db.close();
      }
    });

    test('an upgraded database with the old open grants is closed by 1024 alone and by 0410 alone, and both re-apply cleanly', async () => {
      for (const file of [MIGRATION, GRANTS_MIGRATION]) {
        const fixture = await createEmptyFixtureDatabase({ deploymentMode: mode, supabaseFunctionDefaults: true });
        try {
          await fixture.db.exec(OPEN);
          const open = await grants(fixture.db);
          assert.ok(open.every((row) => row.anon), 'the simulated upgrade state is not open');
          assert.ok(migrationFiles(mode).includes(file), `${file} is not applied in ${mode}`);
          await applyMigrationFiles(fixture.db, [file]);
          assertClosed(await grants(fixture.db), mode);
          await applyMigrationFiles(fixture.db, [file]);
          assertClosed(await grants(fixture.db), mode);
        } finally {
          await fixture.db.close();
        }
      }
    });

    test('trigger functions still fire for a client after the revoke (EXECUTE is checked at CREATE TRIGGER, not when a row is written)', async () => {
      const fixture = await createEmptyFixtureDatabase({ deploymentMode: mode, supabaseFunctionDefaults: true });
      try {
        await fixture.db.exec(`
          CREATE TABLE public.qb_trigger_probe (id int PRIMARY KEY, updated_at timestamptz);
          CREATE TRIGGER qb_probe BEFORE UPDATE ON public.qb_trigger_probe FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
          GRANT SELECT, INSERT, UPDATE ON public.qb_trigger_probe TO authenticated;
          INSERT INTO public.qb_trigger_probe VALUES (1, NULL);
          SET ROLE authenticated;
          UPDATE public.qb_trigger_probe SET id = 1 WHERE id = 1;
          RESET ROLE;
        `);
        const { rows } = await fixture.db.query<{ set: boolean }>('SELECT updated_at IS NOT NULL AS set FROM public.qb_trigger_probe');
        assert.equal(rows[0]?.set, true);
      } finally {
        await fixture.db.close();
      }
    });
  });
}
