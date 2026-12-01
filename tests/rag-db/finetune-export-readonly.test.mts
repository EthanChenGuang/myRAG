import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = path.join(REPO_ROOT, 'supabase/migrations/1020_finetune_export_volatile.sql');
const MODES: DeploymentMode[] = ['multi-tenant', 'single-tenant'];
const LEGACY = 'openai-3-small-1536';
const SIGNATURE = 'public.rag_finetune_export_vectors(text, text, text, uuid, integer)';

/**
 * PostgREST runs a STABLE or IMMUTABLE function in a read-only transaction and a VOLATILE one in a read-write transaction. The export
 * checks consent through rag_finetune_consent_for_export, which locks the consent rows FOR SHARE, so the export must be VOLATILE.
 */
async function postgrestCall(db: PGlite, tenant: string, limit: number): Promise<{ rows: number; error?: string }> {
  const volatility = (await db.query<{ v: string }>('SELECT provolatile AS v FROM pg_proc WHERE oid = to_regprocedure($1)', [SIGNATURE])).rows[0]?.v;
  await db.exec(volatility === 'v' ? 'BEGIN READ WRITE' : 'BEGIN READ ONLY');
  try {
    const result = await db.query('SELECT * FROM public.rag_finetune_export_vectors($1, $2, $3, NULL, $4)', [tenant, 'private', LEGACY, limit]);
    return { rows: result.rows.length };
  } catch (error) {
    return { rows: 0, error: error instanceof Error ? error.message : String(error) };
  } finally {
    await db.exec('ROLLBACK');
  }
}

for (const mode of MODES) {
  describe(`1020 fine-tune export runs under PostgREST transaction semantics (${mode})`, () => {
    let db: PGlite;
    let tenant: string;

    before(async () => {
      const fixture = await createEmptyFixtureDatabase({ deploymentMode: mode });
      db = fixture.db;
      tenant = mode === 'multi-tenant' ? `u:${fixture.fixtureUserId}` : 's:default';
      const documentId = crypto.randomUUID();
      if (mode === 'multi-tenant') {
        await db.query('INSERT INTO public.documents (id, filename, content, metadata, user_id) VALUES ($1, $2, $3, $4::jsonb, $5)', [
          documentId, 'readonly-export.md', 'A neutral synthetic paragraph.', '{}', fixture.fixtureUserId,
        ]);
      } else {
        await db.query('INSERT INTO public.documents (id, filename, content, metadata) VALUES ($1, $2, $3, $4::jsonb)', [
          documentId, 'readonly-export.md', 'A neutral synthetic paragraph.', '{}',
        ]);
      }
      for (let index = 0; index < 3; index += 1) {
        await db.query(
          "INSERT INTO public.document_chunks (id, document_id, content, chunk_index, metadata, embedding) VALUES ($1, $2, $3, $4, '{}'::jsonb, array_fill(0.02::float4, ARRAY[1536])::public.vector)",
          [crypto.randomUUID(), documentId, `A neutral synthetic sentence number ${index}.`, index],
        );
      }
      await db.query('SELECT * FROM public.rag_finetune_set_consent($1, $2, $3, $4)', [tenant, 'private', 'TICKET-1', 'op']);
    });

    after(async () => {
      await db?.close();
    });

    test('a read-only transaction refuses the FOR SHARE consent lock (the 25006 reproduction)', async () => {
      await db.exec('BEGIN READ ONLY');
      try {
        await assert.rejects(
          db.query('SELECT * FROM public.rag_finetune_consent_for_export(ARRAY[$1], $2)', [tenant, 'private']),
          /read-only transaction/,
        );
      } finally {
        await db.exec('ROLLBACK');
      }
    });

    test('rag_finetune_export_vectors is VOLATILE, so PostgREST gives it a read-write transaction', async () => {
      const row = (await db.query<{ v: string }>('SELECT provolatile AS v FROM pg_proc WHERE oid = to_regprocedure($1)', [SIGNATURE])).rows[0];
      assert.equal(row?.v, 'v');
    });

    test('an export page succeeds the way the CLI calls it through PostgREST', async () => {
      const result = await postgrestCall(db, tenant, 1);
      assert.equal(result.error, undefined);
      assert.equal(result.rows, 1);
    });

    test('a revoke still stops the export', async () => {
      await db.query('SELECT * FROM public.rag_finetune_set_consent($1, $2, $3, $4)', [tenant, 'none', null, 'op']);
      try {
        const result = await postgrestCall(db, tenant, 1);
        assert.match(result.error ?? '', /^export_refused: consent/);
      } finally {
        await db.query('SELECT * FROM public.rag_finetune_set_consent($1, $2, $3, $4)', [tenant, 'private', 'TICKET-1', 'op']);
      }
    });

    test('1020 is idempotent and keeps SECURITY DEFINER, the empty search_path and service_role-only grants', async () => {
      await db.exec(fs.readFileSync(FIX, 'utf8'));
      await db.exec(fs.readFileSync(FIX, 'utf8'));
      const row = (await db.query<{ v: string; definer: boolean; config: string[] | null; anon: boolean; authed: boolean; service: boolean }>(
        `SELECT p.provolatile AS v, p.prosecdef AS definer, p.proconfig AS config,
                has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
                has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authed,
                has_function_privilege('service_role', p.oid, 'EXECUTE') AS service
         FROM pg_proc p WHERE p.oid = to_regprocedure($1)`,
        [SIGNATURE],
      )).rows[0];
      assert.ok(row);
      assert.equal(row.v, 'v');
      assert.equal(row.definer, true);
      assert.ok((row.config ?? []).includes('search_path=""'), JSON.stringify(row.config));
      assert.equal(row.anon, false);
      assert.equal(row.authed, false);
      assert.equal(row.service, true);
      assert.equal((await postgrestCall(db, tenant, 2)).rows, 2);
    });
  });
}
