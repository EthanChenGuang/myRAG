import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { resetRagDepsForTests, setRagDepsForTests } from '@/lib/rag/deps';
import type { FusedHit } from '@/lib/rag/fusion/rrf';
import { REFERENCE_CITED_RPC, referencedMarkerLine, type CitedUnitRow } from '@/lib/rag/references/expand';
import { readSecurityConfig } from '@/lib/rag/security/config';
import type { ScopeAccessFilter } from '@/lib/rag/tenant/access-filter';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { ContextBlock, Profile } from '@/lib/rag/types';
import { effectiveRetrievalParams } from '@/lib/rag/v2/retrieval-params';
import { runContextStages, type ContextStagesInput, type ContextStagesOutput } from '@/lib/rag/v2/stages/context';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin } from '../helpers/pipeline-fakes';

const scope = mintScope('single', null, null);
const QUERY = 'what does the ferrow handbook say about the quillet steps';
const KEYS: ScopeAccessFilter = { mode: 'keys', keys: ['all', 'g:00000000-0000-4000-8000-000000000001'], setHash: 'set-hash' };

interface Spec {
  chunkId: string;
  documentId: string;
  filename: string;
  chunkIndex: number;
  content?: string;
  sectionPath?: string[];
  dupClusterId?: string;
}

const RETRIEVED: Spec[] = [
  { chunkId: 'f-2', documentId: 'doc-f', filename: 'Ferrow Handbook', chunkIndex: 2, sectionPath: ['Block 2'], content: 'The ferrow steps follow the quillet rule.' },
  { chunkId: 'm-1', documentId: 'doc-m', filename: 'Marble Notes', chunkIndex: 1, content: 'Marble notes list the tarn sizes.' },
  { chunkId: 'p-4', documentId: 'doc-p', filename: 'Pellet Sheet', chunkIndex: 4, content: 'Pellet sheet counts the vorn items.' },
  { chunkId: 'r-7', documentId: 'doc-r', filename: 'Rindle Memo', chunkIndex: 7, content: 'Rindle memo names the brask owner.' },
];

function fusedList(specs: Spec[]): FusedHit[] {
  return specs.map((spec, index) => {
    const rank = index + 1;
    return {
      hit: hit(spec.chunkId, {
        rank,
        documentId: spec.documentId,
        chunkIndex: spec.chunkIndex,
        content: spec.content ?? `body of ${spec.chunkId}`,
        similarity: 0.9 - rank * 0.01,
        metadata: spec.sectionPath ? { section_path: spec.sectionPath } : {},
        sectionPath: spec.sectionPath ?? [],
        ...(spec.dupClusterId ? { dupClusterId: spec.dupClusterId } : {}),
        document: { filename: spec.filename, createdAt: null, metadata: {}, contentPreview: '' },
      }),
      score: 1 / (60 + rank),
      ranks: { 'dense:0': rank },
    };
  });
}

function citedRow(chunkId: string, over: Partial<CitedUnitRow> = {}): CitedUnitRow {
  return {
    citing_chunk_id: 'f-2',
    cite_ordinal: 0,
    match_kind: 'exact',
    match_depth: 2,
    doc_key: 'quillet-guide',
    unit_path: ['part=3', 'step=1'],
    chunk_id: chunkId,
    document_id: 'doc-q',
    content: `The quillet unit ${chunkId} sets the order of the steps.`,
    metadata: { section_path: ['Part 3', 'Step 1'] },
    chunk_index: 0,
    doc_type: 'note',
    language: 'en',
    parent_id: null,
    section_path: ['Part 3', 'Step 1'],
    chunk_kind: 'text',
    document_filename: 'Quillet Guide',
    document_created_at: '2026-01-01T00:00:00.000Z',
    document_metadata: {},
    document_content_preview: 'preview',
    dup_cluster_id: null,
    is_current: true,
    document_version: 1,
    ...over,
  };
}

interface RpcCall {
  fn: string;
  args: Record<string, unknown>;
}

function recordingRpc(rows: () => CitedUnitRow[]): { client: RpcClient; calls: RpcCall[] } {
  const calls: RpcCall[] = [];
  const client: RpcClient = {
    rpc(fn: string, args?: Record<string, unknown>): RpcRequest {
      const request: RpcRequest = {
        abortSignal() {
          return request;
        },
        then(onFulfilled, onRejected) {
          calls.push({ fn, args: args ?? {} });
          const data = fn === REFERENCE_CITED_RPC ? rows() : [];
          return Promise.resolve({ data, error: null } as RpcResponse).then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  } as RpcClient;
  return { client, calls };
}

const EXPANSION_ON = { RAG_REFERENCE_KEYS: 'true', RAG_REFERENCE_EXPANSION: 'on' };

function config(over: Record<string, string> = {}): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig({ RAG_PIPELINE: 'v2', ...over });
}

interface RunOptions {
  env?: Record<string, string>;
  sec?: Record<string, string>;
  specs?: Spec[];
  rows?: () => CitedUnitRow[];
  profile?: Profile;
  extra?: Partial<ContextStagesInput>;
  input?: Partial<ContextStagesInput['input']>;
}

async function run(options: RunOptions = {}): Promise<{ out: ContextStagesOutput; calls: RpcCall[]; collector: ReturnType<typeof createTraceCollector> }> {
  const profile = options.profile ?? 'chat';
  const rpc = recordingRpc(options.rows ?? (() => [citedRow('q-1')]));
  const sec = readSecurityConfig(options.sec ?? {});
  setRagDepsForTests({ adminClient: adminWithRpc(rpc.client, fakeAssemblyAdmin()), securityConfig: () => sec });
  const cfg = config(options.env ?? {});
  const collector = createTraceCollector({ profile, tenantKey: 's:default' });
  const params = { ...effectiveRetrievalParams(profile, cfg, null), final_top_k: 20 };
  const out = await runContextStages({
    access: KEYS,
    input: { scope, query: QUERY, profile, signal: new AbortController().signal, ...(options.input ?? {}) },
    config: cfg,
    profile,
    params,
    fusedHits: fusedList(options.specs ?? RETRIEVED),
    referenced: null,
    signal: new AbortController().signal,
    collector,
    ...(options.extra ?? {}),
  });
  return { out, calls: rpc.calls, collector };
}

function citedCalls(calls: RpcCall[]): RpcCall[] {
  return calls.filter((call) => call.fn === REFERENCE_CITED_RPC);
}

function retrievedBlocks(blocks: readonly ContextBlock[]): ContextBlock[] {
  return blocks.filter((block) => !('referencedBy' in block));
}

function appendedBlocks(blocks: readonly ContextBlock[]): ContextBlock[] {
  return blocks.filter((block) => 'referencedBy' in block);
}

function stage(collector: ReturnType<typeof createTraceCollector>, name: string) {
  return collector.stages().find((row) => row.name === name);
}

describe('reference_expand (CAP-09)', () => {
  beforeEach(() => {
    resetRagConfigForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetRagDepsForTests();
    resetRagConfigForTests();
  });

  it('appends the unit a top result cites after the retrieved blocks, marked as referenced context', async () => {
    const { out } = await run({ env: EXPANSION_ON });
    const blocks = out.assembly!.blocks;
    const last = blocks[blocks.length - 1]!;
    expect(last.chunkIds).toEqual(['q-1']);
    expect(last.text.startsWith('[Referenced context, cited by Ferrow Handbook / Block 2]\n')).toBe(true);
    expect(last.text).toContain('The quillet unit q-1 sets the order of the steps.');
    expect(last.referencedBy).toEqual({ chunkId: 'f-2', documentId: 'doc-f' });
    expect(appendedBlocks(blocks)).toHaveLength(1);
    const context = out.assembly!.context;
    expect(context.indexOf('[Referenced context, cited by Ferrow Handbook / Block 2]')).toBeGreaterThan(context.indexOf('Rindle memo names the brask owner.'));
  });

  it('leaves candidates, kept, used documents, relevant chunks and every retrieved block as with the switch off', async () => {
    const on = (await run({ env: EXPANSION_ON })).out;
    const off = (await run({ env: { RAG_REFERENCE_KEYS: 'true' } })).out;
    expect(on.candidates).toEqual(off.candidates);
    expect(on.assembly!.kept).toEqual(off.assembly!.kept);
    expect(on.assembly!.usedDocuments).toEqual(off.assembly!.usedDocuments);
    expect(on.assembly!.relevantChunks).toEqual(off.assembly!.relevantChunks);
    expect(retrievedBlocks(on.assembly!.blocks)).toEqual(off.assembly!.blocks);
    expect(on.assembly!.usedDocuments.map((doc) => doc.id)).not.toContain('doc-q');
  });

  it('sends the tenant key, the top three candidate ids, the access arguments and the effective version scope', async () => {
    const { calls } = await run({ env: EXPANSION_ON, extra: { versionScope: 'all' } });
    const cited = citedCalls(calls);
    expect(cited).toHaveLength(1);
    expect(cited[0]!.args).toMatchObject({
      p_tenant_key: 's:default',
      p_chunk_ids: ['f-2', 'm-1', 'p-4'],
      p_access_keys: ['all', 'g:00000000-0000-4000-8000-000000000001'],
      p_access_all: false,
      p_version_scope: { mode: 'all' },
    });
    expect(cited[0]!.args.p_limit).toBe(12);
    expect(cited[0]!.args).not.toHaveProperty('p_effective_on');
    expect(cited[0]!.args).not.toHaveProperty('p_chunking_override');
  });

  it('records cited_rows, new_units and citing on the reference_expand stage', async () => {
    const { collector } = await run({ env: EXPANSION_ON, rows: () => [citedRow('q-1'), citedRow('m-1', { citing_chunk_id: 'f-2' })] });
    const record = stage(collector, 'reference_expand');
    expect(record?.status).toBe('ok');
    expect(record?.counts).toEqual({ cited_rows: 2, new_units: 1, citing: 3 });
    const names = collector.stages().map((row) => row.name);
    expect(names.indexOf('reference_expand')).toBeGreaterThan(names.indexOf('expand_parents'));
    expect(names.indexOf('assemble')).toBeGreaterThan(names.indexOf('reference_expand'));
  });

  it('with the switch off writes no record, makes no call and returns what the run without reference keys returns', async () => {
    const off = await run({ env: { RAG_REFERENCE_KEYS: 'true' } });
    const before = await run({});
    expect(stage(off.collector, 'reference_expand')).toBeUndefined();
    expect(citedCalls(off.calls)).toHaveLength(0);
    expect(off.out).toEqual(before.out);
    expect(off.collector.stages().map((row) => [row.name, row.counts])).toEqual(before.collector.stages().map((row) => [row.name, row.counts]));
  });

  it('builds the marker line from the citing document name and section path, without a unit key', () => {
    expect(referencedMarkerLine({ documentName: 'Ferrow Handbook', sectionPath: ['Block 2'] })).toBe('[Referenced context, cited by Ferrow Handbook / Block 2]');
    expect(referencedMarkerLine({ documentName: 'Ferrow Handbook', sectionPath: ['Part 1', 'Block 2'] })).toBe(
      '[Referenced context, cited by Ferrow Handbook / Part 1 > Block 2]',
    );
    expect(referencedMarkerLine({ documentName: 'Ferrow Handbook', sectionPath: null })).toBe('[Referenced context, cited by Ferrow Handbook]');
  });
});
