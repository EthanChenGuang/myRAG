import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  CORE_STAGES,
  OPTIONAL_STAGES,
  PROFILE_STAGE_DEFAULTS,
  QUERY_LAYER_STAGES,
  loadRagConfig,
  resetRagConfigForTests,
  setLangChainResolverForTests,
  resolveFinalResultCount,
  terminologyDenseFor,
  warnInjectionCheckDisabled,
} from '@/lib/rag/config';
import { loadIngestConfig, resetIngestConfigForTests } from '@/lib/rag/ingest/config';
import { getRagDeps, resetRagDepsForTests } from '@/lib/rag/deps';

let warn: MockInstance<(...args: unknown[]) => void>;

beforeEach(() => {
  resetRagConfigForTests();
  resetIngestConfigForTests();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
});

const PHASE42_STAGES = ['table_lookup', 'diversify', 'identifier_resolve', 'identifier_guard'];
const PHASE33_STAGES = ['attribute_resolve'];
const PHASE62_STAGES = ['scope_gate'];
const PHASE9_STAGES = ['reference_resolve', 'reference_lookup', 'reference_expand'];

function phase4Disabled(config: { disabledStages: ReadonlySet<string> }): string[] {
  const skip = new Set<string>([...QUERY_LAYER_STAGES, ...PHASE42_STAGES, ...PHASE33_STAGES, ...PHASE62_STAGES, ...PHASE9_STAGES]);
  return [...config.disabledStages].filter((name) => !skip.has(name)).sort();
}

const PHASE42_V2_FIELDS = [
  'lexicalDictionary',
  'lexicalStemIt',
  'versionScope',
  'embedVersionScope',
  'tableLookup',
  'dupClusters',
  'resultDiversity',
  'identifierIndex',
  'identifierFilter',
  'lexicalVersion',
  'attributeFilter',
  'lexicalQuantity',
  'lexicalScoring',
  'rerankLocalStats',
  'rerankLocalIdf',
  'lexicalDfCutoff',
];

// Plan 09-02: the Phase 9 switch fields; later snapshots leave them out like the Phase 4.2 fields.
const PHASE9_V2_FIELDS = ['referenceKeys', 'referenceExpansion', 'asOfFilter', 'asOfPropose', 'versionScopeDense'];

function withoutPhase42(v2: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(v2).filter(([key]) => !PHASE42_V2_FIELDS.includes(key) && !PHASE9_V2_FIELDS.includes(key)));
}

function configWarnings(): string[] {
  return warn.mock.calls
    .filter((call) => String(call[0]).includes('[RAG Config]'))
    .map((call) => call.map((part) => (typeof part === 'string' ? part : JSON.stringify(part))).join(' '));
}

const CHAT_DEFAULTS = {
  refs: 5000,
  analyze: 1000,
  embed: 15000,
  search: 15000,
  fuse: 1000,
  legacy_rank: 2000,
  post_filter: 10000,
  assemble: 10000,
  exact_id_lookup: 1000,
  translate: 1000,
  terminology: 50,
  dedupe: 1000,
  rerank: 600,
  refusal: 1000,
  expand_parents: 3000,
  compress: 1000,
  injection_check: 400,
  query_gate: 50,
  condense: 1050,
  normalize_dates: 50,
  expand: 1050,
  hyde: 900,
  decompose: 1050,
  semantic_cache: 150,
  table_lookup: 1000,
  diversify: 1000,
  identifier_resolve: 1000,
  identifier_guard: 1000,
  attribute_resolve: 1000,
  scope_gate: 20,
  source_recheck: 1000,
  reference_resolve: 1000,
  reference_lookup: 1000,
  reference_expand: 1000,
};

describe('stage tables', () => {
  test('core and optional stage names include v2 stages', () => {
    expect([...CORE_STAGES]).toEqual(['embed', 'search', 'fuse']);
    expect([...OPTIONAL_STAGES]).toEqual([
      'refs',
      'analyze',
      'legacy_rank',
      'post_filter',
      'assemble',
      'voice_keyword_fallback',
      'local_rerank',
      'exact_id_lookup',
      'translate',
      'dedupe',
      'rerank',
      'refusal',
      'expand_parents',
      'compress',
      'injection_check',
      'query_gate',
      'condense',
      'normalize_dates',
      'expand',
      'hyde',
      'decompose',
      'semantic_cache',
      'table_lookup',
      'diversify',
      'identifier_resolve',
      'identifier_guard',
      'terminology',
      'attribute_resolve',
      'scope_gate',
      'source_recheck',
      'reference_resolve',
      'reference_lookup',
      'reference_expand',
    ]);
  });

  test('profile defaults match the Phase 4 latency table', () => {
    for (const profile of ['chat', 'embed', 'media'] as const) {
      expect(PROFILE_STAGE_DEFAULTS[profile]).toEqual(CHAT_DEFAULTS);
    }
    expect(PROFILE_STAGE_DEFAULTS.eval.rerank).toBe(60000);
    expect(PROFILE_STAGE_DEFAULTS.eval.expand_parents).toBe(10000);
    expect(PROFILE_STAGE_DEFAULTS.eval.injection_check).toBe(60000);
    expect(PROFILE_STAGE_DEFAULTS.voice.injection_check).toBe(1000);
    expect(PROFILE_STAGE_DEFAULTS.voice).toMatchObject({
      embed: 5000,
      rerank: 250,
      expand_parents: 1000,
      translate: 300,
      terminology: 30,
    });
    expect(PROFILE_STAGE_DEFAULTS.voice).toMatchObject({ table_lookup: 500, identifier_resolve: 500, diversify: 300, identifier_guard: 300 });
    expect(PROFILE_STAGE_DEFAULTS.eval).toMatchObject({ table_lookup: 1000, identifier_resolve: 1000, diversify: 1000, identifier_guard: 1000 });
    expect(PROFILE_STAGE_DEFAULTS.eval.terminology).toBe(1000);
    expect(PROFILE_STAGE_DEFAULTS.voice.attribute_resolve).toBe(500);
    expect(PROFILE_STAGE_DEFAULTS.eval.attribute_resolve).toBe(1000);
    expect(PROFILE_STAGE_DEFAULTS.eval.scope_gate).toBe(60000);
    expect(PROFILE_STAGE_DEFAULTS.voice).not.toHaveProperty('scope_gate');
    expect(PROFILE_STAGE_DEFAULTS.voice.source_recheck).toBe(300);
    expect(PROFILE_STAGE_DEFAULTS.eval.source_recheck).toBe(1000);
    for (const stage of PHASE9_STAGES) {
      expect(PROFILE_STAGE_DEFAULTS.eval, stage).toHaveProperty(stage, 60000);
      expect(PROFILE_STAGE_DEFAULTS.voice, stage).not.toHaveProperty(stage);
    }
  });
});

describe('RAG_SOURCE_RECHECK switch (D-19)', () => {
  test('unset gives false with no warning', () => {
    const config = loadRagConfig({});
    expect(config.sourceRecheck).toBe(false);
    expect(configWarnings()).toEqual([]);
  });

  test('true and TRUE give true; false gives false', () => {
    expect(loadRagConfig({ RAG_SOURCE_RECHECK: 'true' }).sourceRecheck).toBe(true);
    expect(loadRagConfig({ RAG_SOURCE_RECHECK: 'TRUE' }).sourceRecheck).toBe(true);
    expect(loadRagConfig({ RAG_SOURCE_RECHECK: 'false' }).sourceRecheck).toBe(false);
  });

  test('an unsupported value such as yes gives false and exactly one config warning', () => {
    const config = loadRagConfig({ RAG_SOURCE_RECHECK: 'yes' });
    expect(config.sourceRecheck).toBe(false);
    const warnings = configWarnings().filter((line) => line.includes('RAG_SOURCE_RECHECK'));
    expect(warnings).toHaveLength(1);
  });

  test('the switch does not disable or add any stage, and the memo key separates on and off', () => {
    const off = loadRagConfig({ RAG_SOURCE_RECHECK: 'false' });
    const on = loadRagConfig({ RAG_SOURCE_RECHECK: 'true' });
    expect(on).not.toBe(off);
    expect([...on.disabledStages]).toEqual([...off.disabledStages]);
  });
});

describe('loadRagConfig', () => {
  test('empty values give legacy, v2 switch-off stages disabled and profile defaults', () => {
    const config = loadRagConfig({});
    expect(config.pipeline).toBe('legacy');
    expect(phase4Disabled(config)).toEqual(['compress', 'expand_parents', 'rerank', 'terminology', 'translate']);
    expect(config.timeouts.chat).toEqual(PROFILE_STAGE_DEFAULTS.chat);
    expect(config.v2.reranker).toBe('none');
    expect(config.v2.tokenBudget).toBe(6000);
    expect(config.warnings).toEqual([]);
  });

  test('RAG_PIPELINE=v2 selects v2; unknown values run legacy with one warning per value', () => {
    expect(loadRagConfig({ RAG_PIPELINE: 'v2' }).pipeline).toBe('v2');
    expect(loadRagConfig({ RAG_PIPELINE: 'v3' }).pipeline).toBe('legacy');
    expect(loadRagConfig({ RAG_PIPELINE: 'foo' }).pipeline).toBe('legacy');
    expect(configWarnings()).toHaveLength(2);
    for (let i = 0; i < 5; i += 1) loadRagConfig({ RAG_PIPELINE: 'foo' });
    expect(configWarnings()).toHaveLength(2);
  });

  test('legacy and blank pipeline values do not log', () => {
    loadRagConfig({ RAG_PIPELINE: 'legacy' });
    loadRagConfig({ RAG_PIPELINE: '  ' });
    expect(configWarnings()).toEqual([]);
  });

  test('optional stages can be disabled explicitly', () => {
    const config = loadRagConfig({ RAG_DISABLED_STAGES: 'legacy_rank, assemble' });
    expect(phase4Disabled(config)).toEqual(['assemble', 'compress', 'expand_parents', 'legacy_rank', 'rerank', 'terminology', 'translate']);
  });

  test('a core stage in the disabled list is dropped and logged once', () => {
    const env = { RAG_DISABLED_STAGES: 'embed,legacy_rank,search' };
    const config = loadRagConfig(env);
    expect(phase4Disabled(config)).toEqual(['compress', 'expand_parents', 'legacy_rank', 'rerank', 'terminology', 'translate']);
    expect(configWarnings()).toHaveLength(2);
  });

  test('rerank is a valid optional stage name in RAG_DISABLED_STAGES', () => {
    const config = loadRagConfig({ RAG_DISABLED_STAGES: 'rerank,post_filter' });
    expect(phase4Disabled(config)).toEqual(['compress', 'expand_parents', 'post_filter', 'rerank', 'terminology', 'translate']);
    expect(configWarnings()).toEqual([]);
  });

  test('timeout overrides apply to every profile; profile prefixes affect one profile only', () => {
    const config = loadRagConfig({ RAG_STAGE_TIMEOUTS: 'embed=2000,voice.rerank=200,rerank=400' });
    for (const profile of ['chat', 'embed', 'media', 'eval'] as const) {
      expect(config.timeouts[profile].embed).toBe(2000);
      expect(config.timeouts[profile].rerank).toBe(400);
    }
    expect(config.timeouts.voice.rerank).toBe(200);
    expect(config.timeouts.voice.embed).toBe(2000);
    expect(config.timeouts.chat.search).toBe(15000);
  });

  test('an unknown profile prefix in timeouts is dropped with a warning', () => {
    loadRagConfig({ RAG_STAGE_TIMEOUTS: 'nope.rerank=100' });
    expect(configWarnings().join(' ')).toContain('Unknown profile');
  });

  test('v2 switch parsers and invalid values fall back with warnings', () => {
    const config = loadRagConfig({
      RAG_RERANKER: 'bogus',
      RAG_CONTEXT_TOKEN_BUDGET: 'abc',
      RAG_EXACT_SCAN_CUTOFF: '200000',
      RAG_RERANK_VOYAGE_MODEL_BY_LANG: 'zh=rerank-2.5,it=rerank-3,de=bad',
    });
    expect(config.v2.reranker).toBe('none');
    expect(config.v2.tokenBudget).toBe(6000);
    expect(config.v2.exactScanCutoff).toBe(0);
    expect(config.v2.voyageModelByLang).toEqual({ zh: 'rerank-2.5', it: 'rerank-3' });
    expect(configWarnings().length).toBeGreaterThanOrEqual(3);
  });

  test('RAG_RETRIEVAL_PARAMS_OVERRIDE parses partial overrides and validates cap', () => {
    const config = loadRagConfig({
      RAG_RETRIEVAL_PARAMS_OVERRIDE: 'pool=50,cap=60,topk=10,cap=200,foo=1',
    });
    expect(config.v2.paramsOverride).toEqual({ candidate_pool_size: 50, rerank_input_cap: 60, final_top_k: 10 });
    expect(configWarnings().join(' ')).toMatch(/cap|foo/);
  });

  test('rerank_input_cap accepts 25..100 (D-41)', () => {
    expect(loadRagConfig({ RAG_RETRIEVAL_PARAMS_OVERRIDE: 'cap=25' }).v2.paramsOverride).toEqual({ rerank_input_cap: 25 });
    expect(loadRagConfig({ RAG_RETRIEVAL_PARAMS_OVERRIDE: 'cap=24' }).v2.paramsOverride).toEqual({});
    expect(loadRagConfig({ RAG_RETRIEVAL_PARAMS_OVERRIDE: 'cap=101' }).v2.paramsOverride).toEqual({});
    const text = configWarnings().join(' ');
    expect(text).toContain('rerank_input_cap must be 25..100, entry ignored');
    expect(text).not.toContain('50..100');
  });

  test('RAG_RERANKER=cohere removes rerank from disabledStages', () => {
    const config = loadRagConfig({ RAG_RERANKER: 'cohere' });
    expect(config.disabledStages.has('rerank')).toBe(false);
    expect(phase4Disabled(config)).toEqual(['compress', 'expand_parents', 'terminology', 'translate']);
  });

  test('hasCohereKey reflects presence only and warnings never echo the key', () => {
    const secret = 'cohere-test-key-not-real-32charsxxxxxxxx';
    const config = loadRagConfig({ COHERE_API_KEY: secret, RAG_RERANKER: 'bogus' });
    expect(config.v2.hasCohereKey).toBe(true);
    const blob = JSON.stringify(warn.mock.calls);
    expect(blob).not.toContain(secret);
  });

  test('flipping RAG_RERANKER between calls returns different configs after memo reset', () => {
    const a = loadRagConfig({ RAG_RERANKER: 'none' });
    const b = loadRagConfig({ RAG_RERANKER: 'cohere' });
    expect(a).not.toBe(b);
    expect(a.v2.reranker).toBe('none');
    expect(b.v2.reranker).toBe('cohere');
    resetRagConfigForTests();
    expect(loadRagConfig({ RAG_RERANKER: 'none' })).not.toBe(a);
  });

  test('the exact-id switch and stage timeout overrides still behave as before', () => {
    const config = loadRagConfig({ RAG_DISABLED_STAGES: 'exact_id_lookup', RAG_STAGE_TIMEOUTS: 'exact_id_lookup=250', RAG_EXACT_ID_LOOKUP: 'true' });
    expect([...config.disabledStages]).toContain('exact_id_lookup');
    expect(config.exactIdLookup).toBe(true);
    expect(config.timeouts.chat.exact_id_lookup).toBe(250);
  });

  test('identical env snapshots are memoised', () => {
    const env = { RAG_STAGE_TIMEOUTS: 'embed=2000', RAG_RERANKER: 'voyage' };
    expect(loadRagConfig(env)).toBe(loadRagConfig({ ...env }));
  });
});

describe('injection_check stage', () => {
  test('RAG_STAGE_TIMEOUTS accepts injection_check globally and per profile', () => {
    const config = loadRagConfig({ RAG_STAGE_TIMEOUTS: 'injection_check=50,voice.injection_check=700' });
    expect(config.timeouts.chat.injection_check).toBe(50);
    expect(config.timeouts.eval.injection_check).toBe(50);
    expect(config.timeouts.voice.injection_check).toBe(700);
    expect(configWarnings()).toEqual([]);
  });

  test('injection_check can be listed in RAG_DISABLED_STAGES', () => {
    const config = loadRagConfig({ RAG_DISABLED_STAGES: 'injection_check' });
    expect(config.disabledStages.has('injection_check')).toBe(true);
    expect(configWarnings()).toEqual([]);
  });

  test('disabling it while RAG_INJECTION_CHECK is on warns once; with the check off it never warns', () => {
    const disabled = loadRagConfig({ RAG_DISABLED_STAGES: 'injection_check' });
    expect(warnInjectionCheckDisabled(disabled, 'off')).toBe(false);
    expect(configWarnings()).toHaveLength(0);
    for (let i = 0; i < 3; i += 1) expect(warnInjectionCheckDisabled(disabled, 'drop')).toBe(true);
    expect(configWarnings()).toHaveLength(1);
    expect(configWarnings()[0]).toContain('injection_check');
    expect(warnInjectionCheckDisabled(loadRagConfig({}), 'drop')).toBe(false);
    expect(disabled.warnings).toEqual([]);
  });
});

describe('resolveFinalResultCount', () => {
  test.each<[unknown, string | undefined, number]>([
    [undefined, undefined, 25],
    [undefined, '40', 40],
    [Number.NaN, 'abc', 25],
    [Number.NaN, '12', 12],
    [-5, '-3', 25],
    [0, '0', 25],
    [undefined, '', 25],
    [undefined, 'abc', 25],
    [7, 'abc', 7],
    [250, undefined, 100],
    [undefined, '500', 100],
    [2.5, undefined, 25],
  ])('request %s with env %s resolves to %s and is never unbounded', (requested, envValue, expected) => {
    const count = resolveFinalResultCount(requested, envValue);
    expect(count).toBe(expected);
    expect(Number.isInteger(count) && count >= 1 && count <= 100).toBe(true);
  });

  test('an invalid env value is logged once under [RAG Config]', () => {
    resolveFinalResultCount(undefined, 'abc');
    resolveFinalResultCount(undefined, 'abc');
    expect(configWarnings()).toHaveLength(1);
  });
});
function ingestConfigWarnings(): string[] {
  return warn.mock.calls
    .filter((call) => String(call[0]).includes('[Ingest Config]'))
    .map((call) => call.map((part) => (typeof part === 'string' ? part : JSON.stringify(part))).join(' '));
}

describe('Phase 3.2 ingestion switches (D-47)', () => {
  test('RAG_LANGUAGE_AWARE_INGEST defaults to off, accepts on, and falls back to off with one warning', () => {
    expect(loadIngestConfig({}).languageAwareIngest).toBe('off');
    expect(loadIngestConfig({ RAG_LANGUAGE_AWARE_INGEST: 'on' }).languageAwareIngest).toBe('on');
    expect(loadIngestConfig({ RAG_LANGUAGE_AWARE_INGEST: 'off' }).languageAwareIngest).toBe('off');
    expect(ingestConfigWarnings()).toEqual([]);
    expect(loadIngestConfig({ RAG_LANGUAGE_AWARE_INGEST: 'yes' }).languageAwareIngest).toBe('off');
    loadIngestConfig({ RAG_LANGUAGE_AWARE_INGEST: 'yes' });
    expect(ingestConfigWarnings()).toHaveLength(1);
    expect(ingestConfigWarnings()[0]).toContain('RAG_LANGUAGE_AWARE_INGEST');
  });
});

describe('Phase 3.2 typed switches (D-47)', () => {
  test('ingestion-side fields default to D-47 with an empty environment', () => {
    const config = loadIngestConfig({});
    expect({
      tableHeaderRepeat: config.tableHeaderRepeat,
      tableRowSerialization: config.tableRowSerialization,
      captionLanguage: config.captionLanguage,
      docTranslation: config.docTranslation,
      docTranslationModel: config.docTranslationModel,
      hiddenTextCheck: config.hiddenTextCheck,
      ingestLinkCheck: config.ingestLinkCheck,
      outputLinkAllowlist: config.outputLinkAllowlist,
      uploadApproval: config.uploadApproval,
      scopeTags: config.scopeTags,
      scopeTagSuggest: config.scopeTagSuggest,
      supersessionDetect: config.supersessionDetect,
      effectiveDateLlmExtract: config.effectiveDateLlmExtract,
    }).toEqual({
      tableHeaderRepeat: 'always',
      tableRowSerialization: false,
      captionLanguage: 'en',
      docTranslation: 'off',
      docTranslationModel: '',
      hiddenTextCheck: 'off',
      ingestLinkCheck: 'off',
      outputLinkAllowlist: '',
      uploadApproval: 'off',
      scopeTags: false,
      scopeTagSuggest: false,
      supersessionDetect: 'off',
      effectiveDateLlmExtract: false,
    });
    expect(config.warnings).toEqual([]);
  });

  // The default of RAG_TABLE_HEADER_REPEAT is the outcome recorded in eval/decisions/03.2-table-header-default.json (D-19).
  test('RAG_TABLE_HEADER_REPEAT defaults to always and profile restores the processing profile flag', () => {
    const decision = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'eval/decisions/03.2-table-header-default.json'), 'utf8')) as { decision: string };
    expect(loadIngestConfig({}).tableHeaderRepeat).toBe(decision.decision);
    expect(decision.decision).toBe('always');
    const explicit = loadIngestConfig({ RAG_TABLE_HEADER_REPEAT: 'profile' });
    expect(explicit.tableHeaderRepeat).toBe('profile');
    expect(explicit.warnings).toEqual([]);
  });

  test('ingestion-side fields accept every D-47 value', () => {
    const config = loadIngestConfig({
      RAG_TABLE_HEADER_REPEAT: 'always',
      RAG_TABLE_ROW_SERIALIZATION: 'true',
      RAG_CAPTION_LANGUAGE: 'document',
      RAG_DOC_TRANSLATION: 'on',
      RAG_DOC_TRANSLATION_MODEL: 'vendor/model-a',
      RAG_HIDDEN_TEXT_CHECK: 'quarantine',
      RAG_INGEST_LINK_CHECK: 'flag',
      RAG_OUTPUT_LINK_ALLOWLIST: 'example.com,example.org',
      RAG_UPLOAD_APPROVAL: 'members',
      RAG_SCOPE_TAGS: 'true',
      RAG_SCOPE_TAG_SUGGEST: 'true',
      RAG_SUPERSESSION_DETECT: 'on',
      RAG_EFFECTIVE_DATE_LLM_EXTRACT: 'true',
    });
    expect(config.tableHeaderRepeat).toBe('always');
    expect(config.tableRowSerialization).toBe(true);
    expect(config.captionLanguage).toBe('document');
    expect(config.docTranslation).toBe('on');
    expect(config.docTranslationModel).toBe('vendor/model-a');
    expect(config.hiddenTextCheck).toBe('quarantine');
    expect(config.ingestLinkCheck).toBe('flag');
    expect(config.outputLinkAllowlist).toBe('example.com,example.org');
    expect(config.uploadApproval).toBe('members');
    expect(config.scopeTags).toBe(true);
    expect(config.scopeTagSuggest).toBe(true);
    expect(config.supersessionDetect).toBe('on');
    expect(config.effectiveDateLlmExtract).toBe(true);
    expect(loadIngestConfig({ RAG_HIDDEN_TEXT_CHECK: 'flag', RAG_INGEST_LINK_CHECK: 'quarantine', RAG_UPLOAD_APPROVAL: 'all' })).toMatchObject({
      hiddenTextCheck: 'flag',
      ingestLinkCheck: 'quarantine',
      uploadApproval: 'all',
    });
    expect(ingestConfigWarnings()).toEqual([]);
  });

  test.each([
    ['RAG_TABLE_HEADER_REPEAT', 'tableHeaderRepeat', 'sometimes', 'always'],
    ['RAG_TABLE_ROW_SERIALIZATION', 'tableRowSerialization', 'yes', false],
    ['RAG_TABLE_ROW_SERIALIZATION', 'tableRowSerialization', '1', false],
    ['RAG_CAPTION_LANGUAGE', 'captionLanguage', 'fr', 'en'],
    ['RAG_DOC_TRANSLATION', 'docTranslation', 'true', 'off'],
    ['RAG_HIDDEN_TEXT_CHECK', 'hiddenTextCheck', 'block', 'off'],
    ['RAG_INGEST_LINK_CHECK', 'ingestLinkCheck', 'on', 'off'],
    ['RAG_UPLOAD_APPROVAL', 'uploadApproval', 'admins', 'off'],
    ['RAG_SCOPE_TAGS', 'scopeTags', 'on', false],
    ['RAG_SCOPE_TAG_SUGGEST', 'scopeTagSuggest', 'on', false],
    ['RAG_SUPERSESSION_DETECT', 'supersessionDetect', 'true', 'off'],
    ['RAG_EFFECTIVE_DATE_LLM_EXTRACT', 'effectiveDateLlmExtract', 'on', false],
    ['RAG_SECTION_RULES', 'sectionRules', 'true', 'off'],
    ['RAG_PAGE_BOILERPLATE', 'pageBoilerplate', 'all', 'off'],
    ['RAG_DOC_ATTRIBUTES', 'docAttributes', 'on', false],
    ['RAG_ATTRIBUTE_HEADER', 'attributeHeader', 'yes', false],
  ] as const)('ingest %s=%s falls back to the default with one [Ingest Config] warning', (name, field, raw, fallback) => {
    const config = loadIngestConfig({ [name]: raw });
    expect((config as unknown as Record<string, unknown>)[field]).toBe(fallback);
    loadIngestConfig({ [name]: raw });
    const warnings = ingestConfigWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(name);
  });

  test('query-side fields default to D-47 with an empty environment', () => {
    const config = loadRagConfig({});
    expect({
      effectiveDates: config.effectiveDates,
      scopeTags: config.scopeTags,
      docTranslation: config.docTranslation,
      bgeM3Serving: config.bgeM3Serving,
      outputLinkAllowlist: config.outputLinkAllowlist,
    }).toEqual({ effectiveDates: false, scopeTags: false, docTranslation: 'off', bgeM3Serving: 'hosted', outputLinkAllowlist: '' });
  });

  test('query-side fields accept every D-47 value', () => {
    const config = loadRagConfig({
      RAG_EFFECTIVE_DATES: 'true',
      RAG_SCOPE_TAGS: 'true',
      RAG_DOC_TRANSLATION: 'on',
      RAG_BGE_M3_SERVING: 'sidecar',
      RAG_OUTPUT_LINK_ALLOWLIST: 'example.com',
    });
    expect(config).toMatchObject({ effectiveDates: true, scopeTags: true, docTranslation: 'on', bgeM3Serving: 'sidecar', outputLinkAllowlist: 'example.com' });
    expect(configWarnings()).toEqual([]);
  });

  test.each([
    ['RAG_EFFECTIVE_DATES', 'effectiveDates', 'yes', false],
    ['RAG_SCOPE_TAGS', 'scopeTags', 'on', false],
    ['RAG_DOC_TRANSLATION', 'docTranslation', 'enabled', 'off'],
    ['RAG_BGE_M3_SERVING', 'bgeM3Serving', 'local', 'hosted'],
    ['RAG_DOC_ATTRIBUTES', 'docAttributes', 'on', false],
  ] as const)('rag %s=%s falls back to the default with one [RAG Config] warning', (name, field, raw, fallback) => {
    const config = loadRagConfig({ [name]: raw });
    expect((config as unknown as Record<string, unknown>)[field]).toBe(fallback);
    loadRagConfig({ [name]: raw });
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(name);
  });

  test('the language variables are not parsed config (D-01)', () => {
    const env = { RAG_SUPPORTED_LANGUAGES: 'zh,en,it', RAG_PRIMARY_LANGUAGE: 'en' } as Record<string, string>;
    const ingest = loadIngestConfig(env) as unknown as Record<string, unknown>;
    const rag = loadRagConfig(env) as unknown as Record<string, unknown>;
    for (const config of [ingest, rag]) {
      expect(JSON.stringify(config)).not.toContain('zh,en,it');
      expect(Object.keys(config).some((key) => /language/i.test(key) && key !== 'languageAwareIngest' && key !== 'captionLanguage')).toBe(false);
    }
  });

  test('all-off parity: pre-existing fields equal the snapshot from before Phase 3.2 (D-46)', () => {
    const ingest = loadIngestConfig({});
    expect({
      pipeline: ingest.pipeline,
      parser: ingest.parser,
      parsePollBudgetMs: ingest.parsePollBudgetMs,
      docTypeLlmDetect: ingest.docTypeLlmDetect,
      invoiceLlmExtract: ingest.invoiceLlmExtract,
      exactIdLookup: ingest.exactIdLookup,
      pdfImageChunks: ingest.pdfImageChunks,
      injectionScan: ingest.injectionScan,
      embeddingProfiles: ingest.embeddingProfiles,
      qwenFallback: ingest.qwenFallback,
      warnings: ingest.warnings,
    }).toEqual({
      pipeline: 'legacy',
      parser: 'llamaparse',
      parsePollBudgetMs: 45000,
      docTypeLlmDetect: false,
      invoiceLlmExtract: false,
      exactIdLookup: false,
      pdfImageChunks: false,
      injectionScan: 'off',
      embeddingProfiles: 'off',
      qwenFallback: 'openrouter',
      warnings: [],
    });

    const rag = loadRagConfig({});
    expect({
      pipeline: rag.pipeline,
      disabledStages: phase4Disabled(rag),
      timeouts: rag.timeouts,
      exactIdLookup: rag.exactIdLookup,
      v2: withoutPhase42(rag.v2),
      warnings: rag.warnings,
    }).toEqual({
      pipeline: 'legacy',
      disabledStages: ['compress', 'expand_parents', 'rerank', 'terminology', 'translate'],
      timeouts: PROFILE_STAGE_DEFAULTS,
      exactIdLookup: false,
      v2: {
        lexicalSearch: false,
        reranker: 'none',
        rerankTier: { chat: 'quality', voice: 'fast' },
        voyageModelByLang: {},
        refusalThreshold: false,
        refusalFloor: 'similarity',
        refusalFloorTranslated: false,
        refusalFloorHistoryFallback: false,
        refusalFloorCalibrated: false,
        edgeOrder: false,
        compression: false,
        tokenBudget: 6000,
        parentChild: false,
        iterativeScan: 'off',
        exactScanCutoff: 0,
        lexicalTranslation: false,
        terminology: false,
        terminologyDense: false,
        terminologyMining: false,
        paramsOverride: {},
        hasCohereKey: false,
        hasVoyageKey: false,
        domainEmbeddings: { enabled: false, maxLegs: 2, timeoutMs: 800 },
      },
      warnings: [],
    });
  });
});

describe('domain embeddings switches', () => {
  test('defaults: off, two legs, 800 ms, and the ingest switch is off', () => {
    const config = loadRagConfig({});
    expect(config.v2.domainEmbeddings).toEqual({ enabled: false, maxLegs: 2, timeoutMs: 800 });
    expect(loadIngestConfig({}).domainEmbeddings).toBe('off');
    expect(config.warnings).toEqual([]);
  });

  test('on with embedding profiles on enables both', () => {
    const env = { RAG_EMBEDDING_PROFILES: 'on', RAG_DOMAIN_EMBEDDINGS: 'on' };
    expect(loadRagConfig(env).v2.domainEmbeddings?.enabled).toBe(true);
    expect(loadIngestConfig(env).domainEmbeddings).toBe('on');
    expect(loadRagConfig(env).warnings).toEqual([]);
  });

  test('on with embedding profiles off stays off with one warning', () => {
    const env = { RAG_EMBEDDING_PROFILES: 'off', RAG_DOMAIN_EMBEDDINGS: 'on' };
    const config = loadRagConfig(env);
    expect(config.v2.domainEmbeddings?.enabled).toBe(false);
    expect(config.warnings.filter((w) => w.includes('domain-embeddings needs embedding profiles'))).toHaveLength(1);
    const ingest = loadIngestConfig(env);
    expect(ingest.domainEmbeddings).toBe('off');
    expect(ingest.warnings.filter((w) => w.includes('domain-embeddings needs embedding profiles'))).toHaveLength(1);
  });

  test('profiles on but domain embeddings unset stays off without a warning', () => {
    const config = loadRagConfig({ RAG_EMBEDDING_PROFILES: 'on' });
    expect(config.v2.domainEmbeddings?.enabled).toBe(false);
    expect(config.warnings).toEqual([]);
  });

  test('an unsupported switch value falls back to off with a warning', () => {
    const env = { RAG_EMBEDDING_PROFILES: 'on', RAG_DOMAIN_EMBEDDINGS: 'yes' };
    const config = loadRagConfig(env);
    expect(config.v2.domainEmbeddings?.enabled).toBe(false);
    expect(config.warnings).toHaveLength(1);
    expect(loadIngestConfig(env).domainEmbeddings).toBe('off');
  });

  test('max legs is bounded 0..5; zero is accepted', () => {
    const nine = loadRagConfig({ RAG_DOMAIN_EMBEDDING_MAX_LEGS: '9' });
    expect(nine.v2.domainEmbeddings?.maxLegs).toBe(2);
    expect(nine.warnings).toHaveLength(1);
    const zero = loadRagConfig({ RAG_DOMAIN_EMBEDDING_MAX_LEGS: '0' });
    expect(zero.v2.domainEmbeddings?.maxLegs).toBe(0);
    expect(zero.warnings).toEqual([]);
    expect(loadRagConfig({ RAG_DOMAIN_EMBEDDING_MAX_LEGS: '5' }).v2.domainEmbeddings?.maxLegs).toBe(5);
    expect(loadRagConfig({ RAG_DOMAIN_EMBEDDING_MAX_LEGS: 'two' }).v2.domainEmbeddings?.maxLegs).toBe(2);
  });

  test('timeout is bounded 100..5000', () => {
    const low = loadRagConfig({ RAG_DOMAIN_EMBEDDING_TIMEOUT_MS: '50' });
    expect(low.v2.domainEmbeddings?.timeoutMs).toBe(800);
    expect(low.warnings).toHaveLength(1);
    expect(loadRagConfig({ RAG_DOMAIN_EMBEDDING_TIMEOUT_MS: '5001' }).v2.domainEmbeddings?.timeoutMs).toBe(800);
    expect(loadRagConfig({ RAG_DOMAIN_EMBEDDING_TIMEOUT_MS: '100' }).v2.domainEmbeddings?.timeoutMs).toBe(100);
    expect(loadRagConfig({ RAG_DOMAIN_EMBEDDING_TIMEOUT_MS: '5000' }).v2.domainEmbeddings?.timeoutMs).toBe(5000);
    expect(loadRagConfig({ RAG_DOMAIN_EMBEDDING_TIMEOUT_MS: '1.5e3' }).v2.domainEmbeddings?.timeoutMs).toBe(800);
  });

  test('the switches are part of the memo key', () => {
    const on = loadRagConfig({ RAG_EMBEDDING_PROFILES: 'on', RAG_DOMAIN_EMBEDDINGS: 'on' });
    const off = loadRagConfig({ RAG_EMBEDDING_PROFILES: 'on', RAG_DOMAIN_EMBEDDINGS: 'off' });
    expect(on.v2.domainEmbeddings?.enabled).toBe(true);
    expect(off.v2.domainEmbeddings?.enabled).toBe(false);
  });
});

function queryLayerWarnings(prefix: '[Query Layer]' | '[Semantic Cache]'): string[] {
  return warn.mock.calls
    .filter((call) => String(call[0]).includes(prefix))
    .map((call) => call.map((part) => (typeof part === 'string' ? part : JSON.stringify(part))).join(' '));
}

const PHASE4_CHAT_TIMEOUTS = Object.fromEntries(
  Object.entries(CHAT_DEFAULTS).filter(([name]) => !(QUERY_LAYER_STAGES as readonly string[]).includes(name)),
);

describe('query layer', () => {
  test('the default config disables every query-layer stage and keeps the Phase 4 fields for legacy and v2', () => {
    for (const pipeline of ['legacy', 'v2'] as const) {
      resetRagConfigForTests();
      const config = loadRagConfig({ RAG_PIPELINE: pipeline });
      for (const stage of QUERY_LAYER_STAGES) expect(config.disabledStages.has(stage)).toBe(true);
      expect(config.queryLayer.enabled).toBe(false);
      expect(config.semanticCache.backend).toBe('off');
      expect({
        disabled: phase4Disabled(config),
        chat: Object.fromEntries(Object.entries(config.timeouts.chat).filter(([name]) => name in PHASE4_CHAT_TIMEOUTS)),
        evalTranslate: config.timeouts.eval.translate,
        voiceTranslate: config.timeouts.voice.translate,
        v2: config.v2,
        warnings: config.warnings,
      }).toEqual({
        disabled: ['compress', 'expand_parents', 'rerank', 'terminology', 'translate'],
        chat: PHASE4_CHAT_TIMEOUTS,
        evalTranslate: 1000,
        voiceTranslate: 300,
        v2: loadRagConfig({}).v2,
        warnings: [],
      });
    }
    expect(queryLayerWarnings('[Query Layer]')).toEqual([]);
    expect(queryLayerWarnings('[Semantic Cache]')).toEqual([]);
  });

  test('v2 with RAG_QUERY_LAYER=true turns the layer on with the recommended profile', () => {
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' });
    expect(config.queryLayer).toEqual({
      enabled: true,
      framework: 'llamaindex',
      model: 'openai/gpt-4.1-nano',
      providerOrder: [],
      transforms: { condense: true, expand: true, decompose: true, translate: true, normalizeDates: true, hyde: false },
      translateDisabledProfiles: [],
      voiceTransforms: ['condense_history', 'normalize_dates'],
    });
    for (const stage of ['query_gate', 'condense', 'normalize_dates', 'expand', 'decompose'] as const) {
      expect(config.disabledStages.has(stage)).toBe(false);
    }
    expect(config.disabledStages.has('hyde')).toBe(true);
    expect(config.disabledStages.has('semantic_cache')).toBe(true);
    expect(config.warnings).toEqual([]);
  });

  test('a sub-switch turned off disables only its stage while the layer is on', () => {
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_EXPAND: 'false', RAG_QUERY_HYDE: 'true' });
    expect(config.queryLayer.transforms.expand).toBe(false);
    expect(config.disabledStages.has('expand')).toBe(true);
    expect(config.disabledStages.has('hyde')).toBe(false);
    expect(config.disabledStages.has('condense')).toBe(false);
  });

  test('the layer and the cache under legacy stay off with one warning each across calls', () => {
    const env = { RAG_PIPELINE: 'legacy', RAG_QUERY_LAYER: 'true', RAG_SEMANTIC_CACHE: 'pgvector' };
    const first = loadRagConfig(env);
    const second = loadRagConfig({ ...env, RAG_RERANK_TIER_CHAT: 'quality' });
    expect(second).not.toBe(first);
    for (const config of [first, second]) {
      expect(config.queryLayer.enabled).toBe(false);
      expect(config.semanticCache.backend).toBe('off');
      for (const stage of QUERY_LAYER_STAGES) expect(config.disabledStages.has(stage)).toBe(true);
    }
    expect(queryLayerWarnings('[Query Layer]')).toHaveLength(1);
    expect(queryLayerWarnings('[Semantic Cache]')).toHaveLength(1);
  });

  test('pgvector under v2 enables the semantic_cache stage without the layer', () => {
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_SEMANTIC_CACHE: 'pgvector' });
    expect(config.semanticCache).toEqual({ backend: 'pgvector', ttl: 3600, refusalTtl: 600, maxDistance: 0.05, embedStore: false });
    expect(config.disabledStages.has('semantic_cache')).toBe(false);
    expect(config.queryLayer.enabled).toBe(false);
  });

  test('an unknown framework falls back to llamaindex with one warning', () => {
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_FRAMEWORK: 'bogus' });
    expect(config.queryLayer.framework).toBe('llamaindex');
    expect(queryLayerWarnings('[Query Layer]')).toHaveLength(1);
    expect(config.warnings).toHaveLength(1);
  });

  test('langchain with resolvable packages and no tracing variable is kept without a warning', () => {
    setLangChainResolverForTests(() => true);
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_FRAMEWORK: 'langchain', LANGSMITH_TRACING: 'false' });
    expect(config.queryLayer.framework).toBe('langchain');
    expect(config.warnings).toEqual([]);
    expect(queryLayerWarnings('[Query Layer]')).toEqual([]);
  });

  test.each([['LANGSMITH_TRACING'], ['LANGSMITH_TRACING_V2'], ['LANGCHAIN_TRACING'], ['LANGCHAIN_TRACING_V2']] as const)(
    'langchain with %s=true warns once naming the variable, never a value, and falls back to llamaindex (P-10)',
    (name) => {
      setLangChainResolverForTests(() => true);
      const env = {
        RAG_PIPELINE: 'v2',
        RAG_QUERY_LAYER: 'true',
        RAG_QUERY_FRAMEWORK: 'langchain',
        LANGSMITH_API_KEY: 'sentinel-langsmith-value-7f3a',
        LANGSMITH_ENDPOINT: 'https://sentinel-endpoint.invalid',
        [name]: 'true',
      };
      const first = loadRagConfig(env);
      const second = loadRagConfig({ ...env, RAG_RERANK_TIER_CHAT: 'quality' });
      for (const config of [first, second]) expect(config.queryLayer.framework).toBe('llamaindex');
      const logged = queryLayerWarnings('[Query Layer]');
      expect(logged).toHaveLength(1);
      expect(logged[0]).toContain(name);
      expect(JSON.stringify([logged, first.warnings])).not.toMatch(/sentinel/u);
      expect(first.warnings).toHaveLength(1);
    },
  );

  test('a tracing variable does not change the llamaindex framework and logs nothing', () => {
    setLangChainResolverForTests(() => true);
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', LANGSMITH_TRACING: 'true' });
    expect(config.queryLayer.framework).toBe('llamaindex');
    expect(config.warnings).toEqual([]);
    expect(queryLayerWarnings('[Query Layer]')).toEqual([]);
  });

  test('langchain whose packages cannot be resolved falls back to llamaindex with one warning (D-44)', () => {
    setLangChainResolverForTests(() => false);
    const env = { RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_FRAMEWORK: 'langchain' };
    const config = loadRagConfig(env);
    expect(config.queryLayer.framework).toBe('llamaindex');
    expect(loadRagConfig({ ...env, RAG_RERANK_TIER_CHAT: 'quality' }).queryLayer.framework).toBe('llamaindex');
    const logged = queryLayerWarnings('[Query Layer]');
    expect(logged).toHaveLength(1);
    expect(logged[0]).toContain('@langchain');
  });

  test('the default RagEnvInput carries the tracing variables LangChain reads from process.env', async () => {
    const { langchainTracingEnv } = await import('@/lib/rag/deps');
    expect(
      langchainTracingEnv({ LANGSMITH_TRACING: 'true', LANGCHAIN_TRACING_V2: 'false', LANGCHAIN_API_KEY: 'x', RAG_PIPELINE: 'v2' }),
    ).toEqual({ LANGSMITH_TRACING: 'true', LANGCHAIN_TRACING_V2: 'false' });
  });

  test('the shipped resolver finds the installed @langchain packages', () => {
    setLangChainResolverForTests(null);
    expect(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_FRAMEWORK: 'langchain' }).queryLayer.framework).toBe('langchain');
  });

  test('expand, hyde and decompose are dropped from the voice allow-list with one warning naming them', () => {
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_VOICE_TRANSFORMS: 'condense_history,hyde,expand' });
    expect(config.queryLayer.voiceTransforms).toEqual(['condense_history']);
    const logged = queryLayerWarnings('[Query Layer]');
    expect(logged).toHaveLength(1);
    expect(logged[0]).toContain('hyde');
    expect(logged[0]).toContain('expand');
    expect(loadRagConfig({ RAG_QUERY_VOICE_TRANSFORMS: 'translate,normalize_dates' }).queryLayer.voiceTransforms).toEqual([
      'translate',
      'normalize_dates',
    ]);
  });

  test('translate-disabled profiles keep embedding-profile ids and drop malformed entries with a warning (D-24)', () => {
    const config = loadRagConfig({ RAG_QUERY_TRANSLATE_DISABLED_PROFILES: 'openai-3-small-1536, synthetic.profile_b,openai-3-small-1536,bad id,<x>' });
    expect(config.queryLayer.translateDisabledProfiles).toEqual(['openai-3-small-1536', 'synthetic.profile_b']);
    expect(queryLayerWarnings('[Query Layer]')).toHaveLength(1);
    expect(loadRagConfig({ RAG_QUERY_TRANSLATE_DISABLED_PROFILES: 'synthetic-profile-c' }).queryLayer.translateDisabledProfiles).toEqual(['synthetic-profile-c']);
  });

  test('profile timeouts follow A-12 and RAG_STAGE_TIMEOUTS overrides only the named profile', () => {
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_STAGE_TIMEOUTS: 'chat.condense=400' });
    for (const profile of ['chat', 'embed', 'media'] as const) {
      expect(config.timeouts[profile]).toMatchObject({
        translate: 1050,
        expand: 1050,
        decompose: 1050,
        hyde: 900,
        semantic_cache: 150,
        query_gate: 50,
        normalize_dates: 50,
      });
    }
    expect(config.timeouts.chat.condense).toBe(400);
    expect(config.timeouts.embed.condense).toBe(1050);
    expect(config.timeouts.media.condense).toBe(1050);
    expect(config.timeouts.voice).toMatchObject({ condense: 300, query_gate: 50, normalize_dates: 50, translate: 250 });
    for (const stage of [...QUERY_LAYER_STAGES, 'translate'] as const) expect(config.timeouts.eval[stage]).toBe(60000);
    expect(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_STAGE_TIMEOUTS: 'translate=900' }).timeouts.chat.translate).toBe(900);
  });

  test('A-12: with the layer off translate keeps the Phase 4 value and voice keeps its numbers', () => {
    const off = loadRagConfig({ RAG_PIPELINE: 'v2' });
    expect(off.timeouts.chat.translate).toBe(1000);
    expect(off.timeouts.embed.translate).toBe(1000);
    const on = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' });
    expect(on.timeouts.voice).toMatchObject({ condense: 300, translate: 250 });
    expect(PROFILE_STAGE_DEFAULTS.voice.condense).toBe(300);
  });

  test('the cache distance is capped at 0.2 and TTLs are bounded', () => {
    const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_SEMANTIC_CACHE: 'pgvector', RAG_SEMANTIC_CACHE_MAX_DISTANCE: '0.5' });
    expect(config.semanticCache.maxDistance).toBe(0.05);
    expect(queryLayerWarnings('[Semantic Cache]')).toHaveLength(1);
    expect(loadRagConfig({ RAG_SEMANTIC_CACHE_MAX_DISTANCE: '0.12' }).semanticCache.maxDistance).toBe(0.12);
    expect(loadRagConfig({ RAG_SEMANTIC_CACHE_MAX_DISTANCE: '0' }).semanticCache.maxDistance).toBe(0.05);
    expect(loadRagConfig({ RAG_SEMANTIC_CACHE_TTL: '0' }).semanticCache.ttl).toBe(3600);
    expect(loadRagConfig({ RAG_SEMANTIC_CACHE_REFUSAL_TTL: '120', RAG_SEMANTIC_CACHE_EMBED_STORE: 'true' }).semanticCache).toMatchObject({
      refusalTtl: 120,
      embedStore: true,
    });
    expect(loadRagConfig({ RAG_SEMANTIC_CACHE: 'redis' }).semanticCache.backend).toBe('off');
  });

  test('a malformed model id falls back to the default and the warning does not echo it', () => {
    const config = loadRagConfig({ RAG_QUERY_LLM_MODEL: 'bad model<script>' });
    expect(config.queryLayer.model).toBe('openai/gpt-4.1-nano');
    expect(loadRagConfig({ RAG_QUERY_LLM_MODEL: 'mistralai/mistral-small-3.2-24b-instruct' }).queryLayer.model).toBe(
      'mistralai/mistral-small-3.2-24b-instruct',
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain('<script>');
  });

  test('the new switches are part of the memo key', () => {
    const off = loadRagConfig({ RAG_PIPELINE: 'v2' });
    const on = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true' });
    expect(off).not.toBe(on);
    expect(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_HYDE: 'true' })).not.toBe(on);
  });
});

describe('retrieval backend (D-11, D-24)', () => {
  test('an empty env input gives pgvector for chat and voice and a 300 s lag bound', () => {
    expect(loadRagConfig({}).backend).toEqual({ default: 'pgvector', voice: 'pgvector', maxLagSeconds: 300 });
    expect(configWarnings()).toEqual([]);
  });

  test('parses the chat and voice backends separately, normalising case and spaces', () => {
    const config = loadRagConfig({ RAG_RETRIEVAL_BACKEND: 'qdrant', RAG_RETRIEVAL_BACKEND_VOICE: 'weaviate' });
    expect(config.backend.default).toBe('qdrant');
    expect(config.backend.voice).toBe('weaviate');
    const mixed = loadRagConfig({ RAG_RETRIEVAL_BACKEND: '  Weaviate ', RAG_RETRIEVAL_BACKEND_VOICE: ' QDRANT' });
    expect(mixed.backend).toMatchObject({ default: 'weaviate', voice: 'qdrant' });
    expect(configWarnings()).toEqual([]);
  });

  test('an unknown backend falls back to pgvector with one [RAG Config] warning naming the variable', () => {
    const env = { RAG_RETRIEVAL_BACKEND: 'milvus', QDRANT_READ_API_KEY: 'placeholder-read-key' };
    const config = loadRagConfig(env);
    expect(config.backend.default).toBe('pgvector');
    expect(config.backend.voice).toBe('pgvector');
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_RETRIEVAL_BACKEND');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('placeholder-read-key');
    loadRagConfig({ ...env });
    expect(configWarnings()).toHaveLength(1);
  });

  test('an unknown voice backend falls back to pgvector without touching the chat backend', () => {
    const config = loadRagConfig({ RAG_RETRIEVAL_BACKEND: 'qdrant', RAG_RETRIEVAL_BACKEND_VOICE: 'faiss' });
    expect(config.backend).toMatchObject({ default: 'qdrant', voice: 'pgvector' });
    expect(configWarnings()).toHaveLength(1);
    expect(configWarnings()[0]).toContain('RAG_RETRIEVAL_BACKEND_VOICE');
  });

  test.each(['0', '-5', 'abc', '1.5', ''])('a lag of %j falls back to 300', (value) => {
    expect(loadRagConfig({ RAG_VECTOR_SYNC_MAX_LAG_SECONDS: value }).backend.maxLagSeconds).toBe(300);
  });

  test('a positive integer lag is kept', () => {
    expect(loadRagConfig({ RAG_VECTOR_SYNC_MAX_LAG_SECONDS: ' 120 ' }).backend.maxLagSeconds).toBe(120);
  });

  test('RAG_PIPELINE=legacy still parses the backend values (the factory applies the legacy rule)', () => {
    const config = loadRagConfig({ RAG_PIPELINE: 'legacy', RAG_RETRIEVAL_BACKEND: 'qdrant', RAG_VECTOR_SYNC_MAX_LAG_SECONDS: '60' });
    expect(config.pipeline).toBe('legacy');
    expect(config.backend).toEqual({ default: 'qdrant', voice: 'pgvector', maxLagSeconds: 60 });
  });

  test('the backend values are part of the memo key', () => {
    const base = loadRagConfig({});
    expect(loadRagConfig({ RAG_RETRIEVAL_BACKEND: 'qdrant' })).not.toBe(base);
    expect(loadRagConfig({ RAG_RETRIEVAL_BACKEND_VOICE: 'qdrant' })).not.toBe(base);
    expect(loadRagConfig({ RAG_VECTOR_SYNC_MAX_LAG_SECONDS: '60' })).not.toBe(base);
  });
});

describe('revision 4 defaults (07-45: RAG_ROLLOUTS, RAG_LANG_CONFIDENCE)', () => {
  test('an empty env input gives rollouts off and mapped confidence with no warning', () => {
    const config = loadRagConfig({});
    expect(config.rollouts).toEqual({ enabled: false });
    expect(config.lang).toEqual({ confidence: 'mapped' });
    expect(configWarnings()).toEqual([]);
  });

  test.each([
    ['TRUE', true],
    [' true ', true],
    ['false', false],
  ])('RAG_ROLLOUTS=%j parses to %s', (value, expected) => {
    expect(loadRagConfig({ RAG_ROLLOUTS: value }).rollouts.enabled).toBe(expected);
    expect(configWarnings()).toEqual([]);
  });

  test('RAG_LANG_CONFIDENCE accepts calibrated and mapped, case and spaces normalised', () => {
    expect(loadRagConfig({ RAG_LANG_CONFIDENCE: 'calibrated' }).lang.confidence).toBe('calibrated');
    expect(loadRagConfig({ RAG_LANG_CONFIDENCE: ' Calibrated ' }).lang.confidence).toBe('calibrated');
    expect(loadRagConfig({ RAG_LANG_CONFIDENCE: 'mapped' }).lang.confidence).toBe('mapped');
    expect(configWarnings()).toEqual([]);
  });

  test('RAG_ROLLOUTS=yes falls back to false with one [RAG Config] warning naming the variable', () => {
    expect(loadRagConfig({ RAG_ROLLOUTS: 'yes' }).rollouts.enabled).toBe(false);
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_ROLLOUTS');
  });

  test('RAG_LANG_CONFIDENCE=fuzzy falls back to mapped with one [RAG Config] warning naming the variable', () => {
    expect(loadRagConfig({ RAG_LANG_CONFIDENCE: 'fuzzy' }).lang.confidence).toBe('mapped');
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_LANG_CONFIDENCE');
  });

  test('both values are part of the memo key', () => {
    const base = loadRagConfig({});
    expect(loadRagConfig({})).toBe(base);
    expect(loadRagConfig({ RAG_ROLLOUTS: 'true' })).not.toBe(base);
    expect(loadRagConfig({ RAG_LANG_CONFIDENCE: 'calibrated' })).not.toBe(base);
  });
});

describe('Phase 4.2 tuning switches (D-04, D-40, D-42, D-53)', () => {
  const BOOLEANS = [
    ['RAG_LEXICAL_DICTIONARY', 'lexicalDictionary'],
    ['RAG_LEXICAL_STEM_IT', 'lexicalStemIt'],
    ['RAG_VERSION_SCOPE', 'versionScope'],
    ['RAG_TABLE_LOOKUP', 'tableLookup'],
    ['RAG_DUP_CLUSTERS', 'dupClusters'],
    ['RAG_IDENTIFIER_INDEX', 'identifierIndex'],
    ['RAG_IDENTIFIER_FILTER', 'identifierFilter'],
  ] as const;
  const PREREQS: Record<string, Record<string, string>> = {
    RAG_VERSION_SCOPE: { RAG_LEXICAL_SEARCH: 'true' },
    RAG_IDENTIFIER_FILTER: { RAG_IDENTIFIER_INDEX: 'true' },
  };

  test('unset: every switch is off, diversity is off, the lexical version is 2 and no warning is logged', () => {
    const config = loadRagConfig({});
    for (const [, field] of BOOLEANS) expect(config.v2[field], field).toBe(false);
    expect(config.v2.resultDiversity).toBe('off');
    expect(config.v2.lexicalVersion).toBe(2);
    expect(configWarnings()).toEqual([]);
  });

  test('unset: every pre-existing v2 field keeps its value', () => {
    const rest = withoutPhase42(loadRagConfig({ RAG_PIPELINE: 'v2' }).v2);
    expect(rest).toEqual({
      lexicalSearch: false,
      reranker: 'none',
      rerankTier: { chat: 'quality', voice: 'fast' },
      voyageModelByLang: {},
      refusalThreshold: false,
      refusalFloor: 'similarity',
      refusalFloorTranslated: false,
      refusalFloorHistoryFallback: false,
      refusalFloorCalibrated: false,
      edgeOrder: false,
      compression: false,
      tokenBudget: 6000,
      parentChild: false,
      iterativeScan: 'off',
      exactScanCutoff: 0,
      lexicalTranslation: false,
      paramsOverride: {},
      hasCohereKey: false,
      hasVoyageKey: false,
      domainEmbeddings: { enabled: false, maxLegs: 2, timeoutMs: 800 },
      terminology: false,
      terminologyDense: false,
      terminologyMining: false,
    });
  });

  test.each(BOOLEANS)('%s accepts true and false', (name, field) => {
    expect(loadRagConfig({ ...PREREQS[name], [name]: 'true' }).v2[field]).toBe(true);
    expect(loadRagConfig({ ...PREREQS[name], [name]: 'TRUE' }).v2[field]).toBe(true);
    expect(loadRagConfig({ ...PREREQS[name], [name]: 'false' }).v2[field]).toBe(false);
    expect(configWarnings()).toEqual([]);
  });

  test.each(BOOLEANS)('%s: any other value warns once and uses false', (name, field) => {
    for (let i = 0; i < 3; i += 1) {
      expect(loadRagConfig({ ...PREREQS[name], [name]: 'on' }).v2[field]).toBe(false);
    }
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('[RAG Config]');
  });

  test('RAG_RESULT_DIVERSITY accepts off, collapse and mmr; anything else warns once and uses off', () => {
    const clusters = { RAG_DUP_CLUSTERS: 'true' };
    expect(loadRagConfig({ ...clusters, RAG_RESULT_DIVERSITY: 'off' }).v2.resultDiversity).toBe('off');
    expect(loadRagConfig({ ...clusters, RAG_RESULT_DIVERSITY: 'collapse' }).v2.resultDiversity).toBe('collapse');
    expect(loadRagConfig({ ...clusters, RAG_RESULT_DIVERSITY: 'MMR' }).v2.resultDiversity).toBe('mmr');
    expect(configWarnings()).toEqual([]);
    expect(loadRagConfig({ RAG_RESULT_DIVERSITY: 'random' }).v2.resultDiversity).toBe('off');
    expect(loadRagConfig({ RAG_RESULT_DIVERSITY: 'random', RAG_PIPELINE: 'v2' }).v2.resultDiversity).toBe('off');
    expect(configWarnings()).toHaveLength(1);
    expect(configWarnings()[0]).toContain('RAG_RESULT_DIVERSITY');
  });

  test('identifier filter without the identifier index warns once and runs unfiltered', () => {
    const a = loadRagConfig({ RAG_IDENTIFIER_FILTER: 'true' });
    const b = loadRagConfig({ RAG_IDENTIFIER_FILTER: 'true', RAG_IDENTIFIER_INDEX: 'false' });
    for (const config of [a, b]) {
      expect(config.v2.identifierFilter).toBe(false);
      expect(config.disabledStages.has('identifier_resolve')).toBe(true);
      expect(config.disabledStages.has('identifier_guard')).toBe(true);
    }
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_IDENTIFIER_INDEX');
  });

  test('version scope without the lexical leg warns once and scopes to current versions only', () => {
    const config = loadRagConfig({ RAG_VERSION_SCOPE: 'true' });
    loadRagConfig({ RAG_VERSION_SCOPE: 'true', RAG_LEXICAL_SEARCH: 'false' });
    expect(config.v2.versionScope).toBe(false);
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_LEXICAL_SEARCH');
    expect(loadRagConfig({ RAG_VERSION_SCOPE: 'true', RAG_LEXICAL_SEARCH: 'true' }).v2.versionScope).toBe(true);
  });

  test('collapse without duplicate clusters warns once and keeps the value', () => {
    expect(loadRagConfig({ RAG_RESULT_DIVERSITY: 'collapse' }).v2.resultDiversity).toBe('collapse');
    loadRagConfig({ RAG_RESULT_DIVERSITY: 'collapse', RAG_DUP_CLUSTERS: 'false' });
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_DUP_CLUSTERS');
    expect(loadRagConfig({ RAG_RESULT_DIVERSITY: 'mmr' }).v2.resultDiversity).toBe('mmr');
    expect(configWarnings()).toHaveLength(1);
  });

  test('changing any one of the eight variables returns a different configuration object', () => {
    const base = loadRagConfig({});
    for (const [name] of BOOLEANS) expect(loadRagConfig({ [name]: 'true' }), name).not.toBe(base);
    expect(loadRagConfig({ RAG_RESULT_DIVERSITY: 'mmr' })).not.toBe(base);
  });

  test('the four stages are disabled while their switch is off', () => {
    const off = loadRagConfig({});
    for (const stage of PHASE42_STAGES) expect(off.disabledStages.has(stage as never), stage).toBe(true);
    const on = loadRagConfig({
      RAG_TABLE_LOOKUP: 'true',
      RAG_DUP_CLUSTERS: 'true',
      RAG_RESULT_DIVERSITY: 'collapse',
      RAG_IDENTIFIER_INDEX: 'true',
      RAG_IDENTIFIER_FILTER: 'true',
    });
    for (const stage of PHASE42_STAGES) expect(on.disabledStages.has(stage as never), stage).toBe(false);
    expect(loadRagConfig({ RAG_RESULT_DIVERSITY: 'mmr' }).disabledStages.has('diversify' as never)).toBe(false);
    expect(loadRagConfig({ RAG_IDENTIFIER_INDEX: 'true' }).disabledStages.has('identifier_resolve' as never)).toBe(true);
  });

  test('RAG_DISABLED_STAGES accepts the four stage names', () => {
    const config = loadRagConfig({ RAG_TABLE_LOOKUP: 'true', RAG_DISABLED_STAGES: 'table_lookup,diversify,identifier_resolve,identifier_guard' });
    for (const stage of PHASE42_STAGES) expect(config.disabledStages.has(stage as never), stage).toBe(true);
    expect(configWarnings()).toEqual([]);
  });
});

describe('terminology switches (D-15, D-18, D-19)', () => {
  test('default env: switches off, stage disabled, timeouts in every profile', () => {
    const config = loadRagConfig({});
    expect(config.v2.terminology).toBe(false);
    expect(config.v2.terminologyDense).toBe(false);
    expect(config.v2.terminologyMining).toBe(false);
    expect(config.disabledStages.has('terminology')).toBe(true);
    expect(config.timeouts.chat.terminology).toBe(50);
    expect(config.timeouts.embed.terminology).toBe(50);
    expect(config.timeouts.voice.terminology).toBe(30);
    expect(config.timeouts.eval.terminology).toBe(1000);
    expect(config.warnings).toEqual([]);
  });

  test('RAG_TERMINOLOGY=true enables the stage whatever the pipeline value', () => {
    for (const pipeline of [undefined, 'legacy', 'v2']) {
      const config = loadRagConfig({ RAG_PIPELINE: pipeline, RAG_TERMINOLOGY: 'true' });
      expect(config.v2.terminology).toBe(true);
      expect(config.disabledStages.has('terminology')).toBe(false);
    }
  });

  test('an unparseable value warns and stays false', () => {
    const config = loadRagConfig({ RAG_TERMINOLOGY: 'yes-please' });
    expect(config.v2.terminology).toBe(false);
    expect(config.disabledStages.has('terminology')).toBe(true);
    expect(config.warnings).toHaveLength(1);
    expect(configWarnings()).toHaveLength(1);
    expect(loadRagConfig({ RAG_TERMINOLOGY: 'true', RAG_TERMINOLOGY_MINING: 'maybe' }).v2.terminologyMining).toBe(false);
  });

  test('RAG_TERMINOLOGY_DENSE without RAG_TERMINOLOGY is off with a warning', () => {
    const config = loadRagConfig({ RAG_TERMINOLOGY: 'false', RAG_TERMINOLOGY_DENSE: 'true' });
    expect(config.v2.terminologyDense).toBe(false);
    expect(config.warnings).toHaveLength(1);
    expect(configWarnings().join(' ')).toContain('RAG_TERMINOLOGY_DENSE');
  });

  test('RAG_TERMINOLOGY=true with RAG_LEXICAL_SEARCH=false warns once per process that term:0 is not built (I-1)', () => {
    const first = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_TERMINOLOGY: 'true', RAG_LEXICAL_SEARCH: 'false' });
    expect(first.v2.terminology).toBe(true);
    expect(first.warnings.join(' ')).toContain('RAG_LEXICAL_SEARCH');
    loadRagConfig({ RAG_PIPELINE: 'v2', RAG_TERMINOLOGY: 'true' });
    loadRagConfig({ RAG_TERMINOLOGY: 'true', RAG_TERMINOLOGY_DENSE: 'true' });
    const logged = configWarnings().filter((line) => line.includes('RAG_TERMINOLOGY') && line.includes('RAG_LEXICAL_SEARCH'));
    expect(logged).toHaveLength(1);
    expect(logged[0]).toContain('term:0');
  });

  test('no lexical warning while RAG_LEXICAL_SEARCH=true or RAG_TERMINOLOGY is off', () => {
    expect(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_TERMINOLOGY: 'true', RAG_LEXICAL_SEARCH: 'true' }).warnings).toEqual([]);
    expect(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false' }).warnings).toEqual([]);
    expect(configWarnings()).toEqual([]);
  });

  test('the dense variant is ignored for the voice profile', () => {
    expect(typeof terminologyDenseFor).toBe('function');
    const config = loadRagConfig({ RAG_TERMINOLOGY: 'true', RAG_TERMINOLOGY_DENSE: 'true' });
    expect(config.v2.terminologyDense).toBe(true);
    expect(terminologyDenseFor(config, 'chat')).toBe(true);
    expect(terminologyDenseFor(config, 'embed')).toBe(true);
    expect(terminologyDenseFor(config, 'voice')).toBe(false);
    expect(terminologyDenseFor(loadRagConfig({ RAG_TERMINOLOGY_DENSE: 'true' }), 'chat')).toBe(false);
  });

  test('RAG_DISABLED_STAGES=terminology disables the stage while the switch is on', () => {
    const config = loadRagConfig({ RAG_TERMINOLOGY: 'true', RAG_DISABLED_STAGES: 'terminology' });
    expect(config.v2.terminology).toBe(true);
    expect(config.disabledStages.has('terminology')).toBe(true);
    expect(config.operatorDisabledStages?.has('terminology')).toBe(true);
  });

  test('RAG_STAGE_TIMEOUTS can set the terminology budget', () => {
    expect(loadRagConfig({ RAG_STAGE_TIMEOUTS: 'terminology=80' }).timeouts.chat.terminology).toBe(80);
  });

  test('the three switches are part of the memo key', () => {
    const base = { RAG_TERMINOLOGY: 'true' };
    expect(loadRagConfig({}).v2.terminology).toBe(false);
    expect(loadRagConfig(base).v2.terminology).toBe(true);
    expect(loadRagConfig({ ...base, RAG_TERMINOLOGY_DENSE: 'true' }).v2.terminologyDense).toBe(true);
    expect(loadRagConfig(base).v2.terminologyDense).toBe(false);
    expect(loadRagConfig({ ...base, RAG_TERMINOLOGY_MINING: 'true' }).v2.terminologyMining).toBe(true);
    expect(loadRagConfig(base).v2.terminologyMining).toBe(false);
  });
});

describe('RAG_EMBED_VERSION_SCOPE (D-58, D-40)', () => {
  const FULL = { RAG_EMBED_VERSION_SCOPE: 'true', RAG_VERSION_SCOPE: 'true', RAG_LEXICAL_SEARCH: 'true' };

  function embedWarnings(): string[] {
    return configWarnings().filter((line) => line.includes('RAG_EMBED_VERSION_SCOPE'));
  }

  test('unset: the embed switch is false and no warning is logged', () => {
    expect(loadRagConfig({}).v2.embedVersionScope).toBe(false);
    expect(loadRagConfig({ RAG_PIPELINE: 'v2' }).v2.embedVersionScope).toBe(false);
    expect(configWarnings()).toEqual([]);
  });

  test('unset: every other v2 field equals the configuration without the variable', () => {
    const { embedVersionScope: _a, ...withEmbedUnset } = loadRagConfig({ RAG_VERSION_SCOPE: 'true', RAG_LEXICAL_SEARCH: 'true' }).v2;
    resetRagConfigForTests();
    const { embedVersionScope: _b, ...withEmbedFalse } = loadRagConfig({
      RAG_VERSION_SCOPE: 'true',
      RAG_LEXICAL_SEARCH: 'true',
      RAG_EMBED_VERSION_SCOPE: 'false',
    }).v2;
    expect(withEmbedFalse).toEqual(withEmbedUnset);
    expect(withEmbedUnset.versionScope).toBe(true);
  });

  test('true together with the effective version scope: true, no warning', () => {
    expect(loadRagConfig(FULL).v2.embedVersionScope).toBe(true);
    expect(loadRagConfig({ ...FULL, RAG_EMBED_VERSION_SCOPE: 'TRUE' }).v2.embedVersionScope).toBe(true);
    expect(configWarnings()).toEqual([]);
  });

  test('true while RAG_VERSION_SCOPE is off: one warning naming both variables, false', () => {
    for (const versionScope of [undefined, 'false']) {
      const env: Record<string, string> = { RAG_EMBED_VERSION_SCOPE: 'true', RAG_LEXICAL_SEARCH: 'true' };
      if (versionScope) env.RAG_VERSION_SCOPE = versionScope;
      expect(loadRagConfig(env).v2.embedVersionScope).toBe(false);
    }
    const warnings = embedWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('[RAG Config]');
    expect(warnings[0]).toContain('RAG_VERSION_SCOPE');
  });

  test('true while the version scope is invalid because lexical search is off: one embed warning, false', () => {
    const config = loadRagConfig({ RAG_EMBED_VERSION_SCOPE: 'true', RAG_VERSION_SCOPE: 'true' });
    expect(config.v2.versionScope).toBe(false);
    expect(config.v2.embedVersionScope).toBe(false);
    loadRagConfig({ RAG_EMBED_VERSION_SCOPE: 'true', RAG_VERSION_SCOPE: 'true', RAG_LEXICAL_SEARCH: 'false' });
    const warnings = embedWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_VERSION_SCOPE');
  });

  test('false never warns, whatever the version scope', () => {
    expect(loadRagConfig({ ...FULL, RAG_EMBED_VERSION_SCOPE: 'false' }).v2.embedVersionScope).toBe(false);
    expect(loadRagConfig({ RAG_EMBED_VERSION_SCOPE: 'false' }).v2.embedVersionScope).toBe(false);
    expect(configWarnings()).toEqual([]);
  });

  test('any other value warns once and is false', () => {
    for (let i = 0; i < 3; i += 1) {
      expect(loadRagConfig({ ...FULL, RAG_EMBED_VERSION_SCOPE: 'on' }).v2.embedVersionScope).toBe(false);
    }
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('[RAG Config]');
  });

  test('the variable is part of the memo key', () => {
    const base = loadRagConfig({ RAG_VERSION_SCOPE: 'true', RAG_LEXICAL_SEARCH: 'true' });
    expect(loadRagConfig(FULL)).not.toBe(base);
    expect(loadRagConfig({})).not.toBe(loadRagConfig({ RAG_EMBED_VERSION_SCOPE: 'true' }));
  });
});

describe('Phase 3.3 switches (D-03, D-29, D-33)', () => {
  const UNIFIED = { RAG_INGEST_PIPELINE: 'unified' };

  function ragV2(extra: Record<string, string>) {
    return loadRagConfig({ RAG_PIPELINE: 'v2', ...extra });
  }

  test('unset: everything off, nothing logged, no new field changes an existing one', () => {
    const rag = loadRagConfig({});
    expect(rag.v2.attributeFilter).toBe('off');
    expect(rag.v2.lexicalQuantity).toBe(false);
    expect(rag.docAttributes).toBe(false);
    expect(rag.v2.lexicalVersion).toBe(2);
    expect(rag.disabledStages.has('attribute_resolve')).toBe(true);
    const ingest = loadIngestConfig({});
    expect({
      sectionRules: ingest.sectionRules,
      pageBoilerplate: ingest.pageBoilerplate,
      docAttributes: ingest.docAttributes,
      attributeHeader: ingest.attributeHeader,
    }).toEqual({ sectionRules: 'off', pageBoilerplate: 'off', docAttributes: false, attributeHeader: false });
    expect(warn).not.toHaveBeenCalled();
  });

  test('explicit off values equal the unset configuration for every existing field', () => {
    const offEnv = {
      RAG_SECTION_RULES: 'off',
      RAG_PAGE_BOILERPLATE: 'off',
      RAG_DOC_ATTRIBUTES: 'false',
      RAG_ATTRIBUTE_HEADER: 'false',
      RAG_ATTRIBUTE_FILTER: 'off',
      RAG_LEXICAL_QUANTITY: 'false',
    };
    const { warnings: _a, ...ingestUnset } = loadIngestConfig({});
    const { warnings: _b, ...ingestOff } = loadIngestConfig(offEnv);
    expect(ingestOff).toEqual(ingestUnset);
    const ragUnset = loadRagConfig({});
    const ragOff = loadRagConfig(offEnv);
    expect({ ...ragOff, disabledStages: [...ragOff.disabledStages].sort() }).toEqual({ ...ragUnset, disabledStages: [...ragUnset.disabledStages].sort() });
    expect(warn).not.toHaveBeenCalled();
  });

  test('accepted values with every need met are kept and log nothing', () => {
    for (const mode of ['off', 'detect', 'rules', 'both'] as const) {
      expect(loadIngestConfig({ ...UNIFIED, RAG_PAGE_BOILERPLATE: mode }).pageBoilerplate).toBe(mode);
    }
    const ingest = loadIngestConfig({ ...UNIFIED, RAG_SECTION_RULES: 'on', RAG_DOC_ATTRIBUTES: 'true', RAG_ATTRIBUTE_HEADER: 'true' });
    expect(ingest).toMatchObject({ sectionRules: 'on', docAttributes: true, attributeHeader: true });
    for (const mode of ['hard', 'soft'] as const) {
      const rag = ragV2({ RAG_DOC_ATTRIBUTES: 'true', RAG_ATTRIBUTE_FILTER: mode });
      expect(rag.v2.attributeFilter).toBe(mode);
      expect(rag.docAttributes).toBe(true);
      expect(rag.disabledStages.has('attribute_resolve')).toBe(false);
    }
    expect(loadRagConfig({ RAG_LEXICAL_QUANTITY: 'true' }).v2.lexicalQuantity).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  test.each([
    ['RAG_ATTRIBUTE_FILTER', 'maybe'],
    ['RAG_LEXICAL_QUANTITY', 'on'],
  ] as const)('rag %s=%s falls back to off with one [RAG Config] warning', (name, raw) => {
    const config = ragV2({ RAG_DOC_ATTRIBUTES: 'true', [name]: raw });
    loadRagConfig({ RAG_PIPELINE: 'v2', RAG_DOC_ATTRIBUTES: 'true', [name]: raw });
    expect(config.v2.attributeFilter).toBe('off');
    expect(config.v2.lexicalQuantity).toBe(false);
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(name);
  });

  test('the filter without document attributes warns once naming both variables and is off', () => {
    const config = ragV2({ RAG_ATTRIBUTE_FILTER: 'hard' });
    loadRagConfig({ RAG_PIPELINE: 'v2', RAG_ATTRIBUTE_FILTER: 'hard' });
    expect(config.v2.attributeFilter).toBe('off');
    expect(config.disabledStages.has('attribute_resolve')).toBe(true);
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_ATTRIBUTE_FILTER');
    expect(warnings[0]).toContain('RAG_DOC_ATTRIBUTES');
  });

  test.each([
    ['set to legacy', { RAG_PIPELINE: 'legacy' }],
    ['defaulted', {}],
  ] as const)('the filter while the pipeline is %s warns once and is off', (_label, pipelineEnv) => {
    const config = loadRagConfig({ ...pipelineEnv, RAG_DOC_ATTRIBUTES: 'true', RAG_ATTRIBUTE_FILTER: 'soft' });
    expect(config.pipeline).toBe('legacy');
    expect(config.v2.attributeFilter).toBe('off');
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_PIPELINE');
  });

  test('both filter needs unmet give two warnings, one per need', () => {
    const config = loadRagConfig({ RAG_ATTRIBUTE_FILTER: 'hard' });
    expect(config.v2.attributeFilter).toBe('off');
    const warnings = configWarnings();
    expect(warnings).toHaveLength(2);
    expect(warnings.some((line) => line.includes('RAG_DOC_ATTRIBUTES'))).toBe(true);
    expect(warnings.some((line) => line.includes('RAG_PIPELINE'))).toBe(true);
  });

  test.each([
    ['RAG_SECTION_RULES', 'on', 'sectionRules', 'off'],
    ['RAG_PAGE_BOILERPLATE', 'both', 'pageBoilerplate', 'off'],
    ['RAG_DOC_ATTRIBUTES', 'true', 'docAttributes', false],
  ] as const)('ingest %s=%s without the unified pipeline warns once under [RAG Config] and is off', (name, raw, field, effective) => {
    const config = loadIngestConfig({ [name]: raw });
    loadIngestConfig({ [name]: raw, RAG_INGEST_PIPELINE: 'legacy' });
    expect((config as unknown as Record<string, unknown>)[field]).toBe(effective);
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(name);
    expect(warnings[0]).toContain('RAG_INGEST_PIPELINE');
    expect(ingestConfigWarnings()).toEqual([]);
  });

  test('the header without effective attributes warns exactly once and is off', () => {
    const config = loadIngestConfig({ ...UNIFIED, RAG_ATTRIBUTE_HEADER: 'true' });
    expect(config.attributeHeader).toBe(false);
    expect(configWarnings()).toHaveLength(1);
    expect(configWarnings()[0]).toContain('RAG_DOC_ATTRIBUTES');
  });

  test('the header with attributes requested on a legacy pipeline: one warning per unmet need, both off', () => {
    const config = loadIngestConfig({ RAG_DOC_ATTRIBUTES: 'true', RAG_ATTRIBUTE_HEADER: 'true' });
    expect(config).toMatchObject({ docAttributes: false, attributeHeader: false });
    const warnings = configWarnings();
    expect(warnings).toHaveLength(2);
    expect(warnings.filter((line) => line.includes('RAG_ATTRIBUTE_HEADER'))).toHaveLength(1);
  });

  test('a second load logs nothing more; changing any one variable returns a different object', () => {
    const env = { RAG_ATTRIBUTE_FILTER: 'hard' };
    loadRagConfig(env);
    const count = warn.mock.calls.length;
    loadRagConfig(env);
    expect(warn.mock.calls.length).toBe(count);

    const rag = loadRagConfig({});
    for (const [name, value] of [['RAG_ATTRIBUTE_FILTER', 'soft'], ['RAG_LEXICAL_QUANTITY', 'true'], ['RAG_DOC_ATTRIBUTES', 'true']]) {
      expect(loadRagConfig({ [name]: value }), name).not.toBe(rag);
    }
    const ingest = loadIngestConfig({});
    for (const [name, value] of [['RAG_SECTION_RULES', 'on'], ['RAG_PAGE_BOILERPLATE', 'detect'], ['RAG_DOC_ATTRIBUTES', 'true'], ['RAG_ATTRIBUTE_HEADER', 'true']]) {
      expect(loadIngestConfig({ [name]: value }), name).not.toBe(ingest);
    }
  });

  test('attribute_resolve is accepted by RAG_DISABLED_STAGES and RAG_STAGE_TIMEOUTS', () => {
    const config = ragV2({
      RAG_DOC_ATTRIBUTES: 'true',
      RAG_ATTRIBUTE_FILTER: 'hard',
      RAG_DISABLED_STAGES: 'attribute_resolve',
      RAG_STAGE_TIMEOUTS: 'chat.attribute_resolve=250',
    });
    expect(config.v2.attributeFilter).toBe('hard');
    expect(config.disabledStages.has('attribute_resolve')).toBe(true);
    expect(config.timeouts.chat.attribute_resolve).toBe(250);
    expect(configWarnings()).toEqual([]);
  });
});

describe('Phase 4.4 lexical scoring (D-05)', () => {
  const ON = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' };
  const DEFAULT = { mode: 'ts_rank_cd', k1: 1.2, b: 0.75, dfMode: 'raw' };

  test('unset, empty or ts_rank_cd: the default block and no warning', () => {
    expect(loadRagConfig({}).v2.lexicalScoring).toEqual(DEFAULT);
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_SCORING: '' }).v2.lexicalScoring).toEqual(DEFAULT);
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_SCORING: 'ts_rank_cd', RAG_LEXICAL_BM25_K1: '', RAG_LEXICAL_BM25_B: '' }).v2.lexicalScoring).toEqual(DEFAULT);
    expect(configWarnings()).toEqual([]);
  });

  test('bm25 with the v2 pipeline and lexical search is effective and carries k1 and b', () => {
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_SCORING: 'bm25' }).v2.lexicalScoring).toEqual({ mode: 'bm25', k1: 1.2, b: 0.75, dfMode: 'raw' });
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_SCORING: 'BM25', RAG_LEXICAL_BM25_K1: '2', RAG_LEXICAL_BM25_B: '0' }).v2.lexicalScoring).toEqual({
      mode: 'bm25',
      k1: 2,
      b: 0,
      dfMode: 'raw',
    });
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_SCORING: 'bm25', RAG_LEXICAL_BM25_K1: '0.5', RAG_LEXICAL_BM25_B: '1' }).v2.lexicalScoring).toEqual({
      mode: 'bm25',
      k1: 0.5,
      b: 1,
      dfMode: 'raw',
    });
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_SCORING: 'bm25', RAG_LEXICAL_BM25_K1: '3', RAG_LEXICAL_BM25_B: '0.40' }).v2.lexicalScoring.k1).toBe(3);
    expect(configWarnings()).toEqual([]);
  });

  test('bm25 without lexical search warns once with lexical-scoring-needs-lexical and uses ts_rank_cd', () => {
    for (let i = 0; i < 3; i += 1) {
      expect(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SCORING: 'bm25' }).v2.lexicalScoring.mode).toBe('ts_rank_cd');
    }
    expect(loadRagConfig({ RAG_PIPELINE: 'legacy', RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_SCORING: 'bm25' }).v2.lexicalScoring.mode).toBe('ts_rank_cd');
    expect(loadRagConfig({ RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_SCORING: 'bm25' }).v2.lexicalScoring.mode).toBe('ts_rank_cd');
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_LEXICAL_SCORING');
  });

  test('an unknown mode warns once and uses ts_rank_cd', () => {
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_SCORING: 'bm25f' }).v2.lexicalScoring).toEqual(DEFAULT);
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_SCORING: 'bm25f' }).v2.lexicalScoring).toEqual(DEFAULT);
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_LEXICAL_SCORING');
  });

  test.each([
    ['RAG_LEXICAL_BM25_K1', '0.49', 'k1', 1.2],
    ['RAG_LEXICAL_BM25_K1', '3.01', 'k1', 1.2],
    ['RAG_LEXICAL_BM25_K1', '1,5', 'k1', 1.2],
    ['RAG_LEXICAL_BM25_K1', 'abc', 'k1', 1.2],
    ['RAG_LEXICAL_BM25_K1', '-1', 'k1', 1.2],
    ['RAG_LEXICAL_BM25_K1', 'NaN', 'k1', 1.2],
    ['RAG_LEXICAL_BM25_B', '1.01', 'b', 0.75],
    ['RAG_LEXICAL_BM25_B', '-0.1', 'b', 0.75],
    ['RAG_LEXICAL_BM25_B', '0,5', 'b', 0.75],
    ['RAG_LEXICAL_BM25_B', 'Infinity', 'b', 0.75],
  ] as const)('%s=%s warns once and uses the default', (name, value, field, fallback) => {
    const config = loadRagConfig({ ...ON, RAG_LEXICAL_SCORING: 'bm25', [name]: value });
    loadRagConfig({ ...ON, RAG_LEXICAL_SCORING: 'bm25', [name]: value, RAG_CONTEXT_TOKEN_BUDGET: '5000' });
    expect(config.v2.lexicalScoring.mode).toBe('bm25');
    expect(config.v2.lexicalScoring[field]).toBe(fallback);
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(name);
  });

  test('each of the three variables returns a different configuration object', () => {
    const base = loadRagConfig(ON);
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_SCORING: 'bm25' })).not.toBe(base);
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_BM25_K1: '2' })).not.toBe(base);
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_BM25_B: '0.5' })).not.toBe(base);
  });
});

describe('Phase 4.4 BM25 document frequency mode (04.4-16, D-44, D-45)', () => {
  const BM25 = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_SCORING: 'bm25' };
  const CLUSTER = { ...BM25, RAG_DUP_CLUSTERS: 'true', RAG_LEXICAL_DF_MODE: 'cluster' };
  const dfWarnings = () => configWarnings().filter((line) => line.includes('RAG_LEXICAL_DF_MODE'));

  test('unset, empty or raw is raw without a warning', () => {
    expect(loadRagConfig({}).v2.lexicalScoring.dfMode).toBe('raw');
    expect(loadRagConfig(BM25).v2.lexicalScoring.dfMode).toBe('raw');
    expect(loadRagConfig({ ...BM25, RAG_LEXICAL_DF_MODE: '' }).v2.lexicalScoring.dfMode).toBe('raw');
    expect(loadRagConfig({ ...BM25, RAG_DUP_CLUSTERS: 'true', RAG_LEXICAL_DF_MODE: 'raw' }).v2.lexicalScoring.dfMode).toBe('raw');
    expect(configWarnings()).toEqual([]);
  });

  test('cluster with effective bm25 and duplicate clusters on is effective', () => {
    expect(loadRagConfig(CLUSTER).v2.lexicalScoring).toEqual({ mode: 'bm25', k1: 1.2, b: 0.75, dfMode: 'cluster' });
    expect(loadRagConfig({ ...CLUSTER, RAG_LEXICAL_DF_MODE: 'CLUSTER' }).v2.lexicalScoring.dfMode).toBe('cluster');
    expect(configWarnings()).toEqual([]);
  });

  test('an invalid value warns once and is raw', () => {
    expect(loadRagConfig({ ...CLUSTER, RAG_LEXICAL_DF_MODE: 'clustered' }).v2.lexicalScoring.dfMode).toBe('raw');
    expect(loadRagConfig({ ...CLUSTER, RAG_LEXICAL_DF_MODE: 'clustered', RAG_CONTEXT_TOKEN_BUDGET: '5000' }).v2.lexicalScoring.dfMode).toBe('raw');
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_LEXICAL_DF_MODE');
  });

  test('cluster while bm25 is not the effective scoring warns once and is raw', () => {
    expect(loadRagConfig({ ...CLUSTER, RAG_LEXICAL_SCORING: 'ts_rank_cd' }).v2.lexicalScoring.dfMode).toBe('raw');
    expect(loadRagConfig({ ...CLUSTER, RAG_LEXICAL_SCORING: 'ts_rank_cd', RAG_CONTEXT_TOKEN_BUDGET: '5000' }).v2.lexicalScoring.dfMode).toBe('raw');
    expect(dfWarnings()).toHaveLength(1);
    expect(dfWarnings()[0]).toContain('RAG_LEXICAL_SCORING');
  });

  test('cluster with bm25 requested but not effective (lexical search off) is raw', () => {
    const config = loadRagConfig({ ...CLUSTER, RAG_LEXICAL_SEARCH: 'false' });
    expect(config.v2.lexicalScoring).toEqual({ mode: 'ts_rank_cd', k1: 1.2, b: 0.75, dfMode: 'raw' });
    expect(dfWarnings()).toHaveLength(1);
  });

  test('cluster while RAG_DUP_CLUSTERS is off warns once and is raw', () => {
    expect(loadRagConfig({ ...CLUSTER, RAG_DUP_CLUSTERS: 'false' }).v2.lexicalScoring.dfMode).toBe('raw');
    expect(loadRagConfig({ ...CLUSTER, RAG_DUP_CLUSTERS: '' }).v2.lexicalScoring.dfMode).toBe('raw');
    expect(dfWarnings()).toHaveLength(1);
    expect(dfWarnings()[0]).toContain('RAG_DUP_CLUSTERS');
  });

  test('the variable is part of the memo key', () => {
    const base = loadRagConfig({ ...BM25, RAG_DUP_CLUSTERS: 'true' });
    expect(loadRagConfig({ ...BM25, RAG_DUP_CLUSTERS: 'true', RAG_LEXICAL_DF_MODE: 'cluster' })).not.toBe(base);
  });
});

describe('RAG_RERANK_LOCAL_STATS (04.4-20, D-54, D-55)', () => {
  const V2 = { RAG_PIPELINE: 'v2' };
  const statsWarnings = () => configWarnings().filter((line) => line.includes('RAG_RERANK_LOCAL_STATS'));

  test('unset, empty or pool is pool without a warning', () => {
    expect(loadRagConfig({}).v2.rerankLocalStats).toBe('pool');
    expect(loadRagConfig(V2).v2.rerankLocalStats).toBe('pool');
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_STATS: '' }).v2.rerankLocalStats).toBe('pool');
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_STATS: 'pool' }).v2.rerankLocalStats).toBe('pool');
    expect(configWarnings()).toEqual([]);
  });

  test('tenant under RAG_PIPELINE=v2 is effective', () => {
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_STATS: 'tenant' }).v2.rerankLocalStats).toBe('tenant');
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_STATS: 'TENANT' }).v2.rerankLocalStats).toBe('tenant');
    expect(configWarnings()).toEqual([]);
  });

  test('tenant under legacy warns once and is pool', () => {
    expect(loadRagConfig({ RAG_PIPELINE: 'legacy', RAG_RERANK_LOCAL_STATS: 'tenant' }).v2.rerankLocalStats).toBe('pool');
    expect(loadRagConfig({ RAG_PIPELINE: 'legacy', RAG_RERANK_LOCAL_STATS: 'tenant', RAG_CONTEXT_TOKEN_BUDGET: '5000' }).v2.rerankLocalStats).toBe('pool');
    expect(statsWarnings()).toHaveLength(1);
    expect(statsWarnings()[0]).toContain('RAG_PIPELINE');
  });

  test('an invalid value warns once and is pool', () => {
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_STATS: 'corpus' }).v2.rerankLocalStats).toBe('pool');
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_STATS: 'corpus', RAG_CONTEXT_TOKEN_BUDGET: '5000' }).v2.rerankLocalStats).toBe('pool');
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_RERANK_LOCAL_STATS');
  });

  test('the variable is part of the memo key', () => {
    const base = loadRagConfig(V2);
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_STATS: 'tenant' })).not.toBe(base);
  });
});

describe('RAG_LEXICAL_DF_CUTOFF (08.1-34, D-60)', () => {
  const ON = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_LEXICAL_DF_CUTOFF: 'on' };
  const OFF = { effective: false, share: 0.2, keep: 2, minChunks: 1000 };
  const cutoffWarnings = () => configWarnings().filter((line) => line.includes('RAG_LEXICAL_DF_CUTOFF'));

  test('unset, empty or off is off without a warning; the three values are not read while off', () => {
    expect(loadRagConfig({}).v2.lexicalDfCutoff).toEqual(OFF);
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_DF_CUTOFF: '' }).v2.lexicalDfCutoff).toEqual(OFF);
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_DF_CUTOFF: 'off', RAG_LEXICAL_DF_CUTOFF_SHARE: '9' }).v2.lexicalDfCutoff).toEqual(OFF);
    expect(configWarnings()).toEqual([]);
  });

  test('on under v2 with lexical search is effective with the registered defaults', () => {
    expect(loadRagConfig(ON).v2.lexicalDfCutoff).toEqual({ effective: true, share: 0.2, keep: 2, minChunks: 1000 });
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_DF_CUTOFF_SHARE: '0.30', RAG_LEXICAL_DF_CUTOFF_KEEP: '3', RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS: '0' }).v2.lexicalDfCutoff).toEqual({
      effective: true,
      share: 0.3,
      keep: 3,
      minChunks: 0,
    });
    expect(configWarnings()).toEqual([]);
  });

  test('on under legacy or without lexical search warns once and stays off', () => {
    expect(loadRagConfig({ ...ON, RAG_PIPELINE: 'legacy' }).v2.lexicalDfCutoff).toEqual(OFF);
    expect(cutoffWarnings()).toHaveLength(1);
    expect(cutoffWarnings()[0]).toContain('RAG_PIPELINE');
    resetRagConfigForTests();
    warn.mockClear();
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_SEARCH: 'false' }).v2.lexicalDfCutoff).toEqual(OFF);
    expect(cutoffWarnings()).toHaveLength(1);
    expect(cutoffWarnings()[0]).toContain('RAG_LEXICAL_SEARCH');
  });

  test('an invalid value of the switch or of a bound falls back with one warning each', () => {
    expect(loadRagConfig({ ...ON, RAG_LEXICAL_DF_CUTOFF: 'yes' }).v2.lexicalDfCutoff).toEqual(OFF);
    expect(cutoffWarnings()).toHaveLength(1);
    resetRagConfigForTests();
    warn.mockClear();
    for (const [key, value] of [['RAG_LEXICAL_DF_CUTOFF_SHARE', '0.005'], ['RAG_LEXICAL_DF_CUTOFF_SHARE', '0.91'], ['RAG_LEXICAL_DF_CUTOFF_KEEP', '65'], ['RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS', '100000001']]) {
      resetRagConfigForTests();
      warn.mockClear();
      expect(loadRagConfig({ ...ON, [key]: value }).v2.lexicalDfCutoff).toEqual({ effective: true, share: 0.2, keep: 2, minChunks: 1000 });
      expect(cutoffWarnings()).toHaveLength(1);
    }
  });
});

describe('RAG_RERANK_LOCAL_IDF (04.4-24, D-60)', () => {
  const V2 = { RAG_PIPELINE: 'v2' };
  const idfWarnings = () => configWarnings().filter((line) => line.includes('RAG_RERANK_LOCAL_IDF'));

  test('unset, empty or classic is classic without a warning', () => {
    expect(loadRagConfig({}).v2.rerankLocalIdf).toBe('classic');
    expect(loadRagConfig(V2).v2.rerankLocalIdf).toBe('classic');
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_IDF: '' }).v2.rerankLocalIdf).toBe('classic');
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_IDF: 'classic' }).v2.rerankLocalIdf).toBe('classic');
    expect(configWarnings()).toEqual([]);
  });

  test('lucene under RAG_PIPELINE=v2 is effective', () => {
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_IDF: 'lucene' }).v2.rerankLocalIdf).toBe('lucene');
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_IDF: 'LUCENE' }).v2.rerankLocalIdf).toBe('lucene');
    expect(configWarnings()).toEqual([]);
  });

  test('lucene under legacy or an unset pipeline warns once and is classic', () => {
    expect(loadRagConfig({ RAG_PIPELINE: 'legacy', RAG_RERANK_LOCAL_IDF: 'lucene' }).v2.rerankLocalIdf).toBe('classic');
    expect(loadRagConfig({ RAG_PIPELINE: 'legacy', RAG_RERANK_LOCAL_IDF: 'lucene', RAG_CONTEXT_TOKEN_BUDGET: '5000' }).v2.rerankLocalIdf).toBe('classic');
    expect(idfWarnings()).toHaveLength(1);
    expect(idfWarnings()[0]).toContain('RAG_PIPELINE');
    resetRagConfigForTests();
    warn.mockClear();
    expect(loadRagConfig({ RAG_RERANK_LOCAL_IDF: 'lucene' }).v2.rerankLocalIdf).toBe('classic');
    expect(idfWarnings()).toHaveLength(1);
  });

  test('an invalid value warns once and is classic', () => {
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_IDF: 'probabilistic' }).v2.rerankLocalIdf).toBe('classic');
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_IDF: 'probabilistic', RAG_CONTEXT_TOKEN_BUDGET: '5000' }).v2.rerankLocalIdf).toBe('classic');
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_RERANK_LOCAL_IDF');
  });

  test('the variable is part of the memo key', () => {
    const base = loadRagConfig(V2);
    expect(loadRagConfig({ ...V2, RAG_RERANK_LOCAL_IDF: 'lucene' })).not.toBe(base);
  });

  test('classic leaves every other v2 field as it was', () => {
    const { rerankLocalIdf: _unset, ...before } = loadRagConfig(V2).v2;
    resetRagConfigForTests();
    const { rerankLocalIdf: _classic, ...after } = loadRagConfig({ ...V2, RAG_RERANK_LOCAL_IDF: 'classic' }).v2;
    expect(after).toEqual(before);
  });

  test('set only in process.env, it reaches loadRagConfig through getRagDeps().ragEnv()', () => {
    const saved = { pipeline: process.env.RAG_PIPELINE, idf: process.env.RAG_RERANK_LOCAL_IDF };
    try {
      process.env.RAG_PIPELINE = 'v2';
      process.env.RAG_RERANK_LOCAL_IDF = 'lucene';
      resetRagDepsForTests();
      const env = getRagDeps().ragEnv();
      expect(env.RAG_RERANK_LOCAL_IDF).toBe('lucene');
      expect(loadRagConfig(env).v2.rerankLocalIdf).toBe('lucene');
    } finally {
      if (saved.pipeline === undefined) delete process.env.RAG_PIPELINE;
      else process.env.RAG_PIPELINE = saved.pipeline;
      if (saved.idf === undefined) delete process.env.RAG_RERANK_LOCAL_IDF;
      else process.env.RAG_RERANK_LOCAL_IDF = saved.idf;
      resetRagDepsForTests();
    }
  });
});

describe('RAG_DOC_ACCESS_GROUPS (04.3-01, D-09)', () => {
  function accessWarnings(): string[] {
    return configWarnings().filter((line) => line.includes('RAG_DOC_ACCESS_GROUPS'));
  }

  test('unset, empty and off resolve to off without a warning', () => {
    expect(loadRagConfig({}).accessGroups).toBe('off');
    resetRagConfigForTests();
    expect(loadRagConfig({ RAG_DOC_ACCESS_GROUPS: '' }).accessGroups).toBe('off');
    resetRagConfigForTests();
    expect(loadRagConfig({ RAG_DOC_ACCESS_GROUPS: ' off ' }).accessGroups).toBe('off');
    expect(accessWarnings()).toEqual([]);
  });

  test('on and ON resolve to on', () => {
    expect(loadRagConfig({ RAG_DOC_ACCESS_GROUPS: 'on' }).accessGroups).toBe('on');
    resetRagConfigForTests();
    expect(loadRagConfig({ RAG_DOC_ACCESS_GROUPS: ' ON ' }).accessGroups).toBe('on');
    expect(accessWarnings()).toEqual([]);
  });

  test('an unknown value resolves to off and warns with the variable name', () => {
    const config = loadRagConfig({ RAG_DOC_ACCESS_GROUPS: 'enabled' });
    expect(config.accessGroups).toBe('off');
    expect(config.warnings.some((line) => line.includes('RAG_DOC_ACCESS_GROUPS'))).toBe(true);
    expect(accessWarnings().length).toBeGreaterThan(0);
  });

  test('a changed value is not served from the memo of another value', () => {
    expect(loadRagConfig({ RAG_DOC_ACCESS_GROUPS: 'off' }).accessGroups).toBe('off');
    expect(loadRagConfig({ RAG_DOC_ACCESS_GROUPS: 'on' }).accessGroups).toBe('on');
  });
});

describe('RAG_EMBED_ACCESS_GROUP and the access_scope stage name (04.3-01, D-07, D-08)', () => {
  test('embedAccessGroup is the trimmed value and empty when unset', () => {
    expect(loadRagConfig({}).embedAccessGroup).toBe('');
    resetRagConfigForTests();
    expect(loadRagConfig({ RAG_EMBED_ACCESS_GROUP: '  group-a  ' }).embedAccessGroup).toBe('group-a');
    resetRagConfigForTests();
    expect(loadRagConfig({ RAG_EMBED_ACCESS_GROUP: '   ' }).embedAccessGroup).toBe('');
  });

  test('access_scope is not an optional stage', () => {
    expect((OPTIONAL_STAGES as readonly string[]).includes('access_scope')).toBe(false);
    expect((CORE_STAGES as readonly string[]).includes('access_scope')).toBe(false);
  });

  test('RAG_DISABLED_STAGES=access_scope is refused with the unknown-stage warning', () => {
    const unknown = loadRagConfig({ RAG_DISABLED_STAGES: 'not_a_stage' });
    resetRagConfigForTests();
    const config = loadRagConfig({ RAG_DISABLED_STAGES: 'access_scope' });
    expect([...config.disabledStages].map(String)).not.toContain('access_scope');
    expect(config.warnings).toEqual([expect.stringContaining('Unknown stage in RAG_DISABLED_STAGES')]);
    expect(config.warnings[0]).toContain('access_scope');
    expect(unknown.warnings[0]!.replace('not_a_stage', 'access_scope')).toBe(config.warnings[0]);
  });

  test('access_scope has a report-only latency budget for chat, embed and voice', () => {
    const budgets = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'eval/config/latency-budgets.json'), 'utf8'));
    expect(budgets.profiles.chat.stages.access_scope).toBe(25);
    expect(budgets.profiles.embed.stages.access_scope).toBe(25);
    expect(budgets.profiles.voice.stages.access_scope).toBe(15);
  });

  test('the eval pin pins RAG_DOC_ACCESS_GROUPS off and leaves RAG_EMBED_ACCESS_GROUP out', () => {
    const pinned = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'eval/config/rag-eval-env.json'), 'utf8'));
    expect(pinned.RAG_DOC_ACCESS_GROUPS).toBe('off');
    expect(pinned).not.toHaveProperty('RAG_EMBED_ACCESS_GROUP');
  });
});

describe('RAG_RETRIEVAL_RUNTIME (08-23, D-03)', () => {
  const FULL = {
    RAG_PIPELINE: 'v2',
    RAG_RETRIEVAL_RUNTIME: 'python',
    RAG_SIDECAR_URL: 'https://sidecar.example.com',
    RAG_SIDECAR_SECRET: 's'.repeat(32),
    RAG_RETRIEVE_TOKEN_SECRET: 't'.repeat(32),
  };

  test('an empty env input resolves to ts with no [RAG Config] line naming the variable', () => {
    expect(loadRagConfig({})).toMatchObject({ retrievalRuntime: { requested: 'ts', effective: 'ts', reason: null } });
    expect(configWarnings().filter((line) => line.includes('RAG_RETRIEVAL_RUNTIME'))).toEqual([]);
  });

  test('the value and its three preconditions are part of the memo key', () => {
    const full = loadRagConfig({ ...FULL });
    expect(loadRagConfig({ ...FULL })).toBe(full);
    expect(full).toMatchObject({ retrievalRuntime: { effective: 'python' } });
    const variants = [
      { ...FULL, RAG_RETRIEVAL_RUNTIME: 'ts' },
      { ...FULL, RAG_SIDECAR_URL: '' },
      { ...FULL, RAG_SIDECAR_SECRET: '' },
      { ...FULL, RAG_RETRIEVE_TOKEN_SECRET: 't'.repeat(31) },
    ];
    for (const variant of variants) {
      const config = loadRagConfig(variant);
      expect(config).not.toBe(full);
      expect(config).toMatchObject({ retrievalRuntime: { effective: 'ts' } });
    }
  });
});

describe('Phase 9 switches (09-02, D-19)', () => {
  test.each([undefined, '', 'false'])('RAG_REFERENCE_KEYS=%s reads false with no warning', (raw) => {
    const env = raw === undefined ? { RAG_PIPELINE: 'v2' } : { RAG_PIPELINE: 'v2', RAG_REFERENCE_KEYS: raw };
    expect(loadRagConfig(env).v2.referenceKeys).toBe(false);
    expect(configWarnings().filter((line) => line.includes('RAG_REFERENCE_KEYS'))).toHaveLength(0);
  });

  test('RAG_REFERENCE_KEYS=true reads true under RAG_PIPELINE=v2', () => {
    expect(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_REFERENCE_KEYS: 'true' }).v2.referenceKeys).toBe(true);
    expect(configWarnings().filter((line) => line.includes('RAG_REFERENCE_KEYS'))).toHaveLength(0);
  });

  test.each([{ RAG_PIPELINE: 'legacy' }, {}])('RAG_REFERENCE_KEYS=true without v2 (%j) reads false with one warning', (pipeline) => {
    expect(loadRagConfig({ ...pipeline, RAG_REFERENCE_KEYS: 'true' }).v2.referenceKeys).toBe(false);
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_REFERENCE_KEYS');
    expect(warnings[0]).toContain('RAG_PIPELINE');
  });

  test('an unsupported RAG_REFERENCE_KEYS value reads false with one warning', () => {
    expect(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_REFERENCE_KEYS: 'maybe' }).v2.referenceKeys).toBe(false);
    expect(configWarnings()).toHaveLength(1);
  });
});

describe('Phase 9 prerequisite switches (09-02, D-19, D-37)', () => {
  const V2 = { RAG_PIPELINE: 'v2' };
  const KEYS = { ...V2, RAG_REFERENCE_KEYS: 'true' };
  const VERSION = { ...V2, RAG_LEXICAL_SEARCH: 'true', RAG_VERSION_SCOPE: 'true' };
  const AS_OF = { ...VERSION, RAG_AS_OF_FILTER: 'true' };
  const LAYER = { ...AS_OF, RAG_QUERY_LAYER: 'true' };

  function named(name: string): string[] {
    return configWarnings().filter((line) => line.includes(name));
  }

  test.each([undefined, '', 'off'])('RAG_REFERENCE_EXPANSION=%s reads off', (raw) => {
    expect(loadRagConfig(raw === undefined ? KEYS : { ...KEYS, RAG_REFERENCE_EXPANSION: raw }).v2.referenceExpansion).toBe('off');
    expect(named('RAG_REFERENCE_EXPANSION')).toHaveLength(0);
  });

  test('RAG_REFERENCE_EXPANSION=on reads on with effective reference keys', () => {
    expect(loadRagConfig({ ...KEYS, RAG_REFERENCE_EXPANSION: 'on' }).v2.referenceExpansion).toBe('on');
    expect(configWarnings()).toHaveLength(0);
  });

  test('RAG_REFERENCE_EXPANSION=on without reference keys reads off with one warning naming both', () => {
    expect(loadRagConfig({ ...V2, RAG_REFERENCE_EXPANSION: 'on' }).v2.referenceExpansion).toBe('off');
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_REFERENCE_EXPANSION');
    expect(warnings[0]).toContain('RAG_REFERENCE_KEYS');
  });

  test('an unsupported RAG_REFERENCE_EXPANSION value reads off with one warning', () => {
    expect(loadRagConfig({ ...KEYS, RAG_REFERENCE_EXPANSION: 'yes' }).v2.referenceExpansion).toBe('off');
    expect(configWarnings()).toHaveLength(1);
  });

  test('RAG_AS_OF_FILTER=true reads true with an effective version scope', () => {
    expect(loadRagConfig(AS_OF).v2.asOfFilter).toBe(true);
    expect(configWarnings()).toHaveLength(0);
  });

  test.each([
    { ...V2, RAG_AS_OF_FILTER: 'true' },
    { ...V2, RAG_VERSION_SCOPE: 'true', RAG_AS_OF_FILTER: 'true' },
  ])('RAG_AS_OF_FILTER without an effective version scope (%j) reads false with one warning', (env) => {
    expect(loadRagConfig(env).v2.asOfFilter).toBe(false);
    const warnings = named('RAG_AS_OF_FILTER');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_VERSION_SCOPE');
  });

  test('RAG_AS_OF_PROPOSE=true reads true with the as-of filter, the query layer and date normalisation', () => {
    const config = loadRagConfig({ ...LAYER, RAG_AS_OF_PROPOSE: 'true' });
    expect(config.v2.asOfPropose).toBe(true);
    expect(named('RAG_AS_OF_PROPOSE')).toHaveLength(0);
  });

  test('RAG_AS_OF_PROPOSE without the as-of filter reads false with one warning', () => {
    expect(loadRagConfig({ ...VERSION, RAG_QUERY_LAYER: 'true', RAG_AS_OF_PROPOSE: 'true' }).v2.asOfPropose).toBe(false);
    const warnings = named('RAG_AS_OF_PROPOSE');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_AS_OF_FILTER');
  });

  test('RAG_AS_OF_PROPOSE without the query layer reads false with one warning', () => {
    expect(loadRagConfig({ ...AS_OF, RAG_AS_OF_PROPOSE: 'true' }).v2.asOfPropose).toBe(false);
    const warnings = named('RAG_AS_OF_PROPOSE');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_QUERY_LAYER');
  });

  test('RAG_AS_OF_PROPOSE with the layer on and date normalisation off reads false with one warning', () => {
    expect(loadRagConfig({ ...LAYER, RAG_QUERY_DATE_NORMALIZE: 'false', RAG_AS_OF_PROPOSE: 'true' }).v2.asOfPropose).toBe(false);
    expect(named('RAG_AS_OF_PROPOSE')).toHaveLength(1);
  });

  test('RAG_IMPORT_VALIDITY: RagConfig carries the requested flag; ingestion the effective one', () => {
    expect(loadRagConfig({}).importValidity).toBe(false);
    expect(loadRagConfig({ RAG_IMPORT_VALIDITY: 'true' }).importValidity).toBe(true);
    expect(loadIngestConfig({ RAG_INGEST_PIPELINE: 'unified', RAG_IMPORT_VALIDITY: 'true' }).importValidity).toBe(true);
    expect(loadIngestConfig({}).importValidity).toBe(false);
  });

  test('RAG_IMPORT_VALIDITY=true under the legacy ingest pipeline reads false with one warning', () => {
    expect(loadIngestConfig({ RAG_INGEST_PIPELINE: 'legacy', RAG_IMPORT_VALIDITY: 'true' }).importValidity).toBe(false);
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_IMPORT_VALIDITY needs RAG_INGEST_PIPELINE=unified; the switch stays off');
  });

  test.each([undefined, '', 'off'])('RAG_VERSION_SCOPE_DENSE=%s reads off (09-34)', (raw) => {
    expect(loadRagConfig(raw === undefined ? VERSION : { ...VERSION, RAG_VERSION_SCOPE_DENSE: raw }).v2.versionScopeDense).toBe('off');
    expect(named('RAG_VERSION_SCOPE_DENSE')).toHaveLength(0);
  });

  test('RAG_VERSION_SCOPE_DENSE=query_time reads query_time with an effective version scope (09-34)', () => {
    expect(loadRagConfig({ ...VERSION, RAG_VERSION_SCOPE_DENSE: 'query_time' }).v2.versionScopeDense).toBe('query_time');
    expect(configWarnings()).toHaveLength(0);
  });

  test.each([
    { ...V2, RAG_VERSION_SCOPE_DENSE: 'query_time' },
    { ...V2, RAG_VERSION_SCOPE: 'true', RAG_VERSION_SCOPE_DENSE: 'query_time' },
  ])('RAG_VERSION_SCOPE_DENSE without an effective version scope (%j) reads off with one warning (09-34)', (env) => {
    expect(loadRagConfig(env).v2.versionScopeDense).toBe('off');
    const warnings = named('RAG_VERSION_SCOPE_DENSE');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_VERSION_SCOPE');
    expect(warnings[0]).toContain('RAG_VERSION_SCOPE=');
  });

  test.each(['on', 'true'])('an unsupported RAG_VERSION_SCOPE_DENSE value (%s) reads off with one warning (09-34)', (value) => {
    expect(loadRagConfig({ ...VERSION, RAG_VERSION_SCOPE_DENSE: value }).v2.versionScopeDense).toBe('off');
    expect(named('RAG_VERSION_SCOPE_DENSE')).toHaveLength(1);
  });
});

describe('Phase 9 stages (09-02, D-40, D-41)', () => {
  test('the three reference stages are disabled while their switches are not effective', () => {
    for (const env of [{}, { RAG_PIPELINE: 'v2' }, { RAG_PIPELINE: 'legacy', RAG_REFERENCE_KEYS: 'true' }]) {
      resetRagConfigForTests();
      const disabled = loadRagConfig(env).disabledStages;
      for (const stage of PHASE9_STAGES) expect(disabled.has(stage as never), `${JSON.stringify(env)} ${stage}`).toBe(true);
    }
  });

  test('effective reference keys enable resolve and lookup; expand needs effective expansion', () => {
    const keys = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_REFERENCE_KEYS: 'true' }).disabledStages;
    expect(keys.has('reference_resolve')).toBe(false);
    expect(keys.has('reference_lookup')).toBe(false);
    expect(keys.has('reference_expand')).toBe(true);
    const expand = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_REFERENCE_KEYS: 'true', RAG_REFERENCE_EXPANSION: 'on' }).disabledStages;
    for (const stage of PHASE9_STAGES) expect(expand.has(stage as never), stage).toBe(false);
  });
});

describe('Phase 12 dense storage read switch (12-03, VEC-02, D-05)', () => {
  test.each([[undefined], [''], ['float4'], [' float4 ']])('RAG_DENSE_STORAGE=%j reads float4 with no warning', (value) => {
    const env = value === undefined ? {} : { RAG_DENSE_STORAGE: value };
    expect(loadRagConfig(env).denseStorage).toBe('float4');
    expect(configWarnings()).toEqual([]);
  });

  test('halfvec reads halfvec under both pipelines with no warning', () => {
    expect(loadRagConfig({ RAG_DENSE_STORAGE: 'halfvec' }).denseStorage).toBe('halfvec');
    expect(loadRagConfig({ RAG_PIPELINE: 'v2', RAG_DENSE_STORAGE: 'halfvec' }).denseStorage).toBe('halfvec');
    expect(configWarnings()).toEqual([]);
  });

  test.each([['HALFVEC'], ['half'], ['float16'], ['zz-bad-value']])('RAG_DENSE_STORAGE=%j reads float4 with one warning naming the variable, not the value', (value) => {
    expect(loadRagConfig({ RAG_DENSE_STORAGE: value }).denseStorage).toBe('float4');
    const warnings = configWarnings();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('RAG_DENSE_STORAGE');
    expect(warnings[0]).not.toContain(value);
  });

  test('readRagEnvInput mirrors the variable', () => {
    const before = process.env.RAG_DENSE_STORAGE;
    try {
      process.env.RAG_DENSE_STORAGE = 'halfvec';
      resetRagDepsForTests();
      expect(getRagDeps().ragEnv().RAG_DENSE_STORAGE).toBe('halfvec');
      expect(loadRagConfig(getRagDeps().ragEnv()).denseStorage).toBe('halfvec');
    } finally {
      if (before === undefined) delete process.env.RAG_DENSE_STORAGE;
      else process.env.RAG_DENSE_STORAGE = before;
      resetRagDepsForTests();
    }
  });
});
