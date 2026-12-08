/**
 * CAP-04 (D-48, plan 09-23): the carry-forward of import validity to a new version of unchanged bytes. An admin type change starts a new
 * version of the same lineage from the stored original; while RAG_IMPORT_VALIDITY is effective and the replaced version's dates came from
 * an import with the same file hash, the new version gets the same dates and label with origin import before any chunk, and the extraction
 * is skipped. Every other case copies nothing, as today. Multi-tenant fixture (the admin client is a process singleton bound to one edge).
 * Dates and labels are neutral invented values.
 */
import { after, afterEach, before, beforeEach, describe, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { createTwoTenantDatabase } from '../../eval/harness/two-tenant.mts';
import { A, harness, signal, type Row } from '../helpers/doc-type-change-harness.mts';

const VALIDITY = { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: 'release c' };
const ON = { RAG_INGEST_PIPELINE: 'unified', RAG_IMPORT_VALIDITY: 'true' };
const OFF = { RAG_INGEST_PIPELINE: 'unified' };

describe('import validity carried to a new version of unchanged bytes (multi-tenant)', () => {
  const h = harness('multi-tenant');
  let logs: string[] = [];

  before(async () => {
    await h.setup(createTwoTenantDatabase);
  });
  after(() => h.teardown());
  beforeEach(() => {
    h.each();
    logs = [];
    mock.method(console, 'log', (...args: unknown[]) => void logs.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' ')));
  });
  afterEach(() => h.afterEachTest());

  const env = (values: Record<string, string>) => {
    h.m.deps.setIngestDepsForTests({ ingestEnv: () => values });
    h.m.config.resetIngestConfigForTests();
  };

  const validityOf = async (id: string): Promise<Row> =>
    (
      await h.rows(
        `SELECT effective_from::text AS effective_from, effective_to::text AS effective_to, effective_dates_origin, version_label
           FROM documents WHERE id = $1`,
        [id],
      )
    )[0] as Row;

  const chunkDates = async (id: string): Promise<string[]> =>
    (await h.rows('SELECT effective_from::text AS f, effective_to::text AS t FROM document_chunks WHERE document_id = $1', [id])).map((row) => `${row.f}|${row.t}`);

  async function changeType(id: string): Promise<string> {
    const changed = await h.m.change.changeDocumentType({ scope: await h.scopeOf(A), documentId: id, docType: 'contract_legal', signal: signal() });
    assert.ok(changed.ok, JSON.stringify(changed));
    assert.equal(changed.result.status, 'ready', JSON.stringify(changed.result));
    assert.ok(changed.result.documentId && changed.result.documentId !== id);
    return changed.result.documentId;
  }

  async function importedUpload(): Promise<string> {
    env(ON);
    const uploaded = await h.uploadPdf(A, { extra: { importValidity: VALIDITY } });
    assert.equal((await validityOf(uploaded.id)).effective_dates_origin, 'import');
    return uploaded.id;
  }

  test('switch on: the new version holds the dates and the label with origin import, its chunks hold the dates, the extraction is skipped', async () => {
    const first = await importedUpload();
    logs = [];
    const second = await changeType(first);
    assert.deepEqual(await validityOf(second), {
      effective_from: VALIDITY.effectiveFrom,
      effective_to: VALIDITY.effectiveTo,
      effective_dates_origin: 'import',
      version_label: VALIDITY.versionLabel,
    });
    const chunks = await chunkDates(second);
    assert.ok(chunks.length >= 1, 'the new version has chunks');
    for (const chunk of chunks) assert.equal(chunk, `${VALIDITY.effectiveFrom}|${VALIDITY.effectiveTo}`);
    const carried = logs.find((line) => line.startsWith('[Ingest] import validity carried'));
    assert.ok(carried, logs.join('\n'));
    assert.ok(carried.includes(second) && carried.includes(first));
    assert.ok(!carried.includes(VALIDITY.versionLabel) && !carried.includes(VALIDITY.effectiveFrom), 'ids only');
    assert.ok(logs.some((line) => line.startsWith('[Ingest] effective dates from import; extraction skipped') && line.includes(second)), 'no extraction for the carried version');
  });

  test('a later extraction write on the carried version meets kept_import and the dates stay equal (the queued-callback limit)', async () => {
    const first = await importedUpload();
    const second = await changeType(first);
    const [tenant] = await h.rows('SELECT tenant_key FROM documents WHERE id = $1', [second]);
    const [answer] = await h.rows(
      "SELECT outcome FROM rag_set_document_effective_dates(p_document_id => $1, p_tenant_key => $2, p_from => '2030-01-01'::date, p_to => NULL, p_origin => 'extracted', p_confidence => 0.95, p_actor => NULL)",
      [second, tenant?.tenant_key],
    );
    assert.equal(answer?.outcome, 'kept_import');
    assert.equal((await validityOf(second)).effective_from, VALIDITY.effectiveFrom);
  });

  test('switch off: the same type change copies nothing, as today', async () => {
    const first = await importedUpload();
    env(OFF);
    logs = [];
    const second = await changeType(first);
    const stored = await validityOf(second);
    assert.notEqual(stored.effective_dates_origin, 'import');
    assert.equal(stored.version_label, null);
    assert.ok(!logs.some((line) => line.startsWith('[Ingest] import validity carried')));
  });

  for (const origin of ['extracted', 'admin'] as const) {
    test(`replaced version with origin ${origin}: nothing is copied`, async () => {
      env(ON);
      const uploaded = await h.uploadPdf(A);
      await h.rows("UPDATE documents SET effective_from = '2023-03-01', effective_dates_origin = $2, version_label = 'release d' WHERE id = $1", [uploaded.id, origin]);
      logs = [];
      const second = await changeType(uploaded.id);
      const stored = await validityOf(second);
      assert.notEqual(stored.effective_dates_origin, 'import');
      assert.notEqual(stored.effective_from, '2023-03-01');
      assert.equal(stored.version_label, null);
      assert.ok(!logs.some((line) => line.startsWith('[Ingest] import validity carried')));
    });
  }

  for (const [name, hash] of [
    ['no file hash (a legacy row)', null],
    ['a different file hash', 'f'.repeat(64)],
  ] as const) {
    test(`replaced version with ${name}: nothing is copied`, async () => {
      const first = await importedUpload();
      await h.rows('UPDATE documents SET file_sha256 = $2 WHERE id = $1', [first, hash]);
      logs = [];
      const second = await changeType(first);
      const stored = await validityOf(second);
      assert.notEqual(stored.effective_dates_origin, 'import');
      assert.equal(stored.version_label, null);
      assert.ok(!logs.some((line) => line.startsWith('[Ingest] import validity carried')));
    });
  }
});
