import crypto from 'node:crypto';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PGlite } from '@electric-sql/pglite';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { applyMigrationFiles, migrationFiles } from '../../eval/harness/migrations.mts';

type Row = Record<string, unknown>;
type InventoryRow = { relation: string; store_id: string; handling: string; reason: string };

const USER_B = '00000000-0000-4000-8000-0000000019c3';
const MODES: DeploymentMode[] = ['multi-tenant', 'single-tenant'];
const WRITE = 'SELECT * FROM public.rag_write_reference_keys($1, $2::uuid, $3, $4::jsonb, true, true, 0)';
const NEW_RELATIONS = ['rag_reference_keys', 'rag_reference_key_state', 'rag_reference_rule_sets', 'rag_reference_aliases'];
/** Rows later migrations add to the inventory (1047, phase 12: the halfvec copy and its state; 1057: the paged lexical statistics runs). */
const LATER_RELATIONS = [
  'rag_chunk_halfvec',
  'rag_halfvec_state',
  'rag_lexical_stats_run_df',
  'rag_lexical_stats_run_corpus',
  'rag_lexical_stats_run_units',
  'rag_lexical_stats_run_queue',
  'rag_lexical_stats_runs',
];

const stem = (file: string): string => path.basename(file).split('.')[0]!;

async function inventory(db: PGlite): Promise<InventoryRow[]> {
  await db.exec('SET ROLE service_role');
  try {
    return (await db.query<InventoryRow>('SELECT * FROM public.rag_purge_store_inventory()')).rows;
  } finally {
    await db.exec('RESET ROLE');
  }
}

for (const mode of MODES) {
  const multi = mode === 'multi-tenant';
  const tenantA = multi ? `u:${FIXTURE_USER_ID}` : 's:default';
  const tenantB = `u:${USER_B}`;

  describe(`1038 reference keys on purge and chunk deletion (${mode}, G9-X-4, T-09-60)`, () => {
    let db: PGlite;

    async function insertDocument(owner: 'A' | 'B', lineage?: string, version = 1, isCurrent = true): Promise<string> {
      const id = crypto.randomUUID();
      const columns = ['id', 'filename', 'content', 'status', 'is_current', 'lineage_id', 'version'];
      const values: unknown[] = [id, 'purge.md', 'neutral body', 'ready', isCurrent, lineage ?? id, version];
      if (multi) {
        columns.push('user_id');
        values.push(owner === 'A' ? FIXTURE_USER_ID : USER_B);
      }
      await db.query(`INSERT INTO documents (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`, values);
      return id;
    }

    async function insertChunk(documentId: string, index: number): Promise<string> {
      const id = crypto.randomUUID();
      await db.query(
        `INSERT INTO document_chunks (id, document_id, content, metadata, chunk_index, chunking_profile_id)
         VALUES ($1, $2, 'neutral chunk text', '{}'::jsonb, $3, 'legacy')`,
        [id, documentId, index],
      );
      return id;
    }

    async function keyed(owner: 'A' | 'B', lineage?: string, version = 1, isCurrent = true): Promise<{ doc: string; chunks: string[] }> {
      const tenant = owner === 'A' ? tenantA : tenantB;
      const doc = await insertDocument(owner, lineage, version, isCurrent);
      const chunks = [await insertChunk(doc, 0), await insertChunk(doc, 1)];
      const rows = [
        { chunk_id: chunks[0], role: 'holds', ordinal: 0, doc_key: 'zv-alpha', unit_path: ['part=3'] },
        { chunk_id: chunks[0], role: 'cites', ordinal: 0, doc_key: 'zv-beta', unit_path: ['part=1', 'item=2a'] },
        { chunk_id: chunks[1], role: 'holds', ordinal: 0, doc_key: 'zv-alpha', unit_path: ['part=4'] },
      ];
      await db.exec('SET ROLE service_role');
      try {
        await db.query(WRITE, [tenant, doc, 'test.purge', JSON.stringify(rows)]);
      } finally {
        await db.exec('RESET ROLE');
      }
      return { doc, chunks };
    }

    const count = async (table: string, where: string, params: unknown[]): Promise<number> =>
      Number((await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table} WHERE ${where}`, params)).rows[0]?.n);

    async function purge(tenant: string, lineage: string): Promise<void> {
      const actor = multi && tenant === tenantB ? USER_B : FIXTURE_USER_ID;
      await db.query('INSERT INTO public.admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [actor]);
      try {
        await db.query('SELECT counts FROM public.rag_purge_lineage($1, $2, $3::jsonb, $4::jsonb)', [
          tenant,
          lineage,
          JSON.stringify({ kind: 'admin', id: actor }),
          JSON.stringify({ code: 'added_in_error', note: 'synthetic test purge' }),
        ]);
      } finally {
        await db.query('DELETE FROM public.admin_users WHERE id = $1', [actor]);
      }
    }

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
      if (multi) await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [USER_B, 'fixture-user-b@example.invalid']);
      else await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [FIXTURE_USER_ID, 'fixture-user@example.invalid']);
    });

    after(async () => {
      await db?.close();
    });

    test('the inventory lists the four Phase 9 stores, one row per relation', async () => {
      const rows = await inventory(db);
      const byRelation = new Map(rows.map((r) => [r.relation, r]));
      assert.equal(byRelation.size, rows.length, 'one row per relation');
      assert.equal(byRelation.get('rag_reference_keys')?.handling, 'cascade');
      for (const relation of ['rag_reference_keys', 'rag_reference_key_state']) {
        const row = byRelation.get(relation);
        assert.equal(row?.handling, 'cascade', relation);
        assert.ok((row?.store_id ?? '').length > 0, `${relation} has a store id`);
        assert.match(row?.reason ?? '', /ON DELETE CASCADE/);
      }
      for (const relation of ['rag_reference_rule_sets', 'rag_reference_aliases']) {
        const row = byRelation.get(relation);
        assert.equal(row?.handling, 'exempt', relation);
        assert.match(row?.reason ?? '', /tenant/);
        assert.match(row?.reason ?? '', /rag_reference_tenant_data_delete/);
      }
    });

    test('every 1021 inventory row is kept unchanged', async () => {
      const { db: older } = await createEmptyFixtureDatabase({ deploymentMode: mode, migrations: false });
      try {
        await applyMigrationFiles(older, migrationFiles(mode).filter((file) => stem(file) <= '1021_injection_verdicts'));
        const before = await inventory(older);
        const now = (await inventory(db)).filter((r) => !NEW_RELATIONS.includes(r.relation) && !LATER_RELATIONS.includes(r.relation));
        assert.deepEqual(now, before);
      } finally {
        await older.close();
      }
    });

    test('a lineage purge removes the key and state rows of every version; other documents keep theirs', async () => {
      const lineage = crypto.randomUUID();
      const v1 = await keyed('A', lineage, 1, false);
      const v2 = await keyed('A', lineage, 2, true);
      await db.query('UPDATE documents SET superseded_by = $1 WHERE id = $2', [v2.doc, v1.doc]);
      const kept = await keyed('A');
      const keptBefore = await count('rag_reference_keys', 'document_id = $1', [kept.doc]);
      const other = multi ? await keyed('B') : await keyed('A');

      await purge(tenantA, lineage);
      for (const doc of [v1.doc, v2.doc]) {
        assert.equal(await count('rag_reference_keys', 'document_id = $1', [doc]), 0, 'no key row of the purged lineage');
        assert.equal(await count('rag_reference_key_state', 'document_id = $1', [doc]), 0, 'no state row of the purged lineage');
      }
      assert.equal(await count('rag_reference_keys', 'document_id = $1', [kept.doc]), keptBefore);
      assert.equal(await count('rag_reference_key_state', 'document_id = $1', [kept.doc]), 1);
      assert.equal(await count('rag_reference_keys', 'document_id = $1', [other.doc]), 3, multi ? 'tenant B keeps its keys' : 'another lineage keeps its keys');
      assert.equal(await count('rag_reference_key_state', 'document_id = $1', [other.doc]), 1);
    });

    test('deleting one chunk removes exactly its key rows; deleting a document removes its state row', async () => {
      const { doc, chunks } = await keyed('A');
      await db.query('DELETE FROM document_chunks WHERE id = $1', [chunks[0]]);
      const left: Row[] = (await db.query<Row>('SELECT chunk_id, role FROM rag_reference_keys WHERE document_id = $1', [doc])).rows;
      assert.deepEqual(left, [{ chunk_id: chunks[1], role: 'holds' }]);
      await db.query('DELETE FROM document_chunks WHERE document_id = $1', [doc]);
      await db.query('DELETE FROM documents WHERE id = $1', [doc]);
      assert.equal(await count('rag_reference_key_state', 'document_id = $1', [doc]), 0);
      assert.equal(await count('rag_reference_keys', 'document_id = $1', [doc]), 0);
    });
  });
}
