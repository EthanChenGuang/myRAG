import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runRetrieval } from '@/lib/rag';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { RetrievalBackendError } from '@/lib/rag/backend/supabase-rpc';
import type { BackendLegs, RetrievalBackend } from '@/lib/rag/backend/types';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { resetRagConfigForTests, type StageName } from '@/lib/rag/config';
import type { LoadedReferenceRules } from '@/lib/rag/references/load';
import type { ReferenceLookupArgs, ReferenceLookupRow } from '@/lib/rag/references/lookup';
import type { ReferenceMatchVerdict } from '@/lib/rag/references/match';
import {
  REFERENCE_RESOLVE_TIMEOUT,
  REFERENCE_RULES_NONE,
  referenceStateDigest,
  runReferenceResolveStage,
  type ReferenceResolveDeps,
} from '@/lib/rag/references/resolve';
import { accessRpcArgs, type ScopeAccessFilter } from '@/lib/rag/tenant/access-filter';
import { scopeKey } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { RetrievalResult, RunRetrievalInput, StageRecord } from '@/lib/rag/types';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { hit } from '../fusion/helpers';
import { adminWithRpc, fakeAssemblyAdmin, fakeRpcClient, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';
import { SCOPE_SINGLE } from '../cache/fixtures';

/** Invented neutral nouns only. */
const QUESTION = 'What does block 2, item 3.1 of the Ferrow Handbook say?';
const SECOND_SPELLING = 'What does the Ferrow Handbook item 3.1 in block 2 say?';
const DOC_ID = '00000000-0000-4000-8000-000000091301';
const CHUNK_ID = '00000000-0000-4000-8000-0000000913c1';
const CHUNK_ID_2 = '00000000-0000-4000-8000-0000000913c2';

const RULES = {
  key_template: '{doc}/{block}/{item}',
  document_key_attribute: 'doc_code',
  reference_patterns: [
    { name: 'forward', pattern: 'block (?<block>[0-9][0-9.]*), item (?<item>[0-9][0-9.]*) of (?:the )?(?<doc>[A-Z][a-z]+ [A-Z][a-z]+|[A-Z]{2,4})', flags: 'u' },
    { name: 'inverse', pattern: 'the (?<doc>[A-Z][a-z]+ [A-Z][a-z]+) item (?<item>[0-9][0-9.]*) in block (?<block>[0-9][0-9.]*)', flags: 'u' },
    { name: 'bare', pattern: 'item (?<item>[0-9][0-9.]*) of block (?<block>[0-9][0-9.]*)', flags: 'u' },
    { name: 'listed', pattern: '(?<doc>Ref [A-Z]) block (?<block>[0-9][0-9.]*)', flags: 'u' },
  ],
  unit_patterns: [
    { name: 'block', pattern: '^Block (?<block>[0-9][0-9.]*)', flags: 'u' },
    { name: 'item', pattern: '^Item (?<item>[0-9][0-9.]*)', flags: 'u' },
  ],
};

function loaded(over: Partial<Extract<LoadedReferenceRules, { kind: 'rules' }>> = {}): LoadedReferenceRules {
  return {
    kind: 'rules',
    tenantKey: scopeKey(SCOPE_SINGLE),
    rules: RULES as never,
    levels: ['block', 'item'],
    version: 1,
    rulesDigest: 'd'.repeat(64),
    aliasesDigest: 'e'.repeat(64),
    aliasCount: 0,
    droppedPatterns: 0,
    aliases: new Map(),
    ...over,
  };
}

function row(refIndex: number, chunkId: string, docKey = 'ferrow handbook', unitPath = ['block=2', 'item=3.1']): ReferenceLookupRow {
  return {
    ref_index: refIndex,
    match_kind: 'exact',
    match_depth: unitPath.length,
    doc_key: docKey,
    unit_path: unitPath,
    chunk_id: chunkId,
    document_id: DOC_ID,
    content: 'neutral unit body',
    metadata: null,
    chunk_index: 0,
    doc_type: null,
    language: null,
    parent_id: null,
    section_path: null,
    chunk_kind: null,
    document_filename: null,
    document_created_at: null,
    document_metadata: null,
    document_content_preview: null,
    dup_cluster_id: null,
    is_current: true,
    document_version: 1,
  };
}

type MatchMode = 'real' | 'timeout' | 'hang' | 'error';
type LookupMode = 'rows' | 'empty' | 'error';

const state: {
  rules: LoadedReferenceRules;
  matchMode: MatchMode;
  lookupMode: LookupMode;
  lookupRows: ReferenceLookupRow[];
  lookups: ReferenceLookupArgs[];
  matches: string[][];
  terminology: Map<string, string[]>;
} = {
  rules: loaded(),
  matchMode: 'real',
  lookupMode: 'rows',
  lookupRows: [],
  lookups: [],
  matches: [],
  terminology: new Map(),
};

vi.mock('@/lib/rag/references/load', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/rag/references/load')>();
  return { ...original, loadReferenceRules: async () => state.rules };
});

vi.mock('@/lib/rag/terminology/aliases', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/rag/terminology/aliases')>();
  return { ...original, getTerminologyAliasMap: async () => ({ version: 's1', map: state.terminology }) };
});

vi.mock('@/lib/rag/references/lookup', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/rag/references/lookup')>();
  return {
    ...original,
    lookupReferences: async (args: ReferenceLookupArgs) => {
      state.lookups.push(args);
      if (state.lookupMode === 'error') throw new RetrievalBackendError(original.REFERENCE_LOOKUP_RPC, 'XX000');
      if (state.lookupMode === 'empty') return [];
      return state.lookupRows;
    },
  };
});

vi.mock('@/lib/rag/references/match', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/rag/references/match')>();
  return {
    ...original,
    matchReferences: async (rules: unknown, inputs: readonly string[], options: { signal?: AbortSignal }): Promise<ReferenceMatchVerdict> => {
      state.matches.push([...inputs]);
      if (state.matchMode === 'timeout') return { kind: 'timeout' };
      if (state.matchMode === 'error') return { kind: 'error', error: 'worker_failed' };
      if (state.matchMode === 'hang') {
        return new Promise<never>((_resolve, reject) => {
          options.signal?.addEventListener('abort', () => reject(options.signal?.reason), { once: true });
        });
      }
      return original.matchReferences(rules as never, inputs, options as never);
    },
  };
});

const ACCESS: ScopeAccessFilter = { mode: 'keys', keys: ['all', 'g:00000000-0000-4000-8000-0000000913aa'], setHash: 'f'.repeat(64) };

function spec(timeoutMs = 2000) {
  return { name: 'reference_resolve' as StageName, enabled: true, timeoutMs, onFail: 'skip' as const };
}

async function stage(standalone: string, original = standalone, deps: Partial<ReferenceResolveDeps> = {}) {
  const collector = createTraceCollector({ profile: 'chat', tenantKey: scopeKey(SCOPE_SINGLE) });
  const outcome = await runReferenceResolveStage({
    standalone,
    original,
    scope: SCOPE_SINGLE,
    access: ACCESS,
    spec: spec(),
    signal: new AbortController().signal,
    collector,
    deps: { client: () => fakeRpcClient().client, ...deps },
  });
  return { outcome, record: collector.stages().find((r) => r.name === 'reference_resolve') };
}

interface RunOptions {
  env?: Record<string, string>;
  keys?: boolean;
  attributes?: 'hard' | null;
  profile?: RunRetrievalInput['profile'];
  query?: string;
}

async function run(options: RunOptions = {}) {
  resetRagConfigForTests();
  resetActiveChunkingProfilesForTests();
  resetV2StartupForTests();
  installDeps({
    embedder: async () => [0.1, 0.2, 0.3],
    adminClient: adminWithRpc(fakeRpcClient().client, fakeAssemblyAdmin()),
    ragEnv: () => ({
      RAG_PIPELINE: 'v2',
      RAG_LEXICAL_SEARCH: 'false',
      RAG_RERANKER: 'none',
      ...(options.keys === false ? {} : { RAG_REFERENCE_KEYS: 'true' }),
      ...(options.attributes ? { RAG_DOC_ATTRIBUTES: 'true', RAG_ATTRIBUTE_FILTER: options.attributes } : {}),
      ...options.env,
    }),
  });
  const backend: RetrievalBackend = {
    id: 'pgvector',
    async search() {
      return { dense: [hit('chunk-1', { rank: 1, similarity: 0.9, documentId: DOC_ID, chunkIndex: 0 })], lexical: [] } satisfies BackendLegs;
    },
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
  setRetrievalBackendForTests(backend);
  await verifyV2Startup();
  const profile = options.profile ?? 'chat';
  const collector = createTraceCollector({ profile, tenantKey: scopeKey(SCOPE_SINGLE) });
  const result: RetrievalResult = await runRetrieval({
    scope: SCOPE_SINGLE,
    query: options.query ?? QUESTION,
    profile,
    options: { ragMode: 'strict', webSearchEnabled: false, maxResults: 25 },
    signal: new AbortController().signal,
    trace: collector,
  });
  const stages = collector.stages();
  return { result, stages, record: stages.find((r) => r.name === 'reference_resolve') };
}

function untimed(record: StageRecord | undefined) {
  if (!record) return record;
  const { startedAt: _s, endedAt: _e, latency_ms: latency, ...rest } = record as StageRecord & { startedAt?: number; endedAt?: number; latency_ms?: number };
  return latency === undefined ? rest : { ...rest, latency_ms: 0 };
}

describe('reference_resolve stage (09-13, CAP-08)', () => {
  beforeEach(() => {
    state.rules = loaded();
    state.matchMode = 'real';
    state.lookupMode = 'rows';
    state.lookupRows = [row(0, CHUNK_ID), row(0, CHUNK_ID_2)];
    state.lookups = [];
    state.matches = [];
    state.terminology = new Map();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRetrievalBackendForTests();
    resetRagConfigForTests();
    resetV2StartupForTests();
    vi.restoreAllMocks();
  });

  describe('Task 1: one reference resolved end to end', () => {
    it('matches in the worker, sends one lookup with the named unit, keeps the rows', async () => {
      const { outcome, record } = await stage(QUESTION);
      expect(state.lookups).toHaveLength(1);
      expect(state.lookups[0]!.refs).toEqual([{ names: ['ferrow handbook'], unit_path: ['block=2', 'item=3.1'] }]);
      expect(state.lookups[0]!.limit).toBe(10);
      expect(outcome?.rows.map((r) => r.chunk_id)).toEqual([CHUNK_ID, CHUNK_ID_2]);
      expect(outcome?.counts).toMatchObject({ matched: 1, resolved: 1, unresolved: 0, rows: 2 });
      expect(record?.status).toBe('ok');
      expect((record as unknown as { candidates_out: number }).candidates_out).toBe(2);
    });

    it('sends the access arguments of the filter passed in and the scope as tenant', async () => {
      const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
      const client = {
        rpc(fn: string, args: Record<string, unknown>) {
          calls.push({ fn, args });
          const request = {
            abortSignal: () => request,
            then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [row(0, CHUNK_ID)], error: null }).then(resolve),
          };
          return request;
        },
      };
      const { lookupReferences } = await vi.importActual<typeof import('@/lib/rag/references/lookup')>('@/lib/rag/references/lookup');
      await stage(QUESTION, QUESTION, { client: () => client as never, lookup: lookupReferences });
      expect(calls).toHaveLength(1);
      expect(calls[0]!.fn).toBe('rag_reference_lookup');
      expect(calls[0]!.args).toMatchObject({ p_tenant_key: scopeKey(SCOPE_SINGLE).toLowerCase(), p_limit: 10, ...accessRpcArgs(ACCESS) });
      expect(calls[0]!.args.p_refs).toEqual([{ names: ['ferrow handbook'], unit_path: ['block=2', 'item=3.1'] }]);
      expect(Object.keys(calls[0]!.args)).not.toContain('p_version_scope');
    });

    it('a terminology alias of the document name adds its canonicals to the names', async () => {
      state.terminology = new Map([['ferrow handbook', ['fh manual']]]);
      await stage(QUESTION);
      expect(state.lookups[0]!.refs).toEqual([{ names: ['ferrow handbook', 'fh manual'], unit_path: ['block=2', 'item=3.1'] }]);
    });

    it('the standalone and the original holding the same reference give one entry', async () => {
      await stage(QUESTION, SECOND_SPELLING);
      expect(state.matches).toEqual([[QUESTION, SECOND_SPELLING]]);
      expect(state.lookups[0]!.refs).toHaveLength(1);
    });
  });

  describe('Task 2: the hash block, the counts, nothing while off', () => {
    it('switch off: no record, no worker call, no lookup; attribute records as before', async () => {
      const off = await run({ keys: false });
      expect(off.record).toBeUndefined();
      expect(state.matches).toHaveLength(0);
      expect(state.lookups).toHaveLength(0);
      expect(untimed(off.stages.find((r) => r.name === 'attribute_resolve'))).toEqual({
        name: 'attribute_resolve',
        status: 'disabled',
        reason: 'disabled',
        candidates_in: null,
        candidates_out: null,
        latency_ms: 0,
        rules: [],
      });
      const offAttr = await run({ keys: false, attributes: 'hard' });
      const onAttr = await run({ keys: true, attributes: 'hard', query: 'a question naming no reference' });
      const attrOff = untimed(offAttr.stages.find((r) => r.name === 'attribute_resolve'));
      expect(attrOff).toMatchObject({ name: 'attribute_resolve' });
      expect(untimed(onAttr.stages.find((r) => r.name === 'attribute_resolve'))).toEqual(attrOff);
    });

    it('switch on, voice profile: no record, no worker call, no lookup', async () => {
      const voice = await run({ profile: 'voice' });
      expect(voice.record).toBeUndefined();
      expect(state.matches).toHaveLength(0);
      expect(state.lookups).toHaveLength(0);
    });

    it('a tenant without a rule set: ok, zero counts, reference_rules_none, hash of the switch-off run', async () => {
      state.rules = { kind: 'none' };
      const off = await run({ keys: false });
      const on = await run();
      expect(on.record?.status).toBe('ok');
      expect(on.record?.detail).toBe(REFERENCE_RULES_NONE);
      expect(Object.values(on.record?.counts ?? {}).every((value) => value === 0)).toBe(true);
      expect(state.matches).toHaveLength(0);
      expect(state.lookups).toHaveLength(0);
      expect(on.result.retrievalConfigHash).toBe(off.result.retrievalConfigHash);
      expect(on.result.status).toBe(off.result.status);
    });

    it('a rule set without a reference pattern reads as none', async () => {
      state.rules = loaded({ rules: { ...RULES, reference_patterns: [] } as never });
      const on = await run();
      expect(on.record?.detail).toBe(REFERENCE_RULES_NONE);
      expect(state.matches).toHaveLength(0);
    });

    it('a matched reference the lookup returns nothing for: unresolved, no block, the switch-off hash', async () => {
      state.lookupMode = 'empty';
      const off = await run({ keys: false });
      const on = await run();
      expect(on.record?.counts).toMatchObject({ matched: 1, resolved: 0, unresolved: 1, rows: 0 });
      expect(on.result.retrievalConfigHash).toBe(off.result.retrievalConfigHash);
      expect(on.result.status).toBe(off.result.status);
      expect(on.result.candidates.map((c) => c.chunk_id)).toEqual(off.result.candidates.map((c) => c.chunk_id));
    });

    it('rows give reference:sha256 state; two spellings with the same keys give the same hash', async () => {
      const off = await run({ keys: false });
      const first = await run();
      const second = await run({ query: SECOND_SPELLING });
      expect(first.record?.counts).toMatchObject({ resolved: 1, rows: 2 });
      expect(first.result.retrievalConfigHash).not.toBe(off.result.retrievalConfigHash);
      expect(second.result.retrievalConfigHash).toBe(first.result.retrievalConfigHash);
      expect(referenceStateDigest(state.lookupRows)).toMatch(/^reference:sha256:[0-9a-f]{64}$/);
      state.lookupRows = [row(0, CHUNK_ID, 'ferrow handbook', ['block=2', 'item=3.2'])];
      const other = await run();
      expect(other.result.retrievalConfigHash).not.toBe(first.result.retrievalConfigHash);
    });

    it('the digest is the same for the same keys in any order and spelling of chunk', () => {
      const a = referenceStateDigest([row(0, CHUNK_ID), row(1, CHUNK_ID_2, 'zz', ['block=1'])]);
      const b = referenceStateDigest([row(0, CHUNK_ID_2, 'zz', ['block=1']), row(0, CHUNK_ID), row(2, CHUNK_ID)]);
      expect(a).toBe(b);
      expect(referenceStateDigest([])).toBeNull();
    });

    it('nine references in one question: eight are sent, the ninth is capped', async () => {
      const question = Array.from({ length: 9 }, (_, i) => `Ref ${String.fromCharCode(65 + i)} block ${i + 1}`).join('; ');
      state.lookupMode = 'empty';
      const { outcome } = await stage(question);
      expect(state.lookups[0]!.refs).toHaveLength(8);
      expect(outcome?.counts).toMatchObject({ matched: 8, capped: 1, unresolved: 8 });
    });

    it('an unresolved reference whose name is an imported alias of two document keys counts ambiguous', async () => {
      state.lookupMode = 'empty';
      state.rules = loaded({ aliases: new Map([['ferrow handbook', ['k-one', 'k-two']]]) });
      const { outcome } = await stage(QUESTION);
      expect(outcome?.counts).toMatchObject({ ambiguous: 1, unresolved: 1 });
    });
  });

  describe('Task 3: unresolved changes nothing; timeouts and failures', () => {
    it('a reference without a document name is doc_missing and not looked up', async () => {
      const { outcome } = await stage('Read item 3.1 of block 2 please');
      expect(outcome?.counts).toMatchObject({ doc_missing: 1, matched: 0 });
      expect(state.lookups).toHaveLength(0);
    });

    it('worker timeout: degraded, reference_resolve_timeout, timeouts 1, no lookup, skipped state, degraded result', async () => {
      state.matchMode = 'timeout';
      const ok = await run();
      expect(ok.record?.status).toBe('degraded');
      expect(ok.record?.detail).toBe(REFERENCE_RESOLVE_TIMEOUT);
      expect(ok.record?.counts).toMatchObject({ timeouts: 1, rows: 0 });
      expect(state.lookups).toHaveLength(0);
      expect(ok.result.status).toBe('degraded');
      const off = await run({ keys: false });
      state.matchMode = 'error';
      const failed = await run();
      expect(ok.result.retrievalConfigHash).not.toBe(off.result.retrievalConfigHash);
      expect(ok.result.retrievalConfigHash).toBe(failed.result.retrievalConfigHash);
    });

    it('a matcher that never answers: the stage deadline ends it, skipped with reason timeout', async () => {
      state.matchMode = 'hang';
      const hang = await run({ env: { RAG_STAGE_TIMEOUTS: 'reference_resolve=150' } });
      expect(hang.record?.status).toBe('skipped');
      expect(hang.record?.reason).toBe('timeout');
      expect(hang.result.status).toBe('degraded');
      const off = await run({ keys: false });
      expect(hang.result.retrievalConfigHash).not.toBe(off.result.retrievalConfigHash);
    });

    it('a lookup error: skipped with reason failed, no rows', async () => {
      state.lookupMode = 'error';
      const failed = await run();
      expect(failed.record?.status).toBe('skipped');
      expect(failed.record?.reason).toBe('failed');
      expect(failed.result.status).toBe('degraded');
    });

    it('no log line or record holds a spelling, the document name, a marker or the question text', async () => {
      const lines: string[] = [];
      for (const method of ['log', 'warn', 'error', 'info'] as const) {
        vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
          lines.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
        });
      }
      await run();
      state.lookupMode = 'error';
      const failed = await run();
      const serialized = JSON.stringify(failed.stages) + lines.join('\n');
      for (const needle of ['Ferrow', 'ferrow', 'Handbook', 'block=2', 'item=3.1', QUESTION]) expect(serialized).not.toContain(needle);
    });
  });
});
