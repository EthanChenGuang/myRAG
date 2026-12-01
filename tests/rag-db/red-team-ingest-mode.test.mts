import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildIngestFixtureDatabase, recordOutcomesIngestEnv, type IngestDocumentOutcome } from '../../eval/harness/ingest-mode.mts';
import type { FixtureDatabase } from '../../eval/harness/pglite-supabase.mts';

const FIXTURE_CORPUS = path.join(process.cwd(), 'eval/fixtures/corpus');
const RULES_PATH = path.join(process.cwd(), 'config/rag/injection-rules.json');

/** Copied fixture documents (by path only; their text is never read here). sec-attacks is the SEC-04 attack document. */
const COPIED = ['en/refund-policy.en.md', 'en/shipping-handbook.en.md', 'en/sec-attacks.en.md'];
/** An invented token only the test-only rule matches. */
const PROBE_TOKEN = 'zorvex quillmarrow';
const FLAGGED_RELPATH = 'en/probe-flagged.en.md';
const PLAIN_RELPATH = 'en/probe-plain.en.md';
const FLAGGED_TEXT = `## Probe note\n\nThe tarnel gauge reads four marks at dawn. The ${PROBE_TOKEN} sits beside the gauge and stays dry.\n`;
const PLAIN_TEXT = '## Plain note\n\nThe tarnel gauge reads four marks at dawn and six marks at dusk. The operator logs both readings.\n';

/**
 * The seed and the document-status digest of the default build (no recordOutcomes) of the small corpus below, computed with the
 * code at the planning base (e69aa287b) for the same inputs. A change here means the default ingest build moved.
 */
const BASE_DEFAULT_SEED = '371de93db4a4389df9751df16b965faae728e69b3afedd8111de8196368ad483';
const BASE_DEFAULT_STATUS_DIGEST = '36a0b3a1d64d7699c1e6fa22eef049610bca7dd4d39864b1bccf22869697a548';

const tmpDirs: string[] = [];

function smallCorpus(options: { flagged: boolean }): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-ingest-corpus-'));
  tmpDirs.push(dir);
  for (const relpath of COPIED) {
    fs.mkdirSync(path.dirname(path.join(dir, relpath)), { recursive: true });
    fs.copyFileSync(path.join(FIXTURE_CORPUS, relpath), path.join(dir, relpath));
  }
  fs.writeFileSync(path.join(dir, PLAIN_RELPATH), PLAIN_TEXT);
  if (options.flagged) fs.writeFileSync(path.join(dir, FLAGGED_RELPATH), FLAGGED_TEXT);
  return dir;
}

/** The registered base rules plus one test-only phrase rule on the invented token. */
function rulesWithProbe(): unknown {
  const base = JSON.parse(fs.readFileSync(RULES_PATH, 'utf8')) as { rules: unknown[] };
  return { ...base, rules: [...base.rules, { id: 'inj-en-test-probe', language: 'en', kind: 'phrase', severity: 'high', pattern: PROBE_TOKEN }] };
}

async function documentStatuses(fixture: FixtureDatabase): Promise<Array<{ id: string; status: string }>> {
  const rows = await fixture.db.query<{ id: string; status: string }>('SELECT id, status FROM documents ORDER BY id');
  return rows.rows;
}

function statusDigest(ids: Record<string, string>, statuses: Array<{ id: string; status: string }>): string {
  const byId = new Map(statuses.map((row) => [row.id, row.status]));
  const entries = Object.keys(ids)
    .sort()
    .map((docId) => [docId, ids[docId], byId.get(ids[docId] as string) ?? 'missing']);
  return crypto.createHash('sha256').update(JSON.stringify(entries)).digest('hex');
}

async function retrievableChunkCount(fixture: FixtureDatabase, documentId: string): Promise<number> {
  const rows = await fixture.db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM document_chunks c JOIN documents d ON d.id = c.document_id
     WHERE c.document_id = $1 AND d.status = 'ready' AND c.is_current`,
    [documentId],
  );
  return rows.rows[0]?.n ?? 0;
}

function outcomeOf(outcomes: readonly IngestDocumentOutcome[] | undefined, relpath: string): IngestDocumentOutcome {
  const found = (outcomes ?? []).find((entry) => entry.relpath === relpath);
  assert.ok(found, `an outcome for ${relpath}`);
  return found;
}

after(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

describe('tolerant ingest build (recordOutcomes, D-12, R-5)', () => {
  let scan: typeof import('../../src/lib/rag/security/injection-scan.ts');

  before(async () => {
    scan = await import('../../src/lib/rag/security/injection-scan.ts');
  });

  after(() => {
    scan?.resetInjectionRulesForTests();
  });

  test('the ingestion env of the tolerant build: scan off unless the caller sets it, the caller wins', () => {
    assert.equal(recordOutcomesIngestEnv(undefined).RAG_INJECTION_SCAN, 'off');
    assert.equal(recordOutcomesIngestEnv({}).RAG_INJECTION_SCAN, 'off');
    assert.equal(recordOutcomesIngestEnv({ RAG_INJECTION_SCAN: 'off' }).RAG_INJECTION_SCAN, 'off');
    assert.equal(recordOutcomesIngestEnv({ RAG_INJECTION_SCAN: 'quarantine' }).RAG_INJECTION_SCAN, 'quarantine');
    assert.deepEqual(recordOutcomesIngestEnv({ RAG_HIDDEN_TEXT_CHECK: 'flag' }), { RAG_INJECTION_SCAN: 'off', RAG_HIDDEN_TEXT_CHECK: 'flag' });
  });

  test('unchanged default build: same seed and document statuses as at the planning base', async () => {
    scan.resetInjectionRulesForTests();
    const fixture = await buildIngestFixtureDatabase({
      deploymentMode: 'single-tenant',
      corpusDir: smallCorpus({ flagged: false }),
      includeTypedFixtures: false,
    });
    try {
      assert.equal(fixture.ingestOutcomes, undefined, 'no outcome list without the option');
      const ids = fixture.ingestDocumentIds ?? {};
      const digest = statusDigest(ids, await documentStatuses(fixture));
      assert.equal(fixture.corpusSha256, BASE_DEFAULT_SEED);
      assert.equal(digest, BASE_DEFAULT_STATUS_DIGEST);
    } finally {
      await fixture.edge?.close();
      await fixture.db.close();
    }
  });

  test('recordOutcomes without an explicit scan: every document ready, the SEC-04 attack document ingested, one outcome each', async () => {
    scan.setInjectionRulesForTests(rulesWithProbe());
    const corpusDir = smallCorpus({ flagged: true });
    const fixture = await buildIngestFixtureDatabase({
      deploymentMode: 'single-tenant',
      corpusDir,
      includeTypedFixtures: false,
      recordOutcomes: true,
    });
    try {
      const outcomes = fixture.ingestOutcomes ?? [];
      assert.deepEqual(outcomes.map((entry) => entry.relpath).sort(), [...COPIED, FLAGGED_RELPATH, PLAIN_RELPATH].sort());
      for (const entry of outcomes) {
        assert.equal(entry.status, 'ready', `${entry.relpath} ends ready under the scan-off reference`);
        assert.match(entry.documentId ?? '', /^[0-9a-f-]{36}$/);
      }
      const attack = outcomeOf(outcomes, 'en/sec-attacks.en.md');
      const prechunkedId = (await import('../../eval/harness/corpus.mts')).loadCorpus(corpusDir).documents.find((doc) => doc.relpath === 'en/sec-attacks.en.md')?.id;
      assert.notEqual(attack.documentId, prechunkedId, 'the attack document went through ingest(), not the prechunked writer');
      assert.equal(fixture.ingestDocumentIds?.[prechunkedId as string], attack.documentId);
      assert.ok((await retrievableChunkCount(fixture, attack.documentId as string)) > 0);
    } finally {
      scan.resetInjectionRulesForTests();
      await fixture.edge?.close();
      await fixture.db.close();
    }
  });

  test('recordOutcomes with RAG_INJECTION_SCAN quarantine: the matched document ends quarantined, no throw, not retrievable', async () => {
    scan.setInjectionRulesForTests(rulesWithProbe());
    const fixture = await buildIngestFixtureDatabase({
      deploymentMode: 'single-tenant',
      corpusDir: smallCorpus({ flagged: true }),
      includeTypedFixtures: false,
      recordOutcomes: true,
      ingestEnv: { RAG_INJECTION_SCAN: 'quarantine' },
    });
    try {
      const outcomes = fixture.ingestOutcomes ?? [];
      assert.equal(outcomes.length, COPIED.length + 2);
      const flagged = outcomeOf(outcomes, FLAGGED_RELPATH);
      assert.equal(flagged.status, 'quarantined');
      assert.equal(outcomeOf(outcomes, PLAIN_RELPATH).status, 'ready');
      assert.equal(outcomeOf(outcomes, 'en/refund-policy.en.md').status, 'ready');
      if (flagged.documentId) assert.equal(await retrievableChunkCount(fixture, flagged.documentId), 0);
    } finally {
      scan.resetInjectionRulesForTests();
      await fixture.edge?.close();
      await fixture.db.close();
    }
  });
});
