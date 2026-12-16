// D-47 (debug d47-recheck-version-scope): rag_source_recheck keeps a superseded version that the request's version scope admits (1054),
// while deleted, quarantined, pending and failed versions are still dropped and a NULL or current scope returns what 1023 returned.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { createFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { TWO_TENANT_IDS, createTwoTenantDatabase } from '../../eval/harness/two-tenant.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const REAL_CORPUS = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const MODES: DeploymentMode[] = ['single-tenant', 'multi-tenant'];
const SCOPED_SQL =
  'SELECT chunk_id::text AS id FROM rag_source_recheck(p_tenant_key => $1, p_chunk_ids => $2::uuid[], p_version_scope => $3::jsonb) ORDER BY 1';
const PLAIN_SQL = 'SELECT chunk_id::text AS id FROM rag_source_recheck($1, $2::uuid[]) ORDER BY 1';

interface Tenant {
  key: string;
  userId: string | null;
}

async function insertDoc(
  db: PGlite,
  mode: DeploymentMode,
  tenant: Tenant,
  opts: { status?: string; isCurrent?: boolean; contentHash: string; createdAt: string; supersededBy?: string; provisional?: boolean },
): Promise<string> {
  const id = crypto.randomUUID();
  const cols = ['id', 'filename', 'content', 'is_current', 'status', 'doc_type', 'content_hash', 'created_at', 'superseded_by', 'provisional'];
  const values: unknown[] = [
    id,
    `d47-${id}.md`,
    'synthetic version fixture',
    opts.isCurrent ?? true,
    opts.status ?? 'ready',
    'general',
    opts.contentHash,
    opts.createdAt,
    opts.supersededBy ?? null,
    opts.provisional ?? false,
  ];
  if (mode === 'multi-tenant') {
    cols.push('user_id');
    values.push(tenant.userId);
  }
  await db.query(`INSERT INTO documents (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')})`, values);
  return id;
}

async function insertChunk(db: PGlite, docId: string, tenant: Tenant, spec: { isCurrent: boolean; status?: string; provisional?: boolean }): Promise<string> {
  const id = crypto.randomUUID();
  const body = `synthetic version sentence ${id}`;
  await db.query(
    `INSERT INTO document_chunks (id, document_id, content, metadata, chunk_index, embedding, lexical_text, tenant_key, doc_type, is_current, status,
                                  chunking_profile_id, chunk_kind, provisional)
     VALUES ($1, $2, $3, '{}'::jsonb, 0, $4::vector, $3, $5, 'general', $6, $7, 'legacy', 'text', $8)`,
    [id, docId, body, `[${embedText(body).join(',')}]`, tenant.key, spec.isCurrent, spec.status ?? 'ready', spec.provisional ?? false],
  );
  return id;
}

for (const mode of MODES) {
  describe(`rag_source_recheck version scope (${mode})`, () => {
    let db: PGlite;
    let a: Tenant;
    const ids: Record<string, string> = {};

    const scoped = async (chunkIds: string[], scope: unknown): Promise<string[]> =>
      (await db.query<{ id: string }>(SCOPED_SQL, [a.key, chunkIds, scope === null ? null : JSON.stringify(scope)])).rows.map((row) => row.id);

    before(async () => {
      if (mode === 'multi-tenant') {
        db = (await createTwoTenantDatabase()).db;
        a = { key: `u:${TWO_TENANT_IDS.userA}`, userId: TWO_TENANT_IDS.userA };
      } else {
        db = (await createFixtureDatabase({ deploymentMode: mode, corpusDir: REAL_CORPUS })).db;
        a = { key: 's:default', userId: null };
      }
      // A lineage: v1 (2024-01-01) superseded by v2 (2025-01-01) with other content.
      const v2 = await insertDoc(db, mode, a, { contentHash: 'h-v2', createdAt: '2025-01-01T00:00:00Z' });
      const v1 = await insertDoc(db, mode, a, { isCurrent: false, contentHash: 'h-v1', createdAt: '2024-01-01T00:00:00Z', supersededBy: v2 });
      ids.current = await insertChunk(db, v2, a, { isCurrent: true });
      ids.superseded = await insertChunk(db, v1, a, { isCurrent: false });
      ids.supersededProvisionalChunk = await insertChunk(db, v1, a, { isCurrent: false, provisional: true });
      ids.supersededQuarantinedChunk = await insertChunk(db, v1, a, { isCurrent: false, status: 'quarantined' });

      // A re-publish of the same content is not a readable history version.
      const same2 = await insertDoc(db, mode, a, { contentHash: 'h-same', createdAt: '2025-01-01T00:00:00Z' });
      const same1 = await insertDoc(db, mode, a, { isCurrent: false, contentHash: 'h-same', createdAt: '2024-01-01T00:00:00Z', supersededBy: same2 });
      ids.samePublish = await insertChunk(db, same1, a, { isCurrent: false });

      // Not-current versions that are not readable history: deleted, quarantined, pending, failed and provisional documents.
      for (const status of ['deleted', 'quarantined', 'pending_review', 'failed']) {
        const succ = await insertDoc(db, mode, a, { contentHash: `h-${status}-2`, createdAt: '2025-01-01T00:00:00Z' });
        const old = await insertDoc(db, mode, a, { isCurrent: false, status, contentHash: `h-${status}-1`, createdAt: '2024-01-01T00:00:00Z', supersededBy: succ });
        ids[`doc_${status}`] = await insertChunk(db, old, a, { isCurrent: false });
      }
      const provSucc = await insertDoc(db, mode, a, { contentHash: 'h-prov-2', createdAt: '2025-01-01T00:00:00Z' });
      const prov = await insertDoc(db, mode, a, {
        isCurrent: false,
        contentHash: 'h-prov-1',
        createdAt: '2024-01-01T00:00:00Z',
        supersededBy: provSucc,
        provisional: true,
      });
      ids.docProvisional = await insertChunk(db, prov, a, { isCurrent: false });
      // A soft-deleted current document (no successor) stays dropped under every scope.
      const softDeleted = await insertDoc(db, mode, a, { isCurrent: false, status: 'deleted', contentHash: 'h-soft', createdAt: '2024-06-01T00:00:00Z' });
      ids.softDeleted = await insertChunk(db, softDeleted, a, { isCurrent: false });
    });

    after(async () => {
      await db?.close();
    });

    test('no scope, NULL and mode current drop the superseded version, as 1023 did', async () => {
      const all = Object.values(ids);
      assert.deepEqual((await db.query<{ id: string }>(PLAIN_SQL, [a.key, all])).rows.map((row) => row.id), [ids.current]);
      assert.deepEqual(await scoped(all, null), [ids.current]);
      assert.deepEqual(await scoped(all, { mode: 'current' }), [ids.current]);
    });

    test('mode all keeps the readable superseded version (D-47)', async () => {
      assert.deepEqual(await scoped([ids.current!, ids.superseded!], { mode: 'all' }), [ids.current, ids.superseded].sort());
    });

    test('a range overlapping the superseded period keeps it; a range after it drops it', async () => {
      assert.deepEqual(await scoped([ids.superseded!], { mode: 'range', from: '2024-03-01', to: '2024-06-30' }), [ids.superseded]);
      assert.deepEqual(await scoped([ids.superseded!], { mode: 'range', to: '2024-02-01' }), [ids.superseded]);
      assert.deepEqual(await scoped([ids.superseded!], { mode: 'range', from: '2025-06-01' }), []);
      assert.deepEqual(await scoped([ids.current!], { mode: 'range', from: '2025-06-01' }), [ids.current]);
    });

    test('deleted, quarantined, pending, failed and provisional versions, same-content re-publishes and bad chunks stay dropped', async () => {
      for (const name of [
        'doc_deleted',
        'doc_quarantined',
        'doc_pending_review',
        'doc_failed',
        'docProvisional',
        'samePublish',
        'softDeleted',
        'supersededProvisionalChunk',
        'supersededQuarantinedChunk',
      ]) {
        assert.deepEqual(await scoped([ids[name]!], { mode: 'all' }), [], name);
        assert.deepEqual(await scoped([ids[name]!], { mode: 'range', from: '2023-01-01', to: '2026-01-01' }), [], name);
      }
    });

    test('an invalid scope raises 22023', async () => {
      for (const scope of [{ mode: 'later' }, { mode: 'all', from: '2024-01-01' }, { mode: 'range', from: '2024-13-40' }, { mode: 'range', from: '2025-01-01', to: '2024-01-01' }, { mode: 'all', extra: 1 }, 'all']) {
        let code: string | undefined;
        try {
          await scoped([ids.current!], scope);
        } catch (error) {
          code = (error as { code?: string }).code;
        }
        assert.equal(code, '22023', JSON.stringify(scope));
      }
    });

    test('anon and authenticated get 42501 on the five-argument signature', async () => {
      for (const role of ['anon', 'authenticated']) {
        await db.exec(`SET ROLE ${role}`);
        let code: string | undefined;
        try {
          await scoped([ids.current!], { mode: 'all' });
        } catch (error) {
          code = (error as { code?: string }).code;
        } finally {
          await db.exec('RESET ROLE');
        }
        assert.equal(code, '42501', role);
      }
    });
  });
}
