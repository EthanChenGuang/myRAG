import crypto from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// 1064 review WARN-3: client roles cannot write documents.identifiers_patterns_stamp (guard rag_guard_identifier_stamp, 0320 pattern);
// service_role and rag_stamp_document_identifiers still can, and the owner's ordinary edits still work. Neutral rows, hash-shaped stamps.

type Role = 'anon' | 'authenticated' | 'service_role';

const STAMP = `v1:${'a'.repeat(64)}`;
const FORGED = `v1:${'f'.repeat(64)}`;

function sqlState(error: unknown): string {
  return typeof (error as { code?: unknown } | null)?.code === 'string' ? (error as { code: string }).code : 'unknown';
}

async function attempt(db: PGlite, role: Role, sql: string, params: unknown[] = []): Promise<{ code: string | null; rows: number }> {
  const sub = role === 'authenticated' ? FIXTURE_USER_ID : '';
  await db.query(
    "SELECT set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', $2, false), set_config('request.jwt.claims', $3, false)",
    [sub, role, JSON.stringify(sub ? { sub, role } : { role })],
  );
  await db.exec(`SET ROLE ${role}`);
  try {
    const result = await db.query(sql, params);
    return { code: null, rows: result.affectedRows ?? 0 };
  } catch (error) {
    return { code: sqlState(error), rows: 0 };
  } finally {
    await db.exec('RESET ROLE');
    await db.query("SELECT set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', '', false), set_config('request.jwt.claims', '', false)");
  }
}

for (const mode of ['single-tenant', 'multi-tenant'] as DeploymentMode[]) {
  describe(`client roles cannot write documents.identifiers_patterns_stamp (${mode})`, () => {
    const doc = crypto.randomUUID();
    let db: PGlite;
    let tenant = '';

    const stamp = async (): Promise<string | null> =>
      ((await db.query<{ s: string | null }>('SELECT identifiers_patterns_stamp AS s FROM documents WHERE id = $1', [doc])).rows[0]?.s ?? null);

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode, supabaseGrants: true })).db;
      await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'stamp-guard@example.invalid') ON CONFLICT DO NOTHING", [FIXTURE_USER_ID]);
      await db.query(
        "INSERT INTO documents (id, filename, content, status, is_current, lineage_id, user_id) VALUES ($1, 'doc.md', 'Neutral synthetic record.', 'ready', true, $1, $2)",
        [doc, FIXTURE_USER_ID],
      );
      tenant = (await db.query<{ k: string }>('SELECT tenant_key AS k FROM documents WHERE id = $1', [doc])).rows[0]!.k;
    });

    after(async () => {
      await db?.close();
    });

    test('the owner can still edit an ordinary column', async () => {
      const result = await attempt(db, 'authenticated', "UPDATE documents SET filename = 'renamed.md' WHERE id = $1", [doc]);
      assert.deepEqual(result, { code: null, rows: 1 });
    });

    test('authenticated is refused with 42501 when setting the stamp', async () => {
      const result = await attempt(db, 'authenticated', 'UPDATE documents SET identifiers_patterns_stamp = $2 WHERE id = $1', [doc, FORGED]);
      assert.equal(result.code, '42501');
      assert.equal(await stamp(), null);
    });

    test('anon cannot set the stamp (no row reachable under RLS) and cannot insert a stamped row (42501)', async () => {
      const update = await attempt(db, 'anon', 'UPDATE documents SET identifiers_patterns_stamp = $2 WHERE id = $1', [doc, FORGED]);
      assert.ok(update.code === '42501' || (update.code === null && update.rows === 0), JSON.stringify(update));
      assert.equal(await stamp(), null);
      for (const role of ['anon', 'authenticated'] as const) {
        const insert = await attempt(
          db,
          role,
          "INSERT INTO documents (id, filename, content, user_id, identifiers_patterns_stamp) VALUES ($1, 'x.md', 'Neutral.', $2, $3)",
          [crypto.randomUUID(), FIXTURE_USER_ID, FORGED],
        );
        assert.equal(insert.code, '42501', role);
      }
    });

    test('service_role writes the stamp through rag_stamp_document_identifiers; authenticated cannot clear or change it', async () => {
      const setter = await attempt(db, 'service_role', 'SELECT public.rag_stamp_document_identifiers($1, $2, $3)', [tenant, doc, STAMP]);
      assert.equal(setter.code, null);
      assert.equal(await stamp(), STAMP);
      for (const value of [null, FORGED]) {
        const result = await attempt(db, 'authenticated', 'UPDATE documents SET identifiers_patterns_stamp = $2 WHERE id = $1', [doc, value]);
        assert.equal(result.code, '42501', String(value));
      }
      assert.equal(await stamp(), STAMP);
      const direct = await attempt(db, 'service_role', 'UPDATE documents SET identifiers_patterns_stamp = NULL WHERE id = $1', [doc]);
      assert.deepEqual(direct, { code: null, rows: 1 });
    });
  });
}
