import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadRagConfig, resetRagConfigForTests, type RagConfig } from '@/lib/rag/config';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { setRagDepsForTests } from '@/lib/rag/deps';
import { runRetrieval } from '@/lib/rag';
import { mintScope } from '@/lib/rag/tenant/scope';
import { resetRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import type { Profile } from '@/lib/rag/types';
import { resetV2StartupForTests, verifyV2Startup } from '@/lib/rag/v2/startup';
import { PYTHON_CORE_UNSUPPORTED_CODES, type RetrievalCoreDelegate } from '@/lib/rag/v2/python-core';
import {
  parsePythonRuntimeCapabilities,
  PYTHON_RUNTIME_CAPABILITY_VERSION,
  PYTHON_RUNTIME_FEATURE_CODES,
  PYTHON_RUNTIME_UNSUPPORTED_CODES,
  pythonRuntimeCapabilities,
  pythonRuntimeSupports,
  type PythonRuntimeRequest,
} from '@/lib/rag/v2/python-capabilities';
import { PYTHON_RANK_TS_CODES, pythonRankPlan, type PythonRankDecision } from '@/lib/rag/v2/stages/rank';
import type { SearchStagesInput } from '@/lib/rag/v2/stages/search';
import { fakeEmbedder, fakeRpcClient, installDeps, uninstallDeps } from '../helpers/pipeline-fakes';

// Plan 08-24 (PYR-04, D-35): the capability declaration and the pure check. The search input is captured from a real eval request.
const captured = vi.hoisted(() => ({ inputs: [] as unknown[] }));
vi.mock('@/lib/rag/v2/python-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/v2/python-core')>();
  return {
    ...actual,
    runPythonRetrievalCore: (ctx: SearchStagesInput) => {
      captured.inputs.push(ctx);
      throw new actual.PythonCoreReplyError('captured');
    },
  };
});

const REPO_ROOT = path.resolve(__dirname, '../../..');
const CAPABILITY_FILE = path.join(REPO_ROOT, 'config/rag/python-runtime-capabilities.json');
const BASE_ENV = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none' } as const;
const scope = mintScope('single', null, null);
const neverCalled: RetrievalCoreDelegate = async () => {
  throw new Error('not called');
};

beforeEach(() => {
  uninstallDeps();
  resetRagConfigForTests();
  resetV2StartupForTests();
  resetActiveChunkingProfilesForTests();
  captured.inputs = [];
  installDeps({ embedder: fakeEmbedder().embedder, searchRpc: fakeRpcClient({ rows: [] }).client, ragEnv: () => ({ ...BASE_ENV }) });
  resetRetrievalBackendForTests();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  uninstallDeps();
  resetRetrievalBackendForTests();
  vi.restoreAllMocks();
});

/** The all-off v2 search input, as the pipeline built it after the query stages, with profile chat. */
async function baseSearch(): Promise<SearchStagesInput> {
  setRagDepsForTests({ retrievalCore: neverCalled });
  await verifyV2Startup({ icuSegmentsChinese: () => true });
  captured.inputs = [];
  await runRetrieval({ scope, query: 'neutral sample question', profile: 'eval', options: {}, signal: new AbortController().signal }).catch(
    () => undefined,
  );
  expect(captured.inputs).toHaveLength(1);
  return { ...(captured.inputs[0] as SearchStagesInput), profile: 'chat' };
}

function withConfig(search: SearchStagesInput, env: Record<string, string>): SearchStagesInput {
  resetRagConfigForTests();
  const config: RagConfig = loadRagConfig({ ...BASE_ENV, ...env });
  return { ...search, config };
}

function rankOf(search: SearchStagesInput): PythonRankDecision {
  return pythonRankPlan({
    input: search.input,
    config: search.config,
    profile: search.profile,
    embedding: search.embedding,
    queryLanguage: null,
    stageOverrides: search.stageOverrides,
    variants: search.variants,
  });
}

function request(search: SearchStagesInput, rank: PythonRankDecision = rankOf(search)): PythonRuntimeRequest {
  return { search, rank };
}

const HOSTED: PythonRankDecision = {
  kind: 'python',
  plan: {
    wire: { rerank: { action: 'call' } },
    rerankOutput: { status: 'call', provider: 'cohere', model: 'fixture-model' },
    translatedFloor: false,
  } as never,
};

describe('python-runtime-capabilities.json (plan 08-24)', () => {
  it('has an integer version, supported and unsupported lists with descriptions', () => {
    const raw = JSON.parse(fs.readFileSync(CAPABILITY_FILE, 'utf8'));
    const parsed = parsePythonRuntimeCapabilities(raw);
    expect(parsed.version).toBe(PYTHON_RUNTIME_CAPABILITY_VERSION);
    expect(Number.isInteger(parsed.version)).toBe(true);
    expect(parsed.supported.length).toBeGreaterThan(0);
    expect(parsed.unsupported.length).toBeGreaterThan(0);
  });

  it('the unsupported list equals the codes the check can refuse with (profile rule, search list, rank list)', () => {
    expect([...pythonRuntimeCapabilities().unsupported].sort()).toEqual([...PYTHON_RUNTIME_UNSUPPORTED_CODES].sort());
    expect(PYTHON_RUNTIME_UNSUPPORTED_CODES).toEqual(expect.arrayContaining([...PYTHON_CORE_UNSUPPORTED_CODES, ...PYTHON_RANK_TS_CODES]));
  });

  it('the supported list names only gated features, and every gated feature is listed once in one of the lists', () => {
    const { supported, unsupported } = pythonRuntimeCapabilities();
    expect(supported.every((code) => (PYTHON_RUNTIME_FEATURE_CODES as readonly string[]).includes(code))).toBe(true);
    const listed = [...supported, ...unsupported];
    expect(PYTHON_RUNTIME_FEATURE_CODES.filter((code) => !listed.includes(code))).toEqual([]);
  });

  it('hosted rerank is declared supported (08-22c: four hosted pairs at 0 differing); local BM25 and legacy_rule are not', () => {
    const { supported, unsupported } = pythonRuntimeCapabilities();
    expect(supported).toContain('rerank_hosted');
    expect(unsupported).toEqual(expect.arrayContaining(['rerank_local', 'refusal_legacy_rule']));
  });

  it('refuses malformed declarations', () => {
    expect(() => parsePythonRuntimeCapabilities({ version: 1.5, supported: [], unsupported: [] })).toThrow(/version/);
    expect(() => parsePythonRuntimeCapabilities({ version: 1, supported: [{ code: 'x' }], unsupported: [] })).toThrow(/description/);
    const twice = { code: 'dense_search', description: 'd' };
    expect(() => parsePythonRuntimeCapabilities({ version: 1, supported: [twice], unsupported: [twice] })).toThrow(/twice/);
    expect(() => parsePythonRuntimeCapabilities({ version: 1, supported: [], unsupported: [], extra: 1 })).toThrow(/unknown/);
  });
});

describe('pythonRuntimeSupports (plan 08-24)', () => {
  it('the all-off v2 chat request is supported', async () => {
    const search = await baseSearch();
    expect(pythonRuntimeSupports(request(search))).toEqual({ supported: true });
    expect(pythonRuntimeSupports(request({ ...search, profile: 'embed' }))).toEqual({ supported: true });
  });

  it.each(['voice', 'media', 'eval'] as const)('profile %s is unsupported whatever the request', async (profile: Profile) => {
    const search = await baseSearch();
    expect(pythonRuntimeSupports(request({ ...search, profile }))).toEqual({ supported: false, code: `profile_${profile}` });
  });

  const SEARCH_CASES: Array<[string, (search: SearchStagesInput) => SearchStagesInput]> = [
    ['filters_missing', (s) => ({ ...s, filters: undefined })],
    ['multiple_variants', (s) => ({ ...s, variants: [] })],
    ['variant_kind', (s) => ({ ...s, variants: [{ text: 'neutral', language: null, kind: 'terminology' }] })],
    [
      'version_scope',
      (s) =>
        withConfig({ ...s, variants: [{ text: 'neutral', language: null, kind: 'original', versionScope: 'all' }] }, {
          RAG_VERSION_SCOPE: 'true',
          RAG_LEXICAL_SEARCH: 'true',
        }),
    ],
    ['bindings', (s) => ({ ...s, bindings: { plan: { legs: [{} as never], controlLeg: null, failures: [] }, embeds: [] } })],
    ['search_delegate', (s) => ({ ...s, searchDelegate: (async () => ({})) as never })],
    ['translations', (s) => ({ ...s, translations: { languages: ['it'], stale: [], failures: [] } })],
    ['terminology', (s) => ({ ...s, terminology: { tokens: ['sample'], expansionWeight: 0.5 } })],
    ['lexical_options', (s) => ({ ...s, lexical: {} as never })],
    ['attributes', (s) => ({ ...s, attributes: {} as never })],
    ['reference_keys', (s) => withConfig({ ...s, references: { rows: [{}] } as never }, { RAG_REFERENCE_KEYS: 'true' })],
    ['speculative', (s) => ({ ...s, speculative: {} as never })],
    ['rollout', (s) => ({ ...s, rolloutDetail: 'rollout=r1:candidate' })],
    ['stage_overrides', (s) => ({ ...s, stageOverrides: { retrievalOverrides: { candidatePoolSize: 10 } } })],
    [
      'refusal_floor_history_fallback',
      (s) => ({
        ...s,
        trackStandalone: true,
        trackHistoryFallback: true,
        variants: [
          { text: 'neutral', language: null, kind: 'original' },
          { text: 'neutral earlier neutral', language: null, kind: 'history_fallback' },
        ],
      }),
    ],
    ['backend_not_pgvector', (s) => withConfig(s, { RAG_RETRIEVAL_BACKEND: 'weaviate' })],
    ['identifier_filter', (s) => withConfig(s, { RAG_LEXICAL_SEARCH: 'true', RAG_IDENTIFIER_INDEX: 'true', RAG_IDENTIFIER_FILTER: 'true' })],
    ['table_lookup', (s) => withConfig(s, { RAG_TABLE_LOOKUP: 'true' })],
    ['exact_id_lookup', (s) => withConfig(s, { RAG_EXACT_ID_LOOKUP: 'true' })],
    ['source_recheck', (s) => withConfig(s, { RAG_SOURCE_RECHECK: 'true' })],
    ['dense_storage_halfvec', (s) => withConfig(s, { RAG_DENSE_STORAGE: 'halfvec' })],
    ['lexical_df_cutoff', (s) => withConfig(s, { RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_DF_CUTOFF: 'on' })],
    ['stage_disabled', (s) => withConfig(s, { RAG_DISABLED_STAGES: 'dedupe' })],
  ];

  it('a variant asking for the current versions is supported (plan 08-26)', async () => {
    const search = await baseSearch();
    const scoped = { ...search, variants: [{ text: 'neutral', language: null, kind: 'original' as const, versionScope: 'current' as const }] };
    expect(pythonRuntimeSupports({ search: scoped, rank: rankOf(search) })).toEqual({ supported: true });
  });

  it.each(SEARCH_CASES)('refuses %s', async (code, build) => {
    const search = build(await baseSearch());
    expect(pythonRuntimeSupports({ search, rank: rankOf(await baseSearch()) })).toEqual({ supported: false, code });
  });

  it('refuses lexical_icu_unavailable', async () => {
    const search = withConfig(await baseSearch(), { RAG_LEXICAL_SEARCH: 'true' });
    resetV2StartupForTests();
    await verifyV2Startup({ icuSegmentsChinese: () => false });
    expect(pythonRuntimeSupports({ search, rank: { kind: 'ts', code: 'rerank_local' } })).toEqual({
      supported: false,
      code: 'lexical_icu_unavailable',
    });
  });

  // Plan 06.2-60 (Phase 6 D-06 revision 2): the history-fallback floor is declared unsupported, narrowly, at capability version 1.
  describe('refusal_floor_history_fallback (plan 06.2-60)', () => {
    const FALLBACK_VARIANTS: NonNullable<SearchStagesInput['variants']> = [
      { text: 'neutral', language: null, kind: 'original' },
      { text: 'neutral earlier neutral', language: null, kind: 'history_fallback' },
    ];

    it('the file lists refusal_floor_history_fallback under unsupported and not under supported, at version 1', () => {
      const raw = JSON.parse(fs.readFileSync(CAPABILITY_FILE, 'utf8'));
      const parsed = parsePythonRuntimeCapabilities(raw);
      expect(parsed.unsupported).toContain('refusal_floor_history_fallback');
      expect(parsed.supported).not.toContain('refusal_floor_history_fallback');
      expect(parsed.version).toBe(1);
      expect(PYTHON_RUNTIME_CAPABILITY_VERSION).toBe(1);
      expect(PYTHON_RUNTIME_UNSUPPORTED_CODES).toContain('refusal_floor_history_fallback');
    });

    it('refuses the flag with the variant; supports the flag without it and the variant without the flag', async () => {
      const base = await baseSearch();
      const rank = rankOf(base);
      const both: SearchStagesInput = { ...base, trackStandalone: true, trackHistoryFallback: true, variants: FALLBACK_VARIANTS };
      expect(pythonRuntimeSupports({ search: both, rank })).toEqual({ supported: false, code: 'refusal_floor_history_fallback' });
      const flagOnly: SearchStagesInput = { ...base, trackStandalone: true, trackHistoryFallback: true };
      expect(pythonRuntimeSupports({ search: flagOnly, rank })).toEqual({ supported: true });
      const variantOnly: SearchStagesInput = { ...base, trackStandalone: true, variants: FALLBACK_VARIANTS };
      expect(pythonRuntimeSupports({ search: variantOnly, rank })).toEqual({ supported: true });
    });
  });

  it('every search code has a case', () => {
    const covered = new Set([...SEARCH_CASES.map(([code]) => code), 'lexical_icu_unavailable']);
    expect(PYTHON_CORE_UNSUPPORTED_CODES.filter((code) => !covered.has(code))).toEqual([]);
  });

  it.each(PYTHON_RANK_TS_CODES.map((code) => [code] as const))('refuses the rank decline %s', async (code) => {
    const search = await baseSearch();
    expect(pythonRuntimeSupports({ search, rank: { kind: 'ts', code } })).toEqual({ supported: false, code });
  });

  it('the rank decision of real configurations: legacy_rule and local BM25 are refused', async () => {
    const legacy = withConfig(await baseSearch(), { RAG_REFUSAL_FLOOR: 'legacy_rule' });
    expect(pythonRuntimeSupports(request(legacy))).toEqual({ supported: false, code: 'refusal_legacy_rule' });
    const local = withConfig(await baseSearch(), { RAG_RERANKER: 'local_bm25' });
    expect(pythonRuntimeSupports(request(local))).toEqual({ supported: false, code: 'rerank_local' });
  });

  it('declared features are served: lexical search, bm25, several variants with filters, hosted rerank', async () => {
    const lexical = withConfig(await baseSearch(), { RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_SCORING: 'bm25' });
    expect(pythonRuntimeSupports(request(lexical))).toEqual({ supported: true });
    const base = await baseSearch();
    const variants: SearchStagesInput = {
      ...base,
      variants: [
        { text: 'neutral sample question', language: null, kind: 'original' },
        { text: 'neutral sub-question', language: null, kind: 'sub_question', subQuestionIndex: 0, filters: { currentOnly: true }, filterApplied: true },
      ],
    };
    expect(pythonRuntimeSupports(request(variants))).toEqual({ supported: true });
    expect(pythonRuntimeSupports({ search: base, rank: HOSTED })).toEqual({ supported: true });
  });

  it('a used feature the file does not declare supported is refused with its code', async () => {
    const search = await baseSearch();
    const declared = pythonRuntimeCapabilities();
    const withoutHosted = { ...declared, supported: declared.supported.filter((code) => code !== 'rerank_hosted') };
    expect(pythonRuntimeSupports({ search, rank: HOSTED }, withoutHosted)).toEqual({ supported: false, code: 'rerank_hosted' });
    expect(pythonRuntimeSupports(request(search), withoutHosted)).toEqual({ supported: true });
    const withoutDense = { ...declared, supported: declared.supported.filter((code) => code !== 'dense_search') };
    expect(pythonRuntimeSupports(request(search), withoutDense)).toEqual({ supported: false, code: 'dense_search' });
  });

  it('is deterministic and issues no fetch', async () => {
    const search = withConfig(await baseSearch(), { RAG_TABLE_LOOKUP: 'true' });
    const rank = rankOf(search);
    const allOff = request(await baseSearch());
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const first = pythonRuntimeSupports({ search, rank });
    const second = pythonRuntimeSupports({ search, rank });
    expect(second).toEqual(first);
    expect(pythonRuntimeSupports(allOff)).toEqual({ supported: true });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
