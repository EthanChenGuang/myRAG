import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RpcClient, RpcRequest, RpcResponse } from '@/lib/rag/backend/supabase-rpc';
import type { BackendLegs, BackendSearchRequest, RankedHit, RetrievalBackend } from '@/lib/rag/backend/types';
import { resetRagConfigForTests } from '@/lib/rag/config';
import { getRagDeps, type DocumentEmbedding } from '@/lib/rag/deps';
import type { EmbeddingProfile } from '@/lib/rag/embeddings/active-profile';
import { cosine } from '@/lib/rag/embeddings/verify-route';
import { resetIngestConfigForTests } from '@/lib/rag/ingest/config';
import { resetIngestDepsForTests, setIngestDepsForTests } from '@/lib/rag/ingest/deps';
import { embeddingTextOf } from '@/lib/rag/ingest/reembed/run';
import type { ReembedChunk } from '@/lib/rag/ingest/writer';
import { scopeAccessFilter } from '@/lib/rag/tenant/access';
import { mintScope } from '@/lib/rag/tenant/scope';
import {
  VERSION_DENSE_DEADLINE,
  VERSION_DENSE_FAILED,
  VERSION_DENSE_SERVED,
  createVersionDenseState,
  versionDenseCode,
  versionDenseCounts,
  versionDenseIncomplete,
  versionDenseText,
  withVersionDense,
  type VersionDenseOptions,
  type VersionDenseState,
} from '@/lib/rag/v2/version-dense';
import {
  VersionDenseConfigError,
  parseVersionDenseParams,
  setVersionDenseParamsForTests,
  versionDenseParams,
} from '@/lib/rag/v2/version-dense-params';
import { hit } from '../fusion/helpers';
import { installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

/** Plan 09-34: the backend decorator, its numbers file and the default document embedder. Invented nouns only (D-25). */
const scope = mintScope('single', null, null);
const SERVING = 'legacy';
const QUERY = [1, 0];

interface EmbedCall {
  texts: string[];
  profile: EmbeddingProfile | null;
  signal: AbortSignal;
}

interface FakeDocumentEmbedder {
  calls: EmbedCall[];
  documentEmbedder: (texts: string[], opts: { signal: AbortSignal; profile: EmbeddingProfile | null }) => Promise<DocumentEmbedding>;
}

/** Records the texts it receives; each text maps to a vector by `vectorFor`. */
function fakeDocumentEmbedder(
  options: {
    vectorFor?: (text: string) => number[];
    delayMs?: number;
    fail?: boolean;
    model?: string | null;
    drop?: number;
  } = {},
): FakeDocumentEmbedder {
  const calls: EmbedCall[] = [];
  return {
    calls,
    documentEmbedder: async (texts, { signal, profile }) => {
      calls.push({ texts: [...texts], profile, signal });
      if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      if (options.fail) throw new Error('synthetic embedder failure');
      const vectors = texts.map((text) => (options.vectorFor ?? (() => [0.6, 0.8]))(text));
      return { vectors: options.drop ? vectors.slice(options.drop) : vectors, model: options.model ?? null };
    },
  };
}

function request(overrides: Partial<BackendSearchRequest> = {}): BackendSearchRequest {
  return {
    scope,
    embeddingProfileId: SERVING,
    denseVector: QUERY,
    lexicalTokens: ['quillet'],
    lexicalLanguages: null,
    filters: { currentOnly: true },
    denseLimit: 10,
    lexicalLimit: 10,
    versionScope: 'all',
    access: scopeAccessFilter(scope),
    signal: new AbortController().signal,
    ...overrides,
  };
}

const older = (id: string, rank: number, overrides: Partial<RankedHit> = {}) =>
  hit(id, { rank, lexicalScore: 1 / rank, isCurrent: false, documentVersion: 1, content: `quillet text ${id}`, ...overrides });

function backendOf(
  legsFor: (req: BackendSearchRequest) => BackendLegs | Promise<BackendLegs>,
  requests: BackendSearchRequest[] = [],
): RetrievalBackend {
  return {
    id: 'pgvector',
    capabilities: { versionScope: true, identifierFilter: true },
    search: async (req) => {
      requests.push(req);
      return legsFor(req);
    },
    searchTranslations: async () => [],
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
}

interface RpcLog {
  calls: Array<{ fn: string; args: Record<string, unknown> }>;
}

function headerClient(headers: Record<string, string>, log: RpcLog, fail = false): RpcClient {
  return {
    rpc(fn, args): RpcRequest {
      const callArgs = (args ?? {}) as Record<string, unknown>;
      log.calls.push({ fn, args: callArgs });
      const ids = (callArgs.p_chunk_ids as string[] | undefined) ?? [];
      const response = (fail
        ? { data: null, error: { code: '57014', message: 'synthetic failure' } }
        : { data: ids.filter((id) => id in headers).map((chunk_id) => ({ chunk_id, header: headers[chunk_id] })), error: null }) as RpcResponse;
      const req: RpcRequest = {
        abortSignal: () => req,
        then: (onFulfilled, onRejected) => Promise.resolve(response).then(onFulfilled, onRejected),
      };
      return req;
    },
  };
}

function options(state: VersionDenseState, overrides: Partial<VersionDenseOptions> = {}, log: RpcLog = { calls: [] }): VersionDenseOptions {
  return {
    state,
    servingProfile: null,
    servingProfileId: SERVING,
    maxTexts: 150,
    deadlineMs: 3000,
    stageBudgetMs: 15000,
    client: () => headerClient({}, log),
    ...overrides,
  };
}

function headerOn(on: boolean): void {
  resetIngestConfigForTests();
  setIngestDepsForTests({
    ingestEnv: () =>
      on ? { RAG_INGEST_PIPELINE: 'unified', RAG_DOC_ATTRIBUTES: 'true', RAG_ATTRIBUTE_HEADER: 'true' } : { RAG_INGEST_PIPELINE: 'legacy' },
  });
}

function querySideFakes() {
  const embedder = vi.fn(async () => [0, 0]);
  const profileEmbedder = vi.fn(async () => ({ vector: [0, 0], model: 'x' }));
  const profileBatchEmbedder = vi.fn(async () => null);
  return { embedder, profileEmbedder, profileBatchEmbedder };
}

beforeEach(() => {
  uninstallDeps();
  resetRagConfigForTests();
  resetIngestDepsForTests();
  resetIngestConfigForTests();
  setVersionDenseParamsForTests(null);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  headerOn(false);
});

afterEach(() => {
  uninstallDeps();
  resetRagConfigForTests();
  resetIngestDepsForTests();
  resetIngestConfigForTests();
  setVersionDenseParamsForTests(null);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the numbers file (N34-1, N34-2)', () => {
  it('the committed file parses to 150 texts and 3000 ms', () => {
    expect(versionDenseParams()).toEqual({ schemaVersion: 1, maxTextsPerRequest: 150, deadlineMs: 3000 });
  });

  it.each([
    ['an unknown key', { schema_version: 1, max_texts_per_request: 150, deadline_ms: 3000, extra: 1 }],
    ['a missing key', { schema_version: 1, max_texts_per_request: 150 }],
    ['another schema version', { schema_version: 2, max_texts_per_request: 150, deadline_ms: 3000 }],
    ['a non-integer', { schema_version: 1, max_texts_per_request: 1.5, deadline_ms: 3000 }],
    ['a cap above its bound', { schema_version: 1, max_texts_per_request: 501, deadline_ms: 3000 }],
    ['a deadline below its bound', { schema_version: 1, max_texts_per_request: 150, deadline_ms: 99 }],
    ['a deadline above its bound', { schema_version: 1, max_texts_per_request: 150, deadline_ms: 10001 }],
  ])('%s throws VersionDenseConfigError naming the file', (_label, raw) => {
    expect(() => parseVersionDenseParams(raw)).toThrow(VersionDenseConfigError);
    expect(() => parseVersionDenseParams(raw)).toThrow(/config\/rag\/version-scope-dense\.json/);
  });

  it('the test hook replaces the numbers and null restores the file', () => {
    setVersionDenseParamsForTests({ schema_version: 1, max_texts_per_request: 3, deadline_ms: 200 });
    expect(versionDenseParams().maxTextsPerRequest).toBe(3);
    setVersionDenseParamsForTests(null);
    expect(versionDenseParams()).toEqual({ schemaVersion: 1, maxTextsPerRequest: 150, deadlineMs: 3000 });
  });
});

describe('withVersionDense: pass-through (D-40)', () => {
  const legs: BackendLegs = { dense: [hit('current', { rank: 1, similarity: 0.7 })], lexical: [older('older', 1)] };

  it.each([
    ['no version scope', { versionScope: undefined }],
    ['a current version scope', { versionScope: 'current' as const }],
    ['no query vector (the term:0 call)', { denseVector: null, denseLimit: 0 }],
    ['another embedding profile (a binding leg)', { embeddingProfileId: 'scoped-profile', lexicalLimit: 0 }],
  ])('%s: the very legs object, no embedder call', async (_label, overrides) => {
    const fake = fakeDocumentEmbedder();
    installDeps({ documentEmbedder: fake.documentEmbedder });
    const wrapped = withVersionDense(backendOf(() => legs), options(createVersionDenseState()));
    const req = request(overrides as Partial<BackendSearchRequest>);
    if ('versionScope' in overrides && overrides.versionScope === undefined) delete req.versionScope;
    expect(await wrapped.search(req)).toBe(legs);
    expect(fake.calls).toHaveLength(0);
  });

  it.each([
    ['no superseded lexical row', { dense: [], lexical: [hit('current', { rank: 1 })] }],
    ['a superseded row that already carries a finite similarity', { dense: [], lexical: [older('older', 1, { similarity: 0.5 })] }],
  ])('%s: the very legs object, no embedder call', async (_label, scripted) => {
    const fake = fakeDocumentEmbedder();
    installDeps({ documentEmbedder: fake.documentEmbedder });
    const wrapped = withVersionDense(backendOf(() => scripted), options(createVersionDenseState()));
    expect(await wrapped.search(request())).toBe(scripted);
    expect(fake.calls).toHaveLength(0);
  });

  it('every member but search is the backend own', () => {
    const backend = backendOf(() => legs);
    const wrapped = withVersionDense(backend, options(createVersionDenseState()));
    expect(wrapped.id).toBe(backend.id);
    expect(wrapped.capabilities).toBe(backend.capabilities);
    expect(wrapped.searchTranslations).toBe(backend.searchTranslations);
    expect(wrapped.health).toBe(backend.health);
    expect(wrapped.isReady).toBe(backend.isReady);
    expect(wrapped.search).not.toBe(backend.search);
  });
});

describe('withVersionDense: scoring and merge', () => {
  // Vectors chosen by text so each superseded row gets a known cosine with QUERY = [1, 0].
  const VECTORS: Record<string, number[]> = { a: [0.9, Math.sqrt(1 - 0.81)], b: [0.5, Math.sqrt(0.75)], c: [0.5, Math.sqrt(0.75)] };
  const vectorFor = (text: string) => VECTORS[text.split(' ').pop()!] ?? [0, 1];

  it.each([
    ['versions all', 'all' as const],
    ['a range', { from: '2025-01-01', to: '2025-01-01' }],
  ])('under %s the superseded rows are embedded once in lexical rank order, scored and merged into dense', async (_label, versionScope) => {
    const fake = fakeDocumentEmbedder({ vectorFor });
    const fakes = querySideFakes();
    installDeps({ documentEmbedder: fake.documentEmbedder, ...fakes });
    const meta = { denseMode: 'ann' as const };
    const legs: BackendLegs = {
      dense: [hit('d1', { rank: 1, similarity: 0.95 }), hit('d2', { rank: 2, similarity: 0.6 }), hit('d3', { rank: 3, similarity: 0.5 })],
      lexical: [older('c', 1), hit('d2', { rank: 2 }), older('a', 3), older('b', 4)],
      meta,
    };
    const snapshot = structuredClone(legs);
    const state = createVersionDenseState();
    const out = await withVersionDense(backendOf(() => legs), options(state)).search(request({ versionScope, denseLimit: 5 }));

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]!.texts).toEqual(['quillet text c', 'quillet text a', 'quillet text b']);
    expect(fake.calls[0]!.profile).toBeNull();
    // a = 0.9 stands before d2 (0.6); b and c tie at 0.5 with d3 and go by chunk id: b, c, d3; the list is cut to 5.
    expect(out.dense.map((row) => row.chunkId)).toEqual(['d1', 'a', 'd2', 'b', 'c']);
    expect(out.dense.map((row) => row.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(out.dense.find((row) => row.chunkId === 'a')!.similarity).toBeCloseTo(cosine(QUERY, VECTORS.a!), 12);
    expect(out.lexical.find((row) => row.chunkId === 'a')!.similarity).toBeCloseTo(0.9, 12);
    expect(out.lexical.map((row) => row.chunkId)).toEqual(['c', 'd2', 'a', 'b']);
    expect(out.meta).toBe(meta);
    expect(legs).toEqual(snapshot);
    expect(versionDenseCounts(state)).toEqual({ version_dense_scored: 3, version_dense_over_cap: 0, version_dense_unscorable: 0, version_dense_failed: 0 });
    expect(versionDenseCode(state)).toBe(VERSION_DENSE_SERVED);
    expect(versionDenseIncomplete(state)).toBe(false);
    expect(fakes.embedder).not.toHaveBeenCalled();
    expect(fakes.profileEmbedder).not.toHaveBeenCalled();
    expect(fakes.profileBatchEmbedder).not.toHaveBeenCalled();
  });

  it('a row already in dense is not embedded again', async () => {
    const fake = fakeDocumentEmbedder();
    installDeps({ documentEmbedder: fake.documentEmbedder });
    const legs: BackendLegs = { dense: [older('x', 1, { similarity: null })], lexical: [older('x', 1), older('y', 2)] };
    await withVersionDense(backendOf(() => legs), options(createVersionDenseState())).search(request());
    expect(fake.calls[0]!.texts).toEqual(['quillet text y']);
  });
});

describe('withVersionDense: the embedded text', () => {
  const chunk = (overrides: Partial<ReembedChunk>): ReembedChunk => ({
    id: 'c1',
    documentId: 'd1',
    tenantKey: 's:default',
    content: 'quillet body text',
    sectionPath: [],
    chunkKind: 'text',
    docType: null,
    templateRow: {},
    hasGap: false,
    ...overrides,
  });

  it.each([
    ['an empty path', {}, undefined],
    ['a path of two elements', { sectionPath: ['Marrowlane', 'Dorvel'] }, undefined],
    ['an unknown document type', { docType: 'not_a_type' }, undefined],
    ['a stored attribute header', { docType: 'general' }, 'Quillet | Dorvel'],
  ])('equals the re-embed job text for %s', (_label, overrides, header) => {
    const c = chunk(overrides as Partial<ReembedChunk>);
    expect(versionDenseText({ sectionPath: c.sectionPath, content: c.content, docType: c.docType }, header)).toBe(embeddingTextOf(c, new Set(), header));
  });

  it('a document type with a header template and no stored header is unscorable; with one it is the stored header', () => {
    expect(versionDenseText({ sectionPath: [], content: 'quillet', docType: 'invoice_receipt' })).toBeNull();
    expect(versionDenseText({ sectionPath: [], content: 'quillet', docType: 'invoice_receipt' }, 'Quillet 7')).toBe('Quillet 7\nquillet');
  });

  it('an empty text is unscorable', () => {
    expect(versionDenseText({ sectionPath: [], content: '   ', docType: null })).toBeNull();
  });

  it('with RAG_ATTRIBUTE_HEADER off no header RPC is made', async () => {
    const log: RpcLog = { calls: [] };
    installDeps({ documentEmbedder: fakeDocumentEmbedder().documentEmbedder });
    await withVersionDense(backendOf(() => ({ dense: [], lexical: [older('o1', 1)] })), options(createVersionDenseState(), {}, log)).search(request());
    expect(log.calls).toHaveLength(0);
  });

  it('with RAG_ATTRIBUTE_HEADER effective one header read per scored search, with the scope key and the selected ids', async () => {
    headerOn(true);
    const log: RpcLog = { calls: [] };
    const fake = fakeDocumentEmbedder();
    installDeps({ documentEmbedder: fake.documentEmbedder });
    const legs: BackendLegs = { dense: [], lexical: [older('o1', 1), hit('cur', { rank: 2 }), older('o2', 3)] };
    const state = createVersionDenseState();
    await withVersionDense(backendOf(() => legs), options(state, { client: () => headerClient({ o2: 'Quillet header' }, log) }, log)).search(request());
    const reads = log.calls.filter((call) => call.fn === 'rag_attribute_headers');
    expect(reads).toHaveLength(1);
    expect(reads[0]!.args).toMatchObject({ p_tenant_key: 's:default', p_chunk_ids: ['o1', 'o2'] });
    expect(fake.calls[0]!.texts).toEqual(['quillet text o1', 'Quillet header\nquillet text o2']);
  });
});

describe('withVersionDense: unscorable rows, the cap and the memo', () => {
  it('a header-template row without a stored header, an empty text and a non-finite cosine are never merged and are counted', async () => {
    const fake = fakeDocumentEmbedder({ vectorFor: (text) => (text.endsWith('zero') ? [0, 0] : [0.6, 0.8]) });
    installDeps({ documentEmbedder: fake.documentEmbedder });
    const legs: BackendLegs = {
      dense: [],
      lexical: [older('tpl', 1, { docType: 'invoice_receipt' }), older('empty', 2, { content: '' }), older('zero', 3, { content: 'zero' }), older('ok', 4)],
    };
    const state = createVersionDenseState();
    const out = await withVersionDense(backendOf(() => legs), options(state)).search(request());
    expect(fake.calls[0]!.texts).toEqual(['zero', 'quillet text ok']);
    expect(out.dense.map((row) => row.chunkId)).toEqual(['ok']);
    expect(versionDenseCounts(state)).toMatchObject({ version_dense_scored: 1, version_dense_unscorable: 3, version_dense_over_cap: 0 });
    expect(versionDenseIncomplete(state)).toBe(false);
  });

  it('the cap is claimed in the order the searches were started, also when the later search returns first', async () => {
    const fake = fakeDocumentEmbedder();
    installDeps({ documentEmbedder: fake.documentEmbedder });
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const backend = backendOf(async (req) => {
      if (req.lexicalTokens[0] === 'first') {
        await firstGate;
        return { dense: [], lexical: [older('f1', 1), older('f2', 2)] };
      }
      return { dense: [], lexical: [older('s1', 1), older('s2', 2), older('s3', 3)] };
    });
    const state = createVersionDenseState();
    const wrapped = withVersionDense(backend, options(state, { maxTexts: 3 }));
    const first = wrapped.search(request({ lexicalTokens: ['first'] }));
    const second = wrapped.search(request({ lexicalTokens: ['second'] }));
    await new Promise((resolve) => setTimeout(resolve, 5));
    releaseFirst();
    await Promise.all([first, second]);
    expect(fake.calls.flatMap((call) => call.texts)).toEqual(['quillet text f1', 'quillet text f2', 'quillet text s1']);
    expect(versionDenseCounts(state)).toMatchObject({ version_dense_scored: 3, version_dense_over_cap: 2 });
  });

  it('a search whose backend call rejects gives up its turn', async () => {
    const fake = fakeDocumentEmbedder();
    installDeps({ documentEmbedder: fake.documentEmbedder });
    const backend = backendOf(async (req) => {
      if (req.lexicalTokens[0] === 'bad') throw new Error('synthetic backend failure');
      return { dense: [], lexical: [older('s1', 1)] };
    });
    const state = createVersionDenseState();
    const wrapped = withVersionDense(backend, options(state));
    const bad = wrapped.search(request({ lexicalTokens: ['bad'] }));
    const good = wrapped.search(request({ lexicalTokens: ['good'] }));
    await expect(bad).rejects.toThrow('synthetic backend failure');
    expect((await good).dense.map((row) => row.chunkId)).toEqual(['s1']);
  });

  it('a chunk returned to two searches is embedded once; each search scores it against its own query vector', async () => {
    const fake = fakeDocumentEmbedder({ vectorFor: () => [0.6, 0.8] });
    installDeps({ documentEmbedder: fake.documentEmbedder });
    const state = createVersionDenseState();
    const wrapped = withVersionDense(backendOf(() => ({ dense: [], lexical: [older('both', 1)] })), options(state));
    const one = await wrapped.search(request({ denseVector: [1, 0] }));
    const two = await wrapped.search(request({ denseVector: [0, 1] }));
    expect(fake.calls).toHaveLength(1);
    expect(one.dense[0]!.similarity).toBeCloseTo(0.6, 12);
    expect(two.dense[0]!.similarity).toBeCloseTo(0.8, 12);
    expect(versionDenseCounts(state).version_dense_scored).toBe(1);
  });
});

describe('withVersionDense: deadline, failure and abort (D-28)', () => {
  const legs: BackendLegs = { dense: [hit('cur', { rank: 1, similarity: 0.4 })], lexical: [older('o1', 1), older('o2', 2)] };

  it('an embedder slower than the deadline ends the attempt as deadline with the backend legs and an aborted signal', async () => {
    const fake = fakeDocumentEmbedder({ delayMs: 200 });
    installDeps({ documentEmbedder: fake.documentEmbedder });
    const state = createVersionDenseState();
    const out = await withVersionDense(backendOf(() => legs), options(state, { deadlineMs: 20 })).search(request());
    expect(out).toBe(legs);
    expect(fake.calls[0]!.signal.aborted).toBe(true);
    expect(versionDenseCode(state)).toBe(VERSION_DENSE_DEADLINE);
    expect(versionDenseCounts(state).version_dense_failed).toBe(2);
    expect(versionDenseIncomplete(state)).toBe(true);
  });

  it('with the stage budget nearly spent since the first call the attempt ends before the deadline', async () => {
    const fake = fakeDocumentEmbedder({ delayMs: 300 });
    installDeps({ documentEmbedder: fake.documentEmbedder });
    let clock = 0;
    const state = createVersionDenseState();
    const wrapped = withVersionDense(backendOf(() => legs), options(state, { deadlineMs: 3000, stageBudgetMs: 1000, now: () => clock }));
    await wrapped.search(request({ versionScope: 'current' }));
    clock = 990;
    const started = Date.now();
    const out = await wrapped.search(request());
    expect(Date.now() - started).toBeLessThan(250);
    expect(out).toBe(legs);
    expect(versionDenseCode(state)).toBe(VERSION_DENSE_DEADLINE);
  });

  it.each([
    ['the embedder rejects', { fail: true }, {}],
    ['fewer vectors than texts', { drop: 1 }, {}],
    ['a vector of another length', { vectorFor: () => [1, 0, 0] }, {}],
  ])('%s: failed, the backend legs, no second attempt', async (_label, embedderOptions, extra) => {
    const fake = fakeDocumentEmbedder(embedderOptions);
    installDeps({ documentEmbedder: fake.documentEmbedder });
    const state = createVersionDenseState();
    const wrapped = withVersionDense(backendOf(() => legs), options(state, extra));
    expect(await wrapped.search(request())).toBe(legs);
    expect(versionDenseCode(state)).toBe(VERSION_DENSE_FAILED);
    expect(versionDenseIncomplete(state)).toBe(true);
    await wrapped.search(request());
    expect(fake.calls).toHaveLength(1);
  });

  it('a reported model that is not the serving profile model fails', async () => {
    const profile = { id: 'p-1', provider: 'openai', model: 'text-embedding-3-small', dims: 2, storage: 'vector' } as unknown as EmbeddingProfile;
    const fake = fakeDocumentEmbedder({ model: 'another-model' });
    installDeps({ documentEmbedder: fake.documentEmbedder });
    const state = createVersionDenseState();
    const out = await withVersionDense(backendOf(() => legs), options(state, { servingProfile: profile, servingProfileId: 'p-1' })).search(
      request({ embeddingProfileId: 'p-1' }),
    );
    expect(out).toBe(legs);
    expect(fake.calls[0]!.profile).toBe(profile);
    expect(versionDenseCode(state)).toBe(VERSION_DENSE_FAILED);
  });

  it('a header read error fails the attempt with no embedder call', async () => {
    headerOn(true);
    const log: RpcLog = { calls: [] };
    const fake = fakeDocumentEmbedder();
    installDeps({ documentEmbedder: fake.documentEmbedder });
    const state = createVersionDenseState();
    const out = await withVersionDense(backendOf(() => legs), options(state, { client: () => headerClient({}, log, true) }, log)).search(request());
    expect(out).toBe(legs);
    expect(fake.calls).toHaveLength(0);
    expect(versionDenseCode(state)).toBe(VERSION_DENSE_FAILED);
  });

  it('an aborted request signal is rethrown', async () => {
    const controller = new AbortController();
    installDeps({
      documentEmbedder: async (_texts, { signal }) => {
        controller.abort(new Error('request aborted'));
        signal.throwIfAborted();
        return { vectors: [], model: null };
      },
    });
    await expect(withVersionDense(backendOf(() => legs), options(createVersionDenseState())).search(request({ signal: controller.signal }))).rejects.toThrow(
      'request aborted',
    );
  });

  it('the code is undefined before any attempt; failed wins over deadline, which wins over served', () => {
    const state = createVersionDenseState();
    expect(versionDenseCode(state)).toBeUndefined();
    expect(Object.keys(versionDenseCounts(state)).sort()).toEqual([
      'version_dense_failed',
      'version_dense_over_cap',
      'version_dense_scored',
      'version_dense_unscorable',
    ]);
    state.outcomes.push('served');
    expect(versionDenseCode(state)).toBe(VERSION_DENSE_SERVED);
    state.outcomes.push('deadline');
    expect(versionDenseCode(state)).toBe(VERSION_DENSE_DEADLINE);
    state.outcomes.push('failed');
    expect(versionDenseCode(state)).toBe(VERSION_DENSE_FAILED);
  });
});

describe('the default documentEmbedder', () => {
  it('a bge-m3 profile in sidecar mode with no sidecar rejects with embedding_sidecar_unavailable and reaches no host', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    installDeps({ ragEnv: () => ({ RAG_BGE_M3_SERVING: 'sidecar' }) });
    const profile = { id: 'bge-m3-1024', provider: 'bge-m3', model: 'BAAI/bge-m3', dims: 1024, storage: 'halfvec' } as unknown as EmbeddingProfile;
    const error = await getRagDeps()
      .documentEmbedder(['quillet'], { signal: new AbortController().signal, profile })
      .catch((caught: unknown) => caught);
    expect((error as { code?: string }).code).toBe('embedding_sidecar_unavailable');
    expect(fetchSpy).not.toHaveBeenCalled();

    const state = createVersionDenseState();
    const legs: BackendLegs = { dense: [], lexical: [older('o1', 1)] };
    const out = await withVersionDense(backendOf(() => legs), options(state, { servingProfile: profile, servingProfileId: profile.id })).search(
      request({ embeddingProfileId: profile.id }),
    );
    expect(out).toBe(legs);
    expect(versionDenseCode(state)).toBe(VERSION_DENSE_FAILED);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
