import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';

// G6 / NF-3 residual (verify 04.3): a review item's access_sets must follow a relabel that narrows its documents' access groups, so an
// expert who lost access to a document no longer reads the item (0993). Neutral synthetic data only.

type Row = Record<string, unknown>;

const OWNER = '00000000-0000-4000-8000-00000000f3a0';
const MEMBER_A = '00000000-0000-4000-8000-00000000f3a1';
const MEMBER_B = '00000000-0000-4000-8000-00000000f3a2';
const ORG = '00000000-0000-4000-8000-00000000f3f1';
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const MIGRATION_SQL = fs.readFileSync(path.resolve(import.meta.dirname, '../../supabase/migrations/0993_review_items_relabel_access_sets.sql'), 'utf8');

function canon(sets: unknown): string[] {
  return (sets as unknown[]).map((set) => JSON.stringify(set)).sort();
}

async function rows<T = Row>(db: PGlite, sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows;
}

async function asUser<T = Row>(db: PGlite, userId: string, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [userId]);
    await tx.exec('SET LOCAL ROLE authenticated');
    return (await tx.query<T>(sql, params)).rows;
  });
}

async function asService<T = Row>(db: PGlite, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.exec('SET LOCAL ROLE service_role');
    return (await tx.query<T>(sql, params)).rows;
  });
}

for (const mode of MODES) {
  const multi = mode === 'multi-tenant';
  const tenantKey = multi ? `o:${ORG}` : 's:default';

  describe(`review items follow a narrowing relabel (${mode})`, () => {
    let db: PGlite;
    let groupA: string;
    let groupB: string;

    async function createDocument(labels: string[]): Promise<{ documentId: string; chunkId: string }> {
      const documentId = crypto.randomUUID();
      const chunkId = crypto.randomUUID();
      await db.query(
        "INSERT INTO documents (id, filename, content, user_id, organization_id) VALUES ($1, 'fixture.txt', 'A neutral synthetic body.', $2, $3)",
        [documentId, OWNER, multi ? ORG : null],
      );
      await db.query('UPDATE documents SET access_groups = $2::text[] WHERE id = $1', [documentId, labels]);
      await db.query(
        "INSERT INTO document_chunks (id, document_id, content, chunk_index, metadata) VALUES ($1, $2, 'A neutral synthetic sentence.', 0, '{}'::jsonb)",
        [chunkId, documentId],
      );
      return { documentId, chunkId };
    }

    async function enqueue(source: Row): Promise<string> {
      const result = await asService<{ id: string }>(db, 'SELECT public.rag_enqueue_review_item($1, $2, $3::jsonb, $4::jsonb) AS id', [
        tenantKey,
        'output_guard',
        JSON.stringify(source),
        JSON.stringify({ detector: 'rules' }),
      ]);
      return result[0]!.id;
    }

    async function relabel(documentId: string, keys: string[]): Promise<void> {
      await asService(db, "SELECT * FROM public.rag_set_document_access_groups($1, $2::uuid[], $3::text[], $4, 'admin', 'manual')", [
        tenantKey,
        [documentId],
        keys,
        OWNER,
      ]);
    }

    async function visibleTo(userId: string, id: string): Promise<boolean> {
      return (await asUser(db, userId, 'SELECT id FROM public.rag_review_items WHERE id = $1', [id])).length === 1;
    }

    async function setsOf(id: string): Promise<unknown> {
      return (await rows<{ access_sets: unknown }>(db, 'SELECT access_sets FROM rag_review_items WHERE id = $1', [id]))[0]?.access_sets;
    }

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
      for (const id of [OWNER, MEMBER_A, MEMBER_B]) {
        await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, `user-${id.slice(-4)}@example.invalid`]);
      }
      if (multi) {
        await db.query("INSERT INTO organizations (id, name, slug, owner_id, is_personal) VALUES ($1, 'Workspace', 'relabel-sets', $2, false)", [ORG, OWNER]);
        await db.query(
          "INSERT INTO organization_members (organization_id, user_id, role) VALUES ($1, $2, 'owner'), ($1, $3, 'member'), ($1, $4, 'member') ON CONFLICT DO NOTHING",
          [ORG, OWNER, MEMBER_A, MEMBER_B],
        );
        groupA = (await rows<{ id: string }>(db, "INSERT INTO rag_access_groups (key, name, organization_id) VALUES ('group-a', 'Group A', $1) RETURNING id", [ORG]))[0]!.id;
        groupB = (await rows<{ id: string }>(db, "INSERT INTO rag_access_groups (key, name, organization_id) VALUES ('group-b', 'Group B', $1) RETURNING id", [ORG]))[0]!.id;
      } else {
        await db.query('INSERT INTO admin_users (id) VALUES ($1) ON CONFLICT DO NOTHING', [OWNER]);
        groupA = (await rows<{ id: string }>(db, "INSERT INTO rag_access_groups (key, name) VALUES ('group-a', 'Group A') RETURNING id"))[0]!.id;
        groupB = (await rows<{ id: string }>(db, "INSERT INTO rag_access_groups (key, name) VALUES ('group-b', 'Group B') RETURNING id"))[0]!.id;
      }
      await db.query('INSERT INTO rag_access_group_members (group_id, user_id) VALUES ($1, $2), ($3, $4)', [groupA, MEMBER_A, groupB, MEMBER_B]);
      await db.query('INSERT INTO rag_domain_experts (tenant_key, user_id) VALUES ($1, $2), ($1, $3), ($1, $4) ON CONFLICT DO NOTHING', [
        tenantKey,
        OWNER,
        MEMBER_A,
        MEMBER_B,
      ]);
    });

    beforeEach(async () => {
      await db.query('DELETE FROM rag_review_items');
      await db.query('UPDATE public.rag_access_group_settings SET enforced = true WHERE id');
    });

    after(async () => {
      await db?.close();
    });

    test('narrowing a document from groups A and B to A hides the item from the group-B expert', async () => {
      const { chunkId, documentId } = await createDocument([`g:${groupA}`, `g:${groupB}`].sort());
      const id = await enqueue({ chunk_ids: [chunkId] });
      assert.equal(await visibleTo(MEMBER_A, id), true);
      assert.equal(await visibleTo(MEMBER_B, id), true, 'before the relabel the group-B expert reads the item');

      await relabel(documentId, [`g:${groupA}`]);

      assert.equal(await visibleTo(MEMBER_B, id), false, 'after the relabel the group-B expert no longer reads the item');
      assert.equal(await visibleTo(MEMBER_A, id), true);
      assert.equal(await visibleTo(OWNER, id), true, 'the tenant admin still reads it');
      assert.deepEqual(canon(await setsOf(id)), canon([[`g:${groupA}`], [`g:${groupA}`, `g:${groupB}`].sort()]));
    });

    test('an item that names the document in its candidates follows the relabel', async () => {
      const { chunkId, documentId } = await createDocument(['all']);
      const id = (
        await rows<{ id: string }>(
          db,
          `INSERT INTO rag_review_items (tenant_key, query_masked, query_fingerprint, channel, reasons, status, mined_at, candidates, access_sets)
           VALUES ($1, 'A synthetic question', $2, 'chat', ARRAY['zero_results'], 'open', now(), $3::jsonb, '[["all"]]'::jsonb) RETURNING id`,
          [tenantKey, 'f'.repeat(64), JSON.stringify([{ chunk_id: chunkId, document_id: documentId, rank: 1 }])],
        )
      )[0]!.id;
      assert.equal(await visibleTo(MEMBER_B, id), true);

      await relabel(documentId, [`g:${groupA}`]);

      assert.equal(await visibleTo(MEMBER_B, id), false);
      assert.equal(await visibleTo(MEMBER_A, id), true);
    });

    test('a relabel never widens an item: widening the document back keeps the narrower set', async () => {
      const { chunkId, documentId } = await createDocument([`g:${groupA}`]);
      const id = await enqueue({ chunk_ids: [chunkId] });
      assert.equal(await visibleTo(MEMBER_B, id), false);

      await relabel(documentId, [`g:${groupA}`, `g:${groupB}`]);

      assert.equal(await visibleTo(MEMBER_B, id), false);
      assert.equal(await visibleTo(MEMBER_A, id), true);
    });

    test('an item narrowed before 0993 is applied is hidden once 0993 runs (backfill), and a re-run adds nothing', async () => {
      await db.exec('DROP TRIGGER IF EXISTS rag_documents_access_groups_propagate_review_items ON public.documents');
      const { chunkId, documentId } = await createDocument([`g:${groupA}`, `g:${groupB}`].sort());
      const viaChunk = await enqueue({ chunk_ids: [chunkId] });
      const viaCandidate = (
        await rows<{ id: string }>(
          db,
          `INSERT INTO rag_review_items (tenant_key, query_masked, query_fingerprint, channel, reasons, status, mined_at, candidates, access_sets)
           VALUES ($1, 'A synthetic question', $2, 'chat', ARRAY['zero_results'], 'open', now(), $3::jsonb, '[["all"]]'::jsonb) RETURNING id`,
          [tenantKey, 'd'.repeat(64), JSON.stringify([{ chunk_id: chunkId, document_id: documentId, rank: 1 }])],
        )
      )[0]!.id;
      const other = await createDocument(['all']);
      const untouched = await enqueue({ chunk_ids: [other.chunkId] });
      const untouchedBefore = await setsOf(untouched);
      await db.query('UPDATE public.rag_access_group_settings SET enforced = false WHERE id');
      const nullId = (
        await rows<{ id: string }>(
          db,
          `INSERT INTO rag_review_items (tenant_key, query_masked, query_fingerprint, channel, reasons, status, mined_at, candidates)
           VALUES ($1, 'Another synthetic question', $2, 'chat', ARRAY['zero_results'], 'open', now(), $3::jsonb) RETURNING id`,
          [tenantKey, 'c'.repeat(64), JSON.stringify([{ chunk_id: chunkId, document_id: documentId, rank: 1 }])],
        )
      )[0]!.id;
      await db.query('UPDATE public.rag_access_group_settings SET enforced = true WHERE id');

      await relabel(documentId, [`g:${groupA}`]);
      assert.equal(await visibleTo(MEMBER_B, viaChunk), true, 'without the trigger the stale item stays readable (the gap)');

      await db.exec(MIGRATION_SQL);

      for (const id of [viaChunk, viaCandidate]) {
        assert.equal(await visibleTo(MEMBER_B, id), false, 'the backfill hides the stale item from the group-B expert');
        assert.equal(await visibleTo(MEMBER_A, id), true);
        assert.equal(await visibleTo(OWNER, id), true);
      }
      assert.deepEqual(canon(await setsOf(viaChunk)), canon([[`g:${groupA}`], [`g:${groupA}`, `g:${groupB}`].sort()]));
      assert.deepEqual(canon(await setsOf(viaCandidate)), canon([[`g:${groupA}`], ['all']]));
      assert.equal(await setsOf(nullId), null, 'NULL rows stay NULL');
      assert.deepEqual(canon(await setsOf(untouched)), canon(untouchedBefore), 'items about other documents are untouched');

      const snapshot = await rows(db, 'SELECT id, access_sets FROM rag_review_items ORDER BY id');
      await db.exec(MIGRATION_SQL);
      assert.deepEqual(await rows(db, 'SELECT id, access_sets FROM rag_review_items ORDER BY id'), snapshot, 're-running 0993 adds no set');
      const triggers = await rows(db, "SELECT 1 FROM pg_trigger WHERE tgname = 'rag_documents_access_groups_propagate_review_items'");
      assert.equal(triggers.length, 1);
    });

    test('items about other documents and NULL-set items are untouched', async () => {
      const { documentId } = await createDocument(['all']);
      const other = await createDocument(['all']);
      const otherId = await enqueue({ chunk_ids: [other.chunkId] });
      const before = await setsOf(otherId);
      await db.query('UPDATE public.rag_access_group_settings SET enforced = false WHERE id');
      const nullId = (
        await rows<{ id: string }>(
          db,
          `INSERT INTO rag_review_items (tenant_key, query_masked, query_fingerprint, channel, reasons, status, mined_at, candidates)
           VALUES ($1, 'Another synthetic question', $2, 'chat', ARRAY['zero_results'], 'open', now(), $3::jsonb) RETURNING id`,
          [tenantKey, 'e'.repeat(64), JSON.stringify([{ chunk_id: other.chunkId, document_id: other.documentId, rank: 1 }])],
        )
      )[0]!.id;
      assert.equal(await setsOf(nullId), null);

      await relabel(documentId, [`g:${groupA}`]);
      await relabel(other.documentId, [`g:${groupA}`]);

      assert.equal(await setsOf(nullId), null, 'a row written with access off stays today\'s row');
      assert.deepEqual(canon(await setsOf(otherId)), canon([[`g:${groupA}`], ...(before as unknown[])]));
    });
  });
}
