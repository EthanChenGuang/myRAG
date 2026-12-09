import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import {
  MODES,
  count,
  errorOf,
  invariant,
  one,
  openDb,
  resetHalfvec,
  rows,
  seedFloat4,
  stateOf,
  tenantsOf,
  type Row,
} from '../helpers/halfvec-convert-fixture.mts';

// Phase 12 plan 12-06 (migration 1050, role M4): conversion of existing float4 vectors into the half-precision copy by SQL cast, in
// resumable keyset batches; the orphan sweep, the check that guards ready, mark-ready, clear and the removal report. Both deployment
// modes; vectors are synthetic values written before the tenant is enabled.

const NEW_FUNCTIONS = [
  'rag_halfvec_convert_batch(text,uuid,integer,boolean)',
  'rag_halfvec_orphan_batch(text,uuid,integer,boolean)',
  'rag_halfvec_check(text)',
  'rag_halfvec_mark_ready(text)',
  'rag_halfvec_clear_batch(text,integer,boolean)',
  'rag_halfvec_removal_report()',
];
const SEEDED = 1203;

async function batch(db: PGlite, key: string, after: string | null, limit: number, apply: boolean): Promise<Row> {
  return one(db, 'SELECT * FROM public.rag_halfvec_convert_batch($1, $2::uuid, $3, $4)', [key, after, limit, apply]);
}

async function sweep(db: PGlite, key: string, limit: number, apply: boolean, from: string | null = null): Promise<{ batches: Row[]; inserted: number; updated: number }> {
  const batches: Row[] = [];
  let after = from;
  for (;;) {
    const b = await batch(db, key, after, limit, apply);
    batches.push(b);
    if (b.has_more !== true) break;
    after = String(b.next_after);
  }
  return { batches, inserted: batches.reduce((s, b) => s + Number(b.to_insert), 0), updated: batches.reduce((s, b) => s + Number(b.to_update), 0) };
}

async function orphanSweep(db: PGlite, key: string, apply: boolean): Promise<number> {
  let after: string | null = null;
  let total = 0;
  for (;;) {
    const b = await one(db, 'SELECT * FROM public.rag_halfvec_orphan_batch($1, $2::uuid, 500, $3)', [key, after, apply]);
    total += Number(b.orphans);
    if (b.has_more !== true) break;
    after = String(b.next_after);
  }
  return total;
}

async function check(db: PGlite, key: string): Promise<Row> {
  return one(db, 'SELECT * FROM public.rag_halfvec_check($1)', [key]);
}

for (const mode of MODES) {
  const { a: A, b: B, otherModeKey } = tenantsOf(mode);

  describe(`1050 half-precision conversion (${mode})`, () => {
    let db: PGlite;

    before(async () => {
      db = await openDb(mode);
      await seedFloat4(db, A, 'convert-a', SEEDED);
      if (B) await seedFloat4(db, B, 'convert-b', 17);
    });

    after(async () => {
      await db?.close();
    });

    beforeEach(async () => {
      await resetHalfvec(db);
    });

    // ---- Task 1: tracer ---------------------------------------------------------------------------------------------------------------

    test(`rag_halfvec_convert_batch exists [${mode}]`, async () => {
      const r = await one(db, "SELECT to_regprocedure('public.rag_halfvec_convert_batch(text,uuid,integer,boolean)') IS NOT NULL AS ok");
      assert.equal(r.ok, true);
    });

    test(`seeded rows written before enable have no copy; dry batches report and write nothing; applied batches leave a complete cast copy [${mode}]`, async () => {
      assert.deepEqual(await invariant(db, A.key), { float4: SEEDED, copies: 0, missing: SEEDED, orphans: 0, mismatches: 0 });
      assert.equal((await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key])).status, 'converting');

      const dry = await sweep(db, A.key, 500, false);
      assert.deepEqual(dry.batches.map((b) => [Number(b.scanned), Number(b.to_insert), b.has_more, b.sweep_done]), [
        [500, 500, true, false],
        [500, 500, true, false],
        [203, 203, false, false],
      ]);
      assert.equal(dry.inserted, SEEDED);
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_chunk_halfvec'), 0);
      const untouched = await stateOf(db, A.key);
      assert.equal(untouched?.convert_cursor, null);
      assert.equal(untouched?.converted_at, null);

      const first = await batch(db, A.key, null, 500, true);
      assert.equal(Number(first.to_insert), 500);
      assert.equal((await stateOf(db, A.key))?.convert_cursor, first.next_after);
      assert.notEqual((await stateOf(db, A.key))?.convert_started_at, null);
      const rest = await sweep(db, A.key, 500, true, String(first.next_after));
      assert.equal(rest.inserted + 500, SEEDED);
      assert.equal(rest.batches.at(-1)?.sweep_done, true);
      const done = await stateOf(db, A.key);
      assert.equal(done?.convert_cursor, null);
      assert.notEqual(done?.converted_at, null);
      assert.deepEqual(await invariant(db, A.key), { float4: SEEDED, copies: SEEDED, missing: 0, orphans: 0, mismatches: 0 });
      if (B) assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_chunk_halfvec WHERE tenant_key = $1', [B.key]), 0);
    });

    // ---- Task 2: resume, check, ready, orphans, disable and clear, timeouts ---------------------------------------------------------

    test(`a stopped sweep resumes from the stored cursor; any other p_after is refused; dry totals equal applied totals [${mode}]`, async () => {
      await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]);
      await sweep(db, A.key, 500, true);
      // A new cycle: some copies missing, some stale, the rest unchanged.
      await one(db, 'SELECT * FROM public.rag_halfvec_disable($1)', [A.key]);
      await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]);
      const reset = await stateOf(db, A.key);
      assert.equal(reset?.convert_cursor, null);
      assert.equal(reset?.converted_at, null);
      await db.exec(`
        DELETE FROM public.rag_chunk_halfvec WHERE chunk_id IN (SELECT chunk_id FROM public.rag_chunk_halfvec ORDER BY chunk_id DESC LIMIT 40);
        UPDATE public.rag_chunk_halfvec SET embedding = (SELECT ('[' || string_agg('0.5', ',') || ']') FROM generate_series(1, 1536))::public.halfvec
         WHERE chunk_id IN (SELECT chunk_id FROM public.rag_chunk_halfvec ORDER BY chunk_id LIMIT 25);`);

      const dry = await sweep(db, A.key, 300, false);
      assert.equal(dry.inserted, 40);
      assert.equal(dry.updated, 25);

      const first = await batch(db, A.key, null, 300, true);
      const stored = (await stateOf(db, A.key))?.convert_cursor;
      assert.equal(stored, first.next_after);
      for (const wrong of [null, '00000000-0000-0000-0000-000000000000']) {
        const refused = await errorOf(db, 'SELECT * FROM public.rag_halfvec_convert_batch($1, $2::uuid, 300, true)', [A.key, wrong]);
        assert.equal(refused?.code, '55000');
        assert.match(refused?.message ?? '', /halfvec_cursor_mismatch/);
      }
      const rest = await sweep(db, A.key, 300, true, String(stored));
      assert.equal(Number(first.to_insert) + rest.inserted, dry.inserted);
      assert.equal(Number(first.to_update) + rest.updated, dry.updated);
      assert.deepEqual(await invariant(db, A.key), { float4: SEEDED, copies: SEEDED, missing: 0, orphans: 0, mismatches: 0 });
    });

    test(`an applying batch needs an enabled tenant; a dry batch does not [${mode}]`, async () => {
      const refused = await errorOf(db, 'SELECT * FROM public.rag_halfvec_convert_batch($1, NULL, 10, true)', [A.key]);
      assert.equal(refused?.code, '55000');
      assert.match(refused?.message ?? '', /halfvec_not_enabled/);
      assert.equal(Number((await batch(db, A.key, null, 10, false)).to_insert), 10);
    });

    test(`rag_halfvec_check reads 0/0/0 after a sweep, 1 missing after a deleted copy row, 1 mismatch after an overwritten one [${mode}]`, async () => {
      await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]);
      await sweep(db, A.key, 500, true);
      const clean = await check(db, A.key);
      assert.equal(clean.status, 'converting');
      assert.equal(Number(clean.float4_rows), SEEDED);
      assert.equal(Number(clean.copy_rows), SEEDED);
      assert.deepEqual([Number(clean.missing), Number(clean.orphans), Number(clean.mismatched_sample)], [0, 0, 0]);
      assert.ok(Number(clean.sample_size) > 0 && Number(clean.sample_size) <= 1000, `sample ${clean.sample_size}`);
      assert.equal(clean.index_valid, true);
      assert.ok(Number(clean.index_bytes) > 0);

      await db.exec('DELETE FROM public.rag_chunk_halfvec WHERE chunk_id = (SELECT min(chunk_id::text)::uuid FROM public.rag_chunk_halfvec)');
      assert.equal(Number((await check(db, A.key)).missing), 1);
      await db.exec(`DELETE FROM public.rag_chunk_halfvec`);
      await db.query('INSERT INTO public.rag_chunk_halfvec (chunk_id, tenant_key, embedding) SELECT id, tenant_key, embedding::public.halfvec(1536) FROM public.document_chunks WHERE tenant_key = $1 AND embedding IS NOT NULL ORDER BY id LIMIT 800', [A.key]);
      const sampled = await check(db, A.key);
      assert.equal(Number(sampled.copy_rows), 800);
      assert.equal(Number(sampled.sample_size), 800, 'every row is compared below 1,000');
      await db.exec(`UPDATE public.rag_chunk_halfvec SET embedding = (SELECT ('[' || string_agg('0.25', ',') || ']') FROM generate_series(1, 1536))::public.halfvec
                      WHERE chunk_id = (SELECT min(chunk_id::text)::uuid FROM public.rag_chunk_halfvec)`);
      assert.equal(Number((await check(db, A.key)).mismatched_sample), 1);
    });

    test(`rag_halfvec_check samples about 1,000 rows above 1,000 copy rows, the same rows each time [${mode}]`, async () => {
      await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]);
      await sweep(db, A.key, 500, true);
      const first = await check(db, A.key);
      const second = await check(db, A.key);
      assert.ok(Number(first.sample_size) > 0 && Number(first.sample_size) <= 1000);
      assert.equal(first.sample_size, second.sample_size);
    });

    test(`mark_ready refuses before a complete sweep, with a missing row and with an invalid index, and succeeds after [${mode}]`, async () => {
      const absent = await errorOf(db, 'SELECT * FROM public.rag_halfvec_mark_ready($1)', [A.key]);
      assert.equal(absent?.code, '55000');
      assert.match(absent?.message ?? '', /halfvec_not_converted/);

      await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]);
      await batch(db, A.key, null, 500, true);
      const partial = await errorOf(db, 'SELECT * FROM public.rag_halfvec_mark_ready($1)', [A.key]);
      assert.equal(partial?.code, '55000');
      assert.match(partial?.message ?? '', /halfvec_not_converted: no complete sweep/);

      await sweep(db, A.key, 500, true, String((await stateOf(db, A.key))?.convert_cursor));
      await db.exec('DELETE FROM public.rag_chunk_halfvec WHERE chunk_id = (SELECT min(chunk_id::text)::uuid FROM public.rag_chunk_halfvec)');
      const missing = await errorOf(db, 'SELECT * FROM public.rag_halfvec_mark_ready($1)', [A.key]);
      assert.equal(missing?.code, '55000');
      assert.match(missing?.message ?? '', /halfvec_not_converted: 1 missing/);

      await sweep(db, A.key, 500, true);
      await db.exec("UPDATE pg_index SET indisvalid = false WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass");
      try {
        const invalid = await errorOf(db, 'SELECT * FROM public.rag_halfvec_mark_ready($1)', [A.key]);
        assert.equal(invalid?.code, '55000');
        assert.match(invalid?.message ?? '', /halfvec_not_converted: the copy index is not valid/);
        assert.equal((await check(db, A.key)).index_valid, false);
      } finally {
        await db.exec("UPDATE pg_index SET indisvalid = true WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass");
      }

      const ready = await one(db, 'SELECT * FROM public.rag_halfvec_mark_ready($1)', [A.key]);
      assert.equal(ready.status, 'ready');
      assert.equal((await stateOf(db, A.key))?.status, 'ready');
      const again = await errorOf(db, 'SELECT * FROM public.rag_halfvec_mark_ready($1)', [A.key]);
      assert.equal(again?.code, '55000');
    });

    test(`a demotion while disabled leaves an orphan; enable resets the sweep; convert and the orphan sweep clear it [${mode}]`, async () => {
      await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]);
      await sweep(db, A.key, 500, true);
      await one(db, 'SELECT * FROM public.rag_halfvec_mark_ready($1)', [A.key]);
      await one(db, 'SELECT * FROM public.rag_halfvec_disable($1)', [A.key]);

      const victim = String((await one(db, 'SELECT min(id::text) AS id FROM public.document_chunks WHERE tenant_key = $1 AND embedding IS NOT NULL', [A.key])).id);
      const changed = String((await one(db, 'SELECT max(id::text) AS id FROM public.document_chunks WHERE tenant_key = $1 AND embedding IS NOT NULL', [A.key])).id);
      const saved = await one(db, 'SELECT embedding::text AS v FROM public.document_chunks WHERE id = $1', [victim]);
      try {
        await db.query('UPDATE public.document_chunks SET embedding = NULL WHERE id = $1', [victim]);
        await db.query("UPDATE public.document_chunks SET embedding = (SELECT ('[' || string_agg('0.125', ',') || ']') FROM generate_series(1, 1536))::public.vector WHERE id = $1", [changed]);
        assert.equal(Number((await check(db, A.key)).orphans), 1);

        await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]);
        const reset = await stateOf(db, A.key);
        assert.equal(reset?.status, 'converting');
        assert.equal(reset?.converted_at, null);
        assert.equal(reset?.convert_cursor, null);

        const dryOrphans = await orphanSweep(db, A.key, false);
        assert.equal(dryOrphans, 1);
        const converted = await sweep(db, A.key, 500, true);
        assert.equal(converted.updated, 1);
        assert.equal(await orphanSweep(db, A.key, true), 1);
        const after = await check(db, A.key);
        assert.deepEqual([Number(after.missing), Number(after.orphans), Number(after.mismatched_sample)], [0, 0, 0]);
        assert.deepEqual(await invariant(db, A.key), { float4: SEEDED - 1, copies: SEEDED - 1, missing: 0, orphans: 0, mismatches: 0 });
      } finally {
        await db.query('UPDATE public.document_chunks SET embedding = $2::public.vector WHERE id = $1', [victim, saved.v]);
      }
    });

    test(`clear refuses an enabled tenant and deletes a disabled tenant's copy in bounded batches [${mode}]`, async () => {
      await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]);
      await sweep(db, A.key, 1000, true);
      const refused = await errorOf(db, 'SELECT * FROM public.rag_halfvec_clear_batch($1, 500, true)', [A.key]);
      assert.equal(refused?.code, '55000');
      assert.match(refused?.message ?? '', /halfvec_enabled/);

      await one(db, 'SELECT * FROM public.rag_halfvec_disable($1)', [A.key]);
      const dry = await one(db, 'SELECT * FROM public.rag_halfvec_clear_batch($1, 500, false)', [A.key]);
      assert.deepEqual([Number(dry.total), Number(dry.batch_rows), dry.has_more], [SEEDED, 500, true]);
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_chunk_halfvec WHERE tenant_key = $1', [A.key]), SEEDED);
      const calls: Row[] = [];
      for (;;) {
        const b = await one(db, 'SELECT * FROM public.rag_halfvec_clear_batch($1, 500, true)', [A.key]);
        calls.push(b);
        if (b.has_more !== true) break;
      }
      assert.deepEqual(calls.map((b) => Number(b.batch_rows)), [500, 500, 203]);
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_chunk_halfvec WHERE tenant_key = $1', [A.key]), 0);
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.document_chunks WHERE tenant_key = $1 AND embedding IS NOT NULL', [A.key]), SEEDED);
    });

    test(`every new function carries statement_timeout=120s; limits 0 and 1001 raise 22023 [${mode}]`, async () => {
      for (const signature of NEW_FUNCTIONS) {
        const r = await one(db, 'SELECT proconfig FROM pg_proc WHERE oid = $1::regprocedure', [`public.${signature}`]);
        assert.ok((r.proconfig as string[]).includes('statement_timeout=120s'), `${signature}: ${JSON.stringify(r.proconfig)}`);
        assert.ok((r.proconfig as string[]).includes('search_path=""'), `${signature}: ${JSON.stringify(r.proconfig)}`);
      }
      await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]);
      for (const limit of [0, 1001, null]) {
        for (const sql of [
          'SELECT * FROM public.rag_halfvec_convert_batch($1, NULL, $2, false)',
          'SELECT * FROM public.rag_halfvec_orphan_batch($1, NULL, $2, false)',
        ]) {
          assert.equal((await errorOf(db, sql, [A.key, limit]))?.code, '22023', `${sql} limit ${limit}`);
        }
      }
      await one(db, 'SELECT * FROM public.rag_halfvec_disable($1)', [A.key]);
      for (const limit of [0, 1001]) {
        assert.equal((await errorOf(db, 'SELECT * FROM public.rag_halfvec_clear_batch($1, $2, false)', [A.key, limit]))?.code, '22023');
      }
      assert.equal((await errorOf(db, 'SELECT * FROM public.rag_halfvec_convert_batch($1, NULL, 10, NULL)', [A.key]))?.code, '22023');
      assert.equal((await one(db, "SELECT prosecdef FROM pg_proc WHERE oid = 'public.rag_halfvec_convert_batch(text,uuid,integer,boolean)'::regprocedure")).prosecdef, false);
    });

    test(`every tenant-scoped function refuses a key of the other deployment mode with 22023 [${mode}]`, async () => {
      for (const sql of [
        'SELECT * FROM public.rag_halfvec_convert_batch($1, NULL, 10, false)',
        'SELECT * FROM public.rag_halfvec_orphan_batch($1, NULL, 10, false)',
        'SELECT * FROM public.rag_halfvec_check($1)',
        'SELECT * FROM public.rag_halfvec_mark_ready($1)',
        'SELECT * FROM public.rag_halfvec_clear_batch($1, 10, false)',
      ]) {
        assert.equal((await errorOf(db, sql, [otherModeKey]))?.code, '22023', sql);
      }
    });

    if (B) {
      test(`converting, checking and clearing tenant A never reads or writes tenant B's rows [${mode}]`, async () => {
        await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [B.key]);
        await sweep(db, B.key, 500, true);
        const bBefore = await invariant(db, B.key);
        assert.deepEqual(bBefore, { float4: 17, copies: 17, missing: 0, orphans: 0, mismatches: 0 });
        await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]);
        const dry = await sweep(db, A.key, 1000, false);
        assert.equal(dry.inserted, SEEDED);
        await sweep(db, A.key, 1000, true);
        assert.equal(Number((await check(db, A.key)).copy_rows), SEEDED);
        assert.equal(Number((await check(db, B.key)).copy_rows), 17);
        await one(db, 'SELECT * FROM public.rag_halfvec_disable($1)', [A.key]);
        while ((await one(db, 'SELECT * FROM public.rag_halfvec_clear_batch($1, 1000, true)', [A.key])).has_more === true);
        assert.deepEqual(await invariant(db, B.key), bBefore);
        assert.equal(await orphanSweep(db, A.key, true), 0);
      });
    }

    // ---- Task 3: removal report and grants ----------------------------------------------------------------------------------------------

    test(`rag_halfvec_removal_report: float4 index with its definition, the copy index, one tenant row per tenant with vectors, ok only when ready [${mode}]`, async () => {
      const report = async (): Promise<Row[]> => rows(db, 'SELECT * FROM public.rag_halfvec_removal_report()');
      let r = await report();
      const float4 = r.find((row) => row.kind === 'float4_index');
      assert.equal(float4?.ok, true);
      assert.equal(float4?.tenant_key, null);
      assert.match(String(float4?.detail), /^CREATE INDEX idx_document_chunks_embedding ON public\.document_chunks USING hnsw/);
      const copy = r.find((row) => row.kind === 'copy_index');
      assert.equal(copy?.ok, true);
      const tenants = r.filter((row) => row.kind === 'tenant');
      assert.deepEqual(tenants.map((row) => row.tenant_key).sort(), [A.key, ...(B ? [B.key] : [])].sort());
      assert.equal(Number(tenants.find((row) => row.tenant_key === A.key)?.rows), SEEDED);
      assert.ok(tenants.every((row) => row.ok === false && row.detail === 'absent'));

      await one(db, 'SELECT * FROM public.rag_halfvec_enable($1)', [A.key]);
      await sweep(db, A.key, 1000, true);
      await one(db, 'SELECT * FROM public.rag_halfvec_mark_ready($1)', [A.key]);
      r = await report();
      const a = r.find((row) => row.kind === 'tenant' && row.tenant_key === A.key);
      assert.deepEqual([a?.ok, a?.detail], [true, 'ready']);
      if (B) {
        const b = r.find((row) => row.kind === 'tenant' && row.tenant_key === B.key);
        assert.equal(b?.ok, false);
      }
    });

    test(`anon and authenticated cannot execute any new function; service_role can [${mode}]`, async () => {
      for (const signature of [...NEW_FUNCTIONS, 'rag_halfvec_enable(text)']) {
        for (const role of ['anon', 'authenticated', 'public']) {
          const r = await one(db, `SELECT has_function_privilege($1, $2::regprocedure, 'EXECUTE') AS ok`, [role, `public.${signature}`]);
          assert.equal(r.ok, false, `${role} on ${signature}`);
        }
        const service = await one(db, `SELECT has_function_privilege('service_role', $1::regprocedure, 'EXECUTE') AS ok`, [`public.${signature}`]);
        assert.equal(service.ok, true, signature);
      }
      await db.exec('SET ROLE authenticated');
      try {
        assert.equal((await errorOf(db, 'SELECT * FROM public.rag_halfvec_removal_report()'))?.code, '42501');
      } finally {
        await db.exec('RESET ROLE');
      }
    });

    test(`applying the file twice leaves the same catalog [${mode}]`, async () => {
      const fs = await import('node:fs');
      const sql = fs.readFileSync(new URL('../../supabase/migrations/1050_halfvec_convert.sql', import.meta.url), 'utf8');
      const catalog = async (): Promise<string> =>
        JSON.stringify(
          await rows(
            db,
            `SELECT p.oid::regprocedure::text AS sig, p.proconfig, p.proacl::text AS acl, p.prosecdef, md5(p.prosrc) AS src
               FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proname LIKE 'rag_halfvec_%' ORDER BY 1`,
          ),
        );
      const before = await catalog();
      await db.exec(sql);
      assert.equal(await catalog(), before);
    });
  });
}
