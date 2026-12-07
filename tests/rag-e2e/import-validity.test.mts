/**
 * CAP-04 (Phase 9, plan 09-18): validity supplied by an import, end to end on PGlite. With RAG_IMPORT_VALIDITY effective, an inline run,
 * a queued run and a progressive run store the imported dates with origin import (confidence NULL) and the label on the published
 * version, every chunk of that version carries the dates, and no extraction proposal is stored even though the text holds a phrase the
 * rule extraction matches. The admin client is a process singleton bound to one edge, so the parent spawns one child per deployment
 * mode. Labels and dates are neutral invented values; the start phrase is built from the en pack, never typed.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type Row = Record<string, unknown>;

const SELF = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(SELF), '../..');
const MODE = process.env.IMPORT_VALIDITY_E2E_MODE as 'single-tenant' | 'multi-tenant' | undefined;
const VALIDITY = { effectiveFrom: '2024-01-01', effectiveTo: '2024-12-31', versionLabel: 'release b' };

if (MODE === undefined) {
  describe('import validity end to end, one child process per deployment mode', () => {
    for (const mode of ['single-tenant', 'multi-tenant'] as const) {
      test(`${mode}: inline, queued and progressive runs keep the imported validity`, async () => {
        // NODE_TEST_CONTEXT would make the child skip its own run as a nested call.
        const { NODE_TEST_CONTEXT: _context, ...inherited } = process.env;
        const child = spawn(process.execPath, ['--import', 'tsx', '--test', SELF], {
          cwd: ROOT,
          env: { ...inherited, IMPORT_VALIDITY_E2E_MODE: mode },
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        let output = '';
        child.stdout.on('data', (chunk) => (output += String(chunk)));
        child.stderr.on('data', (chunk) => (output += String(chunk)));
        const code = await new Promise<number | null>((resolve) => child.on('close', resolve));
        assert.equal(code, 0, output.slice(-6000));
        assert.match(output, /# pass [1-9]/);
        assert.match(output, /# fail 0/);
      });
    }
  });
} else {
  runMode(MODE);
}

/** A sentence the en rule extraction matches: the first start pattern of the pack, made literal, followed by a full date. */
function enStartPhrase(): string {
  const packs = JSON.parse(readFileSync(path.join(ROOT, 'config/rag/language-packs.json'), 'utf8')) as Record<string, unknown>;
  const list = (packs.packs ?? packs) as Record<string, Row> | Row[];
  const en = Array.isArray(list) ? list.find((pack) => pack.code === 'en') : list.en;
  const pattern = String((en?.effective_date_patterns as string[] | undefined)?.[0] ?? '');
  assert.ok(pattern !== '', 'the en pack has a start pattern');
  return pattern
    .replace(/\\b/g, '')
    .replace(/\\s[+*]/g, ' ')
    .replace(/\(\?:([^|)]+)[^)]*\)/g, '$1')
    .trim();
}

function runMode(mode: 'single-tenant' | 'multi-tenant'): void {
  type QueuedHarness = import('../../eval/harness/queued-ingest.mts').QueuedHarness;
  const PARSE_ROOT = path.join(ROOT, 'eval', 'fixtures', 'parse');
  const MIXED_PDF = new Uint8Array(readFileSync(path.join(PARSE_ROOT, 'pdf', 'mixed-routing.pdf')));
  const MIXED_SHA = '1ae7eaff14736765335fab82e5e214501c088cf403ad52b1500183128e819605';
  let harness: QueuedHarness;
  let recordedDir: string;
  let enqueue: typeof import('@/lib/rag/ingest/enqueue').enqueueIngest;
  let queueConfig: typeof import('@/lib/rag/ingest/queue-config');
  let mintScope: typeof import('@/lib/rag/tenant/scope').mintScope;

  before(async () => {
    const queued = await import('../../eval/harness/queued-ingest.mts');
    harness = await queued.startQueuedHarness({ deploymentMode: mode, env: { RAG_PARSE_ROUTING: 'tiered', RAG_PARSE_PROGRESSIVE: 'true' } });
    (await import('@/lib/rag/ingest/object-store')).resetObjectStoreForTests();
    const { INGEST_MODE_ENV } = await import('../../eval/harness/ingest-fakes.mts');
    const deps = await import('@/lib/rag/ingest/deps');
    deps.setIngestDepsForTests({ ingestEnv: () => ({ ...INGEST_MODE_ENV, RAG_INGEST_PIPELINE: 'unified', RAG_IMPORT_VALIDITY: 'true' }) });
    (await import('@/lib/rag/ingest/config')).resetIngestConfigForTests();
    enqueue = (await import('@/lib/rag/ingest/enqueue')).enqueueIngest;
    queueConfig = await import('@/lib/rag/ingest/queue-config');
    mintScope = (await import('@/lib/rag/tenant/scope')).mintScope;
    // The recorded fast output of the scanned page 9 points its body at texts it does not have; keep only resolvable references.
    recordedDir = mkdtempSync(path.join(os.tmpdir(), 'import-validity-recorded-'));
    cpSync(path.join(PARSE_ROOT, 'recorded', MIXED_SHA), path.join(recordedDir, MIXED_SHA), { recursive: true });
    const fastNine = path.join(recordedDir, MIXED_SHA, 'fast', 'page-9.json');
    const doc = JSON.parse(readFileSync(fastNine, 'utf8')) as Row;
    for (const key of ['body', 'furniture']) {
      const node = doc[key] as Row | undefined;
      if (!node || !Array.isArray(node.children)) continue;
      node.children = (node.children as Row[]).filter((child) => {
        const match = /^#\/(\w+)\/(\d+)$/.exec(String(child.$ref));
        if (!match) return true;
        const items = doc[match[1] as string];
        return Array.isArray(items) && Number(match[2]) < items.length;
      });
    }
    writeFileSync(fastNine, JSON.stringify(doc));
  });

  after(async () => {
    await harness?.close();
    if (recordedDir) rmSync(recordedDir, { recursive: true, force: true });
  });

  async function tenant(): Promise<QueuedHarness['scopeA']> {
    if (mode === 'single-tenant') return harness.scopeA;
    const userId = randomUUID();
    await harness.db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [userId, `validity-${userId.slice(0, 8)}@example.invalid`]);
    return mintScope('personal', userId, null);
  }

  /** Single-tenant runs share one tenant: the mixed fixture of an earlier case is removed so the next upload is not a file-hash skip. */
  async function forgetMixed(): Promise<void> {
    if (mode !== 'single-tenant') return;
    await harness.db.query('DELETE FROM document_chunks WHERE document_id IN (SELECT id FROM documents WHERE filename = $1)', ['mixed-routing.pdf']);
    await harness.db.query('DELETE FROM documents WHERE filename = $1', ['mixed-routing.pdf']);
  }

  async function assertImported(documentId: string): Promise<void> {
    const [document] = await harness.rows(
      `SELECT effective_from::text AS effective_from, effective_to::text AS effective_to, effective_dates_origin, effective_dates_confidence,
              version_label, metadata -> 'effective_date_proposal' AS proposal, status, is_current
         FROM documents WHERE id = $1`,
      [documentId],
    );
    assert.ok(document, 'the version exists');
    assert.equal(document.status, 'ready');
    assert.equal(document.is_current, true);
    assert.equal(document.effective_from, VALIDITY.effectiveFrom);
    assert.equal(document.effective_to, VALIDITY.effectiveTo);
    assert.equal(document.effective_dates_origin, 'import');
    assert.equal(document.effective_dates_confidence, null);
    assert.equal(document.version_label, VALIDITY.versionLabel);
    assert.equal(document.proposal, null, 'no extraction proposal is stored');
    const chunks = await harness.rows(
      'SELECT effective_from::text AS effective_from, effective_to::text AS effective_to FROM document_chunks WHERE document_id = $1',
      [documentId],
    );
    assert.ok(chunks.length >= 1, 'the version has chunks');
    for (const chunk of chunks) assert.deepEqual([chunk.effective_from, chunk.effective_to], [VALIDITY.effectiveFrom, VALIDITY.effectiveTo]);
  }

  async function uploadMixed(scope: QueuedHarness['scopeA'], progressive: boolean): Promise<{ jobId: string; documentId: string }> {
    const config = queueConfig.queueConfigFromProcessEnv();
    const queued = await enqueue(
      {
        scope,
        source: 'config_upload',
        sourceKey: 'root/mixed-routing.pdf',
        file: MIXED_PDF,
        filename: 'mixed-routing.pdf',
        mimeType: 'application/pdf',
        docType: 'general',
        importValidity: VALIDITY,
        signal: new AbortController().signal,
      },
      { queueConfig: () => ({ ...config, parseProgressive: progressive }) },
    );
    assert.equal(queued.status, 'queued', JSON.stringify(queued));
    return { jobId: String(queued.jobId), documentId: String(queued.documentId) };
  }

  async function runWorkerReady(jobId: string): Promise<void> {
    const worker = await harness.runWorker(jobId, { RAG_INGEST_CONVERTER: 'recorded', RAG_INGEST_RECORDED_DIR: recordedDir });
    assert.equal(worker.exitCode, 0, `worker stdout: ${worker.stdout.slice(-1000)} stderr: ${worker.stderr.slice(-3000)}`);
    const summary = JSON.parse(worker.stdout.trim().split('\n').at(-1) ?? '{}') as Row;
    assert.equal(summary.status, 'ready', worker.stdout.slice(-1000));
  }

  describe(`import validity end to end (${mode})`, () => {
    test('inline: the dates with origin import and the label are on the document and every chunk; no proposal', async () => {
      const { ingest } = await import('@/lib/rag/ingest');
      const text = `# Neutral schedule\n\nThis neutral schedule is ${enStartPhrase()} 2030-03-01 for the placeholder process.\n\nA second neutral paragraph closes it.\n`;
      const result = await ingest({
        scope: await tenant(),
        source: 'config_upload',
        sourceKey: 'root/neutral-schedule.md',
        text,
        filename: 'neutral-schedule.md',
        mimeType: 'text/markdown',
        docType: 'general',
        importValidity: VALIDITY,
        signal: new AbortController().signal,
      });
      assert.equal(result.status, 'ready', JSON.stringify(result));
      await assertImported(String(result.documentId));
    });

    test('queued: the published version carries the imported validity', async () => {
      await forgetMixed();
      const queued = await uploadMixed(await tenant(), false);
      await runWorkerReady(queued.jobId);
      const [job] = await harness.rows('SELECT document_id FROM ingestion_jobs WHERE id = $1', [queued.jobId]);
      await assertImported(String(job?.document_id));
    });

    test('backfill begin: the snapshot field puts the values on the version the first claim begins', async () => {
      const { scopeKey } = await import('@/lib/rag/tenant/scope');
      const scope = await tenant();
      const tenantKey = scopeKey(scope).toLowerCase();
      const [batch] = await harness.rows("SELECT id FROM rag_create_ingestion_batch($1, 'folder', 'fixture', NULL, 1, 'worker', NULL)", [tenantKey]);
      const batchId = String(batch?.id);
      const bytes = new Uint8Array(Buffer.from('# Neutral backfill\n\nA neutral backfill paragraph about a placeholder shelf.\n', 'utf8'));
      const sha = (await import('node:crypto')).createHash('sha256').update(bytes).digest('hex');
      const key = `${tenantKey}/backfill/${batchId}/${sha}/original.txt`;
      await (await import('@/lib/rag/ingest/object-store')).getObjectStore().put(key, bytes, { contentType: 'text/plain' });
      const settings = {
        cloud_allowed: false,
        doc_type: 'general',
        embed_mode: 'sync',
        escalation: true,
        max_tier: null,
        min_tier: null,
        ocr_languages: ['en'],
        premium_max_pages_per_doc: 0,
        premium_page_budget: 0,
        profile_id: 'general',
        profile_version: 1,
        progressive: false,
        routing: 'fixed',
        routing_config_version: '1',
        vlm_detect: false,
        vlm_model: null,
        import_validity: { effective_from: VALIDITY.effectiveFrom, effective_to: VALIDITY.effectiveTo, version_label: VALIDITY.versionLabel },
      };
      const jobs = [
        {
          kind: 'ingest',
          source: 'config_upload',
          source_key: 'fixture/neutral-backfill.txt',
          file_sha256: sha,
          filename: 'neutral-backfill.txt',
          mime_type: 'text/plain',
          original_ref: { bucket: 'rag-originals', path: key },
          settings,
        },
      ];
      await harness.rows('SELECT rag_enqueue_backfill_jobs($1, $2::jsonb)', [batchId, JSON.stringify(jobs)]);
      const [job] = await harness.rows('SELECT id FROM ingestion_jobs WHERE batch_id = $1', [batchId]);
      const jobId = String(job?.id);
      await harness.claim(jobId, 'validity-worker');
      const reply = await harness.callback(jobId, 'advance', { worker_id: 'validity-worker', attempt_no: 1, phase: 'begin', deadline_ms: 40_000 });
      assert.equal(reply.status, 200, JSON.stringify(reply.body));
      const [claimed] = await harness.rows('SELECT document_id FROM ingestion_jobs WHERE id = $1', [jobId]);
      const [document] = await harness.rows(
        'SELECT effective_from::text AS effective_from, effective_to::text AS effective_to, effective_dates_origin, version_label FROM documents WHERE id = $1',
        [claimed?.document_id],
      );
      assert.deepEqual(document, {
        effective_from: VALIDITY.effectiveFrom,
        effective_to: VALIDITY.effectiveTo,
        effective_dates_origin: 'import',
        version_label: VALIDITY.versionLabel,
      });
    });

    test('progressive: the routed final version carries the dates and origin import as the first did', async () => {
      await forgetMixed();
      const queued = await uploadMixed(await tenant(), true);
      await runWorkerReady(queued.jobId);
      const versions = await harness.rows(
        'SELECT id, version, effective_dates_origin FROM documents WHERE lineage_id = (SELECT lineage_id FROM documents WHERE id = $1) ORDER BY version',
        [queued.documentId],
      );
      assert.equal(versions.length, 2, 'a provisional version and the routed version');
      assert.equal(versions[0]?.effective_dates_origin, 'import');
      await assertImported(String(versions[1]?.id));
    });
  });
}
