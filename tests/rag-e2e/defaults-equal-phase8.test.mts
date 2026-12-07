import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from '../../eval/harness/fake-edge.mts';
import { embedText } from '../../eval/harness/fixture-embedder.mts';
import { FIXTURE_USER_ID, createEmptyFixtureDatabase, type DeploymentMode } from '../../eval/harness/pglite-supabase.mts';
import type { TenantScope } from '../../src/lib/rag/tenant/scope.ts';

/**
 * Plan 08-25 Task 3 (PYR-04; D-07, D-08): with RAG_RETRIEVAL_RUNTIME unset or ts (the default), a chat and an embed request issue no
 * request to the sidecar URL, write no python_runtime key into stage_status, stage_latency or the retrieval log row, and produce the
 * same results and stage records as the committed reference. The reference was recorded on the commit before plan 08-25 (before the
 * production hand-off existed), with the sidecar URL and both secrets set as here. Each deployment mode runs in its own child process.
 * Record again only on purpose: PHASE8_RECORD_REFERENCE=1 node --import tsx --test <this file>. Neutral synthetic text only.
 */
const SELF = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(SELF), '../..');
const REFERENCE_PATH = path.join(REPO_ROOT, 'tests/rag-e2e/defaults-equal-phase8.reference.json');
const MODE_ENV = 'DEFAULTS_EQUAL_PHASE8_MODE';
const CHILD_MODE = process.env[MODE_ENV] as DeploymentMode | undefined;
const RECORD = process.env.PHASE8_RECORD_REFERENCE === '1';

const SIDECAR_URL = 'http://127.0.0.1:9';
const ANSWERED = 'Where is the velmora lantern stored?';
const REFUSED = 'Which orbin kettle sits in the east hall?';
const CHUNKS = [
  'The velmora lantern is stored in the north vault.',
  'Synthetic quillon gauge notes: the zentrava panel and the archive shelf layout.',
  'Unrelated synthetic note about a marbel archive shelf layout.',
];

const ENV: Record<string, string> = {
  RAG_PIPELINE: 'v2',
  RAG_LEXICAL_SEARCH: 'false',
  RAG_RERANKER: 'none',
  RAG_EMBEDDING_PROFILES: 'off',
  RAG_QUERY_LAYER: 'false',
  RAG_HNSW_ITERATIVE_SCAN: 'off',
  RAG_EXACT_SCAN_CUTOFF: '0',
  RAG_SIDECAR_URL: SIDECAR_URL,
  RAG_SIDECAR_SECRET: 'placeholder-sidecar-secret',
  RAG_RETRIEVE_TOKEN_SECRET: 'placeholder-retrieve-token-secret-0123456789',
};

if (CHILD_MODE === undefined) {
  describe('Phase 8 defaults equal the pre-Phase-8 behaviour in both deployment modes', () => {
    for (const mode of ['multi-tenant', 'single-tenant'] as const) {
      test(mode, () => {
        // NODE_TEST_CONTEXT makes a nested node --test skip its files, so the child must not inherit it.
        const parentEnv = { ...process.env };
        delete parentEnv.NODE_TEST_CONTEXT;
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

  describe(`Phase 8 defaults (${mode})`, () => {
    let db: PGlite;
    let edge: FakeEdge;
    let scope: TenantScope;
    let rag: typeof import('../../src/lib/rag/index.ts');
    let configModule: typeof import('../../src/lib/rag/config.ts');
    let traceModule: typeof import('../../src/lib/rag/trace/collector.ts');
    let logModule: typeof import('../../src/lib/rag/feedback-loop/retrieval-log.ts');
    const sidecarRequests: string[] = [];
    const savedEnv = { ...process.env };
    const realFetch = globalThis.fetch;

    before(async () => {
      ({ db } = await createEmptyFixtureDatabase({ deploymentMode: mode }));
      edge = await startFakeEdge({ db });
      Object.assign(process.env, fixtureProcessEnv(edge.url), ENV, { NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE: mode, MYRAG_DEPLOYMENT_MODE: mode });
      delete process.env.RAG_RETRIEVAL_RUNTIME;
      // Installed before any app module binds fetch: every request to the sidecar URL is recorded, whoever sends it.
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.startsWith(SIDECAR_URL)) sidecarRequests.push(url);
        return realFetch(input, init);
      }) as typeof fetch;
      rag = await import('../../src/lib/rag/index.ts');
      configModule = await import('../../src/lib/rag/config.ts');
      traceModule = await import('../../src/lib/rag/trace/collector.ts');
      logModule = await import('../../src/lib/rag/feedback-loop/retrieval-log.ts');
      const scopeModule = await import('../../src/lib/rag/tenant/scope.ts');
      scope = multi ? scopeModule.mintScope('personal', FIXTURE_USER_ID, null) : scopeModule.mintScope('single', null, null);
      // Fixed ids: the context names documents, so a random id would make two runs differ.
      for (const [index, content] of CHUNKS.entries()) {
        const docId = `00000000-0000-4000-8000-0000000008d${index}`;
        const chunkId = `00000000-0000-4000-8000-0000000008c${index}`;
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
      }
    });

    after(async () => {
      globalThis.fetch = realFetch;
      await edge?.close();
      await db?.close();
      for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
      Object.assign(process.env, savedEnv);
    });

    async function runAll(switchValue: string | undefined) {
      if (switchValue === undefined) delete process.env.RAG_RETRIEVAL_RUNTIME;
      else process.env.RAG_RETRIEVAL_RUNTIME = switchValue;
      configModule.resetRagConfigForTests();
      const out: unknown[] = [];
      const keys: string[] = [];
      for (const profile of ['chat', 'embed'] as const) {
        for (const query of [ANSWERED, REFUSED]) {
          const trace = traceModule.createTraceCollector({ profile, tenantKey });
          const result = await rag.runRetrieval({
            scope,
            query,
            profile,
            options: { ragMode: 'strict', webSearchEnabled: false },
            signal: new AbortController().signal,
            trace,
          });
          const row = logModule.buildRetrievalLogRow({
            result,
            tenantKey,
            stageLatency: trace.toStageLatency(),
            latencyMs: 1,
            logContext: { channel: profile },
            mode: 'ids',
            query,
          });
          keys.push(...Object.keys(trace.toStageStatus()), ...Object.keys(trace.toStageLatency()), ...Object.keys(row.stage_latency ?? {}));
          keys.push(...Object.keys(row as Record<string, unknown>));
          out.push({
            profile,
            status: result.status,
            reason: result.reason,
            refusal: result.refusal ?? null,
            kept: result.candidates.map((candidate) => candidate.content),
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
      }
      return { out, keys };
    }

    test(`unset and ts: no sidecar request, no python_runtime key, the committed reference (${mode})`, async () => {
      const unset = await runAll(undefined);
      const ts = await runAll('ts');
      assert.deepEqual(sidecarRequests, [], 'no request leaves for the sidecar URL');
      for (const run of [unset, ts]) {
        assert.equal(run.keys.some((key) => key.includes('python_runtime')), false, 'no python_runtime key in stage_status, stage_latency or the log row');
        assert.equal(JSON.stringify(run.out).includes('python_runtime'), false, 'no python_runtime stage record');
      }
      assert.deepEqual(ts.out, unset.out, 'ts equals unset');

      const reference = fs.existsSync(REFERENCE_PATH) ? (JSON.parse(fs.readFileSync(REFERENCE_PATH, 'utf8')) as Record<string, unknown>) : {};
      if (RECORD) {
        reference[mode] = unset.out;
        fs.writeFileSync(REFERENCE_PATH, `${JSON.stringify(reference, null, 2)}\n`);
        return;
      }
      assert.ok(reference[mode], `the reference for ${mode} is missing; record it with PHASE8_RECORD_REFERENCE=1`);
      assert.deepEqual(unset.out, reference[mode], 'unset equals the committed pre-Phase-8 reference');
    });
  });
}
