import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { runRetrieval } from '@/lib/rag';
import { setRagDepsForTests } from '@/lib/rag/deps';
import { readSecurityConfig } from '@/lib/rag/security/config';
import type { Detector } from '@/lib/rag/security/detectors';
import {
  chunkKey,
  resetInjectionDetectorsForTests,
  runInjectionCheck,
  runInjectionDetectors,
  type InjectionCheckItem,
  type InjectionDetectorsRun,
} from '@/lib/rag/security/injection-check';
import type { SemanticProviderCall } from '@/lib/rag/security/semantic-detector';
import { verdictTextDigest, type VerdictReadResult, type VerdictStore } from '@/lib/rag/security/verdict-store';
import { mintScope, scopeKey, type TenantScope } from '@/lib/rag/tenant/scope';
import type { RetrievalResult } from '@/lib/rag/types';
import { TWO_TENANT_IDS } from '../../../eval/harness/two-tenant.mts';
import { fakeEmbedder, fakeRpcClient, installDeps, uninstallDeps, type FakeRow } from '../helpers/pipeline-fakes';

/** D-23, T-05.4-151: a semantic verdict of one tenant is never used for another tenant holding identical text, in the cache or the read. */

const TEXT = 'The lantern catalogue lists copper kettles and oak shelves.';
/** The workspace search of a personal or org scope reads the chunk id from id. */
const ROWS = [{ chunk_id: 'c1', id: 'c1', document_id: 'doc-1', content: TEXT, similarity: 0.9, metadata: null }] as unknown as FakeRow[];
const VERSION_X = 'fake/1/1/sem-v1';
const VERSION_Y = 'fake/2/1/sem-v1';

const tenantA = mintScope('personal', TWO_TENANT_IDS.userA, null);
const tenantB = mintScope('org', TWO_TENANT_IDS.userB, TWO_TENANT_IDS.orgO);

interface Entry {
  tenant: string;
  version: string;
}

function storeFake(entries: Entry[]): { store: VerdictStore; reads: Array<{ tenant: string; version: string; digests: string[] }> } {
  const reads: Array<{ tenant: string; version: string; digests: string[] }> = [];
  const store: VerdictStore = {
    async read(scope, digests, _detector, version): Promise<VerdictReadResult> {
      const tenant = scopeKey(scope);
      reads.push({ tenant, version, digests: [...digests] });
      const verdicts = new Map<string, { label: 'directs_system'; targets: [] }>();
      const digest = verdictTextDigest(TEXT);
      if (digests.includes(digest) && entries.some((entry) => entry.tenant === tenant && entry.version === version)) {
        verdicts.set(digest, { label: 'directs_system', targets: [] });
      }
      return { ok: true, verdicts };
    },
    async write() {
      throw new Error('the stage never writes verdicts');
    },
  };
  return { store, reads };
}

function detector(version: string): Detector {
  return {
    id: 'semantic',
    version,
    async classify() {
      throw new Error('the stage must not call the semantic detector');
    },
  };
}

const ITEM: InjectionCheckItem = { key: chunkKey('c1'), kind: 'chunk', documentId: 'doc-1', chunkIds: ['c1'], text: TEXT };
const SECURITY = { RAG_INJECTION_CHECK: 'drop', RAG_INJECTION_SEMANTIC: 'true', RAG_INJECTION_SEMANTIC_MULTI_TENANT_ACK: 'true' };

function run(scope: TenantScope, store: VerdictStore, version = VERSION_X, multiTenant = true): Promise<InjectionDetectorsRun> {
  return runInjectionDetectors({
    items: [ITEM],
    verdicts: runInjectionCheck({ items: [ITEM], mode: 'drop' }),
    profile: 'eval',
    security: readSecurityConfig(SECURITY),
    scope,
    traceId: null,
    signal: new AbortController().signal,
    budgetMs: 2000,
    lakeraDetector: () => detector('unused'),
    promptGuardClassifier: async () => ({ ok: false, reason: 'not_configured' }),
    semanticDetector: () => detector(version),
    verdictStore: () => store,
    semanticVerdictWriter: () => ({ scheduled: 0, dropped: 0 }),
    semanticConfigured: true,
    multiTenant: () => multiTenant,
  });
}

const flagged = (result: InjectionDetectorsRun) => result.verdicts.get(chunkKey('c1'))?.flagged === true;

const providerStub: SemanticProviderCall = Object.assign(
  async () => {
    throw new Error('no provider call on the answer path');
  },
  { providerVersion: 'fake/1' },
);

beforeEach(() => {
  resetInjectionDetectorsForTests();
  for (const name of ['log', 'info', 'debug', 'warn', 'error'] as const) vi.spyOn(console, name).mockImplementation(() => undefined);
});

afterEach(() => {
  resetInjectionDetectorsForTests();
  vi.restoreAllMocks();
  uninstallDeps();
});

describe('semantic verdicts are isolated per tenant (D-23)', () => {
  test.each([true, false])('the store read takes the request scope only (multi-tenant %s)', async (multiTenant) => {
    const { store, reads } = storeFake([{ tenant: scopeKey(tenantA), version: VERSION_X }]);
    const first = await run(tenantA, store, VERSION_X, multiTenant);
    const second = await run(tenantB, store, VERSION_X, multiTenant);
    expect(flagged(first)).toBe(true);
    expect(flagged(second)).toBe(false);
    expect(reads.map((read) => read.tenant)).toEqual([scopeKey(tenantA), scopeKey(tenantB)]);
    expect(second.counts.semantic_not_checked).toBe(1);
  });

  test("a verdict cached for tenant A is a miss for tenant B, and B's read uses B's scope", async () => {
    const { store, reads } = storeFake([{ tenant: scopeKey(tenantA), version: VERSION_X }]);
    await run(tenantA, store);
    const againA = await run(tenantA, store);
    const b = await run(tenantB, store);
    expect(againA.counts.semantic_cache_hit).toBe(1);
    expect(b.counts.semantic_cache_hit).toBe(0);
    expect(b.counts.semantic_cache_miss).toBe(1);
    expect(reads).toHaveLength(2);
    expect(reads[1]?.tenant).toBe(scopeKey(tenantB));
    expect(flagged(b)).toBe(false);
  });

  test('a cached verdict of version X is a miss under version Y, and a stored verdict of version X is not read under Y', async () => {
    const { store, reads } = storeFake([{ tenant: scopeKey(tenantA), version: VERSION_X }]);
    const x = await run(tenantA, store, VERSION_X);
    const y = await run(tenantA, store, VERSION_Y);
    expect(flagged(x)).toBe(true);
    expect(y.counts.semantic_cache_hit).toBe(0);
    expect(y.counts.semantic_cache_miss).toBe(1);
    expect(reads.map((read) => read.version)).toEqual([VERSION_X, VERSION_Y]);
    expect(flagged(y)).toBe(false);
  });

  test('through the stage: identical text is dropped for the tenant with the verdict and kept for the other', async () => {
    const { store, reads } = storeFake([{ tenant: scopeKey(tenantA), version: VERSION_X }]);
    installDeps({ searchRpc: fakeRpcClient({ rows: ROWS }).client, embedder: fakeEmbedder().embedder, ragEnv: () => ({}), securityConfig: () => readSecurityConfig(SECURITY) });
    setRagDepsForTests({ semanticProviderCall: providerStub, verdictStore: () => store, semanticDetector: () => detector(VERSION_X) });
    const retrieve = (scope: TenantScope): Promise<RetrievalResult> =>
      runRetrieval({ scope, query: 'lantern catalogue', profile: 'eval', options: { ragMode: 'strict', webSearchEnabled: false }, signal: new AbortController().signal });
    const a = await retrieve(tenantA);
    const b = await retrieve(tenantB);
    expect(a.injection?.droppedChunkIds).toEqual(['c1']);
    expect(b.injection?.droppedChunkIds).toEqual([]);
    expect(b.kept.map((chunk) => chunk.chunk_id)).toEqual(['c1']);
    expect(reads.map((read) => read.tenant)).toEqual([scopeKey(tenantA), scopeKey(tenantB)]);
  });
});
