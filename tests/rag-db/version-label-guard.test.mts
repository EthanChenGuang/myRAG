import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// 1055: a signed-in owner (single-tenant) or organization member (multi-tenant) cannot change documents.version_label (0941) through the
// table; service_role and the rag_set_document_version_label setter still can, and ordinary edits of the owner still work. Neutral rows.

type Role = 'authenticated' | 'service_role';

const UPLOADER = '00000000-0000-4000-8000-0000000a5ea1';
const MEMBER = '00000000-0000-4000-8000-0000000a5ea2';
const ORG = '00000000-0000-4000-8000-0000000a5ee1';
const DOC = '00000000-0000-4000-8000-0000000a5ed1';

async function attempt(db: PGlite, role: Role, userId: string | null, sql: string): Promise<{ ok: boolean; message: string }> {
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', $2, false)", [userId ?? '', role]);
  await db.exec(`SET ROLE ${role}`);
  try {
    await db.query(sql);
    return { ok: true, message: '' };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  } finally {
    await db.exec('RESET ROLE');
    await db.query("SELECT set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', '', false)");
  }
}

async function label(db: PGlite): Promise<string | null> {
  const result = await db.query<{ version_label: string | null }>('SELECT version_label FROM documents WHERE id = $1', [DOC]);
  return result.rows[0]!.version_label;
}

for (const mode of ['single-tenant', 'multi-tenant'] as DeploymentMode[]) {
  describe(`client roles cannot change documents.version_label (${mode})`, () => {
    const multi = mode === 'multi-tenant';
    const actor = multi ? MEMBER : UPLOADER;
    let db: PGlite;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode, supabaseGrants: true })).db;
      await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'v1@example.invalid'), ($2, 'v2@example.invalid') ON CONFLICT DO NOTHING", [UPLOADER, MEMBER]);
      if (multi) {
        await db.query("INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, 'Org', 'org-version-label-guard', $2, false)", [ORG, UPLOADER]);
        await db.query("INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'owner'), ($1, $3, 'member')", [ORG, UPLOADER, MEMBER]);
        await db.query("INSERT INTO documents (id, filename, content, user_id, organization_id) VALUES ($1, 'doc.md', 'Neutral synthetic record.', $2, $3)", [DOC, UPLOADER, ORG]);
      } else {
        await db.query("INSERT INTO documents (id, filename, content) VALUES ($1, 'doc.md', 'Neutral synthetic record.')", [DOC]);
        await db.query('UPDATE documents SET user_id = $2 WHERE id = $1', [DOC, UPLOADER]);
      }
    });

    after(async () => {
      await db?.close();
    });

    test('the owner can still edit an ordinary column', async () => {
      const result = await attempt(db, 'authenticated', actor, `UPDATE documents SET filename = 'renamed.md' WHERE id = '${DOC}'`);
      assert.equal(result.ok, true, result.message);
    });

    test('authenticated cannot set documents.version_label', async () => {
      const result = await attempt(db, 'authenticated', actor, `UPDATE documents SET version_label = 'forged' WHERE id = '${DOC}'`);
      assert.equal(await label(db), null, `label changed (ok=${result.ok})`);
      assert.equal(result.ok, false, 'the statement must be refused');
      assert.match(result.message, /ingest state column version_label/);
    });

    test('service_role still writes the label, directly and through the setter', async () => {
      const direct = await attempt(db, 'service_role', null, `UPDATE documents SET version_label = 'v-direct' WHERE id = '${DOC}'`);
      assert.equal(direct.ok, true, direct.message);
      assert.equal(await label(db), 'v-direct');
      const tenant = await db.query<{ tenant_key: string }>('SELECT tenant_key FROM documents WHERE id = $1', [DOC]);
      const key = tenant.rows[0]!.tenant_key;
      const setter = await attempt(db, 'service_role', null, `SELECT public.rag_set_document_version_label('${key}', '${DOC}', 'v-setter')`);
      assert.equal(setter.ok, true, setter.message);
      assert.equal(await label(db), 'v-setter');
    });

    test('authenticated cannot clear a label set by the service role', async () => {
      const result = await attempt(db, 'authenticated', actor, `UPDATE documents SET version_label = NULL WHERE id = '${DOC}'`);
      assert.equal(result.ok, false, 'the statement must be refused');
      assert.equal(await label(db), 'v-setter');
    });

    test('1055 is idempotent', async () => {
      const sql = fs.readFileSync(new URL('../../supabase/migrations/1055_version_label_guard.sql', import.meta.url), 'utf8');
      await db.exec(sql);
      await db.exec(sql);
      const triggers = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM pg_trigger WHERE tgname = 'rag_guard_version_label'");
      assert.equal(triggers.rows[0]?.n, 1);
    });
  });
}
