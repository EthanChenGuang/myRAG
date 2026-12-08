import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrations } from '../../eval/harness/migrations.mts';

// 1044 (quick search-rpc-timeout): the app gives the search stage 15 s, but an abandoned search kept running in Postgres (medical:
// mean 33.5 s, max 77 s, service_role statement_timeout 300 s), and the orphans piled up. Every overload of the retrieval search RPCs
// now carries statement_timeout = '15s', which PostgREST 12.2+ hoists into the request transaction, so Postgres cancels a search the
// app has already given up on with 57014. PGlite has no statement timer: the PGlite tests pin the catalog value and replay the PostgREST
// order (role timeout, then the hoisted value); the cancel itself (57014) runs on a real Postgres when RAG_DB_TEST_PG_URL points at a
// loopback server (never a hosted database).

const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATION_1044 = path.join(REPO_ROOT, 'supabase/migrations/1044_search_rpc_statement_timeout.sql');
const SEARCH_RPCS = [
  'hybrid_search_chunks',
  'rag_bm25_search_chunks',
  'hybrid_search_translations',
  'match_chunks_by_profile',
  'match_document_chunks',
  'match_documents_by_workspace',
];
const EXPECTED_BY_MODE: Record<DeploymentMode, string[]> = {
  'single-tenant': ['hybrid_search_chunks', 'hybrid_search_translations', 'match_chunks_by_profile', 'match_document_chunks', 'rag_bm25_search_chunks'],
  'multi-tenant': [
    'hybrid_search_chunks',
    'hybrid_search_translations',
    'match_chunks_by_profile',
    'match_document_chunks',
    'match_documents_by_workspace',
    'rag_bm25_search_chunks',
  ],
};
const SEARCH_TIMEOUT = '15s';
const UNTOUCHED = ['public.rag_list_chunking_profiles()', 'public.rag_fetch_parents(text,uuid[],text[],boolean)'];

type Row = Record<string, unknown>;

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

async function searchFunctions(db: PGlite): Promise<Array<{ sig: string; name: string; config: string[] }>> {
  const found = await rows(
    db,
    `SELECT p.oid::regprocedure::text AS sig, p.proname AS name, coalesce(p.proconfig, '{}') AS config
       FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = ANY($1) ORDER BY 1`,
    [SEARCH_RPCS],
  );
  return found.map((row) => ({ sig: String(row.sig), name: String(row.name), config: [...(row.config as string[])].sort() }));
}

async function hoisted(db: PGlite, signature: string): Promise<string | null> {
  const row = (
    await rows(db, `SELECT (SELECT c FROM unnest(p.proconfig) c WHERE c LIKE 'statement_timeout=%') AS t FROM pg_proc p WHERE p.oid = to_regprocedure($1)`, [
      signature,
    ])
  )[0];
  return row?.t ? String(row.t).split('=')[1] : null;
}

/** The statement_timeout a PostgREST RPC runs under: the impersonated role's value, then the function's hoisted value. */
async function effectiveTimeout(db: PGlite, signature: string, roleTimeout: string): Promise<string> {
  await db.exec('BEGIN');
  try {
    await db.query(`SELECT set_config('statement_timeout', $1, true)`, [roleTimeout]);
    const value = await hoisted(db, signature);
    if (value) await db.query(`SELECT set_config('statement_timeout', $1, true)`, [value]);
    return String((await rows(db, 'SHOW statement_timeout'))[0]?.statement_timeout);
  } finally {
    await db.exec('ROLLBACK');
  }
}

for (const mode of MODES) {
  describe(`1044 search RPC statement_timeout (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      const fixture = await createEmptyFixtureDatabase({ deploymentMode: mode });
      await applyMigrations(fixture.db, mode);
      db = fixture.db;
    });

    after(async () => {
      await db?.close();
    });

    test(`every overload of the search RPCs carries statement_timeout=${SEARCH_TIMEOUT} next to its empty search_path [${mode}]`, async () => {
      const found = await searchFunctions(db);
      assert.deepEqual([...new Set(found.map((f) => f.name))].sort(), EXPECTED_BY_MODE[mode]);
      for (const fn of found) {
        assert.deepEqual(fn.config, ['search_path=""', `statement_timeout=${SEARCH_TIMEOUT}`], fn.sig);
      }
    });

    test(`in the PostgREST order the search RPCs run under ${SEARCH_TIMEOUT} whatever the role value; other RPCs keep the role value [${mode}]`, async () => {
      for (const fn of await searchFunctions(db)) {
        assert.equal(await effectiveTimeout(db, fn.sig, '300s'), SEARCH_TIMEOUT, `${fn.sig} under a 300 s service_role`);
        assert.equal(await effectiveTimeout(db, fn.sig, '8s'), SEARCH_TIMEOUT, `${fn.sig} under the 8 s authenticator value`);
      }
      for (const signature of UNTOUCHED) {
        assert.ok((await rows(db, 'SELECT to_regprocedure($1) AS p', [signature]))[0]?.p, `${signature} exists`);
        assert.equal(await effectiveTimeout(db, signature, '300s'), '5min', `${signature} keeps the role timeout`);
      }
    });

    test(`ALTER changes only proconfig: the security mode and volatility of every search RPC are unchanged [${mode}]`, async () => {
      const found = await rows(
        db,
        `SELECT p.proname AS name, bool_or(p.prosecdef) AS definer, string_agg(DISTINCT p.provolatile::text, '') AS vol
           FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = ANY($1) GROUP BY 1 ORDER BY 1`,
        [SEARCH_RPCS],
      );
      for (const row of found) assert.equal(row.vol, 'v', String(row.name));
      const definers = found.filter((row) => row.definer === true).map((row) => String(row.name));
      assert.deepEqual(definers, mode === 'multi-tenant' ? ['match_chunks_by_profile', 'match_documents_by_workspace'] : ['match_chunks_by_profile']);
    });

    test(`re-running a file that redefines a search RPC drops its timeout, re-running 1044 restores it, and 1044 twice is a no-op [${mode}]`, async () => {
      await db.exec('ALTER FUNCTION public.match_chunks_by_profile(text,text,integer,public.halfvec,integer,double precision,boolean,text[],boolean) RESET statement_timeout');
      const dropped = (await searchFunctions(db)).find((fn) => fn.name === 'match_chunks_by_profile');
      assert.deepEqual(dropped?.config, ['search_path=""']);
      await db.exec(fs.readFileSync(MIGRATION_1044, 'utf8'));
      const once = await searchFunctions(db);
      await db.exec(fs.readFileSync(MIGRATION_1044, 'utf8'));
      const twice = await searchFunctions(db);
      assert.deepEqual(twice, once);
      for (const fn of once) assert.deepEqual(fn.config, ['search_path=""', `statement_timeout=${SEARCH_TIMEOUT}`], fn.sig);
    });
  });
}

describe('1044 precheck', () => {
  test('1044 stops with 55000 when hybrid_search_chunks is missing', async () => {
    const { db } = await createEmptyFixtureDatabase({ deploymentMode: 'single-tenant' });
    try {
      const signatures = (await rows(db, `SELECT p.oid::regprocedure::text AS sig FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = 'hybrid_search_chunks'`)).map(
        (row) => String(row.sig),
      );
      for (const signature of signatures) await db.exec(`DROP FUNCTION public.${signature} CASCADE`);
      await assert.rejects(db.exec(fs.readFileSync(MIGRATION_1044, 'utf8')), (e: { code?: string; message?: string }) => {
        assert.equal(e.code, '55000');
        assert.match(String(e.message), /hybrid_search_chunks is missing/);
        return true;
      });
      await db.exec('ROLLBACK').catch(() => undefined);
    } finally {
      await db.close();
    }
  });
});

// The cancel itself: PGlite has no timer, so this block runs only against a loopback Postgres named by RAG_DB_TEST_PG_URL. It installs a
// stand-in that carries the same SET clause as 1044 and calls it the way PostgREST does (role value, then the hoisted value, in one
// transaction): the call ends with 57014; under the role value alone (no hoisted value) the same call completes.
const PG_URL = process.env.RAG_DB_TEST_PG_URL ?? '';
interface PgClient {
  connect(): Promise<void>;
  end(): Promise<void>;
  query(sql: string, params?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
}
const LOOPBACK = /^postgres(?:ql)?:\/\/[^@]*@(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\//;

describe('1044 statement_timeout cancels a hoisted call with 57014 (real Postgres)', { skip: PG_URL && LOOPBACK.test(PG_URL) ? false : 'RAG_DB_TEST_PG_URL unset or not loopback' }, () => {
  test('hoisted 200ms cancels a 2 s search stand-in with 57014; without hoisting it completes', async () => {
    const moduleName = 'pg';
    const pg = ((await import(moduleName)) as { default: { Client: new (options: { connectionString: string }) => PgClient } }).default;
    const client = new pg.Client({ connectionString: PG_URL });
    await client.connect();
    try {
      await client.query('CREATE SCHEMA IF NOT EXISTS rag_1044_probe');
      await client.query(`CREATE OR REPLACE FUNCTION rag_1044_probe.search_stand_in() RETURNS TABLE(n int) LANGUAGE plpgsql SET search_path = '' SET statement_timeout = '200ms'
        AS $f$ BEGIN PERFORM pg_catalog.pg_sleep(2); RETURN QUERY SELECT 1; END $f$`);
      const value = (
        await client.query(`SELECT (SELECT c FROM unnest(p.proconfig) c WHERE c LIKE 'statement_timeout=%') AS t FROM pg_proc p WHERE p.oid = 'rag_1044_probe.search_stand_in()'::regprocedure`)
      ).rows[0]?.t as string;
      await client.query('BEGIN');
      await client.query(`SELECT set_config('statement_timeout', '300s', true)`);
      await client.query(`SELECT set_config('statement_timeout', $1, true)`, [value.split('=')[1]]);
      await assert.rejects(client.query('SELECT * FROM rag_1044_probe.search_stand_in()'), (e: { code?: string }) => {
        assert.equal(e.code, '57014');
        return true;
      });
      await client.query('ROLLBACK');
      await client.query('BEGIN');
      await client.query(`SELECT set_config('statement_timeout', '300s', true)`);
      const done = await client.query('SELECT * FROM rag_1044_probe.search_stand_in()');
      assert.equal(done.rows[0]?.n, 1, 'a SET clause alone does not move the running statement timer; PostgREST hoisting is what applies it');
      await client.query('ROLLBACK');
    } finally {
      await client.query('DROP SCHEMA IF EXISTS rag_1044_probe CASCADE').catch(() => undefined);
      await client.end();
    }
  });
});
