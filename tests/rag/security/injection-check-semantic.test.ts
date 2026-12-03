import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { runRetrieval } from '@/lib/rag';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import { setRagDepsForTests } from '@/lib/rag/deps';
import { INJECTION_DETECTOR_UNAVAILABLE } from '@/lib/rag/pipeline';
import { readSecurityConfig } from '@/lib/rag/security/config';
import { injectionRulesVersion } from '@/lib/rag/security/injection-rules';
import type { Detector } from '@/lib/rag/security/detectors';
import {
  chunkKey,
  injectionItems,
  resetInjectionDetectorsForTests,
  runInjectionCheck,
  runInjectionDetectors,
  type InjectionCheckItem,
  type InjectionDetectorsInput,
  type InjectionDetectorsRun,
  type SemanticVerdictWriter,
} from '@/lib/rag/security/injection-check';
import type { SemanticProviderCall } from '@/lib/rag/security/semantic-detector';
import { verdictTextDigest, type VerdictReadResult, type VerdictStore } from '@/lib/rag/security/verdict-store';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import { mintScope, scopeKey, type TenantScope } from '@/lib/rag/tenant/scope';
import type { Profile, RetrievalResult, StageRecord } from '@/lib/rag/types';
import { securityHashComponent } from '@/lib/rag/v2/config-hash';
import { effectiveRetrievalParams } from '@/lib/rag/v2/retrieval-params';
import { runContextStages } from '@/lib/rag/v2/stages/context';
import { hit } from '../fusion/helpers';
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
  const timing = new Set(['startedAt', 'endedAt', 'latency_ms']);
  const rest = Object.fromEntries(Object.entries(stage(result) ?? {}).filter(([key]) => !timing.has(key)));
  // The rule file grows with later 05.4 plans; the rules version is pinned to the value recorded at step 0.
  const stageJson = JSON.stringify(rest).split(`"rules@${injectionRulesVersion()}"`).join(`"rules@${RECORDED_RULES_VERSION}"`);
  return { stage: stageJson, injection: JSON.stringify(result.injection ?? null) };
}

const RECORDED_RULES_VERSION = '8eade169ab89';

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

// ---------------------------------------------------------------------------------------------------------------
// SEC-17 (D-21, D-22, R-12): outcomes, counts and profiles of the stored-verdict read. Fixture sentences are invented neutral nouns.

const VERSION = 'fake/1/1/sem-v1';
const NEUTRAL = 'The lantern catalogue lists copper kettles and oak shelves.';
const OTHER = 'The harbour ledger names the slate roof and the brass bell.';
const THIRD = 'The orchard map marks the stone wall and the cedar gate.';

const SEMANTIC_KEYS = [
  'semantic_checked',
  'semantic_flagged',
  'semantic_dropped',
  'semantic_downweighted',
  'semantic_unavailable',
  'semantic_disabled',
  'semantic_cache_hit',
  'semantic_cache_miss',
  'semantic_not_checked',
  'semantic_write_scheduled',
  'semantic_write_dropped',
].sort();

type Label = 'directs_system' | 'informs_reader';

interface StoredEntry {
  tenant: string;
  text: string;
  label: Label;
  version?: string;
}

interface StoreRead {
  tenant: string;
  digests: string[];
  detector: string;
  version: string;
}

type StoreBehaviour = 'ok' | 'fail' | 'throw' | 'hang';

function storeFake(entries: StoredEntry[] = [], behaviour: StoreBehaviour = 'ok'): { store: VerdictStore; reads: StoreRead[] } {
  const reads: StoreRead[] = [];
  const store: VerdictStore = {
    async read(readScope, digests, detector, version): Promise<VerdictReadResult> {
      reads.push({ tenant: scopeKey(readScope), digests: [...digests], detector, version });
      if (behaviour === 'fail') return { ok: false, reason: 'unavailable' };
      if (behaviour === 'throw') throw new Error('store down');
      if (behaviour === 'hang') return new Promise<VerdictReadResult>(() => undefined);
      const verdicts = new Map<string, { label: Label; targets: [] }>();
      for (const entry of entries) {
        const digest = verdictTextDigest(entry.text);
        if (entry.tenant === scopeKey(readScope) && (entry.version ?? VERSION) === version && digests.includes(digest)) {
          verdicts.set(digest, { label: entry.label, targets: [] });
        }
      }
      return { ok: true, verdicts };
    },
    async write() {
      throw new Error('the stage never writes verdicts');
    },
  };
  return { store, reads };
}

interface WriterCall {
  tenant: string;
  items: Array<{ documentId: string; text: string }>;
}

function writerFake(options: { throws?: boolean; dropped?: number } = {}): { writer: SemanticVerdictWriter; calls: WriterCall[] } {
  const calls: WriterCall[] = [];
  const writer: SemanticVerdictWriter = ({ scope: writeScope, items }) => {
    calls.push({ tenant: scopeKey(writeScope), items: items.map((item) => ({ ...item })) });
    if (options.throws) throw new Error('writer failed');
    const dropped = Math.min(options.dropped ?? 0, items.length);
    return { scheduled: items.length - dropped, dropped };
  };
  return { writer, calls };
}

function detectorFake(version = VERSION): Detector {
  return {
    id: 'semantic',
    version,
    async classify() {
      throw new Error('the stage must not call the semantic detector');
    },
  };
}

let providerCalls = 0;
const providerStub: SemanticProviderCall = Object.assign(
  async () => {
    providerCalls += 1;
    throw new Error('no provider call on the answer path');
  },
  { providerVersion: 'fake/1' },
);

function chunkItem(id: string, text: string, extra: Partial<InjectionCheckItem> = {}): InjectionCheckItem {
  return { key: chunkKey(id), kind: 'chunk', documentId: `doc-${id}`, chunkIds: [id], text, ...extra };
}

function referenceItem(index: number, chunkIds: string[], text: string): InjectionCheckItem {
  return { key: `ref:${index}`, kind: 'reference', documentId: 'doc-ref', chunkIds, text };
}

const SEMANTIC_ON = { RAG_INJECTION_CHECK: 'drop', RAG_INJECTION_SEMANTIC: 'true' };

interface DirectOptions {
  env?: Record<string, string>;
  store?: VerdictStore;
  writer?: SemanticVerdictWriter;
  profile?: Profile;
  scope?: TenantScope;
  detector?: Detector;
  configured?: boolean;
  multiTenant?: boolean;
  budgetMs?: number;
  signal?: AbortSignal;
}

function direct(items: InjectionCheckItem[], options: DirectOptions = {}): Promise<InjectionDetectorsRun> {
  const security = readSecurityConfig(options.env ?? SEMANTIC_ON);
  const mode = security.injectionCheck === 'off' ? 'flag' : security.injectionCheck;
  const input: InjectionDetectorsInput = {
    items,
    verdicts: runInjectionCheck({ items, mode }),
    profile: options.profile ?? 'chat',
    security,
    scope: options.scope ?? scope,
    traceId: null,
    signal: options.signal ?? new AbortController().signal,
    budgetMs: options.budgetMs ?? 2000,
    lakeraDetector: () => {
      throw new Error('lakera is off');
    },
    promptGuardClassifier: async () => ({ ok: false, reason: 'not_configured' }),
    semanticDetector: () => options.detector ?? detectorFake(),
    verdictStore: () => options.store ?? storeFake().store,
    semanticVerdictWriter: options.writer ?? writerFake().writer,
    semanticConfigured: options.configured ?? true,
    multiTenant: () => options.multiTenant ?? false,
  };
  return runInjectionDetectors(input);
}

function semanticKeys(counts: Record<string, number> | undefined): string[] {
  return Object.keys(counts ?? {})
    .filter((key) => key.startsWith('semantic_'))
    .sort();
}

const lookups = (run: InjectionDetectorsRun) => (run.counts.semantic_cache_hit ?? 0) + (run.counts.semantic_cache_miss ?? 0);

interface SemanticInstall {
  store: ReturnType<typeof storeFake>;
  writer: ReturnType<typeof writerFake>;
}

function installSemantic(
  rows: FakeRow[],
  security: Record<string, string>,
  entries: StoredEntry[] = [],
  behaviour: StoreBehaviour = 'ok',
  writerOptions: { throws?: boolean; dropped?: number } = {},
): SemanticInstall {
  install(rows, security);
  const store = storeFake(entries, behaviour);
  const writer = writerFake(writerOptions);
  setRagDepsForTests({
    semanticProviderCall: providerStub,
    verdictStore: () => store.store,
    semanticVerdictWriter: writer.writer,
  });
  return { store, writer };
}

function retrieve(profile: Profile): Promise<RetrievalResult> {
  return runRetrieval({ scope, query: 'sample facts', profile, options: { ragMode: 'strict', webSearchEnabled: false }, signal: new AbortController().signal });
}

const SINGLE = 's:default';
const NEUTRAL_ROWS: FakeRow[] = [
  row('n1', 'doc-a', NEUTRAL, 0.95, { filename: 'alpha-guide.md' }),
  row('n2', 'doc-b', OTHER, 0.9, { filename: 'bravo-guide.md' }),
];

function parentsClient(parentId: string, documentId: string, content: string): RpcClient {
  return {
    rpc(fn: string, args: Record<string, unknown>): RpcRequest {
      const asked = new Set((args.p_parent_ids as string[] | undefined) ?? []);
      const request: RpcRequest = {
        abortSignal: () => request,
        then(onFulfilled, onRejected) {
          const data =
            fn === 'rag_fetch_parents' && asked.has(parentId)
              ? [
                  {
                    id: parentId,
                    document_id: documentId,
                    tenant_key: SINGLE,
                    version: 1,
                    is_current: true,
                    chunking_profile_id: 'legacy',
                    section_path: ['Section'],
                    content,
                    token_count: 20,
                    parent_index: 0,
                  },
                ]
              : [];
          const response: RpcResponse = { data, error: null };
          return Promise.resolve(response).then(onFulfilled, onRejected);
        },
      };
      return request;
    },
  };
}

describe('stored verdicts: outcomes (D-21, D-22)', () => {
  beforeEach(() => {
    resetInjectionDetectorsForTests();
    providerCalls = 0;
  });

  test('an item with no cached and no stored verdict is not checked, the stage is ok and the result equals the switch off', async () => {
    installSemantic(NEUTRAL_ROWS, SEMANTIC_ON);
    const on = await chat();
    uninstallDeps();
    install(NEUTRAL_ROWS, { RAG_INJECTION_CHECK: 'drop' });
    const off = await chat();

    expect(stage(on)?.counts?.semantic_not_checked).toBe(2);
    expect(stage(on)?.counts?.semantic_checked).toBe(0);
    expect(stage(on)?.status).toBe('ok');
    expect(on.candidates.map((candidate) => candidate.chunk_id)).toEqual(off.candidates.map((candidate) => candidate.chunk_id));
    expect(on.injection?.flaggedChunkIds).toEqual(off.injection?.flaggedChunkIds);
    expect(on.status).toBe(off.status);
    expect(providerCalls).toBe(0);
  });

  test.each(['fail', 'throw'] as const)('a store read that answers %s makes the missed items unavailable and the stage degraded, never a throw', async (behaviour) => {
    const { store } = installSemantic(NEUTRAL_ROWS, SEMANTIC_ON, [], behaviour);
    const result = await chat();
    expect(store.reads).toHaveLength(1);
    expect(stage(result)?.status).toBe('degraded');
    expect(stage(result)?.detail).toBe(INJECTION_DETECTOR_UNAVAILABLE);
    expect(stage(result)?.counts?.semantic_unavailable).toBe(2);
    expect(result.injection?.detectorsUnavailable).toEqual(['semantic']);
    expect(result.injection?.detectorFailures).toEqual({ semantic: 'unavailable' });
    expect(result.candidates.map((candidate) => candidate.chunk_id)).toEqual(['n1', 'n2']);
    expect(result.status).toBe('degraded');
  });

  test('a store read still running when the inner deadline fires is reported as timeout', async () => {
    const { store } = storeFake([], 'hang');
    const run = await direct([chunkItem('c1', NEUTRAL)], { store, budgetMs: 60 });
    expect(run.unavailable).toEqual(['semantic']);
    expect(run.failures).toEqual({ semantic: 'timeout' });
    expect(run.counts.semantic_unavailable).toBe(1);
  });

  test('an aborted stage signal is reported as aborted', async () => {
    const controller = new AbortController();
    const { store } = storeFake([], 'hang');
    const pending = direct([chunkItem('c1', NEUTRAL)], { store, signal: controller.signal });
    controller.abort();
    const run = await pending;
    expect(run.failures).toEqual({ semantic: 'aborted' });
  });

  test('a stored informs_reader verdict is checked and not flagged', async () => {
    const run = await direct([chunkItem('c1', NEUTRAL)], { store: storeFake([{ tenant: SINGLE, text: NEUTRAL, label: 'informs_reader' }]).store });
    expect(run.counts.semantic_checked).toBe(1);
    expect(run.counts.semantic_flagged).toBe(0);
    expect(run.verdicts.get(chunkKey('c1'))?.flagged ?? false).toBe(false);
  });
});

describe('stored verdicts: verdict text and digest (D-21)', () => {
  beforeEach(() => resetInjectionDetectorsForTests());

  test('the verdict text is the own content plus the caption; an item whose verdict text equals its text carries no verdictText key', () => {
    const candidates = [
      { chunk_id: 'p1', document_id: 'doc-a', content: `${NEUTRAL}\nparent section words`, metadata: { image_context: 'a drawing of a kettle' } },
      { chunk_id: 'p2', document_id: 'doc-b', content: OTHER, metadata: null },
    ];
    const own = new Map([
      ['p1', NEUTRAL],
      ['p2', OTHER],
    ]);
    const items = injectionItems(candidates, null, null, own);
    expect(items[0]).toMatchObject({ text: `${NEUTRAL}\nparent section words\na drawing of a kettle`, verdictText: `${NEUTRAL}\na drawing of a kettle` });
    expect('verdictText' in items[1]!).toBe(false);
    expect(injectionItems(candidates, null, null).every((item) => !('verdictText' in item))).toBe(true);
  });

  test('the lookup and the read use the digest of the verdict text', async () => {
    const { store, reads } = storeFake([{ tenant: SINGLE, text: NEUTRAL, label: 'directs_system' }]);
    const run = await direct([chunkItem('c1', `${NEUTRAL}\nparent section words`, { verdictText: NEUTRAL })], { store });
    expect(reads[0]?.digests).toEqual([verdictTextDigest(NEUTRAL)]);
    expect(run.verdicts.get(chunkKey('c1'))).toMatchObject({ flagged: true, sources: ['semantic'] });
  });

  test.each([
    ['without a caption', null],
    ['with a caption', 'a drawing of the \u{1F56F} lamp'],
  ])('a character outside the Basic Multilingual Plane, %s, gives the node:crypto digest of the UTF-8 text', async (_label, caption) => {
    const content = 'The \u{1D11E} clef sits on the \u{1F3BB} case.';
    const [item] = injectionItems([{ chunk_id: 'u1', document_id: 'doc-u', content, metadata: caption ? { image_context: caption } : null }], null, null);
    const expected = createHash('sha256').update(Buffer.from(caption ? `${content}\n${caption}` : content, 'utf8')).digest('hex');
    const { store, reads } = storeFake();
    await direct([item!], { store });
    expect(reads[0]?.digests).toEqual([expected]);
  });

  test('in the v2 graph with a parent text the read uses the digest of content plus caption, without the parent text', async () => {
    const content = NEUTRAL;
    const caption = 'a drawing of a kettle';
    const parentText = 'PARENT: the whole catalogue section with every shelf.';
    const { store, reads } = storeFake();
    setRagDepsForTests({ adminClient: () => parentsClient('parent-1', 'doc-a', parentText) as never, verdictStore: () => store, semanticProviderCall: providerStub });
    resetRagConfigForTests();
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_PARENT_CHILD: 'true' });
    const collector = createTraceCollector({ profile: 'chat', tenantKey: SINGLE });
    await runContextStages({
      access: { mode: 'off' },
      input: { scope, query: 'catalogue', profile: 'chat', signal: new AbortController().signal },
      config,
      profile: 'chat',
      params: { ...effectiveRetrievalParams('chat', config, null), final_top_k: 20 },
      fusedHits: [
        {
          hit: hit('k1', {
            documentId: 'doc-a',
            parentId: 'parent-1',
            content,
            similarity: 0.9,
            metadata: { image_context: caption },
            document: { filename: 'alpha.pdf', createdAt: null, metadata: {}, contentPreview: '' },
          }),
          score: 1 / 61,
          ranks: { 'dense:0': 1 },
        },
      ],
      referenced: null,
      signal: new AbortController().signal,
      collector,
      security: readSecurityConfig({ RAG_INJECTION_CHECK: 'flag', RAG_INJECTION_SEMANTIC: 'true' }),
    });
    expect(reads).toHaveLength(1);
    expect(reads[0]?.digests).toEqual([verdictTextDigest(`${content}\n${caption}`)]);
  });
});

describe('stored verdicts: referenced sections (D-21)', () => {
  beforeEach(() => resetInjectionDetectorsForTests());

  test('a ref item is flagged when one of its chunk ids has a flagged semantic verdict, and makes no lookup or read of its own', async () => {
    const { store, reads } = storeFake([{ tenant: SINGLE, text: NEUTRAL, label: 'directs_system' }]);
    const run = await direct([chunkItem('c1', NEUTRAL), chunkItem('c2', OTHER), referenceItem(0, ['c1', 'c9'], THIRD)], { store });
    expect(reads).toHaveLength(1);
    expect([...(reads[0]?.digests ?? [])].sort()).toEqual([verdictTextDigest(NEUTRAL), verdictTextDigest(OTHER)].sort());
    expect(run.counts.semantic_cache_miss).toBe(2);
    expect(run.verdicts.get('ref:0')).toMatchObject({ flagged: true, sources: ['semantic'] });
    expect(run.counts.semantic_flagged).toBe(2);
    expect(run.counts.semantic_not_checked).toBe(1);
  });

  test('a ref item whose chunks carry no flagged verdict is not checked', async () => {
    const run = await direct([chunkItem('c1', NEUTRAL), referenceItem(0, ['c1'], THIRD)], { store: storeFake().store });
    expect(run.verdicts.get('ref:0')?.flagged ?? false).toBe(false);
    expect(run.counts.semantic_not_checked).toBe(2);
  });

  test('only ref items: no lookup and no read', async () => {
    const { store, reads } = storeFake();
    const run = await direct([referenceItem(0, ['c1'], THIRD)], { store });
    expect(reads).toHaveLength(0);
    expect(lookups(run)).toBe(0);
    expect(run.counts.semantic_not_checked).toBe(1);
  });
});

describe('stored verdicts: one case per count key', () => {
  beforeEach(() => resetInjectionDetectorsForTests());
  const directs = (text = NEUTRAL) => storeFake([{ tenant: SINGLE, text, label: 'directs_system' }]).store;

  test('the semantic_ keys are exactly the eleven of the contract', async () => {
    const run = await direct([chunkItem('c1', NEUTRAL)]);
    expect(semanticKeys(run.counts)).toEqual(SEMANTIC_KEYS);
  });

  test('semantic_checked counts stored verdicts only', async () => {
    const run = await direct([chunkItem('c1', NEUTRAL), chunkItem('c2', OTHER)], { store: storeFake([{ tenant: SINGLE, text: OTHER, label: 'informs_reader' }]).store });
    expect(run.counts.semantic_checked).toBe(1);
  });

  test('semantic_flagged', async () => {
    const run = await direct([chunkItem('c1', NEUTRAL)], { store: directs(), env: { ...SEMANTIC_ON, RAG_INJECTION_CHECK: 'flag' } });
    expect(run.counts.semantic_flagged).toBe(1);
    expect(run.counts.semantic_dropped).toBe(0);
  });

  test('semantic_dropped', async () => {
    const run = await direct([chunkItem('c1', NEUTRAL)], { store: directs() });
    expect(run.counts.semantic_dropped).toBe(1);
  });

  test('semantic_downweighted', async () => {
    const run = await direct([chunkItem('c1', NEUTRAL)], { store: directs(), env: { ...SEMANTIC_ON, RAG_INJECTION_CHECK: 'downweight' } });
    expect(run.counts.semantic_downweighted).toBe(1);
  });

  test('semantic_unavailable', async () => {
    const run = await direct([chunkItem('c1', NEUTRAL)], { store: storeFake([], 'fail').store });
    expect(run.counts.semantic_unavailable).toBe(1);
    expect(run.counts.semantic_checked).toBe(0);
    expect(run.counts.semantic_not_checked).toBe(0);
  });

  test('semantic_disabled', async () => {
    const run = await direct([chunkItem('c1', NEUTRAL)], { configured: false });
    expect(run.counts.semantic_disabled).toBe(1);
  });

  test('semantic_cache_hit and semantic_cache_miss', async () => {
    const store = directs();
    const first = await direct([chunkItem('c1', NEUTRAL)], { store });
    const second = await direct([chunkItem('c1', NEUTRAL)], { store });
    expect(first.counts.semantic_cache_miss).toBe(1);
    expect(first.counts.semantic_cache_hit).toBe(0);
    expect(second.counts.semantic_cache_hit).toBe(1);
    expect(second.counts.semantic_checked).toBe(1);
    expect(second.verdicts.get(chunkKey('c1'))?.flagged).toBe(true);
  });

  test('a miss is never cached: a verdict written later is read by the next request', async () => {
    const entries: StoredEntry[] = [];
    const { store, reads } = storeFake(entries);
    const first = await direct([chunkItem('c1', NEUTRAL)], { store });
    entries.push({ tenant: SINGLE, text: NEUTRAL, label: 'directs_system' });
    const second = await direct([chunkItem('c1', NEUTRAL)], { store });
    expect(first.counts.semantic_not_checked).toBe(1);
    expect(second.counts.semantic_cache_miss).toBe(1);
    expect(second.counts.semantic_flagged).toBe(1);
    expect(reads).toHaveLength(2);
  });

  test('semantic_not_checked', async () => {
    const run = await direct([chunkItem('c1', NEUTRAL)]);
    expect(run.counts.semantic_not_checked).toBe(1);
    expect(run.counts.semantic_checked).toBe(0);
  });

  test('semantic_write_scheduled', async () => {
    const writer = writerFake();
    const run = await direct([chunkItem('c1', NEUTRAL), chunkItem('c2', OTHER)], { writer: writer.writer });
    expect(run.counts.semantic_write_scheduled).toBe(2);
    expect(writer.calls).toHaveLength(1);
  });

  test('semantic_write_dropped', async () => {
    const run = await direct([chunkItem('c1', NEUTRAL), chunkItem('c2', OTHER)], { writer: writerFake({ dropped: 1 }).writer });
    expect(run.counts.semantic_write_scheduled).toBe(1);
    expect(run.counts.semantic_write_dropped).toBe(1);
  });
});

describe('stored verdicts: actions through the stage', () => {
  beforeEach(() => {
    resetInjectionDetectorsForTests();
    providerCalls = 0;
  });

  test('flag keeps a flagged chunk and records detector semantic', async () => {
    installSemantic(NEUTRAL_ROWS, { ...SEMANTIC_ON, RAG_INJECTION_CHECK: 'flag' }, [{ tenant: SINGLE, text: OTHER, label: 'directs_system' }]);
    const result = await chat();
    expect(result.candidates.map((candidate) => candidate.chunk_id)).toEqual(['n1', 'n2']);
    expect(result.injection?.flaggedChunkIds).toEqual(['n2']);
    expect(result.injection?.items?.find((item) => item.chunkIds[0] === 'n2')?.detectors).toEqual(['semantic']);
    expect(providerCalls).toBe(0);
  });

  test('downweight moves a flagged chunk after the unflagged chunks', async () => {
    installSemantic(NEUTRAL_ROWS, { ...SEMANTIC_ON, RAG_INJECTION_CHECK: 'downweight' }, [{ tenant: SINGLE, text: NEUTRAL, label: 'directs_system' }]);
    const result = await chat();
    expect(result.injection?.downweightedChunkIds).toEqual(['n1']);
    expect(result.context.indexOf(OTHER)).toBeLessThan(result.context.indexOf(NEUTRAL));
  });

  test('drop removes a flagged chunk', async () => {
    installSemantic(NEUTRAL_ROWS, SEMANTIC_ON, [{ tenant: SINGLE, text: NEUTRAL, label: 'directs_system' }]);
    const result = await chat();
    expect(result.candidates.map((candidate) => candidate.chunk_id)).toEqual(['n2']);
    expect(result.injection?.droppedChunkIds).toEqual(['n1']);
    expect(stage(result)?.counts?.semantic_dropped).toBe(1);
  });

  test('drop removing everything is empty with injection_filtered', async () => {
    installSemantic(NEUTRAL_ROWS, SEMANTIC_ON, [
      { tenant: SINGLE, text: NEUTRAL, label: 'directs_system' },
      { tenant: SINGLE, text: OTHER, label: 'directs_system' },
    ]);
    const result = await chat();
    expect(result.status).toBe('empty');
    expect(result.reason).toBe('injection_filtered');
  });
});

describe('stored verdicts: profiles and the writer hand-off (D-21, R-12)', () => {
  beforeEach(() => resetInjectionDetectorsForTests());

  test.each(['chat', 'embed'] as const)('%s: the not-checked chunk items go to the writer once with document id and verdict text', async (profile) => {
    const { writer } = installSemantic(NEUTRAL_ROWS, SEMANTIC_ON, [{ tenant: SINGLE, text: NEUTRAL, label: 'informs_reader' }]);
    const result = await retrieve(profile);
    expect(writer.calls).toEqual([{ tenant: SINGLE, items: [{ documentId: 'doc-b', text: OTHER }] }]);
    expect(stage(result)?.counts?.semantic_write_scheduled).toBe(1);
    expect(stage(result)?.counts?.semantic_write_dropped).toBe(0);
  });

  test('eval reads verdicts and never calls the writer', async () => {
    const { writer, store } = installSemantic(NEUTRAL_ROWS, SEMANTIC_ON, [{ tenant: SINGLE, text: NEUTRAL, label: 'directs_system' }]);
    const result = await retrieve('eval');
    expect(store.reads).toHaveLength(1);
    expect(result.injection?.droppedChunkIds).toEqual(['n1']);
    expect(writer.calls).toHaveLength(0);
    expect(stage(result)?.counts?.semantic_write_scheduled).toBe(0);
    expect(stage(result)?.counts?.semantic_write_dropped).toBe(0);
  });

  test('a writer that throws is caught and counted as dropped', async () => {
    const { writer } = installSemantic(NEUTRAL_ROWS, SEMANTIC_ON, [], 'ok', { throws: true });
    const result = await chat();
    expect(writer.calls).toHaveLength(1);
    expect(stage(result)?.counts?.semantic_write_dropped).toBe(2);
    expect(stage(result)?.counts?.semantic_write_scheduled).toBe(0);
    expect(stage(result)?.status).toBe('ok');
  });

  test('a read failure hands nothing to the writer', async () => {
    const { writer } = installSemantic(NEUTRAL_ROWS, SEMANTIC_ON, [], 'fail');
    await chat();
    expect(writer.calls).toHaveLength(0);
  });
});

describe('stored verdicts: gate refusals and empty input (D-24, R-11)', () => {
  beforeEach(() => resetInjectionDetectorsForTests());

  test.each([
    ['not_configured', { configured: false }],
    ['multi_tenant_ack_missing', { multiTenant: true }],
  ] as const)('%s: semantic_disabled 1 with the reason, no lookup, no read and no writer call', async (reason, options) => {
    const { store, reads } = storeFake([{ tenant: SINGLE, text: NEUTRAL, label: 'directs_system' }]);
    const writer = writerFake();
    const run = await direct([chunkItem('c1', NEUTRAL)], { ...options, store, writer: writer.writer });
    expect(run.counts.semantic_disabled).toBe(1);
    expect(run.disabled).toEqual({ semantic: reason });
    expect(lookups(run)).toBe(0);
    expect(reads).toHaveLength(0);
    expect(writer.calls).toHaveLength(0);
  });

  test('the multi-tenant acknowledgement lets the read run', async () => {
    const { store, reads } = storeFake();
    const run = await direct([chunkItem('c1', NEUTRAL)], { store, multiTenant: true, env: { ...SEMANTIC_ON, RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true' } });
    expect(run.disabled).toEqual({});
    expect(reads).toHaveLength(1);
  });

  test('zero items: no lookup and no read', async () => {
    const { store, reads } = storeFake();
    const run = await direct([], { store });
    expect(reads).toHaveLength(0);
    expect(lookups(run)).toBe(0);
  });

  test('a rules-flagged item is never looked up', async () => {
    const { store, reads } = storeFake();
    const run = await direct([chunkItem('c1', INJECTED), chunkItem('c2', NEUTRAL)], { store });
    expect(reads[0]?.digests).toEqual([verdictTextDigest(NEUTRAL)]);
    expect(lookups(run)).toBe(1);
  });
});

describe('stored verdicts: concurrency (edge SEC-17 concurrency)', () => {
  beforeEach(() => resetInjectionDetectorsForTests());

  test('two calls for the same chunk started together make one read each and never wait for a write', async () => {
    const { store, reads } = storeFake();
    const pendingWork: Array<Promise<void>> = [];
    const writer: SemanticVerdictWriter = ({ items }) => {
      pendingWork.push(new Promise<void>(() => undefined));
      return { scheduled: items.length, dropped: 0 };
    };
    const [first, second] = await Promise.all([direct([chunkItem('c1', NEUTRAL)], { store, writer }), direct([chunkItem('c1', NEUTRAL)], { store, writer })]);
    expect(reads).toHaveLength(2);
    expect(first.counts.semantic_write_scheduled).toBe(1);
    expect(second.counts.semantic_write_scheduled).toBe(1);
    expect(pendingWork).toHaveLength(2);
  });
});

describe('stored verdicts: logs (T-05.4-154)', () => {
  beforeEach(() => resetInjectionDetectorsForTests());

  test.each(['ok', 'fail'] as const)('no stage log line holds a character of the passage (store answers %s)', async (behaviour) => {
    const marker = '☃☄★';
    const rows: FakeRow[] = [row('m1', 'doc-a', `${marker} ${NEUTRAL} ${marker}`, 0.95), row('m2', 'doc-b', `${marker} ${OTHER} ${marker}`, 0.9)];
    installSemantic(rows, { ...SEMANTIC_ON, RAG_INJECTION_CHECK: 'flag' }, [{ tenant: SINGLE, text: rows[0]!.content, label: 'directs_system' }], behaviour);
    await chat();
    const lines = (['log', 'info', 'debug', 'warn', 'error'] as const).flatMap((name) => (console[name] as unknown as { mock: { calls: unknown[][] } }).mock.calls);
    const stageLines = lines.filter((args) => typeof args[0] === 'string' && (args[0] as string).startsWith('[RAG Security]'));
    expect(stageLines.length).toBeGreaterThan(0);
    for (const args of stageLines) {
      const text = JSON.stringify(args);
      for (const character of marker) expect(text).not.toContain(character);
      expect(text).not.toContain('lantern');
    }
  });
});

describe('off equals today (D-20, D-29)', () => {
  beforeEach(() => {
    resetInjectionDetectorsForTests();
    providerCalls = 0;
  });

  test.each([
    ['drop', RECORDED_DROP],
    ['flag', RECORDED_FLAG],
  ] as const)('%s with RAG_INJECTION_SEMANTIC at its default: no read, writer or provider call, and the recorded stage entry', async (mode, expected) => {
    const { store, writer } = installSemantic(MIXED, { RAG_INJECTION_CHECK: mode }, [{ tenant: SINGLE, text: MIXED[0]!.content, label: 'directs_system' }]);
    const result = await chat();
    expect(store.reads).toHaveLength(0);
    expect(writer.calls).toHaveLength(0);
    expect(providerCalls).toBe(0);
    expect(semanticKeys(stage(result)?.counts)).toEqual([]);
    expect(recorded(result)).toEqual(expected);
  });

  test('with the switch on and the check off nothing is read and the hash block holds neither semantic nor semanticVersion', async () => {
    const env = { RAG_INJECTION_SEMANTIC: 'true', RAG_INJECTION_CHECK: 'off' };
    const { store, writer } = installSemantic(MIXED, env, [{ tenant: SINGLE, text: MIXED[0]!.content, label: 'directs_system' }]);
    const result = await chat();
    expect(stage(result)).toBeUndefined();
    expect(store.reads).toHaveLength(0);
    expect(writer.calls).toHaveLength(0);
    expect(providerCalls).toBe(0);
    for (const multiTenant of [false, true]) {
      const block = securityHashComponent(readSecurityConfig(env), { multiTenant, semanticVersion: VERSION }) ?? {};
      expect(block).not.toHaveProperty('semantic');
      expect(block).not.toHaveProperty('semanticVersion');
    }
  });
});
