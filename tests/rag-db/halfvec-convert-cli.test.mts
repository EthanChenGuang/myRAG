import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { runHalfvecCli, parseHalfvecArgs, tenantHash } from '../../src/lib/rag/halfvec/cli';
import { MODES, count, invariant, openDb, rpcClient, seedFloat4, stateOf, tenantsOf } from '../helpers/halfvec-convert-fixture.mts';

// Phase 12 plan 12-06: `npm run rag:halfvec` against PGlite with an injected service-role client (no service key, no hosted project).
// Every writing command is report first (exit 2) and writes only with --apply and the host the report printed; a refusal exits 3.

const HOST = 'db.fixture.invalid';
const SEEDED = 1203;

async function run(db: PGlite, argv: string[], host: string | null = HOST): Promise<{ code: number; text: string }> {
  const lines: string[] = [];
  const code = await runHalfvecCli(argv, { out: (line) => lines.push(line), err: (line) => lines.push(line) }, { db: rpcClient(db), databaseHost: host });
  return { code, text: lines.join('\n') };
}

describe('rag:halfvec argument parsing', () => {
  test('wrong arguments exit 2 before any call', () => {
    for (const argv of [
      [],
      ['unknown'],
      ['convert'],
      ['convert', '--tenant', 's:default', '--all'],
      ['convert', '--tenant', 'not-a-key'],
      ['convert', '--tenant', 's:default', '--batch-size', '0'],
      ['convert', '--tenant', 's:default', '--batch-size', '1001'],
      ['convert', '--tenant', 's:default', '--apply'],
      ['convert', '--tenant', 's:default', '--apply', '--dry-run', '--database-host', HOST],
      ['check', '--tenant', 's:default', '--apply'],
      ['enable', '--tenant', 's:default', '--batch-size', '10'],
      ['removal-report', '--all'],
    ]) {
      assert.equal(parseHalfvecArgs(argv).ok, false, argv.join(' '));
    }
    const ok = parseHalfvecArgs(['convert', '--tenant', 's:default', '--batch-size', '1000', '--apply', '--database-host', HOST]);
    assert.deepEqual(ok, { ok: true, command: 'convert', target: { kind: 'tenant', tenantKey: 's:default' }, batchSize: 1000, apply: true, databaseHost: HOST });
  });
});

for (const mode of MODES) {
  const { a: A, b: B } = tenantsOf(mode);

  describe(`rag:halfvec command (${mode})`, () => {
    let db: PGlite;
    const transcript: string[] = [];
    const go = async (argv: string[], host: string | null = HOST): Promise<{ code: number; text: string }> => {
      const result = await run(db, argv, host);
      transcript.push(result.text);
      return result;
    };

    before(async () => {
      db = await openDb(mode);
      await seedFloat4(db, A, 'cli-a', SEEDED);
      if (B) await seedFloat4(db, B, 'cli-b', 9);
    });

    after(async () => {
      await db?.close();
    });

    test(`enable and convert are report first; --apply needs the host of the report; the applied convert leaves a complete copy [${mode}]`, async () => {
      const report = await go(['enable', '--tenant', A.key]);
      assert.equal(report.code, 2, report.text);
      assert.match(report.text, new RegExp(`target database host: ${HOST.replace(/[.]/g, '\\.')}`));
      assert.match(report.text, /enable: state=absent -> converting \(new sweep\)/);
      assert.match(report.text, /report only, nothing written/);
      assert.equal(await stateOf(db, A.key), null);

      assert.equal((await go(['enable', '--tenant', A.key, '--apply'])).code, 2);
      const wrong = await go(['enable', '--tenant', A.key, '--apply', '--database-host', 'other.example.invalid']);
      assert.equal(wrong.code, 3, wrong.text);
      assert.match(wrong.text, /does not match the host of the report/);
      assert.equal(await stateOf(db, A.key), null);
      const unknownHost = await run(db, ['enable', '--tenant', A.key, '--apply', '--database-host', HOST], null);
      assert.equal(unknownHost.code, 3, unknownHost.text);
      const enabled = await go(['enable', '--tenant', A.key, '--apply', '--database-host', HOST]);
      assert.equal(enabled.code, 0, enabled.text);
      assert.equal((await stateOf(db, A.key))?.status, 'converting');

      const dry = await go(['convert', '--tenant', A.key]);
      assert.equal(dry.code, 2, dry.text);
      assert.match(dry.text, new RegExp(`convert: float4_rows=${SEEDED} to_insert=${SEEDED} to_update=0 unchanged=0 orphans=0 batches=3 batch_size=500`));
      assert.match(dry.text, /estimate \(not a measurement\): statement time 4-18 s/);
      assert.match(dry.text, new RegExp(`copy ${SEEDED * 3400} bytes`));
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_chunk_halfvec'), 0);

      assert.equal((await go(['convert', '--tenant', A.key, '--apply'])).code, 2);
      assert.equal((await go(['convert', '--tenant', A.key, '--apply', '--database-host', 'other.example.invalid'])).code, 3);
      const applied = await go(['convert', '--tenant', A.key, '--batch-size', '400', '--apply', '--database-host', HOST]);
      assert.equal(applied.code, 0, applied.text);
      assert.match(applied.text, new RegExp(`converted: inserted=${SEEDED} updated=0 orphans_deleted=0 batches=4`));
      assert.deepEqual(await invariant(db, A.key), { float4: SEEDED, copies: SEEDED, missing: 0, orphans: 0, mismatches: 0 });
    });

    test(`convert resumes from the stored cursor [${mode}]`, async () => {
      await db.exec(`DELETE FROM public.rag_chunk_halfvec WHERE chunk_id IN (SELECT chunk_id FROM public.rag_chunk_halfvec ORDER BY chunk_id DESC LIMIT 30)`);
      const first = await db.query<{ next_after: string }>('SELECT next_after FROM public.rag_halfvec_convert_batch($1, NULL, 500, true)', [A.key]);
      assert.equal((await stateOf(db, A.key))?.convert_cursor, first.rows[0]?.next_after);
      const resumed = await go(['convert', '--tenant', A.key, '--apply', '--database-host', HOST]);
      assert.equal(resumed.code, 0, resumed.text);
      assert.match(resumed.text, /converted: inserted=30 updated=0 orphans_deleted=0 batches=2 \(resumed from the stored cursor\)/);
      assert.deepEqual(await invariant(db, A.key), { float4: SEEDED, copies: SEEDED, missing: 0, orphans: 0, mismatches: 0 });
    });

    test(`check and status exit 0 and print counts [${mode}]`, async () => {
      const checked = await go(['check', '--tenant', A.key]);
      assert.equal(checked.code, 0, checked.text);
      assert.match(checked.text, new RegExp(`check: state=converting float4_rows=${SEEDED} copy_rows=${SEEDED} missing=0 orphans=0 sample=\\d+ mismatched_sample=0 index_valid=true index_bytes=\\d+`));
      const status = await go(['status', '--tenant', A.key]);
      assert.equal(status.code, 0, status.text);
      assert.match(status.text, /status: state=converting enabled_at=\S+ converted_at=\S+ ready_at=none disabled_at=none resume_cursor=none/);
      const all = await go(['status', '--all']);
      assert.equal(all.code, 0, all.text);
      assert.match(all.text, new RegExp(`status: ${B ? 2 : 1} tenant\\(s\\)`));
    });

    test(`removal-report refuses with a tenant not ready: blockers, no statement, exit 3 [${mode}]`, async () => {
      const refused = await go(['removal-report']);
      assert.equal(refused.code, 3, refused.text);
      assert.match(refused.text, /blockers \(no statement is printed while one remains\)/);
      assert.match(refused.text, new RegExp(`${tenantHash(A.key)} is converting, not ready`));
      assert.doesNotMatch(refused.text, /DROP INDEX/);
    });

    test(`ready is report first and refused once ready; disable and clear roll back; clear of an enabled tenant exits 3 [${mode}]`, async () => {
      const report = await go(['ready', '--tenant', A.key]);
      assert.equal(report.code, 2, report.text);
      assert.match(report.text, /ready blockers: none/);
      assert.equal((await stateOf(db, A.key))?.status, 'converting');
      const ready = await go(['ready', '--tenant', A.key, '--apply', '--database-host', HOST]);
      assert.equal(ready.code, 0, ready.text);
      assert.equal((await stateOf(db, A.key))?.status, 'ready');
      const again = await go(['ready', '--tenant', A.key, '--apply', '--database-host', HOST]);
      assert.equal(again.code, 3, again.text);
      assert.match(again.text, /refused: halfvec_not_converted \(rag_halfvec_mark_ready\)/);

      const clearEnabled = await go(['clear', '--tenant', A.key, '--apply', '--database-host', HOST]);
      assert.equal(clearEnabled.code, 3, clearEnabled.text);
      assert.match(clearEnabled.text, /refused: halfvec_enabled/);
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_chunk_halfvec WHERE tenant_key = $1', [A.key]), SEEDED);

      const disableReport = await go(['disable', '--tenant', A.key]);
      assert.equal(disableReport.code, 2, disableReport.text);
      assert.equal((await stateOf(db, A.key))?.status, 'ready');
      assert.equal((await go(['disable', '--tenant', A.key, '--apply', '--database-host', HOST])).code, 0);
      assert.equal((await stateOf(db, A.key))?.status, 'disabled');
      const clearReport = await go(['clear', '--tenant', A.key]);
      assert.equal(clearReport.code, 2, clearReport.text);
      assert.match(clearReport.text, new RegExp(`clear: state=disabled copy_rows=${SEEDED} blockers: none`));
      const cleared = await go(['clear', '--tenant', A.key, '--batch-size', '1000', '--apply', '--database-host', HOST]);
      assert.equal(cleared.code, 0, cleared.text);
      assert.match(cleared.text, new RegExp(`cleared: deleted=${SEEDED} batches=2`));
      assert.equal(await count(db, 'SELECT count(*)::int AS n FROM public.rag_chunk_halfvec WHERE tenant_key = $1', [A.key]), 0);
    });

    test(`--all enables, converts and readies every tenant; removal-report then prints step 1, the way back and the reader list (exit 0) [${mode}]`, async () => {
      for (const command of ['enable', 'convert', 'ready']) {
        const result = await go([command, '--all', '--apply', '--database-host', HOST]);
        assert.equal(result.code, 0, `${command}: ${result.text}`);
      }
      const ok = await go(['removal-report']);
      assert.equal(ok.code, 0, ok.text);
      assert.match(ok.text, /Owner confirms first: RAG_DENSE_STORAGE=halfvec on every deployment that reads this database/);
      assert.match(ok.text, /run from psql, never through the Management API or the dashboard; lock SHARE UPDATE EXCLUSIVE/);
      assert.match(ok.text, /^ {2}DROP INDEX CONCURRENTLY public\.idx_document_chunks_embedding;$/m);
      assert.match(ok.text, /^ {2}CREATE INDEX CONCURRENTLY idx_document_chunks_embedding ON public\.document_chunks USING hnsw \(embedding public\.vector_cosine_ops\)/m);
      assert.match(ok.text, /rag_validate_chunks \(0704\)/);
      assert.match(ok.text, new RegExp(`tenants with float4 vectors: ${B ? 2 : 1}, ready: ${B ? 2 : 1}`));

      await db.exec("UPDATE pg_index SET indisvalid = false WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass");
      try {
        const invalid = await go(['removal-report']);
        assert.equal(invalid.code, 3, invalid.text);
        assert.match(invalid.text, /the copy index is not valid/);
        assert.doesNotMatch(invalid.text, /DROP INDEX/);
      } finally {
        await db.exec("UPDATE pg_index SET indisvalid = true WHERE indexrelid = 'public.rag_chunk_halfvec_hnsw'::regclass");
      }
    });

    test(`the output carries 12-hex tenant hashes and never a tenant key [${mode}]`, () => {
      const text = transcript.join('\n');
      assert.match(text, /tenant:[0-9a-f]{12}/);
      for (const key of [A.key, ...(B ? [B.key] : [])]) assert.ok(!text.includes(key), 'a tenant key was printed');
      assert.ok(!/u:[0-9a-f-]{36}|s:default/.test(text), 'a tenant key form was printed');
    });
  });
}
