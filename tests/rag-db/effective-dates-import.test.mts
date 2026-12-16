import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { createFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';
import { TWO_TENANT_IDS, createTwoTenantDatabase } from '../../eval/harness/two-tenant.mts';
import { writerProconfig } from '../helpers/large-version-writers.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATIONS_DIR = path.join(REPO_ROOT, 'supabase/migrations');
const MIGRATION_NAME = fs.readdirSync(MIGRATIONS_DIR).find((name) => name.endsWith('_effective_dates_import_origin.sql'));
const TOKEN = 'impwindowprobe';
const TENANT_A = `u:${TWO_TENANT_IDS.userA}`;
const TENANT_B = `u:${TWO_TENANT_IDS.userB}`;

type Row = Record<string, unknown>;

const vec = (text: string): string => `[${embedText(text).join(',')}]`;

function migrationSql(): string {
  assert.ok(MIGRATION_NAME, 'the effective_dates_import_origin migration exists');
  return fs.readFileSync(path.join(MIGRATIONS_DIR, MIGRATION_NAME), 'utf8');
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

async function failure(db: PGlite, sql: string, params: unknown[] = []): Promise<string | null> {
  try {
    await db.query(sql, params);
    return null;
  } catch (error) {
    return messageOf(error);
  }
}

async function asRole<T>(db: PGlite, role: 'anon' | 'authenticated' | 'service_role', run: () => Promise<T>): Promise<T> {
  await db.exec(`SET ROLE ${role}`);
  try {
    return await run();
  } finally {
    await db.exec('RESET ROLE');
  }
}

const SET_SQL = `SELECT * FROM rag_set_document_effective_dates($1::uuid, $2, $3::date, $4::date, $5, $6::real, $7::uuid)`;

function setDates(db: PGlite, documentId: string, tenantKey: string, from: string | null, to: string | null, origin: string, confidence: number | null, actor: string | null) {
  return rows(db, SET_SQL, [documentId, tenantKey, from, to, origin, confidence, actor]);
}

const PROPOSE_SQL = `SELECT * FROM rag_propose_document_effective_dates($1::uuid, $2, $3::date, $4::date, $5::real, $6, $7)`;

function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

async function seedDocument(db: PGlite, userId: string | null, tenantKey: string, label: string, chunks = 2): Promise<string> {
  const docId = crypto.randomUUID();
  await db.query(
    `INSERT INTO documents (id, filename, content, user_id, is_current, status, ingest_fingerprint)
     VALUES ($1, $2, $3, $4, true, 'ready', $5)`,
    [docId, `${label}.md`, `${TOKEN} ${label}`, userId, `fp-${docId}`],
  );
  for (let index = 0; index < chunks; index += 1) {
    const text = `${TOKEN} ${label} neutral sample sentence ${index}`;
    await db.query(
      `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, chunk_index, is_current, status)
       VALUES ($1, $2, $3, $4::vector, $3, $5, $6, true, 'ready')`,
      [crypto.randomUUID(), docId, text, vec(text), tenantKey, index],
    );
  }
  return docId;
}

async function documentRow(db: PGlite, docId: string): Promise<Row> {
  const found = await rows(db, `SELECT effective_from, effective_to, effective_dates_origin, effective_dates_confidence, metadata FROM documents WHERE id = $1`, [docId]);
  assert.equal(found.length, 1);
  return found[0] as Row;
}

async function chunkDates(db: PGlite, docId: string): Promise<Array<[string | null, string | null]>> {
  return (await rows(db, 'SELECT effective_from, effective_to FROM document_chunks WHERE document_id = $1 ORDER BY chunk_index', [docId])).map((row) => [
    iso(row.effective_from),
    iso(row.effective_to),
  ]);
}

async function insertCacheRow(db: PGlite, tenantKey: string, documentId: string): Promise<string> {
  const result = await rows(
    db,
    `INSERT INTO public.rag_semantic_cache (tenant_key, key_hash, embedding_profile_id, embedding, query_text_masked, answer, source_versions, is_refusal, expires_at)
     VALUES ($1, $2, 'p1', '[1,0,0]'::halfvec, 'masked query placeholder', '{}'::jsonb, $3::jsonb, false, now() + interval '1 hour') RETURNING id`,
    [tenantKey, crypto.randomUUID(), JSON.stringify([{ document_id: documentId, version: 1 }])],
  );
  return String(result[0]?.id);
}

async function catalogSnapshot(db: PGlite): Promise<Row[]> {
  return rows(
    db,
    `SELECT 'check' AS kind, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'documents_effective_dates_origin_values'
     UNION ALL
     SELECT 'fn', pg_get_functiondef(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname IN ('rag_set_document_effective_dates', 'rag_propose_document_effective_dates')
     ORDER BY 1, 2`,
  );
}

interface Mode {
  label: string;
  open: () => Promise<PGlite>;
  tenant: string;
  userId: string | null;
  admin: () => string;
}

function sharedCases(mode: Mode): void {
  let db: PGlite;

  before(async () => {
    db = await mode.open();
  });

  after(async () => {
    await db?.close();
  });

  const seed = (label: string, chunks = 2) => seedDocument(db, mode.userId, mode.tenant, `${label}-${crypto.randomUUID().slice(0, 8)}`, chunks);

  test(`the origin check names extracted, admin and import and still refuses any other value [${mode.label}]`, async () => {
    const def = String((await rows(db, `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'documents_effective_dates_origin_values'`))[0]?.def);
    for (const origin of ['extracted', 'admin', 'import']) assert.ok(def.includes(`'${origin}'`), `${origin} in ${def}`);
    const docId = await seed('check');
    assert.match(String(await failure(db, `UPDATE documents SET effective_dates_origin = 'other' WHERE id = $1`, [docId])), /documents_effective_dates_origin_values/);
  });

  test(`a service-path import write stores origin import with no confidence on the document and every chunk [${mode.label}]`, async () => {
    const docId = await seed('import-write');
    const cacheId = await insertCacheRow(db, mode.tenant, docId);
    const result = await asRole(db, 'service_role', () => setDates(db, docId, mode.tenant, '2024-01-01', '2024-12-31', 'import', null, null));
    assert.equal(result.length, 1);
    assert.equal(result[0]?.outcome, 'set');
    assert.equal(result[0]?.effective_dates_origin, 'import');
    assert.equal(result[0]?.effective_dates_confidence, null);
    assert.equal(result[0]?.chunks_updated, 2);
    const row = await documentRow(db, docId);
    assert.equal(iso(row.effective_from), '2024-01-01');
    assert.equal(iso(row.effective_to), '2024-12-31');
    assert.equal(row.effective_dates_origin, 'import');
    assert.equal(row.effective_dates_confidence, null);
    assert.equal((row.metadata as Row | null)?.effective_date_proposal, undefined);
    assert.deepEqual(await chunkDates(db, docId), [
      ['2024-01-01', '2024-12-31'],
      ['2024-01-01', '2024-12-31'],
    ]);
    assert.equal((await rows(db, 'SELECT 1 FROM rag_semantic_cache WHERE id = $1', [cacheId])).length, 0, 'the cache row naming the document is gone');
  });

  test(`an open end and an open start are stored as given [${mode.label}]`, async () => {
    const openEnd = await seed('open-end', 1);
    await setDates(db, openEnd, mode.tenant, '2024-03-01', null, 'import', null, null);
    assert.deepEqual(await chunkDates(db, openEnd), [['2024-03-01', null]]);
    const openStart = await seed('open-start', 1);
    await setDates(db, openStart, mode.tenant, null, '2024-09-30', 'import', null, null);
    assert.deepEqual(await chunkDates(db, openStart), [[null, '2024-09-30']]);
    assert.equal((await documentRow(db, openStart)).effective_dates_origin, 'import');
  });

  test(`import then extracted: the extracted write returns kept_import and changes nothing [${mode.label}]`, async () => {
    const docId = await seed('import-extracted');
    await setDates(db, docId, mode.tenant, '2024-01-01', '2024-12-31', 'import', null, null);
    const result = await setDates(db, docId, mode.tenant, '2020-01-01', '2020-06-30', 'extracted', 0.95, null);
    assert.equal(result[0]?.outcome, 'kept_import');
    assert.equal(result[0]?.chunks_updated, 0);
    const row = await documentRow(db, docId);
    assert.equal(iso(row.effective_from), '2024-01-01');
    assert.equal(iso(row.effective_to), '2024-12-31');
    assert.equal(row.effective_dates_origin, 'import');
    assert.equal(row.effective_dates_confidence, null);
    assert.deepEqual(await chunkDates(db, docId), [
      ['2024-01-01', '2024-12-31'],
      ['2024-01-01', '2024-12-31'],
    ]);
  });

  test(`import then proposal: the proposal returns kept_import and stores nothing [${mode.label}]`, async () => {
    const docId = await seed('import-proposal');
    await setDates(db, docId, mode.tenant, '2024-01-01', null, 'import', null, null);
    const proposed = await rows(db, PROPOSE_SQL, [docId, mode.tenant, '2027-01-01', null, 0.9, 'neutral evidence line', 'awaiting_confirmation']);
    assert.equal(proposed[0]?.outcome, 'kept_import');
    const row = await documentRow(db, docId);
    assert.equal((row.metadata as Row | null)?.effective_date_proposal, undefined);
    assert.equal(iso(row.effective_from), '2024-01-01');
  });

  test(`admin then import: the import write returns kept_admin and changes nothing [${mode.label}]`, async () => {
    const docId = await seed('admin-import');
    await setDates(db, docId, mode.tenant, '2025-02-01', null, 'admin', null, mode.admin());
    const result = await setDates(db, docId, mode.tenant, '2024-01-01', '2024-12-31', 'import', null, null);
    assert.equal(result[0]?.outcome, 'kept_admin');
    assert.equal(result[0]?.chunks_updated, 0);
    const row = await documentRow(db, docId);
    assert.equal(iso(row.effective_from), '2025-02-01');
    assert.equal(row.effective_to, null);
    assert.equal(row.effective_dates_origin, 'admin');
    assert.deepEqual(await chunkDates(db, docId), [
      ['2025-02-01', null],
      ['2025-02-01', null],
    ]);
  });

  test(`import then admin: the admin write replaces the import and writes one audit row [${mode.label}]`, async () => {
    const docId = await seed('import-admin');
    await setDates(db, docId, mode.tenant, '2024-01-01', '2024-12-31', 'import', null, null);
    const result = await setDates(db, docId, mode.tenant, '2025-05-01', '2025-05-31', 'admin', null, mode.admin());
    assert.equal(result[0]?.outcome, 'set');
    const row = await documentRow(db, docId);
    assert.equal(row.effective_dates_origin, 'admin');
    assert.equal(iso(row.effective_from), '2025-05-01');
    assert.deepEqual(await chunkDates(db, docId), [
      ['2025-05-01', '2025-05-31'],
      ['2025-05-01', '2025-05-31'],
    ]);
    const audit = await rows(db, `SELECT count(*)::int AS n FROM rag_admin_audit WHERE action = 'set_effective_dates' AND document_id = $1`, [docId]);
    assert.equal(audit[0]?.n, 1);
  });

  test(`extracted then import and import then import: the later import replaces the dates [${mode.label}]`, async () => {
    const docId = await seed('extracted-import', 1);
    await setDates(db, docId, mode.tenant, '2020-01-01', null, 'extracted', 0.8, null);
    let result = await setDates(db, docId, mode.tenant, '2024-01-01', '2024-12-31', 'import', null, null);
    assert.equal(result[0]?.outcome, 'set');
    let row = await documentRow(db, docId);
    assert.equal(row.effective_dates_origin, 'import');
    assert.equal(row.effective_dates_confidence, null);
    assert.deepEqual(await chunkDates(db, docId), [['2024-01-01', '2024-12-31']]);
    result = await setDates(db, docId, mode.tenant, '2025-01-01', null, 'import', null, null);
    assert.equal(result[0]?.outcome, 'set');
    row = await documentRow(db, docId);
    assert.equal(row.effective_dates_origin, 'import');
    assert.deepEqual(await chunkDates(db, docId), [['2025-01-01', null]]);
  });

  test(`refusals use the existing words and store nothing [${mode.label}]`, async () => {
    const docId = await seed('refusals', 1);
    assert.match(String(await failure(db, SET_SQL, [docId, mode.tenant, '2024-01-01', null, 'import', null, mode.admin()])), /^invalid_origin/);
    assert.match(String(await failure(db, SET_SQL, [docId, mode.tenant, '2024-01-01', null, 'import', 0.5, null])), /^invalid_confidence/);
    assert.match(String(await failure(db, SET_SQL, [docId, mode.tenant, '2024-01-01', null, 'other', null, null])), /^invalid_origin/);
    assert.match(String(await failure(db, SET_SQL, [docId, mode.tenant, '2024-02-01', '2024-01-01', 'import', null, null])), /^invalid_window/);
    const row = await documentRow(db, docId);
    assert.equal(row.effective_from, null);
    assert.equal(row.effective_dates_origin, null);
    assert.deepEqual(await chunkDates(db, docId), [[null, null]]);
    const deleted = await seed('deleted', 1);
    await db.query(`UPDATE documents SET status = 'deleted', is_current = false WHERE id = $1`, [deleted]);
    assert.match(String(await failure(db, SET_SQL, [deleted, mode.tenant, '2024-01-01', null, 'import', null, null])), /^not_found/);
  });

  test(`anon and authenticated cannot execute either function; service_role can [${mode.label}]`, async () => {
    const docId = await seed('grants', 1);
    const calls = [
      [SET_SQL, [docId, mode.tenant, '2024-01-01', null, 'import', null, null]],
      [PROPOSE_SQL, [docId, mode.tenant, '2024-01-01', null, 0.9, 'q', 'low_confidence']],
    ] as const;
    for (const role of ['anon', 'authenticated'] as const) {
      for (const [sql, params] of calls) {
        const message = await asRole(db, role, () => failure(db, sql, [...params]));
        assert.match(String(message), /permission denied/, `${role}: ${sql.slice(0, 50)}`);
      }
    }
    const ran = await asRole(db, 'service_role', () => setDates(db, docId, mode.tenant, '2024-01-01', null, 'import', null, null));
    assert.equal(ran[0]?.outcome, 'set');
  });

  test(`catalog: the setter is SECURITY DEFINER with the 60 s timeout, the proposer SECURITY INVOKER, signatures unchanged [${mode.label}]`, async () => {
    const found = await rows(
      db,
      `SELECT p.proname, p.prosecdef, p.proconfig, pg_get_function_identity_arguments(p.oid) AS args FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public' AND p.proname IN ('rag_set_document_effective_dates', 'rag_propose_document_effective_dates') ORDER BY p.proname`,
    );
    assert.equal(found.length, 2);
    const [propose, setter] = found as [Row, Row];
    assert.equal(setter.proname, 'rag_set_document_effective_dates');
    assert.equal(setter.prosecdef, true);
    assert.deepEqual(setter.proconfig, writerProconfig('rag_set_document_effective_dates'));
    assert.deepEqual(setter.proconfig, ['search_path=""', 'statement_timeout=60s']);
    assert.equal(
      String(setter.args).replace(/p_\w+ /g, '').replace(/ DEFAULT NULL::\w+/g, ''),
      'uuid, text, date, date, text, real, uuid',
    );
    assert.equal(propose.proname, 'rag_propose_document_effective_dates');
    assert.equal(propose.prosecdef, false);
    assert.deepEqual(propose.proconfig, writerProconfig('rag_propose_document_effective_dates'));
  });

  test(`a second apply of the migration raises nothing and leaves the check and both functions unchanged [${mode.label}]`, async () => {
    const before = await catalogSnapshot(db);
    await db.exec(migrationSql());
    assert.deepEqual(await catalogSnapshot(db), before);
  });
}

describe('effective dates import origin (two tenants, multi-tenant)', () => {
  let shared: PGlite | undefined;
  sharedCases({
    label: 'multi-tenant',
    open: async () => {
      const db = (await createTwoTenantDatabase()).db;
      await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [TWO_TENANT_IDS.userA]);
      shared = db;
      return db;
    },
    tenant: TENANT_A,
    userId: TWO_TENANT_IDS.userA,
    admin: () => TWO_TENANT_IDS.userA,
  });

  test('cross-tenant: an import write with tenant B key on tenant A document raises not_found and changes nothing [multi-tenant]', async () => {
    const db = shared as PGlite;
    const users = await rows(db, 'SELECT id::text AS id FROM auth.users WHERE id = ANY($1::uuid[])', [[TWO_TENANT_IDS.userA, TWO_TENANT_IDS.userB]]);
    assert.equal(users.length, 2, 'both tenants exist, so the guard cannot skip');
    const docId = await seedDocument(db, TWO_TENANT_IDS.userA, TENANT_A, `cross-${crypto.randomUUID().slice(0, 8)}`, 1);
    assert.match(String(await failure(db, SET_SQL, [docId, TENANT_B, '2024-01-01', null, 'import', null, null])), /^not_found/);
    const row = await documentRow(db, docId);
    assert.equal(row.effective_from, null);
    assert.equal(row.effective_dates_origin, null);
  });
});

describe('effective dates import origin (single-tenant)', () => {
  const ADMIN = '00000000-0000-4000-8000-0000000039a1';
  let shared: PGlite | undefined;
  sharedCases({
    label: 'single-tenant',
    open: async () => {
      const db = (await createFixtureDatabase({ deploymentMode: 'single-tenant', corpusDir: path.join(REPO_ROOT, 'eval/fixtures/corpus') })).db;
      await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [ADMIN, 'admin@example.invalid']);
      await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [ADMIN]);
      shared = db;
      return db;
    },
    tenant: 's:default',
    userId: null,
    admin: () => ADMIN,
  });

  test('key mode: an import write with a u: key raises in single-tenant mode [single-tenant]', async () => {
    const db = shared as PGlite;
    const docId = await seedDocument(db, null, 's:default', `keymode-${crypto.randomUUID().slice(0, 8)}`, 1);
    const message = await failure(db, SET_SQL, [docId, `u:${ADMIN}`, '2024-01-01', null, 'import', null, null]);
    assert.ok(message, 'the call raises');
    assert.equal((await documentRow(db, docId)).effective_dates_origin, null);
  });
});
