import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { CAP_USER_ID, capTenantKey, loadCapPrechunkedTenant } from '../../eval/harness/cap-fixtures.mts';
import { loadCorpus } from '../../eval/harness/corpus.mts';
import { createFixtureDatabase } from '../../eval/harness/pglite-supabase.mts';

/**
 * Plan 09-05 (D-43, T-09-39, T-09-42): the fifth isolated fixture tenant, the cap tenant. In both deployment modes its database holds
 * exactly the cap corpus under its own tenant key, the main fixture holds none of it, and building the cap tenant leaves the main
 * fixture's rows unchanged. Rows only: no search, no retrieval, no route.
 */
const ROOT = process.cwd();
const CORPUS_DIR = path.join(ROOT, 'eval/fixtures/corpus');
const CAP_DIR = path.join(ROOT, 'eval/fixtures/cap-corpus');
const MODES = ['single-tenant', 'multi-tenant'] as const;

const capFilenames = () => loadCorpus(CAP_DIR).documents.map((doc) => doc.filename).sort();
const mainFilenames = () => [...new Set(loadCorpus(CORPUS_DIR).documents.map((doc) => doc.filename))].sort();

async function counts(db: PGlite): Promise<{ documents: number; chunks: number }> {
  const docs = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM documents');
  const chunks = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM document_chunks');
  return { documents: docs.rows[0]?.n ?? -1, chunks: chunks.rows[0]?.n ?? -1 };
}

async function filenames(db: PGlite): Promise<string[]> {
  const rows = await db.query<{ filename: string }>('SELECT DISTINCT filename FROM documents ORDER BY filename');
  return rows.rows.map((row) => row.filename);
}

for (const deploymentMode of MODES) {
  describe(`cap fixture tenant (${deploymentMode})`, () => {
    const open: PGlite[] = [];
    after(async () => {
      for (const db of open) await db.close().catch(() => undefined);
    });

    test('the cap database holds exactly the cap corpus under the cap tenant key, and the main fixture holds none of it', async () => {
      const before = await createFixtureDatabase({ deploymentMode, corpusDir: CORPUS_DIR });
      open.push(before.db);
      const beforeCounts = await counts(before.db);

      const cap = await loadCapPrechunkedTenant(deploymentMode);
      open.push(cap.db);
      const expectedKey = deploymentMode === 'multi-tenant' ? `u:${CAP_USER_ID}` : 's:default';
      assert.equal(capTenantKey(deploymentMode), expectedKey);
      assert.equal(cap.tenantKey, expectedKey);
      // multi-tenant only: the requests name the cap user; single-tenant counterpart: no user, and the key is s:default in its own database.
      assert.equal(cap.userId, deploymentMode === 'multi-tenant' ? CAP_USER_ID : null);
      assert.notEqual(cap.db, before.db, 'the cap tenant lives in a database of its own');

      const capRows = await cap.db.query<{ filename: string; tenant_key: string; status: string }>(
        'SELECT filename, tenant_key, status FROM documents ORDER BY filename',
      );
      assert.deepEqual(capRows.rows.map((row) => row.filename), capFilenames());
      assert.deepEqual([...cap.filenames].sort(), capFilenames());
      for (const row of capRows.rows) {
        assert.equal(row.tenant_key, expectedKey, row.filename);
        assert.equal(row.status, 'ready', row.filename);
      }
      const capChunkKeys = await cap.db.query<{ tenant_key: string }>('SELECT DISTINCT tenant_key FROM document_chunks');
      assert.deepEqual(capChunkKeys.rows.map((row) => row.tenant_key), [expectedKey]);

      const mainNames = mainFilenames();
      assert.deepEqual((await filenames(cap.db)).filter((name) => mainNames.includes(name)), [], 'the cap database holds no main document');

      const after = await createFixtureDatabase({ deploymentMode, corpusDir: CORPUS_DIR });
      open.push(after.db);
      const capNames = capFilenames();
      for (const db of [before.db, after.db]) {
        assert.deepEqual((await filenames(db)).filter((name) => capNames.includes(name)), [], 'the main fixture holds no cap document');
      }
      assert.deepEqual(await counts(after.db), beforeCounts, 'the main fixture is unchanged by the cap tenant');
      assert.equal(after.corpusSha256, before.corpusSha256, 'a build without the cap tenant keeps its corpus hash');
    });
  });
}
