import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, prepareFixtureHalfvec, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, migrationFiles } from '../../eval/harness/migrations.mts';

// Online apply path for migration 1052 (supabase/ops/1052-online). A plain 1052 apply holds AccessExclusiveLock on document_chunks (its
// DROP TRIGGER) for the whole backfill; the online steps split it into short transactions and a batched, resumable backfill. This test
// seeds a copy, applies 1052 plainly on one database and the online steps (small batches, writes in between) on an identical one, and
// asserts the same end state: every public function definition, the triggers, columns, constraints and indexes of the two tables and
// every copy row. It then applies 1059, 1062 and 1063 (and the rest of the chain) on both. Neutral values and seeded vectors only.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OPS_DIR = path.join(REPO_ROOT, 'supabase/ops/1052-online');
const STEPS = ['01-prepare.sql', '02-backfill-batch.sql', '03-follow-trigger.sql', '04-not-null.sql', '05-functions.sql'] as const;
const BATCH_MARKER = 'LIMIT 5000 /* batch-size */';
const TEST_BATCH = 7;
const SIDE = 'side-fixed-512';
const DIMS = 1536;

type Row = Record<string, unknown>;

const readOps = (name: string): string => fs.readFileSync(path.join(OPS_DIR, name), 'utf8');

async function rows(db: PGlite, sql: string, params: unknown[] = []): Promise<Row[]> {
  return (await db.query<Row>(sql, params)).rows;
}

function vectorFor(seed: number): string {
  let state = seed >>> 0 || 1;
  const raw = Array.from({ length: DIMS }, () => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return state / 4294967296 - 0.5;
  });
  const norm = Math.sqrt(raw.reduce((s, x) => s + x * x, 0));
  return JSON.stringify(raw.map((x) => Number((x / norm).toFixed(6))));
}

const uuidFor = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

async function insertDocument(db: PGlite, n: number, profiles: string[]): Promise<string[]> {
  const docId = uuidFor(1_000_000 + n);
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version, created_at)
     VALUES ($1, $2, 'neutral sample', '{}'::jsonb, $3::uuid, 'general', 'en', 'chat_upload', 'ready', true, 1, '2024-01-10T00:00:00Z')`,
    [docId, `online-${n}.txt`, FIXTURE_USER_ID],
  );
  const ids: string[] = [];
  for (const [i, profile] of profiles.entries()) {
    const id = uuidFor(n * 100 + i + 1);
    ids.push(id);
    await db.query(
      `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type,
         chunking_profile_id, chunk_kind, status, is_current, provisional, embedding)
       VALUES ($1, $2, 'oap neutral', '{}'::jsonb, $3, 'oap neutral', 'en', 'general', $4, 'text', 'ready', true, false, $5::public.vector)`,
      [id, docId, i, profile, vectorFor(n * 100 + i + 1)],
    );
  }
  return ids;
}

async function buildDatabase(mode: DeploymentMode, files: string[]): Promise<{ db: PGlite; tenant: string }> {
  const db = (await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false })).db;
  await applyMigrationFiles(db, files);
  if (mode === 'single-tenant') {
    await db.query("INSERT INTO auth.users (id, email) VALUES ($1, 'fixture-user@example.invalid') ON CONFLICT DO NOTHING", [FIXTURE_USER_ID]);
  }
  await db.query(
    `INSERT INTO public.chunking_profiles (id, doc_type, child_tokens, parent_mode, parent_tokens, status, preset)
     VALUES ($1, 'general', 512, 'none', NULL, 'ready', 'custom')`,
    [SIDE],
  );
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';
  for (let d = 1; d <= 12; d += 1) await insertDocument(db, d, ['legacy', 'legacy', SIDE, SIDE, SIDE]);
  await prepareFixtureHalfvec(db, [tenant], 'ready');
  return { db, tenant };
}

async function progress(db: PGlite): Promise<{ nulls: number; remaining: number; copy: number }> {
  const r = (
    await rows(
      db,
      `SELECT (SELECT count(*) FROM public.rag_chunk_halfvec WHERE chunking_profile_id IS NULL) AS n,
              (SELECT count(*) FROM public.rag_chunk_halfvec h JOIN public.document_chunks c ON c.id = h.chunk_id
                WHERE h.chunking_profile_id IS DISTINCT FROM c.chunking_profile_id) AS r,
              (SELECT count(*) FROM public.rag_chunk_halfvec) AS c`,
    )
  )[0] as Row;
  return { nulls: Number(r.n), remaining: Number(r.r), copy: Number(r.c) };
}

const batchSql = (): string => {
  const text = readOps('02-backfill-batch.sql');
  assert.equal(text.split(BATCH_MARKER).length, 2, 'step 02 carries the batch-size marker once');
  return text.replace(BATCH_MARKER, `LIMIT ${TEST_BATCH} /* batch-size */`);
};

async function runBatches(db: PGlite, between?: (i: number) => Promise<void>): Promise<number> {
  let runs = 0;
  for (;;) {
    const before = await progress(db);
    if (before.remaining === 0 && before.nulls === 0) return runs;
    await db.exec(batchSql());
    runs += 1;
    const after = await progress(db);
    assert.ok(after.remaining <= Math.max(0, before.remaining - TEST_BATCH) + 2, 'each batch moves at most the batch size forward');
    if (between) await between(runs);
    assert.ok(runs < 1000, 'backfill terminates');
  }
}

async function snapshot(db: PGlite): Promise<Row> {
  const functions = await rows(
    db,
    `SELECT p.oid::regprocedure::text AS sig, md5(pg_get_functiondef(p.oid)) AS def, coalesce(p.proacl::text, '') AS acl
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.prokind IN ('f', 'p') ORDER BY 1`,
  );
  const triggers = await rows(
    db,
    `SELECT tgrelid::regclass::text AS rel, tgname, tgenabled, pg_get_triggerdef(oid) AS def FROM pg_trigger
      WHERE NOT tgisinternal AND tgrelid IN ('public.document_chunks'::regclass, 'public.rag_chunk_halfvec'::regclass) ORDER BY 1, 2`,
  );
  const columns = await rows(
    db,
    `SELECT attname, format_type(atttypid, atttypmod) AS type, attnotnull, atthasdef FROM pg_attribute
      WHERE attrelid = 'public.rag_chunk_halfvec'::regclass AND attnum > 0 AND NOT attisdropped ORDER BY attnum`,
  );
  const constraints = await rows(
    db,
    `SELECT conrelid::regclass::text AS rel, conname, pg_get_constraintdef(oid) AS def, convalidated FROM pg_constraint
      WHERE conrelid IN ('public.document_chunks'::regclass, 'public.rag_chunk_halfvec'::regclass, 'public.rag_runtime_settings'::regclass)
      ORDER BY 1, 2`,
  );
  const indexes = await rows(
    db,
    `SELECT indexrelid::regclass::text AS name, pg_get_indexdef(indexrelid) AS def FROM pg_index
      WHERE indrelid IN ('public.document_chunks'::regclass, 'public.rag_chunk_halfvec'::regclass) ORDER BY 1`,
  );
  const copy = await rows(
    db,
    `SELECT chunk_id::text, tenant_key, chunking_profile_id, md5(embedding::text) AS e FROM public.rag_chunk_halfvec ORDER BY chunk_id`,
  );
  return { functions, triggers, columns, constraints, indexes, copy };
}

async function runCheck(db: PGlite): Promise<Row> {
  const result = await db.query<Row>(readOps('check.sql'));
  return result.rows[0] as Row;
}

async function hybridDef(db: PGlite): Promise<string> {
  return String(
    (await rows(db, "SELECT string_agg(md5(pg_get_functiondef(p.oid)), ',') AS d FROM pg_proc p WHERE p.proname = 'hybrid_search_chunks'"))[0]
      ?.d,
  );
}

// Writes made while the online steps run (and the same writes after the plain apply): a new document whose chunks reach the copy through
// the 1047 sync trigger, and a chunk whose profile changes (the follow trigger, or the catch-up batch before step 03 exists).
async function concurrentInsert(db: PGlite): Promise<void> {
  await insertDocument(db, 90, [SIDE, 'legacy']);
}
async function concurrentProfileChange(db: PGlite): Promise<void> {
  await db.query("UPDATE public.document_chunks SET chunking_profile_id = 'legacy' WHERE id = $1", [uuidFor(1 * 100 + 3)]);
}

describe('1052 online step files', () => {
  test('no step drops a trigger, every step bounds its lock wait, only step 03 does DDL on document_chunks', () => {
    for (const name of STEPS) {
      const text = readOps(name);
      const code = text.replace(/^--.*$/gm, '');
      assert.doesNotMatch(code, /DROP\s+TRIGGER/i, `${name}: no DROP TRIGGER`);
      assert.match(code, /SET LOCAL lock_timeout = '5s'/, `${name}: lock_timeout`);
      assert.match(code, /SET LOCAL statement_timeout = '(30|60)s'/, `${name}: statement_timeout of at most 60 s`);
      assert.doesNotMatch(code, /LOCK\s+TABLE/i, `${name}: no explicit table lock`);
      const ddlOnChunks = /(ALTER\s+TABLE|CREATE\s+TRIGGER[\s\S]*?ON)\s+public\.document_chunks\b/i.test(code);
      assert.equal(ddlOnChunks, name === '03-follow-trigger.sql', `${name}: DDL on document_chunks only in step 03`);
    }
  });

  test('the function text of steps 01 and 05 is the 1052 text', () => {
    const original = fs.readFileSync(path.join(REPO_ROOT, 'supabase/migrations/1052_halfvec_profile_scope.sql'), 'utf8');
    const fnBlocks = (text: string): string[] => text.replace(/^--.*\n/gm, '').match(/CREATE OR REPLACE FUNCTION[\s\S]*?\n\$(fn|)\$;\n/g) ?? [];
    const online = [...fnBlocks(readOps('01-prepare.sql')), ...fnBlocks(readOps('05-functions.sql'))];
    assert.deepEqual(online, fnBlocks(original));
    const hscBlock = (text: string): string => text.slice(text.indexOf('DO $halfvec_scope$'), text.indexOf('$halfvec_scope$;') + 16);
    assert.equal(hscBlock(readOps('05-functions.sql')), hscBlock(original));
  });
});

for (const mode of ['multi-tenant', 'single-tenant'] as DeploymentMode[]) {
  describe(`1052 online apply equals a plain 1052 apply (${mode})`, () => {
    const files = migrationFiles(mode);
    const i1052 = files.findIndex((f) => f.includes('/1052_'));
    const pre = files.slice(0, i1052);
    const file1052 = files[i1052] as string;
    const rest = files.slice(i1052 + 1);
    let plain: PGlite;
    let online: PGlite;
    let batchRuns = 0;

    before(async () => {
      plain = (await buildDatabase(mode, pre)).db;
      online = (await buildDatabase(mode, pre)).db;
      assert.ok(Number((await rows(online, 'SELECT count(*) AS n FROM public.rag_chunk_halfvec'))[0]?.n) >= 60, 'the copy is seeded');
    });

    test('plain 1052 apply, then the same writes', async () => {
      await applyMigrationFiles(plain, [file1052]);
      await concurrentInsert(plain);
      await concurrentProfileChange(plain);
      assert.equal((await runCheck(plain)).ok, true);
    });

    test('online steps in small batches with writes in between reach the same end state', async () => {
      const hybridBefore = await hybridDef(online);
      await online.exec(readOps('01-prepare.sql'));
      assert.equal(await hybridDef(online), hybridBefore, 'step 01 leaves hybrid_search_chunks unchanged');
      assert.equal((await runCheck(online)).ok, false, 'partial state does not read as applied');
      const firstPass = await runBatches(online, async (run) => {
        if (run === 2) await concurrentInsert(online);
        if (run === 4) await concurrentProfileChange(online);
      });
      assert.ok(firstPass > 3, `backfill ran in several batches (${firstPass})`);
      await online.exec(readOps('03-follow-trigger.sql'));
      const catchUp = await runBatches(online);
      await online.exec(readOps('04-not-null.sql'));
      assert.equal(await hybridDef(online), hybridBefore, 'steps 01 to 04 leave hybrid_search_chunks unchanged');
      await online.exec(readOps('05-functions.sql'));
      batchRuns = firstPass + catchUp;
      const check = await runCheck(online);
      assert.equal(check.ok, true, JSON.stringify(check));
      assert.deepEqual(await snapshot(online), await snapshot(plain));
    });

    test('step 04 refuses before the backfill is done', async () => {
      const db = (await buildDatabase(mode, pre)).db;
      await db.exec(readOps('01-prepare.sql'));
      await db.exec(readOps('03-follow-trigger.sql'));
      await assert.rejects(db.exec(readOps('04-not-null.sql')), /backfill not finished/);
      await db.exec('ROLLBACK');
      assert.equal(Number((await rows(db, "SELECT count(*) AS n FROM pg_constraint WHERE conname = 'rag_chunk_halfvec_profile_nn_online'"))[0]?.n), 0);
      await assert.rejects(db.exec(readOps('05-functions.sql')), /run steps 01 to 04 first/);
      await db.exec('ROLLBACK');
      await db.close();
    });

    test('every step is idempotent once applied', async () => {
      assert.ok(batchRuns > 0);
      const once = await snapshot(online);
      for (const name of STEPS) await online.exec(readOps(name));
      assert.deepEqual(await snapshot(online), once);
    });

    test('the follow trigger keeps the copy equal after the online apply', async () => {
      for (const db of [plain, online]) {
        await db.query('UPDATE public.document_chunks SET chunking_profile_id = $1 WHERE id = $2', [SIDE, uuidFor(2 * 100 + 1)]);
        assert.equal((await progress(db)).remaining, 0);
      }
      assert.deepEqual(await snapshot(online), await snapshot(plain));
    });

    test('1059, 1062, 1063 and the rest of the chain apply cleanly on top of both', async () => {
      assert.ok(rest.some((f) => f.includes('/1059_')) && rest.some((f) => f.includes('/1062_')) && rest.some((f) => f.includes('/1063_')));
      await applyMigrationFiles(plain, rest);
      await applyMigrationFiles(online, rest);
      const markers = await rows(
        online,
        `SELECT bool_and(strpos(prosrc, 'lexical-gather-term-order') > 0 AND strpos(prosrc, 'lexical-rescore-match') > 0) AS ok
           FROM pg_proc WHERE proname = 'hybrid_search_chunks'`,
      );
      assert.equal(markers[0]?.ok, true);
      assert.equal((await rows(online, "SELECT to_regprocedure('public.rag_lexical_index_advice()') IS NOT NULL AS ok"))[0]?.ok, true);
      assert.equal((await runCheck(online)).ok, true);
      assert.deepEqual(await snapshot(online), await snapshot(plain));
      await plain.close();
      await online.close();
    });
  });
}

describe('1052 online apply in the live-site order (1051 after 1054-1058, then 1059, 1062, 1063)', () => {
  test('multi-tenant: 1051, online 1052, then 1059 to 1063 apply and the check reads ok', async () => {
    const files = migrationFiles('multi-tenant');
    const num = (f: string): number => Number(path.basename(f).slice(0, 4));
    const base = files.filter((f) => num(f) < 1051 || (num(f) >= 1054 && num(f) <= 1058));
    const { db } = await buildDatabase('multi-tenant', base);
    await applyMigrationFiles(db, files.filter((f) => num(f) === 1051));
    await db.exec(readOps('01-prepare.sql'));
    await runBatches(db);
    await db.exec(readOps('03-follow-trigger.sql'));
    await runBatches(db);
    await db.exec(readOps('04-not-null.sql'));
    await db.exec(readOps('05-functions.sql'));
    assert.equal((await runCheck(db)).ok, true);
    await applyMigrationFiles(db, files.filter((f) => num(f) >= 1059 && num(f) <= 1063));
    assert.equal((await runCheck(db)).ok, true);
    const hsc = await rows(
      db,
      `SELECT bool_and(strpos(prosrc, 'dense-profile-scope-halfvec') > 0 AND strpos(prosrc, 'lexical-gather-term-order') > 0
                       AND strpos(prosrc, 'lexical-rescore-match') > 0) AS ok FROM pg_proc WHERE proname = 'hybrid_search_chunks'`,
    );
    assert.equal(hsc[0]?.ok, true);
    await db.close();
  });
});
