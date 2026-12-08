import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { applyMigrationFiles, migrationFiles } from '../../eval/harness/migrations.mts';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

/**
 * CAP-08 exact reference leg (1040 rag_reference_lookup; D-12, D-26, D-27, D-35, D-40, D-48). Document keys, aliases and unit paths are
 * invented neutral tokens; keys are seeded through the 1038 writer as service_role.
 */
type Row = Record<string, unknown>;
type Ref = { names: string[]; unit_path: string[] };
type Call = {
  scope?: unknown;
  effectiveOn?: string | null;
  documentIds?: string[] | null;
  override?: unknown;
  identifiers?: string[] | null;
  keys?: string[] | null;
  all?: boolean;
};

const USER_B = '00000000-0000-4000-8000-0000000910b2';
const MODES: DeploymentMode[] = ['multi-tenant', 'single-tenant'];
const SIGNATURE = 'public.rag_reference_lookup(text,jsonb,integer,jsonb,date,uuid[],jsonb,text[],text[],boolean)';
const LOOKUP = `SELECT ref_index, match_kind, match_depth, doc_key, unit_path, chunk_id::text AS chunk_id, document_id::text AS document_id,
    content, metadata, chunk_index, doc_type, chunk_kind, document_filename, document_content_preview, is_current, document_version
  FROM public.rag_reference_lookup(p_tenant_key => $1, p_refs => $2::jsonb, p_limit => $3, p_version_scope => $4::jsonb,
    p_effective_on => $5::date, p_document_ids => $6::uuid[], p_chunking_override => $7::jsonb, p_identifiers_norm => $8::text[],
    p_access_keys => $9::text[], p_access_all => $10)`;
const GROUP_X = `g:${'9'.repeat(8)}-9101-4910-8910-${'9'.repeat(12)}`;
const GROUP_Y = `g:${'8'.repeat(8)}-9101-4910-8910-${'8'.repeat(12)}`;
const MIGRATION = path.join(process.cwd(), 'supabase/migrations/1040_reference_read_functions.sql');

function sqlState(error: unknown): string {
  return typeof (error as { code?: unknown } | null)?.code === 'string' ? (error as { code: string }).code : '';
}

async function assertLookupFunction(db: PGlite): Promise<void> {
  const result = await db.query<{ ok: boolean }>('SELECT to_regprocedure($1) IS NOT NULL AS ok', [SIGNATURE]);
  assert.equal(result.rows[0]?.ok, true, '1040 rag_reference_lookup exists');
}

/** The text between the identifier marker comments, folded as tests/rag-db/identifier-document-filter.test.mts folds it. */
function fragments(source: string): string[] {
  const out: string[] = [];
  const re = /\/\* identifier-document-filter:begin \*\/([\s\S]*?)\/\* identifier-document-filter:end \*\//g;
  for (const m of source.matchAll(re)) {
    out.push(
      (m[1] as string)
        .replace(/''/g, "'")
        .replace(/::text\[\]/g, '')
        .replace(/\$\d+/g, '$n')
        .replace(/\b(p_tenant_key|p_identifiers_norm|v_anchor_keys)\b/g, '$n')
        .replace(/\s+/g, ' ')
        .trim(),
    );
  }
  return out;
}

const ref = (names: string[], unitPath: string[]): Ref => ({ names, unit_path: unitPath });

for (const mode of MODES) {
  const multi = mode === 'multi-tenant';
  const tenantA = multi ? `u:${FIXTURE_USER_ID}` : 's:default';
  const tenantB = `u:${USER_B}`;
  const wrongModeKey = multi ? 's:default' : `u:${FIXTURE_USER_ID}`;

  describe(`1040 rag_reference_lookup (${mode}, CAP-08, D-27, D-35, D-40)`, () => {
    let db: PGlite;
    const docs: Record<string, string> = {};
    const chunks: Record<string, string> = {};

    async function insertDocument(
      owner: 'A' | 'B',
      options: {
        status?: string;
        isCurrent?: boolean;
        version?: number;
        supersededBy?: string | null;
        lineage?: string;
        effectiveFrom?: string | null;
        effectiveTo?: string | null;
      } = {},
    ): Promise<string> {
      const id = crypto.randomUUID();
      const columns = ['id', 'filename', 'content', 'status', 'is_current', 'version', 'provisional', 'superseded_by', 'lineage_id', 'content_hash', 'effective_from', 'effective_to'];
      const values: unknown[] = [
        id,
        'units.md',
        'neutral body',
        options.status ?? 'ready',
        options.isCurrent ?? true,
        options.version ?? 1,
        false,
        options.supersededBy ?? null,
        options.lineage ?? id,
        crypto.randomUUID(),
        options.effectiveFrom ?? null,
        options.effectiveTo ?? null,
      ];
      if (multi) {
        columns.push('user_id');
        values.push(owner === 'A' ? FIXTURE_USER_ID : USER_B);
      }
      await db.query(`INSERT INTO documents (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`, values);
      return id;
    }

    async function insertChunk(
      documentId: string,
      options: { profile?: string; index?: number; isCurrent?: boolean; effectiveFrom?: string | null; effectiveTo?: string | null } = {},
    ): Promise<string> {
      const id = crypto.randomUUID();
      await db.query(
        `INSERT INTO document_chunks (id, document_id, content, metadata, chunk_index, chunking_profile_id, is_current, status, provisional, effective_from, effective_to)
         VALUES ($1, $2, $3, '{}'::jsonb, $4, $5, $6, 'ready', false, $7, $8)`,
        [id, documentId, `neutral unit ${id.slice(0, 8)}`, options.index ?? 0, options.profile ?? 'legacy', options.isCurrent ?? true, options.effectiveFrom ?? null, options.effectiveTo ?? null],
      );
      return id;
    }

    async function holds(tenant: string, documentId: string, entries: [chunkId: string, docKey: string, unitPath: string[]][]): Promise<void> {
      const rows = entries.map(([chunkId, docKey, unitPath], index) => ({ chunk_id: chunkId, role: 'holds', ordinal: index, doc_key: docKey, unit_path: unitPath }));
      await db.transaction(async (tx) => {
        await tx.exec('SET LOCAL ROLE service_role');
        await tx.query('SELECT * FROM public.rag_write_reference_keys($1, $2::uuid, $3, $4::jsonb, true, true, 0)', [tenant, documentId, 'test-1040', JSON.stringify(rows)]);
      });
    }

    async function lookup(tenant: string, refs: unknown, limit = 10, call: Call = {}): Promise<Row[]> {
      return db.transaction(async (tx) => {
        await tx.exec('SET LOCAL ROLE service_role');
        return (
          await tx.query<Row>(LOOKUP, [
            tenant,
            JSON.stringify(refs),
            limit,
            call.scope === undefined || call.scope === null ? null : JSON.stringify(call.scope),
            call.effectiveOn ?? null,
            call.documentIds ?? null,
            call.override === undefined || call.override === null ? null : JSON.stringify(call.override),
            call.identifiers ?? null,
            call.keys ?? null,
            call.all ?? false,
          ])
        ).rows;
      });
    }

    const ids = (rows: Row[]): string[] => rows.map((row) => row.chunk_id as string);

    async function failure(run: () => Promise<unknown>): Promise<string | null> {
      try {
        await run();
        return null;
      } catch (error) {
        return sqlState(error) || 'unknown';
      }
    }

    async function restrict(documentId: string, groups: string[]): Promise<void> {
      await db.query('UPDATE documents SET access_groups = $2::text[] WHERE id = $1', [documentId, groups]);
      await db.query('UPDATE document_chunks SET access_groups = $2::text[] WHERE document_id = $1', [documentId, groups]);
    }

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
      if (multi) await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [USER_B, 'fixture-user-b@example.invalid']);

      docs.alpha = await insertDocument('A');
      chunks.alpha3 = await insertChunk(docs.alpha, { index: 0 });
      chunks.alpha4 = await insertChunk(docs.alpha, { index: 1 });
      await holds(tenantA, docs.alpha, [
        [chunks.alpha3, 'zv-alpha', ['part=3']],
        [chunks.alpha4, 'zv-alpha', ['part=4']],
      ]);

      const lineage = crypto.randomUUID();
      docs.twoNew = await insertDocument('A', { lineage, version: 2 });
      chunks.twoNew = await insertChunk(docs.twoNew);
      docs.twoOld = await insertDocument('A', { lineage, version: 1, isCurrent: false, supersededBy: docs.twoNew });
      chunks.twoOld = await insertChunk(docs.twoOld, { isCurrent: false });
      await holds(tenantA, docs.twoNew, [[chunks.twoNew, 'zv-two', ['part=3']]]);
      await holds(tenantA, docs.twoOld, [[chunks.twoOld, 'zv-two', ['part=3']]]);

      docs.quarantined = await insertDocument('A', { status: 'quarantined' });
      chunks.quarantined = await insertChunk(docs.quarantined);
      await holds(tenantA, docs.quarantined, [[chunks.quarantined, 'zv-quar', ['part=3']]]);
      docs.failed = await insertDocument('A', { status: 'failed' });
      chunks.failed = await insertChunk(docs.failed);
      await holds(tenantA, docs.failed, [[chunks.failed, 'zv-fail', ['part=3']]]);

      docs.locked = await insertDocument('A');
      chunks.locked = await insertChunk(docs.locked);
      await holds(tenantA, docs.locked, [[chunks.locked, 'zv-locked', ['part=1']]]);
      await restrict(docs.locked, [GROUP_X]);

      docs.twinA = await insertDocument('A');
      chunks.twinA = await insertChunk(docs.twinA);
      await holds(tenantA, docs.twinA, [[chunks.twinA, 'zv-twin-a', ['part=1']]]);
      docs.twinB = await insertDocument('A');
      chunks.twinB = await insertChunk(docs.twinB);
      await holds(tenantA, docs.twinB, [[chunks.twinB, 'zv-twin-b', ['part=1']]]);
      await db.query(
        `INSERT INTO rag_reference_aliases (tenant_key, alias_norm, doc_key) VALUES ($1, 'zv first', 'zv-alpha'), ($1, 'zv twin', 'zv-twin-a'), ($1, 'zv twin', 'zv-twin-b')`,
        [tenantA],
      );

      // Three versions with effective dates (Task 2): v1 2024-01-01..2024-06-30, v2 2024-07-01..2024-12-31, v3 from 2025-01-01.
      const gamma = crypto.randomUUID();
      docs.gamma3 = await insertDocument('A', { lineage: gamma, version: 3, effectiveFrom: '2025-01-01' });
      docs.gamma2 = await insertDocument('A', { lineage: gamma, version: 2, isCurrent: false, supersededBy: docs.gamma3, effectiveFrom: '2024-07-01', effectiveTo: '2024-12-31' });
      docs.gamma1 = await insertDocument('A', { lineage: gamma, version: 1, isCurrent: false, supersededBy: docs.gamma2, effectiveFrom: '2024-01-01', effectiveTo: '2024-06-30' });
      for (const v of ['gamma1', 'gamma2', 'gamma3'] as const) {
        chunks[v] = await insertChunk(docs[v]!, { isCurrent: v === 'gamma3' });
        await holds(tenantA, docs[v]!, [[chunks[v]!, 'zv-gamma', ['part=3']]]);
      }

      docs.eff = await insertDocument('A');
      chunks.effEarly = await insertChunk(docs.eff, { index: 0, effectiveFrom: '2024-01-01', effectiveTo: '2024-06-30' });
      chunks.effLate = await insertChunk(docs.eff, { index: 1, effectiveFrom: '2024-07-01' });
      await holds(tenantA, docs.eff, [
        [chunks.effEarly, 'zv-eff', ['part=3']],
        [chunks.effLate, 'zv-eff', ['part=3']],
      ]);

      docs.anc = await insertDocument('A');
      chunks.anc3 = await insertChunk(docs.anc, { index: 0 });
      chunks.anc5a = await insertChunk(docs.anc, { index: 1 });
      chunks.anc5b = await insertChunk(docs.anc, { index: 2 });
      chunks.anc6 = await insertChunk(docs.anc, { index: 3 });
      chunks.anc6i = await insertChunk(docs.anc, { index: 4 });
      await holds(tenantA, docs.anc, [
        [chunks.anc3, 'zv-anc', ['part=3']],
        [chunks.anc5a, 'zv-anc', ['part=5', 'item=1']],
        [chunks.anc5b, 'zv-anc', ['part=5', 'item=2']],
        [chunks.anc6, 'zv-anc', ['part=6']],
        [chunks.anc6i, 'zv-anc', ['part=6', 'item=1']],
      ]);

      if (multi) {
        docs.b = await insertDocument('B');
        chunks.b = await insertChunk(docs.b);
        await holds(tenantB, docs.b, [[chunks.b, 'zv-alpha', ['part=3']]]);
        await db.query(`INSERT INTO rag_reference_aliases (tenant_key, alias_norm, doc_key) VALUES ($1, 'zv first', 'zv-alpha')`, [tenantB]);
      }
    });

    after(async () => {
      await db?.close();
    });

    test('a resolved reference returns the chunk holding the asked unit, exact, with the hit columns; an absent unit returns nothing', async () => {
      await assertLookupFunction(db);
      const rows = await lookup(tenantA, [ref(['zv-alpha'], ['part=3'])]);
      assert.deepEqual(ids(rows), [chunks.alpha3]);
      const [row] = rows;
      assert.equal(row!.ref_index, 0);
      assert.equal(row!.match_kind, 'exact');
      assert.equal(row!.match_depth, 1);
      assert.equal(row!.doc_key, 'zv-alpha');
      assert.deepEqual(row!.unit_path, ['part=3']);
      assert.equal(row!.document_id, docs.alpha);
      assert.match(String(row!.content), /^neutral unit /);
      assert.deepEqual(row!.metadata, {});
      assert.equal(row!.chunk_index, 0);
      assert.equal(row!.doc_type, 'general');
      assert.equal(row!.document_filename, 'units.md');
      assert.equal(row!.document_content_preview, 'neutral body');
      assert.equal(row!.is_current, true);
      assert.equal(row!.document_version, 1);
      assert.deepEqual(await lookup(tenantA, [ref(['zv-alpha'], ['part=9'])]), []);
      const two = await lookup(tenantA, [ref(['zv-alpha'], ['part=9']), ref(['zv-alpha'], ['part=4'])]);
      assert.deepEqual(two.map((r) => [r.ref_index, r.chunk_id]), [[1, chunks.alpha4]]);
    });

    test('without a scope only the current version of a lineage is returned', async () => {
      await assertLookupFunction(db);
      assert.deepEqual(ids(await lookup(tenantA, [ref(['zv-two'], ['part=3'])])), [chunks.twoNew]);
      assert.deepEqual(ids(await lookup(tenantA, [ref(['zv-two'], ['part=3'])], 10, { scope: { mode: 'current' } })), [chunks.twoNew]);
    });

    test('the effective chunking profile decides which chunks serve; the override is validated', async () => {
      await assertLookupFunction(db);
      await db.query(
        `INSERT INTO chunking_profiles (id, doc_type, child_tokens, parent_mode, parent_tokens, status, preset)
         VALUES ('p910-build', 'general', 256, 'none', NULL, 'building', '256/1024') ON CONFLICT DO NOTHING`,
      );
      const profileChunk = await insertChunk(docs.alpha, { profile: 'p910-build', index: 2 });
      await db.transaction(async (tx) => {
        await tx.exec('SET LOCAL ROLE service_role');
        await tx.query('SELECT * FROM public.rag_write_reference_keys($1, $2::uuid, $3, $4::jsonb, false, true, 0)', [
          tenantA,
          docs.alpha,
          'test-1040',
          JSON.stringify([{ chunk_id: profileChunk, role: 'holds', ordinal: 0, doc_key: 'zv-alpha', unit_path: ['part=3'] }]),
        ]);
      });
      try {
        assert.deepEqual(ids(await lookup(tenantA, [ref(['zv-alpha'], ['part=3'])])), [chunks.alpha3]);
        assert.deepEqual(ids(await lookup(tenantA, [ref(['zv-alpha'], ['part=3'])], 10, { override: { general: 'p910-build' } })), [profileChunk]);
        await db.query(`UPDATE chunking_profiles SET status = 'ready' WHERE id = 'legacy' AND doc_type = 'general'`);
        await db.query(`UPDATE chunking_profiles SET status = 'active' WHERE id = 'p910-build' AND doc_type = 'general'`);
        try {
          assert.deepEqual(ids(await lookup(tenantA, [ref(['zv-alpha'], ['part=3'])])), [profileChunk]);
        } finally {
          await db.query(`UPDATE chunking_profiles SET status = 'building' WHERE id = 'p910-build' AND doc_type = 'general'`);
          await db.query(`UPDATE chunking_profiles SET status = 'active' WHERE id = 'legacy' AND doc_type = 'general'`);
        }
        assert.deepEqual(ids(await lookup(tenantA, [ref(['zv-alpha'], ['part=3'])])), [chunks.alpha3]);
        assert.equal(await failure(() => lookup(tenantA, [ref(['zv-alpha'], ['part=3'])], 10, { override: { financial_report: 'p910-build' } })), '22023');
        assert.equal(await failure(() => lookup(tenantA, [ref(['zv-alpha'], ['part=3'])], 10, { override: { general: 'p910-none' } })), '22023');
        assert.equal(await failure(() => lookup(tenantA, [ref(['zv-alpha'], ['part=3'])], 10, { override: ['p910-build'] })), '22023');
      } finally {
        await db.query('DELETE FROM rag_reference_keys WHERE chunk_id = $1', [profileChunk]);
        await db.query('DELETE FROM document_chunks WHERE id = $1', [profileChunk]);
      }
    });

    test('quarantined and failed documents holding a key return nothing', async () => {
      await assertLookupFunction(db);
      assert.deepEqual(await lookup(tenantA, [ref(['zv-quar'], ['part=3'])]), []);
      assert.deepEqual(await lookup(tenantA, [ref(['zv-fail'], ['part=3'])]), []);
      assert.deepEqual(await lookup(tenantA, [ref(['zv-quar'], ['part=3'])], 10, { scope: { mode: 'all' } }), []);
    });

    test('access groups: keys that do not cover the labels drop the row; the right key or p_access_all returns it', async () => {
      await assertLookupFunction(db);
      const asked = [ref(['zv-locked'], ['part=1'])];
      assert.deepEqual(await lookup(tenantA, asked, 10, { keys: ['all', GROUP_Y] }), []);
      assert.deepEqual(ids(await lookup(tenantA, asked, 10, { keys: ['all', GROUP_X] })), [chunks.locked]);
      assert.deepEqual(ids(await lookup(tenantA, asked, 10, { keys: ['all'], all: true })), [chunks.locked]);
      await db.query("UPDATE document_chunks SET access_groups = '{all}' WHERE document_id = $1", [docs.locked]);
      try {
        assert.deepEqual(await lookup(tenantA, asked, 10, { keys: ['all'] }), [], 'the document label alone still restricts');
      } finally {
        await db.query('UPDATE document_chunks SET access_groups = $2::text[] WHERE document_id = $1', [docs.locked, [GROUP_X]]);
      }
    });

    test('under enforcement a call without keys raises access_scope_required; an empty key array raises 22023', async () => {
      await assertLookupFunction(db);
      await db.query('UPDATE public.rag_access_group_settings SET enforced = true WHERE id');
      try {
        await assert.rejects(
          () => lookup(tenantA, [ref(['zv-alpha'], ['part=3'])]),
          (error: unknown) => sqlState(error) === '42501' && /access_scope_required/.test(String((error as Error).message)),
        );
        assert.deepEqual(ids(await lookup(tenantA, [ref(['zv-alpha'], ['part=3'])], 10, { keys: ['all'] })), [chunks.alpha3]);
      } finally {
        await db.query('UPDATE public.rag_access_group_settings SET enforced = false WHERE id');
      }
      assert.equal(await failure(() => lookup(tenantA, [ref(['zv-alpha'], ['part=3'])], 10, { keys: [] })), '22023');
    });

    test('an alias resolves to its document key; an alias leading to two visible keys returns nothing; a restricted one counts for nothing', async () => {
      await assertLookupFunction(db);
      assert.deepEqual(ids(await lookup(tenantA, [ref(['zv first'], ['part=3'])])), [chunks.alpha3]);
      assert.deepEqual(await lookup(tenantA, [ref(['zv twin'], ['part=1'])]), []);
      assert.deepEqual(await lookup(tenantA, [ref(['zv-twin-a', 'zv-twin-b'], ['part=1'])]), []);
      await restrict(docs.twinB, [GROUP_X]);
      try {
        assert.deepEqual(ids(await lookup(tenantA, [ref(['zv twin'], ['part=1'])], 10, { keys: ['all'] })), [chunks.twinA]);
        assert.deepEqual(await lookup(tenantA, [ref(['zv twin'], ['part=1'])], 10, { keys: ['all', GROUP_X] }), []);
        assert.deepEqual(ids(await lookup(tenantA, [ref(['zv-twin-b'], ['part=1'])], 10, { keys: ['all'] })), [], 'the restricted key alone resolves to nothing');
      } finally {
        await restrict(docs.twinB, ['all']);
      }
    });

    test("another tenant's key rows, aliases and chunks are never returned", { skip: !multi }, async () => {
      await assertLookupFunction(db);
      assert.deepEqual(ids(await lookup(tenantA, [ref(['zv-alpha'], ['part=3'])])), [chunks.alpha3]);
      assert.deepEqual(ids(await lookup(tenantA, [ref(['zv first'], ['part=3'])])), [chunks.alpha3]);
      assert.deepEqual(ids(await lookup(tenantB, [ref(['zv-alpha'], ['part=3'])])), [chunks.b]);
      assert.deepEqual(ids(await lookup(tenantB, [ref(['zv-gamma'], ['part=3'])])), []);
    });

    test('a tenant key of the other deployment mode raises 22023', async () => {
      await assertLookupFunction(db);
      assert.equal(await failure(() => lookup(wrongModeKey, [ref(['zv-alpha'], ['part=3'])])), '22023');
    });

    test('argument limits raise 22023 before any read', async () => {
      await assertLookupFunction(db);
      const nine = Array.from({ length: 9 }, () => ref(['zv-alpha'], ['part=3']));
      assert.equal(await failure(() => lookup(tenantA, nine)), '22023');
      assert.equal(await failure(() => lookup(tenantA, [ref(Array.from({ length: 9 }, (_, i) => `zv-${i}`), ['part=3'])])), '22023');
      assert.equal(await failure(() => lookup(tenantA, [ref(['z'.repeat(201)], ['part=3'])])), '22023');
      assert.equal(await failure(() => lookup(tenantA, [ref([''], ['part=3'])])), '22023');
      assert.equal(await failure(() => lookup(tenantA, [ref(['zv-alpha'], ['part3'])])), '22023');
      assert.equal(await failure(() => lookup(tenantA, [ref(['zv-alpha'], Array.from({ length: 9 }, (_, i) => `part=${i}`))])), '22023');
      assert.equal(await failure(() => lookup(tenantA, [ref(['zv-alpha'], ['part=3'])], 0)), '22023');
      assert.equal(await failure(() => lookup(tenantA, [ref(['zv-alpha'], ['part=3'])], 51)), '22023');
      assert.equal(await failure(() => lookup(tenantA, [])), '22023');
      assert.equal(await failure(() => lookup(tenantA, { names: ['zv-alpha'], unit_path: ['part=3'] })), '22023');
      assert.equal(await failure(() => lookup(tenantA, [{ names: ['zv-alpha'], unit_path: ['part=3'], extra: 1 }])), '22023');
      assert.equal(await failure(() => lookup(tenantA, [{ names: ['zv-alpha'] }])), '22023');
    });

    test('a one-day range returns the unit of the version valid on that day; all and current scopes; a malformed scope raises 22023', async () => {
      await assertLookupFunction(db);
      const asked = [ref(['zv-gamma'], ['part=3'])];
      const day = (d: string) => ({ mode: 'range', from: d, to: d });
      assert.deepEqual(ids(await lookup(tenantA, asked, 10, { scope: day('2024-03-15') })), [chunks.gamma1]);
      assert.deepEqual(ids(await lookup(tenantA, asked, 10, { scope: day('2024-07-01') })), [chunks.gamma2]);
      assert.deepEqual(ids(await lookup(tenantA, asked, 10, { scope: day('2025-02-01') })), [chunks.gamma3]);
      assert.deepEqual(await lookup(tenantA, asked, 10, { scope: day('2023-12-31') }), []);
      assert.deepEqual(ids(await lookup(tenantA, asked, 10, { scope: { mode: 'all' } })).sort(), [chunks.gamma1, chunks.gamma2, chunks.gamma3].sort());
      assert.deepEqual(ids(await lookup(tenantA, asked, 10, { scope: { mode: 'current' } })), [chunks.gamma3]);
      assert.deepEqual(ids(await lookup(tenantA, asked)), [chunks.gamma3]);
      assert.equal(await failure(() => lookup(tenantA, asked, 10, { scope: { mode: 'later' } })), '22023');
      assert.equal(await failure(() => lookup(tenantA, asked, 10, { scope: { mode: 'all', from: '2024-01-01' } })), '22023');
      assert.equal(await failure(() => lookup(tenantA, asked, 10, { scope: { mode: 'range', from: '2024-02-01', to: '2024-01-01' } })), '22023');
    });

    test('p_effective_on keeps only chunks whose own effective dates contain the date', async () => {
      await assertLookupFunction(db);
      const asked = [ref(['zv-eff'], ['part=3'])];
      assert.deepEqual(ids(await lookup(tenantA, asked)), [chunks.effEarly, chunks.effLate]);
      assert.deepEqual(ids(await lookup(tenantA, asked, 10, { effectiveOn: '2024-03-01' })), [chunks.effEarly]);
      assert.deepEqual(ids(await lookup(tenantA, asked, 10, { effectiveOn: '2025-03-01' })), [chunks.effLate]);
      assert.deepEqual(await lookup(tenantA, asked, 10, { effectiveOn: '2023-03-01' }), []);
    });

    test('the deepest stored ancestor serves a deeper path; a container is served by its descendants in chunk order; exact wins', async () => {
      await assertLookupFunction(db);
      const anc = await lookup(tenantA, [ref(['zv-anc'], ['part=3', 'item=2'])]);
      assert.deepEqual(anc.map((r) => [r.chunk_id, r.match_kind, r.match_depth]), [[chunks.anc3, 'ancestor', 1]]);
      const desc = await lookup(tenantA, [ref(['zv-anc'], ['part=5'])]);
      assert.deepEqual(desc.map((r) => [r.chunk_id, r.match_kind, r.match_depth]), [
        [chunks.anc5a, 'descendant', 2],
        [chunks.anc5b, 'descendant', 2],
      ]);
      assert.deepEqual(
        (await lookup(tenantA, [ref(['zv-anc'], ['part=6', 'item=1'])])).map((r) => [r.chunk_id, r.match_kind]),
        [[chunks.anc6i, 'exact']],
      );
      assert.deepEqual((await lookup(tenantA, [ref(['zv-anc'], ['part=6'])])).map((r) => [r.chunk_id, r.match_kind]), [[chunks.anc6, 'exact']]);
      assert.deepEqual(ids(await lookup(tenantA, [ref(['zv-anc'], ['part=5'])], 1)), [chunks.anc5a]);
      assert.deepEqual(await lookup(tenantA, [ref(['zv-anc'], ['part=8'])]), []);
    });

    test('p_document_ids and the identifier filter narrow the rows', async () => {
      await assertLookupFunction(db);
      const asked = [ref(['zv-alpha'], ['part=3'])];
      assert.deepEqual(await lookup(tenantA, asked, 10, { documentIds: [docs.anc!] }), []);
      assert.deepEqual(ids(await lookup(tenantA, asked, 10, { documentIds: [docs.alpha!] })), [chunks.alpha3]);
      await db.query(`UPDATE document_chunks SET identifiers_norm = ARRAY['zq-41'] WHERE id = $1`, [chunks.alpha4]);
      try {
        assert.deepEqual(ids(await lookup(tenantA, asked, 10, { identifiers: ['zq-41'] })), [chunks.alpha3]);
        assert.deepEqual(await lookup(tenantA, asked, 10, { identifiers: ['zq-99'] }), []);
      } finally {
        await db.query('UPDATE document_chunks SET identifiers_norm = NULL WHERE id = $1', [chunks.alpha4]);
      }
    });

    test('catalog: SECURITY INVOKER, empty search_path, one overload, service_role only, access_groups and the identifier fragment', async () => {
      await assertLookupFunction(db);
      const meta = await db.query<{ definer: boolean; config: string[] | null; src: string }>(
        'SELECT prosecdef AS definer, proconfig AS config, prosrc AS src FROM pg_proc WHERE oid = $1::regprocedure',
        [SIGNATURE],
      );
      assert.equal(meta.rows[0]!.definer, false);
      assert.deepEqual(meta.rows[0]!.config, ['search_path=""']);
      assert.match(meta.rows[0]!.src, /access_groups/);
      const overloads = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM pg_proc WHERE proname = 'rag_reference_lookup'`);
      assert.equal(overloads.rows[0]!.n, 1);
      const table = await db.query<{ src: string }>(`SELECT prosrc AS src FROM pg_proc WHERE proname = 'rag_table_lookup'`);
      const expected = fragments(table.rows[0]!.src);
      assert.equal(expected.length, 1);
      assert.deepEqual(fragments(meta.rows[0]!.src), expected);
      const privileges = await db.query<{ role: string; allowed: boolean }>(
        `SELECT r.role, has_function_privilege(r.role, $1, 'EXECUTE') AS allowed FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role)`,
        [SIGNATURE],
      );
      assert.deepEqual(Object.fromEntries(privileges.rows.map((row) => [row.role, row.allowed])), { anon: false, authenticated: false, service_role: true });
      for (const role of ['anon', 'authenticated']) {
        await db.exec(`SET ROLE ${role}`);
        try {
          await assert.rejects(
            () => db.query(`SELECT * FROM public.rag_reference_lookup($1, $2::jsonb, 10)`, [tenantA, JSON.stringify([ref(['zv-alpha'], ['part=3'])])]),
            (error: unknown) => sqlState(error) === '42501',
          );
        } finally {
          await db.exec('RESET ROLE');
        }
      }
    });

    test('applying 1040 a second time keeps one function with the same definition and grants', async () => {
      await assertLookupFunction(db);
      const definition = async () =>
        (
          await db.query<{ def: string; acl: string }>(
            `SELECT pg_get_functiondef(p.oid) AS def, p.proacl::text AS acl FROM pg_proc p WHERE p.proname IN ('rag_reference_lookup', 'rag_reference_cited') ORDER BY p.proname`,
          )
        ).rows;
      const before = await definition();
      assert.equal(before.length, 2);
      const files = migrationFiles(mode).filter((file) => path.basename(file).startsWith('1040_'));
      assert.equal(files.length, 1);
      assert.equal(path.resolve(files[0]!), MIGRATION);
      assert.ok(fs.existsSync(MIGRATION));
      await applyMigrationFiles(db, files);
      assert.deepEqual(await definition(), before);
    });
  });
}
