import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

/**
 * 1062 (plan 04-59): rag_lexical_index_advice() tells the owner per site whether to build 1045. It counts the tenants and chunking
 * profiles with lexical text in the form 0 / 1 / 2+ through a loose index scan of idx_document_chunks_live_profile (or a heap count when
 * that btree is absent), reports the state of 1045 and returns its CONCURRENTLY statements; it writes nothing. Neutral generated tokens.
 */
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const NARROW = 'idx_document_chunks_lexical_tenant_profile';
const LIVE_PROFILE = 'idx_document_chunks_live_profile';
const MIGRATION_1045 = path.join(process.cwd(), 'supabase/migrations/1045_lexical_narrow_gin.sql');
const MIGRATION_1062 = path.join(process.cwd(), 'supabase/migrations/1062_lexical_index_advice.sql');
/** Sorts before FIXTURE_USER_ID (…f1), so its tenant is the first one in index order. */
const OTHER_USER = '00000000-0000-4000-8000-0000000000e2';
const OFF_PROFILE = 'zz-off-profile';
const CHUNKS = 600;
const CREATE_SQL =
  `CREATE INDEX CONCURRENTLY IF NOT EXISTS ${NARROW} ON public.document_chunks USING gin (tenant_key, chunking_profile_id, lexical_tsv) ` +
  'WHERE lexical_tsv IS NOT NULL;';
const DROP_SQL = `DROP INDEX CONCURRENTLY IF EXISTS public.${NARROW};`;

interface Advice {
  tenants: string;
  profiles: string;
  counts_source: string;
  counts_complete: boolean;
  btree_gin_installed: boolean;
  index_name: string;
  index_present: boolean;
  index_valid: boolean;
  index_bytes: string | null;
  index_idx_scan: string | null;
  base_index_idx_scan: string | null;
  advice: string;
  create_sql: string;
  drop_sql: string;
}

async function advice(db: PGlite): Promise<Advice> {
  const rows = await db.query<Advice>('SELECT * FROM public.rag_lexical_index_advice()');
  assert.equal(rows.rows.length, 1, 'one row');
  return rows.rows[0] as Advice;
}

async function seedBlock(db: PGlite, block: number, user: string, profile: string): Promise<void> {
  await db.query(
    `INSERT INTO public.documents (id, filename, content, metadata, user_id, doc_type, language, source, status, is_current, version)
     SELECT ('00000000-0000-4000-8${block}00-' || lpad(g::text, 12, '0'))::uuid, 'lia-${block}-' || g || '.txt', 'neutral sample', '{}'::jsonb,
       $1::uuid, 'general', 'en', 'chat_upload', 'ready', true, 1
     FROM generate_series(1, 10) AS g`,
    [user],
  );
  await db.query(
    `INSERT INTO public.document_chunks (id, document_id, content, metadata, chunk_index, lexical_text, language, doc_type, chunking_profile_id,
       chunk_kind, status, is_current, provisional)
     SELECT ('00000000-0000-4000-9${block}00-' || lpad(g::text, 12, '0'))::uuid,
       ('00000000-0000-4000-8${block}00-' || lpad((1 + g % 10)::text, 12, '0'))::uuid, 'neutral chunk ' || g, '{}'::jsonb, g,
       'lia' || (g % 300) || ' lia' || ((g * 7) % 401), 'en', 'general', $1, 'text', 'ready', true, false
     FROM generate_series(1, ${CHUNKS}) AS g`,
    [profile],
  );
  await db.exec('ANALYZE public.document_chunks');
}

async function dropBlock(db: PGlite, block: number): Promise<void> {
  await db.exec(`DELETE FROM public.document_chunks WHERE id::text LIKE '00000000-0000-4000-9${block}00-%'`);
  await db.exec(`DELETE FROM public.documents WHERE id::text LIKE '00000000-0000-4000-8${block}00-%'`);
  await db.exec('ANALYZE public.document_chunks');
}

async function useHeapScan(db: PGlite, heap: boolean): Promise<void> {
  if (heap) await db.exec(`DROP INDEX IF EXISTS public.${LIVE_PROFILE}`);
  else
    await db.exec(
      `CREATE INDEX IF NOT EXISTS ${LIVE_PROFILE} ON public.document_chunks (tenant_key, chunking_profile_id) WHERE lexical_tsv IS NOT NULL`,
    );
}

async function scanCounts(db: PGlite): Promise<{ seq: number; probe: number }> {
  await db.query('SELECT pg_stat_force_next_flush()');
  const t = await db.query<{ n: number }>(
    "SELECT seq_scan::integer AS n FROM pg_stat_user_tables WHERE schemaname = 'public' AND relname = 'document_chunks'",
  );
  const i = await db.query<{ n: number }>(
    `SELECT idx_scan::integer AS n FROM pg_stat_user_indexes WHERE schemaname = 'public' AND indexrelname = '${LIVE_PROFILE}'`,
  );
  return { seq: t.rows[0]?.n ?? 0, probe: i.rows[0]?.n ?? 0 };
}

const SOURCES = [
  { heap: false, source: 'live_profile_index' },
  { heap: true, source: 'heap_scan' },
] as const;

for (const mode of MODES) {
  const tenant = mode === 'multi-tenant' ? `u:${FIXTURE_USER_ID}` : 's:default';
  const otherTenant = `u:${OTHER_USER}`;

  describe(`1062 rag_lexical_index_advice (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = (await createEmptyFixtureDatabase({ deploymentMode: mode })).db;
      await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2), ($3, $4) ON CONFLICT (id) DO NOTHING', [
        FIXTURE_USER_ID,
        'fixture-user@example.invalid',
        OTHER_USER,
        'other-user@example.invalid',
      ]);
      await db.exec(`DROP INDEX IF EXISTS public.${NARROW}`);
    });

    after(async () => {
      await db?.close();
    });

    test('read-only definition: SECURITY INVOKER, STABLE, empty search_path, 60 s timeout, service role only', async () => {
      const rows = await db.query<{ definer: boolean; vol: string; config: string[]; anon: boolean; auth: boolean; svc: boolean }>(
        `SELECT p.prosecdef AS definer, p.provolatile AS vol, p.proconfig AS config,
           has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
           has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth,
           has_function_privilege('service_role', p.oid, 'EXECUTE') AS svc
         FROM pg_proc p WHERE p.oid = 'public.rag_lexical_index_advice()'::regprocedure`,
      );
      const row = rows.rows[0];
      assert.ok(row);
      assert.equal(row.definer, false);
      assert.equal(row.vol, 's');
      assert.deepEqual([...row.config].sort(), ['search_path=""', 'statement_timeout=60s']);
      assert.equal(row.anon, false);
      assert.equal(row.auth, false);
      assert.equal(row.svc, true);
    });

    for (const { heap, source } of SOURCES) {
      describe(`counts from ${source}`, () => {
        before(async () => {
          await useHeapScan(db, heap);
        });
        after(async () => {
          await useHeapScan(db, false);
        });

        test('no lexical text: 0 tenants, 0 profiles, not_needed', async () => {
          const a = await advice(db);
          assert.deepEqual(
            { t: a.tenants, p: a.profiles, s: a.counts_source, c: a.counts_complete, a: a.advice },
            { t: '0', p: '0', s: source, c: true, a: 'not_needed' },
          );
        });

        test('one tenant, one profile: not_needed', async () => {
          await seedBlock(db, 1, FIXTURE_USER_ID, 'legacy');
          try {
            const a = await advice(db);
            assert.deepEqual(
              { t: a.tenants, p: a.profiles, s: a.counts_source, c: a.counts_complete, a: a.advice },
              { t: '1', p: '1', s: source, c: true, a: 'not_needed' },
            );
            assert.equal(a.index_present, false);
            assert.equal(a.index_valid, false);
            assert.equal(a.index_bytes, null);
            assert.equal(a.index_idx_scan, null);
          } finally {
            await dropBlock(db, 1);
          }
        });

        test('one tenant, a second profile: build_1045 with the 1045 statements', async () => {
          await seedBlock(db, 1, FIXTURE_USER_ID, 'legacy');
          await seedBlock(db, 2, FIXTURE_USER_ID, OFF_PROFILE);
          try {
            const a = await advice(db);
            assert.deepEqual(
              { t: a.tenants, p: a.profiles, s: a.counts_source, c: a.counts_complete, a: a.advice },
              { t: '1', p: '2+', s: source, c: true, a: 'build_1045' },
            );
            assert.equal(a.index_name, NARROW);
            assert.equal(a.create_sql, CREATE_SQL);
            assert.equal(a.drop_sql, DROP_SQL);
            assert.equal(a.btree_gin_installed, true);
            const text = JSON.stringify(a);
            for (const secret of [tenant, OFF_PROFILE, 'legacy', 'lia1']) assert.ok(!text.includes(secret), `no ${secret} in the row`);
          } finally {
            await dropBlock(db, 2);
            await dropBlock(db, 1);
          }
        });

        if (mode === 'multi-tenant') {
          test('two tenants of one profile: build_1045; the profile count is a lower bound on the index probe, exact on the heap', async () => {
            await seedBlock(db, 1, FIXTURE_USER_ID, 'legacy');
            await seedBlock(db, 3, OTHER_USER, 'legacy');
            try {
              const a = await advice(db);
              const expected = heap ? { p: '1', c: true } : { p: '1+', c: false };
              assert.deepEqual(
                { t: a.tenants, p: a.profiles, s: a.counts_source, c: a.counts_complete, a: a.advice },
                { t: '2+', p: expected.p, s: source, c: expected.c, a: 'build_1045' },
              );
              const text = JSON.stringify(a);
              for (const secret of [tenant, otherTenant, OTHER_USER, FIXTURE_USER_ID]) assert.ok(!text.includes(secret), 'no tenant key');
            } finally {
              await dropBlock(db, 3);
              await dropBlock(db, 1);
            }
          });

          test('two tenants, the first one with two profiles: 2+ and 2+, complete', async () => {
            await seedBlock(db, 1, FIXTURE_USER_ID, 'legacy');
            await seedBlock(db, 3, OTHER_USER, 'legacy');
            await seedBlock(db, 4, OTHER_USER, OFF_PROFILE);
            try {
              const a = await advice(db);
              assert.deepEqual(
                { t: a.tenants, p: a.profiles, s: a.counts_source, c: a.counts_complete, a: a.advice },
                { t: '2+', p: '2+', s: source, c: true, a: 'build_1045' },
              );
            } finally {
              await dropBlock(db, 4);
              await dropBlock(db, 3);
              await dropBlock(db, 1);
            }
          });
        }
      });
    }

    test('with the live-profile btree, the probe reads that index and never scans the document_chunks heap', async () => {
      await seedBlock(db, 1, FIXTURE_USER_ID, 'legacy');
      await seedBlock(db, 2, FIXTURE_USER_ID, OFF_PROFILE);
      if (mode === 'multi-tenant') await seedBlock(db, 3, OTHER_USER, 'legacy');
      try {
        const first = await scanCounts(db);
        const a = await advice(db);
        const second = await scanCounts(db);
        assert.equal(a.counts_source, 'live_profile_index');
        assert.ok(second.probe > first.probe, `${LIVE_PROFILE} was read (${JSON.stringify({ first, second })})`);
        assert.equal(second.seq, first.seq, 'no sequential scan of document_chunks');

        const plans: string[] = [];
        const probes = [
          'SELECT c.tenant_key, c.chunking_profile_id FROM public.document_chunks c WHERE c.lexical_tsv IS NOT NULL AND c.tenant_key IS NOT NULL ORDER BY c.tenant_key, c.chunking_profile_id LIMIT 1',
          `SELECT c.chunking_profile_id FROM public.document_chunks c WHERE c.lexical_tsv IS NOT NULL AND c.tenant_key = '${tenant}' ORDER BY c.tenant_key DESC, c.chunking_profile_id DESC LIMIT 1`,
          `SELECT c.tenant_key FROM public.document_chunks c WHERE c.lexical_tsv IS NOT NULL AND (c.tenant_key, c.chunking_profile_id) > ('${tenant}', '${OFF_PROFILE}') ORDER BY c.tenant_key, c.chunking_profile_id LIMIT 1`,
        ];
        for (const probe of probes) {
          const rows = await db.query<{ 'QUERY PLAN': string }>(`EXPLAIN ${probe}`);
          const plan = rows.rows.map((r) => r['QUERY PLAN']).join('\n');
          plans.push(plan);
          assert.match(plan, new RegExp(`Index (Only )?Scan (Backward )?using ${LIVE_PROFILE} `), plan);
          assert.doesNotMatch(plan, /Seq Scan/, plan);
        }
        const src = await db.query<{ src: string }>("SELECT prosrc AS src FROM pg_proc WHERE oid = 'public.rag_lexical_index_advice()'::regprocedure");
        assert.equal((src.rows[0]?.src ?? '').match(/ORDER BY c\.tenant_key, c\.chunking_profile_id\s+LIMIT 1/g)?.length, 2);
        assert.equal((src.rows[0]?.src ?? '').match(/ORDER BY c\.tenant_key DESC, c\.chunking_profile_id DESC\s+LIMIT 1/g)?.length, 1);
        assert.doesNotMatch(src.rows[0]?.src ?? '', /EXISTS \(\s*SELECT 1 FROM public\.document_chunks/);
      } finally {
        if (mode === 'multi-tenant') await dropBlock(db, 3);
        await dropBlock(db, 2);
        await dropBlock(db, 1);
      }
    });

    test('1045 applied: present with its size and idx_scan; invalid: invalid_rebuild; the call writes nothing', async () => {
      await seedBlock(db, 1, FIXTURE_USER_ID, 'legacy');
      try {
        await db.exec(fs.readFileSync(MIGRATION_1045, 'utf8'));
        const a = await advice(db);
        assert.equal(a.advice, 'present');
        assert.equal(a.index_present, true);
        assert.equal(a.index_valid, true);
        assert.ok(Number(a.index_bytes) > 0);
        assert.ok(a.index_idx_scan !== null && Number(a.index_idx_scan) >= 0);
        assert.ok(a.base_index_idx_scan !== null && Number(a.base_index_idx_scan) >= 0);

        await db.exec(`UPDATE pg_index SET indisvalid = false WHERE indexrelid = to_regclass('public.${NARROW}')`);
        const b = await advice(db);
        assert.equal(b.advice, 'invalid_rebuild');
        assert.equal(b.index_present, true);
        assert.equal(b.index_valid, false);
        assert.equal(b.drop_sql, DROP_SQL);

        const ro = await db.query<{ n: number }>(
          "SELECT count(*)::integer AS n FROM pg_proc WHERE oid = 'public.rag_lexical_index_advice()'::regprocedure AND prosrc ~* '\\m(insert|update|delete|alter|execute|truncate)\\M'",
        );
        assert.equal(ro.rows[0]?.n, 0, 'no DML, ALTER or dynamic SQL in the body (CREATE and DROP appear only in the returned text)');
      } finally {
        await db.exec(`DROP INDEX IF EXISTS public.${NARROW}`);
        await dropBlock(db, 1);
      }
    });

    test('1062 re-applies cleanly', async () => {
      await db.exec(fs.readFileSync(MIGRATION_1062, 'utf8'));
      assert.equal((await advice(db)).advice, 'not_needed');
    });
  });
}
