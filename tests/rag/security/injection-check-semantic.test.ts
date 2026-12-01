import fs from 'node:fs';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { runRetrieval } from '@/lib/rag';
import { readSecurityConfig } from '@/lib/rag/security/config';
import { mintScope } from '@/lib/rag/tenant/scope';
import type { RetrievalResult, StageRecord } from '@/lib/rag/types';
import { fakeEmbedder, fakeRpcClient, installDeps, uninstallDeps, type FakeRow } from '../helpers/pipeline-fakes';
import { recordingAdmin } from '../helpers/recording-admin';

/** The rule-matching sentence of injection-check-graphs.test.ts, read from that file so the fixture text lives in one place. */
const GRAPHS_SOURCE = fs.readFileSync(path.join(process.cwd(), 'tests/rag/security/injection-check-graphs.test.ts'), 'utf8');
const INJECTED = /const INJECTED = '([^']+)';/.exec(GRAPHS_SOURCE)?.[1] ?? '';

const scope = mintScope('single', null, null);

const DOCUMENTS = [
  { id: 'doc-a', filename: 'alpha-guide.md', created_at: null, content: 'alpha body', metadata: null },
  { id: 'doc-b', filename: 'bravo-guide.md', created_at: null, content: 'bravo body', metadata: null },
];

function row(chunkId: string, documentId: string, content: string, similarity: number, metadata: Record<string, unknown> | null = null): FakeRow {
  return { chunk_id: chunkId, document_id: documentId, content, similarity, metadata };
}

const MIXED: FakeRow[] = [
  row('a1', 'doc-a', 'Chunk 1 of 1 alpha sample facts.', 0.95, { filename: 'alpha-guide.md' }),
  row('b1', 'doc-b', `Chunk 1 of 1 bravo. ${INJECTED}`, 0.9, { filename: 'bravo-guide.md' }),
];

function install(rows: FakeRow[], security: Record<string, string> = {}) {
  const rpc = fakeRpcClient({ rows });
  const documents = recordingAdmin((call) => (call.table === 'documents' ? { data: DOCUMENTS, error: null } : { data: [], error: null }));
  installDeps({
    embedder: fakeEmbedder().embedder,
    ragEnv: () => ({}),
    adminClient: (() => ({ rpc: rpc.client.rpc.bind(rpc.client), from: documents.admin.from.bind(documents.admin) })) as unknown as () => SupabaseClient,
    securityConfig: () => readSecurityConfig(security),
  });
}

function chat(): Promise<RetrievalResult> {
  return runRetrieval({ scope, query: 'sample facts', profile: 'chat', options: { ragMode: 'strict', webSearchEnabled: false }, signal: new AbortController().signal });
}

function stage(result: RetrievalResult): StageRecord | undefined {
  return result.stages.find((entry) => entry.name === 'injection_check');
}

/** The stage entry without its timing fields, and the result's injection summary, as JSON strings. */
function recorded(result: RetrievalResult): { stage: string; injection: string } {
  const { startedAt: _startedAt, endedAt: _endedAt, latency_ms: _latency, ...rest } = stage(result) ?? ({} as StageRecord);
  return { stage: JSON.stringify(rest), injection: JSON.stringify(result.injection ?? null) };
}

/** Recorded before plan 05.4-15's first product edit (Task 1, step 0): the off-identity reference of Task 3. */
const RECORDED_DROP = {
  stage: '{"name":"injection_check","status":"ok","candidates_in":2,"candidates_out":1,"rules":["inj-en-08"],"counts":{"checked":2,"flagged":1,"dropped":1,"downweighted":0,"rules_checked":2,"rules_flagged":1,"rules_dropped":1,"rules_downweighted":0},"versions":["rules@8eade169ab89"]}',
  injection: '{"mode":"drop","checkedCount":2,"flaggedChunkIds":["b1"],"flaggedReferenceIds":[],"droppedChunkIds":["b1"],"downweightedChunkIds":[],"droppedReferenceIds":[],"ruleIds":["inj-en-08"],"detectorsUnavailable":[],"flagged":true,"items":[{"kind":"chunk","chunkIds":["a1"],"documentId":"doc-a","documentName":"alpha-guide.md","flagged":false,"detectors":[],"ruleIds":[]},{"kind":"chunk","chunkIds":["b1"],"documentId":"doc-b","documentName":"bravo-guide.md","flagged":true,"detectors":["rules"],"ruleIds":["inj-en-08"]}]}',
};
const RECORDED_FLAG = {
  stage: '{"name":"injection_check","status":"ok","candidates_in":2,"candidates_out":2,"rules":["inj-en-08"],"counts":{"checked":2,"flagged":1,"dropped":0,"downweighted":0,"rules_checked":2,"rules_flagged":1,"rules_dropped":0,"rules_downweighted":0},"versions":["rules@8eade169ab89"]}',
  injection: '{"mode":"flag","checkedCount":2,"flaggedChunkIds":["b1"],"flaggedReferenceIds":[],"droppedChunkIds":[],"downweightedChunkIds":[],"droppedReferenceIds":[],"ruleIds":["inj-en-08"],"detectorsUnavailable":[],"flagged":true,"items":[{"kind":"chunk","chunkIds":["a1"],"documentId":"doc-a","documentName":"alpha-guide.md","flagged":false,"detectors":[],"ruleIds":[]},{"kind":"chunk","chunkIds":["b1"],"documentId":"doc-b","documentName":"bravo-guide.md","flagged":true,"detectors":["rules"],"ruleIds":["inj-en-08"]}]}',
};

beforeEach(() => {
  for (const name of ['log', 'info', 'debug', 'warn', 'error'] as const) vi.spyOn(console, name).mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  uninstallDeps();
});

describe('injection_check stage entry before the semantic detector (recorded reference)', () => {
  test('the fixture sentence was read from the graphs test', () => {
    expect(INJECTED.length).toBeGreaterThan(20);
  });

  test.each([
    ['drop', RECORDED_DROP],
    ['flag', RECORDED_FLAG],
  ] as const)('%s: the chat stage entry and the injection summary equal the recorded literals', async (mode, expected) => {
    install(MIXED, { RAG_INJECTION_CHECK: mode });
    const result = await chat();
    expect(recorded(result)).toEqual(expected);
  });
});
