import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import { LEGACY_PROFILE_ID, floorEvidence } from '../helpers/floor-evidence.mts';
import type { TenantScope } from '../../src/lib/rag/tenant/scope.ts';

/**
 * 04-51 (D-34 'off equals today byte for byte', T-04-112): with RAG_REFUSAL_FLOOR_CALIBRATED unset or false, a value recorded on the
 * legacy profile row changes nothing. Three runs of the same four requests (no record and the switch unset; a record and the switch
 * unset; a record and the switch false) are equal in status, reason, refusal record, kept chunks, context, retrieval config hash and
 * every stage record, and none of them reads the profile registry. Each deployment mode runs in its own child process, because the
 * Supabase admin client binds one fixture edge per process. Neutral synthetic text only.
 */
const SELF = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(SELF), '../..');
const MODE_ENV = 'DEFAULTS_EQUAL_CALIBRATED_FLOOR_MODE';
const CHILD_MODE = process.env[MODE_ENV] as DeploymentMode | undefined;

const RECORDED = 0.4;
const ABOVE = 'Where is the velmora lantern stored?';
const BETWEEN = 'How often is the synthetic quillon gauge serviced?';
const NOTHING = 'Which orbin kettle sits in the east hall?';
const REFERENCED = 'Summarize the referenced synthetic record.';
const CHUNKS = [
  'The velmora lantern is stored in the north vault.',
  'Synthetic quillon gauge notes: the zentrava panel and the archive shelf layout.',
  'Unrelated synthetic note about a marbel archive shelf layout.',
];
const LIST_RPC = '/rest/v1/rpc/rag_list_embedding_profiles';

const ENV: Record<string, string> = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'false',
  RAG_RERANKER: 'none',
  RAG_REFUSAL_THRESHOLD: 'false',
  RAG_REFUSAL_FLOOR: 'similarity',
  RAG_EMBEDDING_PROFILES: 'off',
  RAG_QUERY_LAYER: 'false',
  RAG_HNSW_ITERATIVE_SCAN: 'off',
  RAG_EXACT_SCAN_CUTOFF: '0',
};

if (CHILD_MODE === undefined) {
  describe('calibrated floor off-state proof in both deployment modes', () => {
    for (const mode of ['multi-tenant', 'single-tenant'] as const) {
      test(mode, () => {
        // NODE_TEST_CONTEXT makes a nested node --test skip its files, so the child must not inherit it.
        const { NODE_TEST_CONTEXT: _context, ...parentEnv } = process.env;
        const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=tap', SELF], {
          cwd: REPO_ROOT,
          encoding: 'utf8',
          env: { ...parentEnv, [MODE_ENV]: mode },
          timeout: 600_000,
        });
        const output = `${result.stdout}\n${result.stderr}`;
        const failures = output.split('\n').filter((line) => /not ok|AssertionError|expected|actual|Error/.test(line)).slice(0, 80).join('\n');
        assert.equal(result.status, 0, failures || output.slice(-2000));
        assert.ok(Number(/^# pass (\d+)$/m.exec(output)?.[1] ?? '0') > 0, `the child ran no tests:\n${output.slice(-2000)}`);
        assert.match(output, /^# fail 0$/m);
      });
    }
  });
}

for (const mode of CHILD_MODE ? [CHILD_MODE] : []) {
  const multi = mode === 'multi-tenant';
  const tenantKey = multi ? `u:${FIXTURE_USER_ID}` : 's:default';

  describe(`calibrated floor off-state proof (${mode})`, () => {
    let db: PGlite;
    let edge: FakeEdge;
    let scope: TenantScope;
    const documents: string[] = [];
    let rag: typeof import('../../src/lib/rag/index.ts');
    let configModule: typeof import('../../src/lib/rag/config.ts');
    let calibrated: typeof import('../../src/lib/rag/refusal/calibrated-floor.ts');
    const savedEnv = { ...process.env };

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
      edge = await startFakeEdge({ db });
      Object.assign(process.env, fixtureProcessEnv(edge.url), ENV, { NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: mode, MYRAG_DEPLOYMENT_MODE: mode });
      delete process.env.RAG_REFUSAL_FLOOR_CALIBRATED;
      rag = await import('../../src/lib/rag/index.ts');
      configModule = await import('../../src/lib/rag/config.ts');
      calibrated = await import('../../src/lib/rag/refusal/calibrated-floor.ts');
      const scopeModule = await import('../../src/lib/rag/tenant/scope.ts');
      scope = multi ? scopeModule.mintScope('personal', FIXTURE_USER_ID, null) : scopeModule.mintScope('single', null, null);
      for (const content of CHUNKS) {
        const docId = crypto.randomUUID();
        const chunkId = crypto.randomUUID();
        const userColumn = multi ? ', user_id' : '';
        const userValue = multi ? ', $5' : '';
        await db.query(
          `INSERT INTO documents (id, filename, content, metadata, lineage_id, source_key, status, is_current, doc_type, language${userColumn})
           VALUES ($1, $2, $3, '{}'::jsonb, $1, $4, 'ready', true, 'general', 'en'${userValue})`,
          multi ? [docId, `doc-${docId}.md`, content, `legacy:${docId}`, FIXTURE_USER_ID] : [docId, `doc-${docId}.md`, content, `legacy:${docId}`],
        );
        await db.query(
          `INSERT INTO document_chunks (id, document_id, content, embedding, lexical_text, tenant_key, is_current, status, source, doc_type, language)
           VALUES ($1, $2, $3, $4::vector, $3, $5, true, 'ready', 'manual', 'general', 'en')`,
          [chunkId, docId, content, `[${embedText(content).join(',')}]`, tenantKey],
        );
        documents.push(docId);
      }
    });

    after(async () => {
      calibrated?.resetCalibratedFloorForTests();
      await edge?.close();
      await db?.close();
      for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
      Object.assign(process.env, savedEnv);
    });

    async function runAll(switchValue: string | undefined) {
      if (switchValue === undefined) delete process.env.RAG_REFUSAL_FLOOR_CALIBRATED;
      else process.env.RAG_REFUSAL_FLOOR_CALIBRATED = switchValue;
      configModule.resetRagConfigForTests();
      calibrated.resetCalibratedFloorForTests();
      const out: unknown[] = [];
      const requests = [
        { query: ABOVE },
        { query: BETWEEN },
        { query: NOTHING },
        { query: REFERENCED, documentRefs: { mentions: [], documentParts: [{ id: documents[2]!, name: 'Synthetic record' }] } },
      ];
      for (const request of requests) {
        const result = await rag.runRetrieval({
          scope,
          ...request,
          profile: 'chat',
          options: { ragMode: 'strict', webSearchEnabled: false },
          signal: new AbortController().signal,
        });
        out.push({
          status: result.status,
          reason: result.reason,
          refusal: result.refusal ?? null,
          kept: result.candidates.map((row) => row.chunk_id),
          context: result.context,
          retrievalConfigHash: result.retrievalConfigHash ?? null,
          stages: result.stages.map((stage) => ({
            name: stage.name,
            status: stage.status,
            reason: stage.reason ?? null,
            counts: stage.counts ?? null,
            detail: stage.detail ?? null,
            attributes: stage.attributes ?? null,
          })),
        });
      }
      return out;
    }

    test(`recorded value changes nothing while the switch is off (${mode})`, async () => {
      await db.query(
        `UPDATE public.embedding_profiles
            SET score_calibration = score_calibration - 'context_threshold_calibrated' - 'context_threshold_translated_calibrated',
                floor_calibration = NULL, floor_calibration_previous = NULL`,
      );
      const listCallsBefore = edge.calls.filter((call) => call.path === LIST_RPC).length;
      const withoutRecord = await runAll(undefined);
      await db.query('SELECT * FROM public.rag_record_similarity_floor($1, $2::jsonb, $3)', [
        LEGACY_PROFILE_ID,
        JSON.stringify(floorEvidence({ value: RECORDED, deploymentMode: mode })),
        'cli:operator',
      ]);
      const stored = await db.query<{ value: number }>(
        `SELECT (score_calibration ->> 'context_threshold_calibrated')::float8 AS value FROM public.embedding_profiles WHERE id = $1`,
        [LEGACY_PROFILE_ID],
      );
      assert.equal(stored.rows[0]?.value, RECORDED, 'the value is recorded on the legacy row');
      const recordedUnset = await runAll(undefined);
      const recordedFalse = await runAll('false');
      assert.deepEqual(recordedUnset, withoutRecord, 'a record with the switch unset changes nothing');
      assert.deepEqual(recordedFalse, withoutRecord, 'a record with the switch false changes nothing');
      const statuses = (withoutRecord as Array<{ status: string; reason: string }>).map((entry) => `${entry.status}:${entry.reason}`);
      assert.equal(statuses[0]?.startsWith('ok'), true, `above 0.65 is answered: ${statuses[0]}`);
      assert.equal(statuses[1], 'empty:below_similarity_floor', 'between the recorded value and 0.65 is refused while off');
      assert.equal(statuses[2], 'empty:below_similarity_floor');
      assert.equal(edge.calls.filter((call) => call.path === LIST_RPC).length, listCallsBefore, 'no registry read while off');
    });
  });
}
