import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrations } from '../../eval/harness/migrations.mts';
import { LARGE_VERSION_WRITER_SIGNATURES, LARGE_VERSION_WRITER_TIMEOUT as WRITER_TIMEOUT } from '../helpers/large-version-writers.ts';

// 1031: a whole-version chunk UPDATE is a non-HOT update (is_current and status sit in partial index predicates), so every chunk is
// inserted into the HNSW index again; at about 3.4 ms a row the live 8 s role timeout ends near 2,400 chunks. PostgREST (12.2 and later)
// hoists a function's statement_timeout into the request transaction; a SET on a nested function does not move a running timer, so
// every writer the ingest path calls on a whole version, and every function that calls the publish from SQL, carries its own value.
// PGlite has no statement timer, so the behaviour test runs the PostgREST order (role timeout, then the hoisted function value) and the
// catalog test pins the values; the HNSW cost itself is measured in .planning/debug/large-version-publish-timeout.md.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const ADMIN = '00000000-0000-4000-8000-0000000031a1';
const CHUNKS = 3000;
const ROLE_TIMEOUT = '8s';
const MIGRATIONS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../supabase/migrations');
const EFFECTIVE_DATES_SETTER = 'rag_set_document_effective_dates(uuid,text,date,date,text,real,uuid)';


type Row = Record<string, unknown>;

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

/** The settings PostgREST hoists from a function's SET clause into the request transaction. */
async function hoisted(db: PGlite, signature: string): Promise<string | null> {
  const row = (
    await rows(db, `SELECT (SELECT c FROM unnest(p.proconfig) c WHERE c LIKE 'statement_timeout=%') AS t FROM pg_proc p WHERE p.oid = to_regprocedure($1)`, [
      signature,
    ])
  )[0];
  return row?.t ? String(row.t) : null;
}

/** One PostgREST RPC: role timeout first, then the hoisted function value, then the call, in one transaction. */
async function rpcLikePostgrest(db: PGlite, signature: string, sql: string, params: unknown[]): Promise<{ effective: string; result: Row[] }> {
  await db.exec('BEGIN');
  try {
    await db.exec(`SET LOCAL statement_timeout = '${ROLE_TIMEOUT}'`);
    const value = await hoisted(db, signature);
    if (value) await db.query(`SELECT set_config('statement_timeout', $1, true)`, [value.split('=')[1]]);
    const effective = String((await rows(db, 'SHOW statement_timeout'))[0]?.statement_timeout);
    const result = await rows(db, sql, params);
    await db.exec('COMMIT');
    return { effective, result };
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }
}

for (const mode of MODES) {
  describe(`1031 large-version writer timeouts (${mode})`, () => {
    let db: PGlite;
    let key: string;
    let userId: string | null;

    before(async () => {
      const fixture = await createEmptyFixtureDatabase({ deploymentMode: mode });
      await applyMigrations(fixture.db, mode);
      db = fixture.db;
      await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [ADMIN, 'admin@example.invalid']);
      await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [ADMIN]);
      key = mode === 'single-tenant' ? 's:default' : `u:${ADMIN}`;
      userId = mode === 'single-tenant' ? null : ADMIN;
    });

    after(async () => {
      await db?.close();
    });

    test(`every whole-version writer carries ${WRITER_TIMEOUT} next to its empty search_path [${mode}]`, async () => {
      for (const signature of LARGE_VERSION_WRITER_SIGNATURES) {
        const config = (await rows(db, 'SELECT proconfig FROM pg_proc WHERE oid = to_regprocedure($1)', [signature]))[0]?.proconfig as string[] | undefined;
        assert.ok(config, `${signature} exists`);
        assert.ok(config.includes(WRITER_TIMEOUT), `${signature}: ${JSON.stringify(config)}`);
        assert.ok(config.some((c) => c.replace(/\s/g, '') === 'search_path=""'), `${signature} keeps search_path: ${JSON.stringify(config)}`);
      }
    });

    test(`re-running 0807_effective_dates.sql drops the import origin and the timeout; the import-origin file brings both back [${mode}]`, async () => {
      const importFile = fs.readdirSync(MIGRATIONS_DIR).find((name) => name.endsWith('_effective_dates_import_origin.sql'));
      assert.ok(importFile, 'the effective_dates_import_origin migration exists');
      const docId = crypto.randomUUID();
      await db.query(
        `INSERT INTO documents (id, filename, content, user_id, is_current, status) VALUES ($1, 'rerun.md', 'neutral rerun sample', $2, true, 'ready')`,
        [docId, userId],
      );
      const call = (origin: string) =>
        db.query('SELECT * FROM rag_set_document_effective_dates($1::uuid, $2, $3::date, NULL::date, $4, NULL::real, NULL::uuid)', [docId, key, '2024-01-01', origin]);

      await db.exec(fs.readFileSync(path.join(MIGRATIONS_DIR, '0807_effective_dates.sql'), 'utf8'));
      assert.equal(await hoisted(db, EFFECTIVE_DATES_SETTER), null, '0807 alone resets the setter proconfig');
      await assert.rejects(call('import'), /invalid_origin/, 'after 0807 alone an import write is refused');

      await db.exec(fs.readFileSync(path.join(MIGRATIONS_DIR, importFile), 'utf8'));
      assert.equal(await hoisted(db, EFFECTIVE_DATES_SETTER), WRITER_TIMEOUT);
      const result = (await call('import')).rows as Row[];
      assert.equal(result[0]?.outcome, 'set');
      assert.equal(result[0]?.effective_dates_origin, 'import');
    });

    test(`a ${CHUNKS}-chunk version publishes and fails under the PostgREST timeout order [${mode}]`, async () => {
      async function begin(label: string): Promise<string> {
        const row = (
          await rows(
            db,
            `SELECT document_id FROM rag_begin_document_version($1, $2::uuid, NULL::uuid, 'config_upload', $3, $4, $5, 'general', 'fallback', 'general-1', 1)`,
            [key, userId, `large/${label}.md`, `${label}.md`, crypto.createHash('sha256').update(`${mode}-${label}`).digest('hex')],
          )
        )[0];
        assert.ok(row?.document_id);
        return String(row.document_id);
      }
      async function write(documentId: string): Promise<void> {
        const step = 500;
        for (let start = 0; start < CHUNKS; start += step) {
          const chunks = Array.from({ length: Math.min(step, CHUNKS - start) }, (_, i) => {
            const content = `large version neutral sentence ${start + i}`;
            return { chunk_index: start + i, content, lexical_text: content, metadata: {} };
          });
          await rows(db, 'SELECT * FROM rag_write_chunks(p_document_id => $1, p_tenant_key => $2, p_chunks => $3::jsonb, p_embeddings => NULL, p_final => $4, p_total => $5::int)', [
            documentId,
            key,
            JSON.stringify(chunks),
            start + step >= CHUNKS,
            CHUNKS,
          ]);
        }
      }

      const published = await begin('published');
      await write(published);
      const publish = await rpcLikePostgrest(db, 'rag_publish_document_version(uuid,text)', 'SELECT * FROM rag_publish_document_version($1, $2)', [published, key]);
      assert.equal(publish.effective, '1min', 'the publish runs under its own timeout, not the 8 s role timeout');
      assert.equal(publish.result[0]?.outcome, 'published');
      assert.deepEqual(
        await rows(db, 'SELECT is_current, status, count(*)::int AS n FROM document_chunks WHERE document_id = $1 GROUP BY 1, 2', [published]),
        [{ is_current: true, status: 'ready', n: CHUNKS }],
      );

      const failed = await begin('failed');
      await write(failed);
      const mark = await rpcLikePostgrest(db, 'rag_mark_document_failed(uuid,text,text)', 'SELECT * FROM rag_mark_document_failed($1, $2, $3)', [failed, key, 'publish_failed']);
      assert.equal(mark.effective, '1min');
      assert.deepEqual(await rows(db, 'SELECT status FROM documents WHERE id = $1', [failed]), [{ status: 'failed' }]);
    });
  });
}
