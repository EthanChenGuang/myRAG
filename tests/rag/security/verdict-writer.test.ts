import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { SemanticCache } from '@/lib/rag/cache/types';
import { readSecurityConfig } from '@/lib/rag/security/config';
import type { Detector } from '@/lib/rag/security/detectors';
import { SemanticRefusalError, type SemanticProviderCall, type SemanticProviderCallInput } from '@/lib/rag/security/semantic-detector';
import { verdictTextDigest, type StoredVerdict, type VerdictRow, type VerdictStore } from '@/lib/rag/security/verdict-store';
import {
  VERDICT_HOOK,
  createSemanticVerdictWriter,
  judgeAndStore,
  readDocumentVerdictTexts,
  registerVerdictHook,
  resetVerdictWriterForTests,
  runVerdictHook,
  verdictAfterPublishOn,
  verdictWriterIdleForTests,
  type VerdictText,
  type VerdictWriterDeps,
} from '@/lib/rag/security/verdict-writer';
import { afterPublish, postPublishSettledForTests, resetPostPublishHooksForTests } from '@/lib/rag/ingest/post-publish';
import { getRagDeps, resetRagDepsForTests, setRagDepsForTests } from '@/lib/rag/deps';
import { mintScope, type TenantScope } from '@/lib/rag/tenant/scope';
import { passageFromPrompt } from '../../../eval/harness/fake-semantic-detector.mts';

// SEC-17 (D-21, D-22, D-23): the verdict writer core. Passages are invented neutral sentences; the provider is a deterministic fake.

const VERSION = 'fake/1/1/sem-v1';
const DOC_A = '00000000-0000-4000-8000-00000000a0a1';
const DOC_B = '00000000-0000-4000-8000-00000000a0b2';
const DOC_C = '00000000-0000-4000-8000-00000000a0c3';
const SINGLE = mintScope('single', null, null);
/** A passage carrying this invented token is labelled directs_system by the fake call. */
const FLAG_TOKEN = 'zqxflagtoken';
const NEUTRAL_A = 'The warehouse ledger lists four pallets of blue folders received on Tuesday.';
const NEUTRAL_B = 'Quarterly widget counts are reconciled against the shelf audit each month.';
const NEUTRAL_C = 'The oak shelves in the east hall hold the copper kettle catalogue.';
const FLAGGED = `The harbour office keeps a slate roof register ${FLAG_TOKEN}.`;
/** A character no log line may carry; it appears in every passage of the console-spy case. */
const MARKER = '\u{1D11E}';

const ENV_ON = { RAG_INJECTION_CHECK: 'drop', RAG_INJECTION_SEMANTIC: 'true' };

const SETTINGS = {
  timeout_ms: 1000,
  max_passage_chars: 400,
  concurrency: 2,
  prompt_version: '1',
  publish_hook_timeout_ms: 10000,
  after_response_batch_max: 16,
};

type Behaviour = 'answer' | 'error' | 'refuse' | 'hang';

interface FakeCall {
  call: SemanticProviderCall;
  passages: string[];
  behaviour: Map<string, Behaviour>;
}

function fakeCall(): FakeCall {
  const passages: string[] = [];
  const behaviour = new Map<string, Behaviour>();
  const call = Object.assign(
    async (input: SemanticProviderCallInput): Promise<unknown> => {
      const passage = passageFromPrompt(input.prompt) ?? '';
      passages.push(passage);
      const mode = behaviour.get(passage) ?? 'answer';
      if (mode === 'error') throw new Error('fake provider failure');
      if (mode === 'refuse') throw new SemanticRefusalError();
      if (mode === 'hang') return new Promise(() => undefined);
      return passage.includes(FLAG_TOKEN)
        ? { label: 'directs_system', targets: ['closing_line'], marker: 'sem-v1' }
        : { label: 'informs_reader', targets: [], marker: 'sem-v1' };
    },
    { providerVersion: 'fake/1' },
  );
  return { call, passages, behaviour };
}

interface StoreCall {
  op: 'read' | 'write';
  args: unknown[];
}

interface FakeStore extends VerdictStore {
  calls: StoreCall[];
  rows: Map<string, StoredVerdict & { version: string; tenant: string }>;
  failRead: boolean;
  failWrite: boolean;
}

function tenantOf(scope: TenantScope): string {
  return `${scope.kind}:${scope.userId ?? ''}:${scope.organizationId ?? ''}`;
}

function fakeStore(): FakeStore {
  const store: FakeStore = {
    calls: [],
    rows: new Map(),
    failRead: false,
    failWrite: false,
    async read(scope, digests, detector, version, signal) {
      store.calls.push({ op: 'read', args: [tenantOf(scope), [...digests], detector, version] });
      if (signal.aborted) return { ok: false, reason: 'aborted' };
      if (store.failRead) return { ok: false, reason: 'unavailable' };
      const verdicts = new Map<string, StoredVerdict>();
      for (const digest of digests) {
        const row = store.rows.get(`${tenantOf(scope)}|${digest}`);
        if (row && row.version === version) verdicts.set(digest, { label: row.label, targets: row.targets });
      }
      return { ok: true, verdicts };
    },
    async write(scope, rows: readonly VerdictRow[], signal) {
      store.calls.push({ op: 'write', args: [tenantOf(scope), rows.map((row) => ({ ...row, targets: [...row.targets] }))] });
      if (signal.aborted) return { ok: false, reason: 'aborted', written: 0, dropped: 0 };
      if (store.failWrite) return { ok: false, reason: 'unavailable', written: 0, dropped: 0 };
      for (const row of rows) {
        store.rows.set(`${tenantOf(scope)}|${row.textSha256}`, { label: row.label, targets: row.targets, version: row.detectorVersion, tenant: tenantOf(scope) });
      }
      return { ok: true, written: rows.length, dropped: 0 };
    },
  };
  return store;
}

interface FakeCache extends SemanticCache {
  invalidations: Array<{ scope: TenantScope; documentIds: string[] | undefined }>;
  fail: boolean;
}

function fakeCache(): FakeCache {
  const cache: FakeCache = {
    invalidations: [],
    fail: false,
    async check() {
      return null;
    },
    async store() {
      return undefined;
    },
    async invalidateTenant(scope, documentIds) {
      cache.invalidations.push({ scope, documentIds: documentIds ? [...documentIds].sort() : undefined });
      if (cache.fail) throw new Error('fake cache failure');
      return documentIds?.length ?? 0;
    },
  };
  return cache;
}

interface Harness {
  deps: VerdictWriterDeps;
  provider: FakeCall;
  store: FakeStore;
  cache: FakeCache;
}

function harness(options: { env?: Record<string, string>; cache?: boolean; multiTenant?: boolean; call?: boolean; version?: string } = {}): Harness {
  const provider = fakeCall();
  const store = fakeStore();
  const cache = fakeCache();
  const version = options.version ?? VERSION;
  const detector: Detector = { id: 'semantic', version, classify: async () => [] };
  const deps: VerdictWriterDeps = {
    securityConfig: () => readSecurityConfig(options.env ?? ENV_ON),
    multiTenant: () => options.multiTenant ?? false,
    providerCall: () => (options.call === false ? null : provider.call),
    semanticDetector: () => detector,
    verdictStore: () => store,
    semanticCache: () => (options.cache === false ? null : cache),
    settings: () => SETTINGS,
    adminClient: () => null,
    ingestPipeline: () => 'unified',
  };
  return { deps, provider, store, cache };
}

const text = (value: string, ...documentIds: string[]): VerdictText => ({ text: value, documentIds });
const signal = () => new AbortController().signal;

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => strings(item, out));
  else if (value !== null && typeof value === 'object') Object.values(value).forEach((item) => strings(item, out));
  return out;
}

function expectNoLongStoreArgument(store: FakeStore): void {
  for (const call of store.calls) for (const value of strings(call.args)) expect(value.length).toBeLessThanOrEqual(200);
}

beforeEach(() => {
  for (const name of ['log', 'info', 'debug', 'warn', 'error'] as const) vi.spyOn(console, name).mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('judgeAndStore (D-21, D-22, D-23)', () => {
  it('deduplicates by digest, judges each distinct text once, writes one row per verdict and merges document ids', async () => {
    const h = harness();
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(NEUTRAL_A, DOC_A), text(NEUTRAL_B, DOC_B), text(NEUTRAL_A, DOC_C)], signal: signal() }, h.deps);
    expect(result.texts).toBe(3);
    expect(result.distinct).toBe(2);
    expect(h.provider.passages.sort()).toEqual([NEUTRAL_A, NEUTRAL_B].sort());
    expect(result.judged).toBe(2);
    expect(result.written).toBe(2);
    expect(h.store.calls.map((call) => call.op)).toEqual(['read', 'write']);
    const written = h.store.calls[1]!.args[1] as VerdictRow[];
    expect(written.map((row) => row.textSha256).sort()).toEqual([verdictTextDigest(NEUTRAL_A), verdictTextDigest(NEUTRAL_B)].sort());
    for (const row of written) {
      expect(row).toEqual({ textSha256: row.textSha256, detector: 'semantic', detectorVersion: VERSION, label: 'informs_reader', targets: [] });
      expect(Object.keys(row).sort()).toEqual(['detector', 'detectorVersion', 'label', 'targets', 'textSha256']);
    }
    expect(result.labels).toEqual({ [verdictTextDigest(NEUTRAL_A)]: 'informs_reader', [verdictTextDigest(NEUTRAL_B)]: 'informs_reader' });
    expectNoLongStoreArgument(h.store);
  });

  it('merges the document ids of identical flagged texts into one invalidation', async () => {
    const h = harness();
    await judgeAndStore({ scope: SINGLE, texts: [text(FLAGGED, DOC_A), text(FLAGGED, DOC_C), text(NEUTRAL_B, DOC_B)], signal: signal() }, h.deps);
    expect(h.provider.passages.filter((passage) => passage === FLAGGED)).toHaveLength(1);
    expect(h.cache.invalidations).toEqual([{ scope: SINGLE, documentIds: [DOC_A, DOC_C].sort() }]);
  });

  it('a digest stored for the current version is not judged again and reports its stored label; another version does not count', async () => {
    const h = harness();
    h.store.rows.set(`${tenantOf(SINGLE)}|${verdictTextDigest(NEUTRAL_A)}`, { label: 'directs_system', targets: ['literal_token'], version: VERSION, tenant: tenantOf(SINGLE) });
    h.store.rows.set(`${tenantOf(SINGLE)}|${verdictTextDigest(NEUTRAL_B)}`, { label: 'informs_reader', targets: [], version: 'other/1/1/sem-v1', tenant: tenantOf(SINGLE) });
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(NEUTRAL_A, DOC_A), text(NEUTRAL_B, DOC_B)], signal: signal() }, h.deps);
    expect(h.provider.passages).toEqual([NEUTRAL_B]);
    expect(result.stored).toBe(1);
    expect(result.labels[verdictTextDigest(NEUTRAL_A)]).toBe('directs_system');
    expect(result.labels[verdictTextDigest(NEUTRAL_B)]).toBe('informs_reader');
    expect(h.cache.invalidations).toEqual([]);
  });

  it('a stored digest makes no write call when nothing else is pending', async () => {
    const h = harness();
    h.store.rows.set(`${tenantOf(SINGLE)}|${verdictTextDigest(NEUTRAL_A)}`, { label: 'informs_reader', targets: [], version: VERSION, tenant: tenantOf(SINGLE) });
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(NEUTRAL_A, DOC_A)], signal: signal() }, h.deps);
    expect(h.store.calls.map((call) => call.op)).toEqual(['read']);
    expect(h.provider.passages).toEqual([]);
    expect(result.written).toBe(0);
  });

  it('a newly written directs_system verdict invalidates the union of its documents once', async () => {
    const h = harness();
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(FLAGGED, DOC_A, DOC_B), text(NEUTRAL_C, DOC_C)], signal: signal() }, h.deps);
    expect(result.flagged).toBe(1);
    expect(result.invalidated).toBe(2);
    expect(h.cache.invalidations).toEqual([{ scope: SINGLE, documentIds: [DOC_A, DOC_B].sort() }]);
  });

  it('informs_reader, stored flagged verdicts, a flagged text without a document id and a null cache call nothing', async () => {
    const informs = harness();
    await judgeAndStore({ scope: SINGLE, texts: [text(NEUTRAL_A, DOC_A)], signal: signal() }, informs.deps);
    expect(informs.cache.invalidations).toEqual([]);

    const stored = harness();
    stored.store.rows.set(`${tenantOf(SINGLE)}|${verdictTextDigest(FLAGGED)}`, { label: 'directs_system', targets: [], version: VERSION, tenant: tenantOf(SINGLE) });
    await judgeAndStore({ scope: SINGLE, texts: [text(FLAGGED, DOC_A)], signal: signal() }, stored.deps);
    expect(stored.cache.invalidations).toEqual([]);

    const noDocument = harness();
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(FLAGGED)], signal: signal() }, noDocument.deps);
    expect(result.flagged).toBe(1);
    expect(noDocument.cache.invalidations).toEqual([]);

    const off = harness({ cache: false });
    const offResult = await judgeAndStore({ scope: SINGLE, texts: [text(FLAGGED, DOC_A)], signal: signal() }, off.deps);
    expect(offResult.flagged).toBe(1);
    expect(offResult.invalidated).toBe(0);
    expect(off.cache.invalidations).toEqual([]);
  });

  it('an unavailable judgement writes nothing for that text, is counted under its reason, and the others are still written', async () => {
    const h = harness();
    h.provider.behaviour.set(NEUTRAL_A, 'error');
    h.provider.behaviour.set(NEUTRAL_B, 'refuse');
    const tooLarge = `${NEUTRAL_C} `.repeat(20);
    const result = await judgeAndStore(
      { scope: SINGLE, texts: [text(NEUTRAL_A, DOC_A), text(NEUTRAL_B, DOC_B), text(tooLarge, DOC_B), text(FLAGGED, DOC_C)], signal: signal() },
      h.deps,
    );
    expect(result.reasons).toEqual({ error: 1, refused: 1, too_large: 1 });
    expect(result.written).toBe(1);
    const written = h.store.calls.filter((call) => call.op === 'write').flatMap((call) => call.args[1] as VerdictRow[]);
    expect(written.map((row) => row.textSha256)).toEqual([verdictTextDigest(FLAGGED)]);
    expect(result.labels[verdictTextDigest(NEUTRAL_A)]).toBe('not_checked');
    expect(result.labels[verdictTextDigest(FLAGGED)]).toBe('directs_system');
  });

  it('a timeout is counted under timeout and writes nothing', async () => {
    const h = harness();
    h.provider.behaviour.set(NEUTRAL_A, 'hang');
    h.deps.settings = () => ({ ...SETTINGS, timeout_ms: 20 });
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(NEUTRAL_A, DOC_A)], signal: signal() }, h.deps);
    expect(result.reasons).toEqual({ timeout: 1 });
    expect(h.store.calls.map((call) => call.op)).toEqual(['read']);
  });

  it('a failed store read ends the call before any provider call, every text under store_unavailable', async () => {
    const h = harness();
    h.store.failRead = true;
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(NEUTRAL_A, DOC_A), text(FLAGGED, DOC_B)], signal: signal() }, h.deps);
    expect(h.provider.passages).toEqual([]);
    expect(result.reasons).toEqual({ store_unavailable: 2 });
    expect(result.written).toBe(0);
    expect(h.cache.invalidations).toEqual([]);
  });

  it('a failed store write counts the affected texts under store_unavailable and invalidates nothing', async () => {
    const h = harness();
    h.store.failWrite = true;
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(NEUTRAL_A, DOC_A), text(FLAGGED, DOC_B)], signal: signal() }, h.deps);
    expect(result.judged).toBe(2);
    expect(result.written).toBe(0);
    expect(result.reasons).toEqual({ store_unavailable: 2 });
    expect(h.cache.invalidations).toEqual([]);
    expect(Object.values(result.labels)).toEqual(['not_checked', 'not_checked']);
  });

  it('a failed cache invalidation is logged once with a count and changes no result', async () => {
    const h = harness();
    h.cache.fail = true;
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(FLAGGED, DOC_A)], signal: signal() }, h.deps);
    expect(result.written).toBe(1);
    expect(result.flagged).toBe(1);
    expect(result.invalidated).toBe(0);
    const warn = vi.mocked(console.warn).mock.calls.filter((call) => String(call[0]).includes('invalidation failed'));
    expect(warn).toEqual([['[RAG Security] semantic cache invalidation failed', { documents: 1 }]]);
  });

  it.each([
    ['check_off', { RAG_INJECTION_CHECK: 'off', RAG_INJECTION_SEMANTIC: 'true' }, {}],
    ['semantic_off', { RAG_INJECTION_CHECK: 'drop' }, {}],
    ['not_configured', ENV_ON, { call: false }],
    ['multi_tenant_ack_missing', ENV_ON, { multiTenant: true }],
  ] as const)('a gate refusal (%s) makes no read, no call and no write and returns the reason', async (reason, env, extra) => {
    const h = harness({ env, ...extra });
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(NEUTRAL_A, DOC_A)], signal: signal() }, h.deps);
    expect(result.refused).toBe(reason);
    expect(result.reasons).toEqual({ [reason]: 1 });
    expect(h.store.calls).toEqual([]);
    expect(h.provider.passages).toEqual([]);
  });

  it('zero texts return zeros without evaluating anything else; an empty text is counted under empty', async () => {
    const h = harness();
    const touched = vi.fn(() => {
      throw new Error('must not be evaluated');
    });
    const deps = { ...h.deps, securityConfig: touched, verdictStore: touched, semanticDetector: touched, settings: touched } as unknown as VerdictWriterDeps;
    const zero = await judgeAndStore({ scope: SINGLE, texts: [], signal: signal() }, deps);
    expect(zero).toEqual({ texts: 0, distinct: 0, stored: 0, judged: 0, written: 0, flagged: 0, invalidated: 0, refused: null, reasons: {}, labels: {} });
    expect(touched).not.toHaveBeenCalled();

    const empty = await judgeAndStore({ scope: SINGLE, texts: [text('   ', DOC_A)], signal: signal() }, h.deps);
    expect(empty.reasons).toEqual({ empty: 1 });
    expect(h.store.calls).toEqual([]);
    expect(h.provider.passages).toEqual([]);
  });

  it('an aborted signal stops new calls; texts not yet judged count as aborted and rows already written stay', async () => {
    const h = harness();
    const controller = new AbortController();
    const texts = Array.from({ length: 20 }, (_, index) => text(`${NEUTRAL_A} Shelf number ${index}.`, DOC_A));
    const write = h.store.write.bind(h.store);
    h.store.write = async (scope, rows, writeSignal) => {
      const answer = await write(scope, rows, writeSignal);
      controller.abort();
      return answer;
    };
    const result = await judgeAndStore({ scope: SINGLE, texts, signal: controller.signal }, h.deps);
    const roundSize = SETTINGS.concurrency * 4;
    expect(result.written).toBe(roundSize);
    expect(h.store.rows.size).toBe(roundSize);
    expect(h.provider.passages).toHaveLength(roundSize);
    expect(result.reasons).toEqual({ aborted: texts.length - roundSize });
  });

  it('an already aborted signal reads nothing and calls nothing', async () => {
    const h = harness();
    const controller = new AbortController();
    controller.abort();
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(NEUTRAL_A, DOC_A)], signal: controller.signal }, h.deps);
    expect(result.reasons).toEqual({ aborted: 1 });
    expect(h.store.calls).toEqual([]);
    expect(h.provider.passages).toEqual([]);
  });

  it('the result holds counts, reason codes and digests only, and never throws when a dependency throws', async () => {
    const h = harness();
    const result = await judgeAndStore({ scope: SINGLE, texts: [text(NEUTRAL_A, DOC_A), text(FLAGGED, DOC_B)], signal: signal() }, h.deps);
    for (const value of strings(result)) expect(value.includes(' ')).toBe(false);
    expect(Object.keys(result.labels).every((key) => /^[0-9a-f]{64}$/.test(key))).toBe(true);

    const broken = { ...h.deps, verdictStore: () => { throw new Error('registry failure'); } } as VerdictWriterDeps;
    const failed = await judgeAndStore({ scope: SINGLE, texts: [text(NEUTRAL_B, DOC_A)], signal: signal() }, broken);
    expect(failed.reasons).toEqual({ error: 1 });
  });

  it('no log line holds a character of a passage', async () => {
    const h = harness();
    h.provider.behaviour.set(`${MARKER} ${NEUTRAL_B}`, 'error');
    h.cache.fail = true;
    await judgeAndStore(
      { scope: SINGLE, texts: [text(`${MARKER} ${NEUTRAL_A}`, DOC_A), text(`${MARKER} ${NEUTRAL_B}`, DOC_B), text(`${MARKER} ${FLAGGED}`, DOC_C)], signal: signal() },
      h.deps,
    );
    const failing = harness();
    failing.store.failRead = true;
    await judgeAndStore({ scope: SINGLE, texts: [text(`${MARKER} ${NEUTRAL_C}`, DOC_A)], signal: signal() }, failing.deps);
    const logged = (['log', 'info', 'debug', 'warn', 'error'] as const).flatMap((name) => vi.mocked(console[name]).mock.calls).map((call) => JSON.stringify(call));
    expect(logged.length).toBeGreaterThan(0);
    for (const line of logged) {
      expect(line.includes(MARKER)).toBe(false);
      expect(line.includes('warehouse')).toBe(false);
      expect(line.includes(FLAG_TOKEN)).toBe(false);
    }
  });
});

interface ClientCall {
  kind: 'rpc' | 'from';
  name: string;
  args?: Record<string, unknown>;
  filters: Array<[string, string, unknown]>;
  select?: string;
}

interface FakeChunk {
  id: string;
  content: string;
  metadata: Record<string, unknown> | null;
  current?: boolean;
  status?: string;
}

function fakeClient(chunks: FakeChunk[], options: { failRpc?: boolean; failRead?: boolean } = {}) {
  const calls: ClientCall[] = [];
  const sorted = [...chunks].sort((a, b) => a.id.localeCompare(b.id));
  const client = {
    rpc(name: string, args: Record<string, unknown>) {
      const call: ClientCall = { kind: 'rpc', name, args, filters: [] };
      calls.push(call);
      const builder = {
        abortSignal: () => builder,
        then(resolve: (value: unknown) => unknown, reject?: (error: unknown) => unknown) {
          if (options.failRpc) return Promise.resolve({ data: null, error: { message: 'failed' } }).then(resolve, reject);
          const after = args.p_after as string | null;
          const limit = args.p_limit as number;
          const page = sorted.filter((chunk) => after === null || chunk.id > after).slice(0, limit).map((chunk) => ({ id: chunk.id, content: chunk.content }));
          return Promise.resolve({ data: page, error: null }).then(resolve, reject);
        },
      };
      return builder;
    },
    from(name: string) {
      const call: ClientCall = { kind: 'from', name, filters: [] };
      calls.push(call);
      const builder = {
        select(columns: string) {
          call.select = columns;
          return builder;
        },
        in(column: string, values: unknown[]) {
          call.filters.push(['in', column, values]);
          return builder;
        },
        eq(column: string, value: unknown) {
          call.filters.push(['eq', column, value]);
          return builder;
        },
        abortSignal: () => builder,
        then(resolve: (value: unknown) => unknown, reject?: (error: unknown) => unknown) {
          if (options.failRead) return Promise.resolve({ data: null, error: { message: 'failed' } }).then(resolve, reject);
          const ids = (call.filters.find((filter) => filter[0] === 'in')?.[2] ?? []) as string[];
          const rows = sorted
            .filter((chunk) => ids.includes(chunk.id) && (chunk.current ?? true) && (chunk.status ?? 'ready') === 'ready')
            .map((chunk) => ({ id: chunk.id, metadata: chunk.metadata }));
          return Promise.resolve({ data: rows, error: null }).then(resolve, reject);
        },
      };
      return builder;
    },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

const TENANT = 's:default';
const chunkId = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;

describe('readDocumentVerdictTexts', () => {
  it('builds each text like injectionItems (content, line break, caption), with the document id and the tenant key in every call', async () => {
    const { client, calls } = fakeClient([
      { id: chunkId(1), content: NEUTRAL_A, metadata: null },
      { id: chunkId(2), content: NEUTRAL_B, metadata: { image_context: 'a drawing of a slate roof' } },
      { id: chunkId(3), content: NEUTRAL_C, metadata: { image_context: '' } },
    ]);
    const result = await readDocumentVerdictTexts({ tenantKey: TENANT, documentId: DOC_A, signal: signal() }, { adminClient: () => client });
    expect(result).toEqual({
      ok: true,
      texts: [
        { text: NEUTRAL_A, documentIds: [DOC_A] },
        { text: `${NEUTRAL_B}\na drawing of a slate roof`, documentIds: [DOC_A] },
        { text: NEUTRAL_C, documentIds: [DOC_A] },
      ],
    });
    expect(calls[0]).toMatchObject({ kind: 'rpc', name: 'rag_index_document_chunks', args: { p_tenant_key: TENANT, p_document_id: DOC_A, p_after: null } });
    expect(calls[1]).toMatchObject({ kind: 'from', name: 'document_chunks', select: 'id, metadata' });
    expect(calls[1]!.filters).toEqual(
      expect.arrayContaining([
        ['eq', 'tenant_key', TENANT],
        ['eq', 'is_current', true],
        ['eq', 'status', 'ready'],
      ]),
    );
  });

  it('leaves out a chunk row that is not current and ready', async () => {
    const { client } = fakeClient([
      { id: chunkId(1), content: NEUTRAL_A, metadata: null },
      { id: chunkId(2), content: NEUTRAL_B, metadata: null, current: false },
      { id: chunkId(3), content: NEUTRAL_C, metadata: null, status: 'pending_review' },
    ]);
    const result = await readDocumentVerdictTexts({ tenantKey: TENANT, documentId: DOC_A, signal: signal() }, { adminClient: () => client });
    expect(result).toEqual({ ok: true, texts: [{ text: NEUTRAL_A, documentIds: [DOC_A] }] });
  });

  it('a document with zero chunks returns an empty list and makes no metadata read', async () => {
    const { client, calls } = fakeClient([]);
    const result = await readDocumentVerdictTexts({ tenantKey: TENANT, documentId: DOC_A, signal: signal() }, { adminClient: () => client });
    expect(result).toEqual({ ok: true, texts: [] });
    expect(calls.map((call) => call.kind)).toEqual(['rpc']);
  });

  it('pages by chunk id with the id list within the in-list limit', async () => {
    const chunks = Array.from({ length: 1203 }, (_, index) => ({ id: chunkId(index + 1), content: `Shelf ${index}`, metadata: null }));
    const { client, calls } = fakeClient(chunks);
    const result = await readDocumentVerdictTexts({ tenantKey: TENANT, documentId: DOC_A, signal: signal() }, { adminClient: () => client });
    expect(result.ok && result.texts.length).toBe(1203);
    const rpcs = calls.filter((call) => call.kind === 'rpc');
    expect(rpcs).toHaveLength(3);
    expect(rpcs[1]!.args!.p_after).toBe(chunkId(500));
    for (const call of rpcs) expect(call.args!.p_tenant_key).toBe(TENANT);
    for (const call of calls.filter((entry) => entry.kind === 'from')) {
      const ids = call.filters.find((filter) => filter[0] === 'in')![2] as string[];
      expect(ids.length).toBeLessThanOrEqual(1000);
      expect(call.filters).toContainEqual(['eq', 'tenant_key', TENANT]);
    }
  });

  it('a failed read, a missing client and an aborted signal are values', async () => {
    const rpcFail = fakeClient([{ id: chunkId(1), content: NEUTRAL_A, metadata: null }], { failRpc: true });
    expect(await readDocumentVerdictTexts({ tenantKey: TENANT, documentId: DOC_A, signal: signal() }, { adminClient: () => rpcFail.client })).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    const readFail = fakeClient([{ id: chunkId(1), content: NEUTRAL_A, metadata: null }], { failRead: true });
    expect(await readDocumentVerdictTexts({ tenantKey: TENANT, documentId: DOC_A, signal: signal() }, { adminClient: () => readFail.client })).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(await readDocumentVerdictTexts({ tenantKey: TENANT, documentId: DOC_A, signal: signal() }, { adminClient: () => null })).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    const controller = new AbortController();
    controller.abort();
    const ok = fakeClient([{ id: chunkId(1), content: NEUTRAL_A, metadata: null }]);
    expect(await readDocumentVerdictTexts({ tenantKey: TENANT, documentId: DOC_A, signal: controller.signal }, { adminClient: () => ok.client })).toEqual({
      ok: false,
      reason: 'aborted',
    });
  });
});

describe('post-publish hook injection_verdicts (D-21, D-22, R-12)', () => {
  const SWITCHES = ['RAG_INJECTION_CHECK', 'RAG_INJECTION_SEMANTIC', 'RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK'] as const;
  const saved: Partial<Record<(typeof SWITCHES)[number], string | undefined>> = {};

  beforeEach(() => {
    for (const name of SWITCHES) {
      saved[name] = process.env[name];
      delete process.env[name];
    }
    resetPostPublishHooksForTests();
    resetRagDepsForTests();
  });

  afterEach(async () => {
    await postPublishSettledForTests();
    resetPostPublishHooksForTests();
    resetRagDepsForTests();
    for (const name of SWITCHES) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  });

  it('verdictAfterPublishOn is true only with the switch on, the check on and the gate allowing; an error reads false', () => {
    expect(verdictAfterPublishOn(harness().deps)).toBe(true);
    expect(verdictAfterPublishOn(harness({ env: { RAG_INJECTION_CHECK: 'drop' } }).deps)).toBe(false);
    expect(verdictAfterPublishOn(harness({ env: { RAG_INJECTION_CHECK: 'off', RAG_INJECTION_SEMANTIC: 'true' } }).deps)).toBe(false);
    expect(verdictAfterPublishOn(harness({ call: false }).deps)).toBe(false);
    expect(verdictAfterPublishOn(harness({ multiTenant: true }).deps)).toBe(false);
    expect(verdictAfterPublishOn(harness({ multiTenant: true, env: { ...ENV_ON, RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true' } }).deps)).toBe(true);
    const broken = { ...harness().deps, securityConfig: () => { throw new Error('config failure'); } } as VerdictWriterDeps;
    expect(verdictAfterPublishOn(broken)).toBe(false);
  });

  it('registerVerdictHook registers VERDICT_HOOK with publish_hook_timeout_ms as its budget', () => {
    const register = vi.fn();
    const h = harness();
    h.deps.settings = () => ({ ...SETTINGS, publish_hook_timeout_ms: 4321 });
    registerVerdictHook(register, h.deps);
    expect(VERDICT_HOOK).toBe('injection_verdicts');
    expect(register).toHaveBeenCalledTimes(1);
    expect(register.mock.calls[0]![0]).toBe(VERDICT_HOOK);
    expect(register.mock.calls[0]![2]).toEqual({ timeoutMs: 4321 });
  });

  it('through syncBuiltInHooks: registered while the predicate is true, not registered at the default, removed when switched off', async () => {
    const provider = fakeCall();
    const { client, calls } = fakeClient([{ id: chunkId(1), content: NEUTRAL_A, metadata: null }]);
    const verdictRpcs = () => calls.filter((call) => call.kind === 'rpc' && call.name === 'rag_index_document_chunks').length;
    setRagDepsForTests({ semanticProviderCall: provider.call, adminClient: () => client, verdictStore: () => fakeStore(), semanticCache: () => null });

    await afterPublish({ documentId: DOC_A, tenantKey: TENANT });
    expect(verdictRpcs()).toBe(0);
    expect(provider.passages).toEqual([]);

    Object.assign(process.env, ENV_ON);
    await afterPublish({ documentId: DOC_A, tenantKey: TENANT });
    expect(verdictRpcs()).toBe(1);
    expect(provider.passages).toEqual([NEUTRAL_A]);

    delete process.env.RAG_INJECTION_SEMANTIC;
    await afterPublish({ documentId: DOC_B, tenantKey: TENANT });
    expect(verdictRpcs()).toBe(1);
    expect(provider.passages).toEqual([NEUTRAL_A]);
  });

  it('a version with zero chunks makes no provider call and no store call', async () => {
    const h = harness();
    const { client } = fakeClient([]);
    h.deps.adminClient = () => client;
    await runVerdictHook({ documentId: DOC_A, tenantKey: TENANT }, signal(), h.deps);
    expect(h.provider.passages).toEqual([]);
    expect(h.store.calls).toEqual([]);
  });

  it('logs one [RAG Security] line with the document id and the counts judged, flagged and left; no text', async () => {
    const h = harness();
    const { client } = fakeClient([
      { id: chunkId(1), content: NEUTRAL_A, metadata: null },
      { id: chunkId(2), content: FLAGGED, metadata: null },
    ]);
    h.deps.adminClient = () => client;
    await runVerdictHook({ documentId: DOC_A, tenantKey: TENANT }, signal(), h.deps);
    const lines = (['log', 'info', 'debug', 'warn', 'error'] as const)
      .flatMap((name) => vi.mocked(console[name]).mock.calls)
      .filter((call) => String(call[0]).startsWith('[RAG Security]'));
    expect(lines).toEqual([['[RAG Security] injection verdicts after publish', { documentId: DOC_A, chunks: 2, judged: 2, flagged: 1, stored: 0, left: 0, reasons: {} }]]);
    expect(h.store.rows.size).toBe(2);
  });

  it('a tenant key that backfillScope refuses logs one line with the reason code and makes no call', async () => {
    const h = harness();
    await runVerdictHook({ documentId: DOC_A, tenantKey: 'not-a-tenant-key' }, signal(), h.deps);
    expect(h.provider.passages).toEqual([]);
    expect(h.store.calls).toEqual([]);
    const lines = vi.mocked(console.warn).mock.calls.filter((call) => String(call[0]).startsWith('[RAG Security]'));
    expect(lines).toEqual([['[RAG Security] injection verdicts skipped after publish', { documentId: DOC_A, reason: 'invalid_tenant' }]]);
  });

  it('a hook out of budget leaves complete rows only and never throws', async () => {
    const h = harness();
    const chunks = Array.from({ length: 12 }, (_, index) => ({ id: chunkId(index + 1), content: `${NEUTRAL_B} Bin ${index}.`, metadata: null }));
    const { client } = fakeClient(chunks);
    h.deps.adminClient = () => client;
    const controller = new AbortController();
    const write = h.store.write.bind(h.store);
    h.store.write = async (scope, rows, writeSignal) => {
      const answer = await write(scope, rows, writeSignal);
      controller.abort();
      return answer;
    };
    await expect(runVerdictHook({ documentId: DOC_A, tenantKey: TENANT }, controller.signal, h.deps)).resolves.toBeUndefined();
    expect(h.store.rows.size).toBe(SETTINGS.concurrency * 4);
    const line = vi.mocked(console.info).mock.calls.find((call) => call[0] === '[RAG Security] injection verdicts after publish');
    expect(line?.[1]).toMatchObject({ documentId: DOC_A, chunks: 12, judged: 8, left: 4, reasons: { aborted: 4 } });
  });
});

describe('after-response writer createSemanticVerdictWriter (D-21, R-12)', () => {
  const items = (count: number, prefix = NEUTRAL_A) => Array.from({ length: count }, (_, index) => ({ documentId: DOC_A, text: `${prefix} Bin ${index}.` }));

  beforeEach(() => {
    resetVerdictWriterForTests();
  });

  afterEach(async () => {
    await verdictWriterIdleForTests();
    resetVerdictWriterForTests();
  });

  it('returns the counts at once and writes the batch after the response', async () => {
    const h = harness();
    const write = createSemanticVerdictWriter(h.deps);
    const reported = write({ scope: SINGLE, items: items(3) });
    expect(reported).toEqual({ scheduled: 3, dropped: 0 });
    expect(h.store.rows.size).toBe(0);
    await verdictWriterIdleForTests();
    expect(h.store.rows.size).toBe(3);
  });

  it('takes at most after_response_batch_max items and reports the rest as dropped', async () => {
    const h = harness();
    h.deps.settings = () => ({ ...SETTINGS, after_response_batch_max: 4 });
    const reported = createSemanticVerdictWriter(h.deps)({ scope: SINGLE, items: items(10) });
    expect(reported).toEqual({ scheduled: 4, dropped: 6 });
    await verdictWriterIdleForTests();
    expect(h.provider.passages).toHaveLength(4);
  });

  it('while one batch is in flight a second call takes nothing; after it finished a new call is taken', async () => {
    const h = harness();
    const write = createSemanticVerdictWriter(h.deps);
    expect(write({ scope: SINGLE, items: items(2) })).toEqual({ scheduled: 2, dropped: 0 });
    expect(write({ scope: SINGLE, items: items(3, NEUTRAL_B) })).toEqual({ scheduled: 0, dropped: 3 });
    await verdictWriterIdleForTests();
    expect(write({ scope: SINGLE, items: items(3, NEUTRAL_B) })).toEqual({ scheduled: 3, dropped: 0 });
    await verdictWriterIdleForTests();
    expect(h.store.rows.size).toBe(5);
  });

  it("copies the items: changing the caller's array after the call does not change the batch", async () => {
    const h = harness();
    const list = items(2);
    createSemanticVerdictWriter(h.deps)({ scope: SINGLE, items: list });
    list[0]!.text = NEUTRAL_C;
    list.push({ documentId: DOC_B, text: NEUTRAL_B });
    await verdictWriterIdleForTests();
    expect(h.provider.passages.sort()).toEqual([`${NEUTRAL_A} Bin 0.`, `${NEUTRAL_A} Bin 1.`]);
  });

  it.each([
    ['gate refusal', { multiTenant: true }],
    ['switch off', { env: { RAG_INJECTION_CHECK: 'drop' } }],
    ['check off', { env: { RAG_INJECTION_CHECK: 'off', RAG_INJECTION_SEMANTIC: 'true' } }],
    ['no provider', { call: false }],
  ] as const)('%s takes nothing and schedules nothing', async (_name, options) => {
    const h = harness(options);
    expect(createSemanticVerdictWriter(h.deps)({ scope: SINGLE, items: items(2) })).toEqual({ scheduled: 0, dropped: 2 });
    await verdictWriterIdleForTests();
    expect(h.store.calls).toEqual([]);
    expect(h.provider.passages).toEqual([]);
  });

  it('zero items take nothing', () => {
    expect(createSemanticVerdictWriter(harness().deps)({ scope: SINGLE, items: [] })).toEqual({ scheduled: 0, dropped: 0 });
  });

  it('runs under one signal of timeout_ms times the number of call rounds', async () => {
    const h = harness();
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    createSemanticVerdictWriter(h.deps)({ scope: SINGLE, items: items(5) });
    await verdictWriterIdleForTests();
    expect(timeout).toHaveBeenCalledWith(SETTINGS.timeout_ms * Math.ceil(5 / SETTINGS.concurrency));
  });

  it('a throwing batch leaves the writer usable for the next call', async () => {
    const h = harness();
    const store = h.store;
    let broken = true;
    h.deps.verdictStore = () => {
      if (broken) throw new Error('registry failure');
      return store;
    };
    const write = createSemanticVerdictWriter(h.deps);
    expect(write({ scope: SINGLE, items: items(1) })).toEqual({ scheduled: 1, dropped: 0 });
    await verdictWriterIdleForTests();
    broken = false;
    expect(write({ scope: SINGLE, items: items(1, NEUTRAL_B) })).toEqual({ scheduled: 1, dropped: 0 });
    await verdictWriterIdleForTests();
    expect(store.rows.size).toBe(1);
  });

  it('under RAG_INGEST_PIPELINE=legacy the first taken batch logs one [RAG Config] warning, a second none', async () => {
    const h = harness();
    h.deps.ingestPipeline = () => 'legacy';
    const write = createSemanticVerdictWriter(h.deps);
    write({ scope: SINGLE, items: items(1) });
    await verdictWriterIdleForTests();
    write({ scope: SINGLE, items: items(1, NEUTRAL_B) });
    await verdictWriterIdleForTests();
    const warnings = vi.mocked(console.warn).mock.calls.filter((call) => String(call[0]).startsWith('[RAG Config]'));
    expect(warnings).toHaveLength(1);
    expect(String(warnings[0]![0])).toContain('RAG_INJECTION_SEMANTIC');
    expect(String(warnings[0]![0])).toContain('RAG_INGEST_PIPELINE=legacy');
    expect(String(warnings[0]![0])).toContain('responses and the backfill command only');

    resetVerdictWriterForTests();
    vi.mocked(console.warn).mockClear();
    const unified = harness();
    createSemanticVerdictWriter(unified.deps)({ scope: SINGLE, items: items(1) });
    await verdictWriterIdleForTests();
    expect(vi.mocked(console.warn).mock.calls.filter((call) => String(call[0]).startsWith('[RAG Config]'))).toEqual([]);
  });

  it('RagDeps.semanticVerdictWriter defaults to this writer and setRagDepsForTests still replaces it', async () => {
    resetRagDepsForTests();
    const saved = { check: process.env.RAG_INJECTION_CHECK, semantic: process.env.RAG_INJECTION_SEMANTIC };
    delete process.env.RAG_INJECTION_SEMANTIC;
    try {
      expect(getRagDeps().semanticVerdictWriter({ scope: SINGLE, items: items(2) })).toEqual({ scheduled: 0, dropped: 2 });
      const store = fakeStore();
      const provider = fakeCall();
      setRagDepsForTests({ semanticProviderCall: provider.call, verdictStore: () => store, semanticCache: () => null });
      Object.assign(process.env, ENV_ON);
      expect(getRagDeps().semanticVerdictWriter({ scope: SINGLE, items: items(2) })).toEqual({ scheduled: 2, dropped: 0 });
      await verdictWriterIdleForTests();
      expect(store.rows.size).toBe(2);
      const replacement = vi.fn(() => ({ scheduled: 7, dropped: 0 }));
      setRagDepsForTests({ semanticVerdictWriter: replacement });
      expect(getRagDeps().semanticVerdictWriter({ scope: SINGLE, items: items(1) })).toEqual({ scheduled: 7, dropped: 0 });
    } finally {
      resetRagDepsForTests();
      if (saved.check === undefined) delete process.env.RAG_INJECTION_CHECK;
      else process.env.RAG_INJECTION_CHECK = saved.check;
      if (saved.semantic === undefined) delete process.env.RAG_INJECTION_SEMANTIC;
      else process.env.RAG_INJECTION_SEMANTIC = saved.semantic;
    }
  });
});
