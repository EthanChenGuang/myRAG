import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { pgliteClient } from '../helpers/pglite-rest-client.ts';
import { runLexstatsCli } from '../../src/lib/rag/lexical/stats-cli.ts';
import type { LexstatsDb } from '../../src/lib/rag/lexical/stats-admin.ts';

// 1042 (plan 04-53 Task 1): rag_lexstats_rebuild and rag_lexstats_check need 11.8-13.1 s at 63k chunks (about 119 s at 630k), so the 8 s
// role timeout ends them with 57014; a function-level statement_timeout of 120 s, which PostgREST 12.2+ hoists into the request
// transaction, lets them finish. PGlite has no statement timer, so the behaviour test replays the PostgREST order (role timeout, then the
// hoisted function value, in one transaction) and the catalog test pins the value; timings are in 04-53-RESEARCH.md.

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATION_0905 = path.join(REPO_ROOT, 'supabase/migrations/0905_lexical_cluster_df.sql');
const MIGRATION_1042 = path.join(REPO_ROOT, 'supabase/migrations/1042_lexstats_timeouts.sql');
const REBUILD = 'public.rag_lexstats_rebuild(text)';
const CHECK = 'public.rag_lexstats_check(text)';
const ROLE_TIMEOUT = '8s';
const OTHER_LEXSTATS = [
  'public.rag_lexstats_enable(text)',
  'public.rag_lexstats_disable(text)',
  'public.rag_lexstats_compact(text,integer)',
  'public.rag_lexstats_compact_all(integer)',
  'public.rag_lexstats_status(text)',
];

type Row = Record<string, unknown>;

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

async function proconfig(db: PGlite, signature: string): Promise<string[]> {
  const row = (await rows(db, 'SELECT proconfig FROM pg_proc WHERE oid = to_regprocedure($1)', [signature]))[0];
  assert.ok(row, `${signature} exists`);
  return [...((row.proconfig as string[] | null) ?? [])].sort();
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

function words(seed: number, n: number): string {
  return Array.from({ length: n }, (_, i) => `w${(seed * 7 + i * 3) % 17}`).join(' ');
}

async function seed(db: PGlite, seedValue: number, count: number): Promise<void> {
  const docId = crypto.randomUUID();
  await db.query("INSERT INTO public.documents (id, filename, content, metadata, user_id) VALUES ($1, $2, 'neutral sample', '{}'::jsonb, $3::uuid)", [
    docId,
    `lexstats-timeout-${docId}.txt`,
    FIXTURE_USER_ID,
  ]);
  for (let i = 0; i < count; i++) {
    await db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, status, is_current, chunking_profile_id)
       VALUES ($1, $2, 'neutral sample', '{}'::jsonb, $3, $4, 'en', 'ready', true, 'legacy')`,
      [crypto.randomUUID(), docId, i, words(seedValue + i, 3 + (i % 4))],
    );
  }
}

async function count(db: PGlite, table: string, key: string): Promise<number> {
  return Number((await rows(db, `SELECT count(*)::int AS n FROM public.${table} WHERE tenant_key = $1`, [key]))[0]?.n);
}

async function state(db: PGlite, key: string): Promise<string | null> {
  const row = (await rows(db, 'SELECT status::text AS s FROM public.rag_lexical_stats_state WHERE tenant_key = $1', [key]))[0];
  return row ? String(row.s) : null;
}

for (const mode of MODES) {
  describe(`1042 lexstats statement_timeout (${mode})`, () => {
    let db: PGlite;
    const key = mode === 'single-tenant' ? 's:default' : `u:${FIXTURE_USER_ID}`;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'fixture-user@example.invalid') ON CONFLICT DO NOTHING", [FIXTURE_USER_ID]);
    });

    after(async () => {
      await db?.close();
    });

    test(`rebuild and check carry statement_timeout=120s next to the empty search_path; the other lexstats functions do not [${mode}]`, async () => {
      for (const signature of [REBUILD, CHECK]) {
        assert.deepEqual(await proconfig(db, signature), ['search_path=""', 'statement_timeout=120s'], signature);
      }
      for (const signature of OTHER_LEXSTATS) {
        assert.deepEqual(await proconfig(db, signature), ['search_path=""'], signature);
      }
    });

    test(`in the PostgREST order (8s role timeout, then the hoisted value) rebuild and check run under 2min and succeed [${mode}]`, async () => {
      await seed(db, 1, 6);
      await db.query('SELECT public.rag_lexstats_enable($1)', [key]);
      const rebuild = await rpcLikePostgrest(db, REBUILD, 'SELECT public.rag_lexstats_rebuild($1) AS r', [key]);
      assert.equal(rebuild.effective, '2min');
      const check = await rpcLikePostgrest(db, CHECK, 'SELECT public.rag_lexstats_check($1) AS r', [key]);
      assert.equal(check.effective, '2min');
      assert.equal((check.result[0]?.r as { clean?: boolean })?.clean, true, JSON.stringify(check.result[0]?.r));
      const status = await rpcLikePostgrest(db, 'public.rag_lexstats_status(text)', 'SELECT 1', []);
      assert.equal(status.effective, ROLE_TIMEOUT, 'a function without its own value keeps the role timeout');
      await db.query('SELECT public.rag_lexstats_disable($1)', [key]);
      await db.exec('DELETE FROM public.document_chunks; DELETE FROM public.documents;');
    });

    test(`a tenant left at building by a failed enable recovers by running enable again, without disable [${mode}]`, async () => {
      await seed(db, 2, 8);
      await db.query('SELECT public.rag_lexstats_enable($1)', [key]);
      assert.equal(await state(db, key), 'building');
      for (const table of ['rag_lexical_df', 'rag_lexical_corpus', 'rag_lexical_stats_pending']) {
        assert.equal(await count(db, table, key), 0, `${table} empty after enable`);
      }
      await db.exec('BEGIN');
      await db.query('SELECT public.rag_lexstats_rebuild($1)', [key]);
      await db.exec('ROLLBACK');
      assert.equal(await state(db, key), 'building', 'a rebuild that ends in 57014 leaves the state as it was');
      assert.equal(await count(db, 'rag_lexical_df', key), 0);
      assert.equal(await count(db, 'rag_lexical_corpus', key), 0);
      await seed(db, 3, 3);
      assert.ok((await count(db, 'rag_lexical_stats_pending', key)) > 0, 'chunk writes while building queue pending rows');

      const out: string[] = [];
      const err: string[] = [];
      const client = pgliteClient(db, { role: 'service_role', label: 'lexstats', calls: [] });
      const code = await runLexstatsCli(['enable', '--tenant', key], { out: (l) => out.push(l), err: (l) => err.push(l) }, {
        db: client as unknown as LexstatsDb,
        scoringMode: 'bm25',
      });
      assert.equal(code, 0, err.join('\n'));
      assert.equal(await state(db, key), 'ready');
      const check = (await rows(db, 'SELECT public.rag_lexstats_check($1) AS r', [key]))[0]?.r as { clean?: boolean };
      assert.equal(check?.clean, true, JSON.stringify(check));
      const hits = await rows(db, "SELECT chunk_id FROM public.rag_bm25_search_chunks($1, 'openai-3-small-1536', NULL, ARRAY['w1'], 10)", [key]);
      assert.ok(hits.length > 0, 'BM25 serves the recovered tenant');
    });
  });

  describe(`1042 re-run rule (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
    });

    after(async () => {
      await db?.close();
    });

    test(`re-running 0905 drops the timeout, re-running 1042 restores it, and applying 1042 twice is a no-op [${mode}]`, async () => {
      await db.exec(fs.readFileSync(MIGRATION_0905, 'utf8'));
      for (const signature of [REBUILD, CHECK]) assert.deepEqual(await proconfig(db, signature), ['search_path=""'], `${signature} after 0905`);
      await db.exec(fs.readFileSync(MIGRATION_1042, 'utf8'));
      const once = await Promise.all([REBUILD, CHECK].map((s) => proconfig(db, s)));
      await db.exec(fs.readFileSync(MIGRATION_1042, 'utf8'));
      const twice = await Promise.all([REBUILD, CHECK].map((s) => proconfig(db, s)));
      assert.deepEqual(once, [
        ['search_path=""', 'statement_timeout=120s'],
        ['search_path=""', 'statement_timeout=120s'],
      ]);
      assert.deepEqual(twice, once);
    });

    test(`1042 stops with 55000 when a function is missing [${mode}]`, async () => {
      await db.exec('DROP FUNCTION public.rag_lexstats_check(text)');
      await assert.rejects(db.exec(fs.readFileSync(MIGRATION_1042, 'utf8')), (e: { code?: string; message?: string }) => {
        assert.equal(e.code, '55000');
        assert.match(String(e.message), /apply 0905 first/);
        return true;
      });
      await db.exec('ROLLBACK').catch(() => undefined);
    });
  });
}
