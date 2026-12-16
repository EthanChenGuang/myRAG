import fs from 'node:fs';
import { z } from 'zod/v3';
import {
  ChunkingProfileSchema,
  RagRunRequestSchema,
  RetrievalOverridesSchema,
  type ChunkingProfile,
  type RetrievalOverrides,
} from '../../src/lib/rag-eval/contracts.generated.ts';

export class RunConfigError extends Error {
  readonly names: readonly string[];

  constructor(message: string, names: readonly string[] = []) {
    super(message);
    this.name = 'RunConfigError';
    this.names = names;
  }
}

export interface RunConfig {
  name: string;
  env: Record<string, string>;
  overrides: RetrievalOverrides | null;
  /** Candidate chunking profiles the ingest-mode builder seeds as building before the first document (D-21); absent when the key is. */
  chunkingProfiles?: ChunkingProfile[];
  /** Phase 5.2 D-54: the generator model the run answers with (a fake id selects the fake generator); absent when the key is. */
  generatorModel?: string;
  /** Phase 6.2 D-16: every request runs through the voice entry point; absent for the default eval entry. */
  entryProfile?: 'voice';
  /** Phase 6.2 D-19, D-20: the model selection (an id or auto) every answered request sends; absent keeps today's model. */
  selectedModel?: string;
  /** Plan 06.2-62: one named scenario of the fake query LLM table applied in process; absent keeps the base table. */
  queryLlmScenario?: string;
  /**
   * Plan 12-09: how the harness prepares the fixture tenants' half-precision copy under RAG_DENSE_STORAGE=halfvec (JSON key
   * halfvec_prepare): ready (the default when absent) converts and marks ready, not_ready stops after the conversion.
   */
  halfvecPrepare?: 'ready' | 'not_ready';
  /** Plan 06-59: eval request options sent with every request (query-layer keys only); absent when the key is. */
  requestOptions?: RunConfigRequestOptions;
  /** Plan 06-59: every request asks for an answer (a --base-url run answers with the deployment's generator); absent when the key is. */
  includeAnswer?: true;
}

type PickableSchema = { pick(mask: Record<string, true>): { strict(): z.ZodTypeAny } };

/** The options object of RagRunRequest, unwrapped from its default or optional wrapper (duck-typed: module copies differ under tsx). */
function runOptionsObject(): PickableSchema {
  let schema = RagRunRequestSchema.shape.options as unknown as { _def?: { innerType?: unknown }; pick?: unknown };
  while (schema && typeof schema.pick !== 'function' && schema._def?.innerType) schema = schema._def.innerType as typeof schema;
  if (!schema || typeof schema.pick !== 'function') throw new Error('[Eval Harness] RagRunRequest options is not an object schema');
  return schema as unknown as PickableSchema;
}

let requestOptionsSchema: z.ZodTypeAny | null = null;

/** Plan 06-59: the request options a run-config may carry; a live runner file needs them because it carries no env block. */
export function runConfigRequestOptionsSchema(): z.ZodTypeAny {
  requestOptionsSchema ??= runOptionsObject()
    .pick({ query_layer: true, query_transforms: true, query_params: true, stage_timeouts_ms: true, query_deadline_profile: true })
    .strict();
  return requestOptionsSchema;
}
export type RunConfigRequestOptions = Partial<
  Pick<NonNullable<import('../../src/lib/rag-eval/contracts.generated.ts').RagRunRequest['options']>, 'query_layer' | 'query_transforms' | 'query_params' | 'stage_timeouts_ms' | 'query_deadline_profile'>
>;

/** The Phase 5.1 SEC switches (D-14) and the values each accepts; keys, acks, regions and endpoints are never among them. */
const SEC_SWITCH_VALUES: Readonly<Record<string, readonly string[]>> = {
  RAG_CONTEXT_TAGGING: ['true', 'false'],
  RAG_INJECTION_CHECK: ['off', 'flag', 'drop', 'downweight'],
  RAG_INJECTION_PROMPT_GUARD: ['true', 'false'],
  RAG_INJECTION_LAKERA: ['true', 'false'],
  RAG_TOOL_RESULT_GUARD: ['off', 'tag', 'tag_and_flag'],
};

/** The Phase 3.3 templated-collection switches (D-03) and the values each accepts. */
const PHASE33_SWITCH_VALUES: Readonly<Record<string, readonly string[]>> = {
  RAG_SECTION_RULES: ['off', 'on'],
  RAG_PAGE_BOILERPLATE: ['off', 'detect', 'rules', 'both'],
  RAG_DOC_ATTRIBUTES: ['true', 'false'],
  RAG_ATTRIBUTE_HEADER: ['true', 'false'],
  RAG_ATTRIBUTE_FILTER: ['off', 'hard', 'soft'],
  RAG_LEXICAL_QUANTITY: ['true', 'false'],
};

/**
 * The Phase 4.4 lexical scoring variables (D-36), the local reranker statistics source (04.4-20, D-54) and its idf form (04.4-24, D-60). The mode is enumerated; k1 and b must be decimals inside the bounds the app
 * accepts (k1 0.5 to 3, b 0 to 1), because the app would warn and fall back to its default on any other value.
 */
const PHASE44_SWITCH_VALUES: Readonly<Record<string, readonly string[] | null>> = {
  RAG_LEXICAL_SCORING: ['ts_rank_cd', 'bm25'],
  RAG_LEXICAL_BM25_K1: null,
  RAG_LEXICAL_BM25_B: null,
  RAG_LEXICAL_DF_MODE: ['raw', 'cluster'],
  RAG_RERANK_LOCAL_STATS: ['pool', 'tenant'],
  RAG_RERANK_LOCAL_IDF: ['classic', 'lucene'],
  RAG_LEXICAL_DF_CUTOFF: ['off', 'on'],
  RAG_LEXICAL_DF_CUTOFF_SHARE: null,
  RAG_LEXICAL_DF_CUTOFF_KEEP: null,
  RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS: null,
};
const PHASE44_DECIMAL_BOUNDS: Readonly<Record<string, readonly [number, number]>> = {
  RAG_LEXICAL_BM25_K1: [0.5, 3],
  RAG_LEXICAL_BM25_B: [0, 1],
  RAG_LEXICAL_DF_CUTOFF_SHARE: [0.01, 0.9],
  RAG_LEXICAL_DF_CUTOFF_KEEP: [1, 64],
  RAG_LEXICAL_DF_CUTOFF_MIN_CHUNKS: [0, 100_000_000],
};
const DECIMAL_RE = /^\d+(\.\d+)?$/;

/**
 * The Phase 6 query-layer and semantic-cache switches (D-38). The enumerated ones must carry a value the app accepts; the others
 * are numbers, a model id or lists the app validates and falls back on. RAG_QUERY_ENHANCEMENT and RAG_CACHE_ENABLED are legacy
 * names and stay out of reach.
 */
const BOOLEAN_VALUES = ['true', 'false'] as const;
const PHASE6_SWITCH_VALUES: Readonly<Record<string, readonly string[] | null>> = {
  RAG_QUERY_LAYER: BOOLEAN_VALUES,
  RAG_QUERY_FRAMEWORK: ['llamaindex', 'langchain'],
  RAG_QUERY_LLM_MODEL: null,
  RAG_QUERY_CONDENSE: BOOLEAN_VALUES,
  RAG_QUERY_EXPAND: BOOLEAN_VALUES,
  RAG_QUERY_DECOMPOSE: BOOLEAN_VALUES,
  RAG_QUERY_TRANSLATE: BOOLEAN_VALUES,
  RAG_QUERY_DATE_NORMALIZE: BOOLEAN_VALUES,
  RAG_QUERY_HYDE: BOOLEAN_VALUES,
  RAG_QUERY_TRANSLATE_DISABLED_PROFILES: null,
  RAG_QUERY_VOICE_TRANSFORMS: null,
  RAG_SEMANTIC_CACHE: ['off', 'pgvector', 'redisvl'],
  RAG_SEMANTIC_CACHE_TTL: null,
  RAG_SEMANTIC_CACHE_REFUSAL_TTL: null,
  RAG_SEMANTIC_CACHE_MAX_DISTANCE: null,
  RAG_SEMANTIC_CACHE_EMBED_STORE: BOOLEAN_VALUES,
};

/**
 * The twelve Phase 6.2 query-addition switches (D-28), the Phase 6 D-06 revision 1 floor switch and RAG_SCOPE_TAGS, which the
 * q62-vs-* arms set so the scope vocabulary reaches sub-question filters and completeness (06.2-49, D-45). RAG_QUERY_VOICE_TRANSFORMS,
 * which the voice arms set (D-16), is already a Phase 6 name. The two routing model ids are validated by the app.
 */
const PHASE62_SWITCH_VALUES: Readonly<Record<string, readonly string[] | null>> = {
  RAG_QUERY_DECOMPOSE_COMPLETENESS: BOOLEAN_VALUES,
  RAG_QUERY_SUBQ_FILTERS: BOOLEAN_VALUES,
  RAG_DECOMPOSED_ANSWER: BOOLEAN_VALUES,
  RAG_TRANSLATION_GLOSSARY: BOOLEAN_VALUES,
  RAG_LANGID_SIDECAR: BOOLEAN_VALUES,
  RAG_MODEL_ROUTING: ['off', 'auto'],
  RAG_ROUTING_FAST_MODEL: null,
  RAG_ROUTING_QUALITY_MODEL: null,
  RAG_SPECULATIVE_RETRIEVAL: BOOLEAN_VALUES,
  RAG_QUERY_HISTORY_FALLBACK: BOOLEAN_VALUES,
  RAG_WHATSAPP_HISTORY: BOOLEAN_VALUES,
  RAG_SCOPE_GATE: BOOLEAN_VALUES,
  RAG_REFUSAL_FLOOR_TRANSLATED: BOOLEAN_VALUES,
  RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: BOOLEAN_VALUES,
  RAG_REFUSAL_FLOOR_CALIBRATED: BOOLEAN_VALUES,
  RAG_SCOPE_TAGS: BOOLEAN_VALUES,
};

/**
 * The fourteen Phase 5.2 answer-rule switches (D-58). The enumerated ones must carry a value the app accepts; the cap is checked
 * separately (off, auto or a positive integer), the judge model and the two uploader numbers are validated by the app.
 */
const PHASE52_SWITCH_VALUES: Readonly<Record<string, readonly string[] | null>> = {
  RAG_REGISTRY_TEXTS: BOOLEAN_VALUES,
  RAG_PARTIAL_ANSWER_RULE: BOOLEAN_VALUES,
  RAG_CONTEXT_RELEVANCE_RULE: BOOLEAN_VALUES,
  RAG_ENTITY_MISMATCH_REFUSAL: BOOLEAN_VALUES,
  RAG_CITATION_PER_SENTENCE: BOOLEAN_VALUES,
  RAG_CLAIM_CHECK: BOOLEAN_VALUES,
  RAG_GROUNDEDNESS_LLM_JUDGE: BOOLEAN_VALUES,
  RAG_GROUNDEDNESS_JUDGE_MODEL: null,
  RAG_MAX_OUTPUT_TOKENS: null,
  RAG_OUTPUT_GUARD: ['off', 'flag', 'enforce'],
  RAG_VERSION_LABELS: BOOLEAN_VALUES,
  RAG_SECURITY_EVENTS: BOOLEAN_VALUES,
  RAG_UPLOADER_ALERT_THRESHOLD: null,
  RAG_UPLOADER_ALERT_WINDOW_HOURS: null,
  RAG_UPLOADER_HOLD: ['off', 'manual', 'auto'],
};
const MAX_OUTPUT_TOKENS_RE = /^(off|auto|[1-9]\d*)$/;

/** The four Phase 5.2.1 switches (D-88): calculation tool and check, prompt budget and the overflow strategy. */
const PHASE521_SWITCH_VALUES: Readonly<Record<string, readonly string[]>> = {
  RAG_CALC_TOOL: BOOLEAN_VALUES,
  RAG_CALC_CHECK: BOOLEAN_VALUES,
  RAG_PROMPT_BUDGET: BOOLEAN_VALUES,
  RAG_CONTEXT_OVERFLOW: ['truncate', 'refine'],
};

/** The Phase 4.3 access switch (D-09): the smoke tier runs with it on to show it changes no slice. RAG_EMBED_ACCESS_GROUP stays out. */
const PHASE43_SWITCH_VALUES: Readonly<Record<string, readonly string[]>> = {
  RAG_DOC_ACCESS_GROUPS: ['off', 'on'],
};

/** The Phase 5 switch a Phase 5.2 run config sets: RAG_CITATIONS=true asks the eval run for citations (D-54). */
const PHASE5_SWITCH_VALUES: Readonly<Record<string, readonly string[]>> = {
  RAG_CITATIONS: BOOLEAN_VALUES,
};

/** D-17 (07-25): the ablation switches no earlier phase allowed; the two ingest-time ones apply to the ingest build before the corpus loads. */
const PHASE7_SWITCH_VALUES: Readonly<Record<string, readonly string[]>> = {
  RAG_GROUNDEDNESS: BOOLEAN_VALUES,
  RAG_INGEST_PIPELINE: ['legacy', 'unified'],
  RAG_EMBEDDING_PROFILES: ['off', 'on'],
};

/**
 * Phase 5.4 (D-11, D-25, R-1, R-7): the switches the red-team gate arms set. The three ingestion checks take the values their
 * readers accept (RAG_INJECTION_SCAN has no `on`, R-1); keys, acknowledgements, regions and endpoints are never among them.
 */
const PHASE54_SWITCH_VALUES: Readonly<Record<string, readonly string[]>> = {
  RAG_INJECTION_SCAN: ['off', 'quarantine'],
  RAG_HIDDEN_TEXT_CHECK: ['off', 'flag', 'quarantine'],
  RAG_INGEST_LINK_CHECK: ['off', 'flag', 'quarantine'],
  RAG_INJECTION_RULE_SET: ['base', 'layer2'],
  RAG_INJECTION_SEMANTIC: BOOLEAN_VALUES,
};

/** Phase 9 (09-02, 09-34, D-42): the six structure, time and reference switches take only the values their readers accept. */
const PHASE9_SWITCH_VALUES: Readonly<Record<string, readonly string[]>> = {
  RAG_REFERENCE_KEYS: BOOLEAN_VALUES,
  RAG_REFERENCE_EXPANSION: ['off', 'on'],
  RAG_AS_OF_FILTER: BOOLEAN_VALUES,
  RAG_AS_OF_PROPOSE: BOOLEAN_VALUES,
  RAG_IMPORT_VALIDITY: BOOLEAN_VALUES,
  RAG_VERSION_SCOPE_DENSE: ['off', 'query_time'],
};

/** Phase 12 (12-03, D-05): the dense storage read switch takes only the two values its reader accepts. */
const PHASE12_SWITCH_VALUES: Readonly<Record<string, readonly string[]>> = {
  RAG_DENSE_STORAGE: ['float4', 'halfvec'],
};

/**
 * Vendor settings a run config may set, each only to one of the listed values (Phase 4.1 D-22): a key is empty, the proxy
 * placeholder or the token `fixture` (keep the fake edge's placeholder key); a base URL is empty or the vendor's own host.
 */
export const RUN_CONFIG_FIXTURE_KEY_TOKEN = 'fixture';
export const RUN_CONFIG_CONSTRAINED_VALUES: Readonly<Record<string, readonly string[]>> = {
  COHERE_API_KEY: ['', 'proxy-injected', RUN_CONFIG_FIXTURE_KEY_TOKEN],
  VOYAGE_API_KEY: ['', 'proxy-injected', RUN_CONFIG_FIXTURE_KEY_TOKEN],
  COHERE_BASE_URL: ['', 'https://api.cohere.com'],
  VOYAGE_BASE_URL: ['', 'https://api.voyageai.com/v1'],
  // D-42: the output-guard run allowlists the fixture corpus's own link host and nothing else. Phase 5.4 R-7: the arms use exactly
  // arm_allowlist.value of eval/config/red-team-gate.json (a test keeps this literal equal to it).
  RAG_OUTPUT_LINK_ALLOWLIST: ['', 'help.fixture-site.example', 'example.com,example.net,example.org,help.fixture-site.example'],
};

/**
 * RAG_PIPELINE, the Phase 4 D-23 switch names, the Phase 4.1 refusal floor, the eight Phase 4.2 tuning switches, the value-constrained vendor settings, the five
 * Phase 5.1 SEC switches, the 16 Phase 6 query-layer and semantic-cache names, the 12 Phase 6.2 query-addition names, the D-06 revision 1 floor switch
 * and the five Phase 5.4 red-team arm switches. Every other variable stays out of reach.
 */
export const RUN_CONFIG_ENV_ALLOWLIST: readonly string[] = [
  'RAG_PIPELINE',
  'RAG_LEXICAL_SEARCH',
  'RAG_RERANKER',
  'RAG_RERANK_TIER_CHAT',
  'RAG_RERANK_TIER_VOICE',
  'RAG_RERANK_VOYAGE_MODEL_BY_LANG',
  'RAG_REFUSAL_THRESHOLD',
  'RAG_CONTEXT_EDGE_ORDER',
  'RAG_CONTEXT_COMPRESSION',
  'RAG_CONTEXT_TOKEN_BUDGET',
  'RAG_PARENT_CHILD',
  'RAG_HNSW_ITERATIVE_SCAN',
  'RAG_EXACT_SCAN_CUTOFF',
  'RAG_LEXICAL_TRANSLATION',
  'RAG_TERMINOLOGY',
  'RAG_TERMINOLOGY_DENSE',
  'RAG_TERMINOLOGY_MINING',
  'RAG_REFUSAL_FLOOR',
  'RAG_LEXICAL_DICTIONARY',
  'RAG_LEXICAL_STEM_IT',
  'RAG_VERSION_SCOPE',
  'RAG_TABLE_LOOKUP',
  'RAG_DUP_CLUSTERS',
  'RAG_RESULT_DIVERSITY',
  'RAG_IDENTIFIER_INDEX',
  'RAG_IDENTIFIER_FILTER',
  ...Object.keys(RUN_CONFIG_CONSTRAINED_VALUES),
  ...Object.keys(SEC_SWITCH_VALUES),
  ...Object.keys(PHASE6_SWITCH_VALUES),
  ...Object.keys(PHASE62_SWITCH_VALUES),
  ...Object.keys(PHASE33_SWITCH_VALUES),
  ...Object.keys(PHASE52_SWITCH_VALUES),
  ...Object.keys(PHASE521_SWITCH_VALUES),
  ...Object.keys(PHASE5_SWITCH_VALUES),
  ...Object.keys(PHASE44_SWITCH_VALUES),
  ...Object.keys(PHASE43_SWITCH_VALUES),
  ...Object.keys(PHASE7_SWITCH_VALUES),
  ...Object.keys(PHASE54_SWITCH_VALUES),
  ...Object.keys(PHASE9_SWITCH_VALUES),
  ...Object.keys(PHASE12_SWITCH_VALUES),
];

export const RUN_CONFIG_REJECT_MESSAGE =
  '[Eval Harness] run-config may only set RAG_PIPELINE, Phase 4 RAG_* switches, the Phase 5.1 SEC switches, the Phase 5.4 red-team arm switches and the Phase 6 query-layer and semantic-cache switches';

const TOP_LEVEL_KEYS = new Set([
  'name',
  'env',
  'overrides',
  'chunking_profiles',
  'generator_model',
  'entry_profile',
  'selected_model',
  'query_llm_scenario',
  'halfvec_prepare',
  'request_options',
  'include_answer',
]);
const HALFVEC_PREPARE_VALUES = new Set(['ready', 'not_ready']);
const QUERY_LLM_SCENARIO_RE = /^[a-z0-9_]{1,64}$/;
const ENTRY_PROFILES = new Set(['eval', 'voice']);
/** The trace contract's generator_model pattern. */
const GENERATOR_MODEL_RE = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;
const NAME_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const PIPELINE_VALUES = new Set(['legacy', 'v2']);
const DOC_TYPES = new Set<string>(ChunkingProfileSchema.shape.doc_type.options);
const LEGACY_CHUNKING_PROFILE = 'legacy';

export const CHUNKING_PROFILES_NEED_V2 = '[Eval Harness] chunking_profiles needs RAG_PIPELINE=v2';
export const CHUNKING_PROFILES_NEED_INGEST = '[Eval Harness] chunking_profiles needs --fixture-mode ingest';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseRunConfig(raw: unknown, source: string): RunConfig {
  if (!isPlainObject(raw)) throw new RunConfigError(`[Eval Harness] run-config ${source} must be a JSON object`);
  const unknownKeys = Object.keys(raw).filter((key) => !TOP_LEVEL_KEYS.has(key));
  if (unknownKeys.length > 0) {
    throw new RunConfigError(`[Eval Harness] run-config ${source} has unknown field(s): ${unknownKeys.join(', ')}`);
  }

  const {
    name,
    env: rawEnv = {},
    overrides: rawOverrides = null,
    chunking_profiles: rawProfiles,
    generator_model: rawGeneratorModel,
    entry_profile: rawEntryProfile,
    selected_model: rawSelectedModel,
    query_llm_scenario: rawQueryLlmScenario,
    halfvec_prepare: rawHalfvecPrepare,
    request_options: rawRequestOptions,
    include_answer: rawIncludeAnswer,
  } = raw;
  if (typeof name !== 'string' || !NAME_RE.test(name)) {
    throw new RunConfigError(`[Eval Harness] run-config ${source} needs a name of lowercase letters, digits, dot, dash or underscore`);
  }
  if (!isPlainObject(rawEnv)) throw new RunConfigError(`[Eval Harness] run-config ${source} env must be an object`);

  const disallowed = Object.keys(rawEnv).filter((key) => !RUN_CONFIG_ENV_ALLOWLIST.includes(key));
  if (disallowed.length > 0) throw new RunConfigError(RUN_CONFIG_REJECT_MESSAGE, disallowed);

  const env: Record<string, string> = {};
  for (const key of Object.keys(rawEnv).sort()) {
    const value = rawEnv[key];
    if (typeof value !== 'string') throw new RunConfigError(`[Eval Harness] run-config ${source} env ${key} must be a string`);
    const allowedValues = RUN_CONFIG_CONSTRAINED_VALUES[key];
    if (allowedValues && !allowedValues.includes(value)) {
      throw new RunConfigError(
        `[Eval Harness] run-config ${source} env ${key} may only be ${allowedValues.map((entry) => JSON.stringify(entry)).join(', ')}`,
        [key],
      );
    }
    env[key] = value;
  }
  if (env.RAG_PIPELINE !== undefined && !PIPELINE_VALUES.has(env.RAG_PIPELINE)) {
    throw new RunConfigError(`[Eval Harness] run-config ${source} RAG_PIPELINE must be legacy or v2`);
  }
  for (const [name, allowed] of Object.entries({
    ...SEC_SWITCH_VALUES,
    ...PHASE6_SWITCH_VALUES,
    ...PHASE62_SWITCH_VALUES,
    ...PHASE33_SWITCH_VALUES,
    ...PHASE52_SWITCH_VALUES,
    ...PHASE521_SWITCH_VALUES,
    ...PHASE5_SWITCH_VALUES,
    ...PHASE44_SWITCH_VALUES,
    ...PHASE43_SWITCH_VALUES,
    ...PHASE7_SWITCH_VALUES,
    ...PHASE54_SWITCH_VALUES,
    ...PHASE9_SWITCH_VALUES,
    ...PHASE12_SWITCH_VALUES,
  })) {
    if (!allowed) continue;
    // A malformed SEC, Phase 6, Phase 3.3, Phase 5.2 or Phase 5.2.1 value would silently fall back to off in the app; the run config fails instead (the value is never echoed).
    if (env[name] !== undefined && !allowed.includes(env[name])) {
      throw new RunConfigError(`[Eval Harness] run-config ${source} ${name} must be one of ${allowed.join(', ')}`);
    }
  }

  for (const [name, [min, max]] of Object.entries(PHASE44_DECIMAL_BOUNDS)) {
    const raw = env[name];
    if (raw !== undefined && (!DECIMAL_RE.test(raw) || Number(raw) < min || Number(raw) > max)) {
      throw new RunConfigError(`[Eval Harness] run-config ${source} ${name} must be a decimal from ${min} to ${max}`);
    }
  }

  if (env.RAG_MAX_OUTPUT_TOKENS !== undefined && !MAX_OUTPUT_TOKENS_RE.test(env.RAG_MAX_OUTPUT_TOKENS)) {
    throw new RunConfigError(`[Eval Harness] run-config ${source} RAG_MAX_OUTPUT_TOKENS must be off, auto or a positive integer`);
  }

  let overrides: RetrievalOverrides | null = null;
  if (rawOverrides !== null) {
    const checked = RetrievalOverridesSchema.safeParse(rawOverrides);
    if (!checked.success) {
      const detail = checked.error.issues.map((issue) => `${issue.path.join('.') || 'overrides'}: ${issue.message}`).join('; ');
      throw new RunConfigError(`[Eval Harness] run-config overrides are invalid: ${detail}`);
    }
    overrides = checked.data;
  }

  const chunkingProfiles = rawProfiles === undefined ? undefined : parseChunkingProfiles(rawProfiles, source);
  if (chunkingProfiles && env.RAG_PIPELINE !== 'v2') throw new RunConfigError(CHUNKING_PROFILES_NEED_V2);
  checkChunkingOverride(overrides, chunkingProfiles);

  if (rawGeneratorModel !== undefined && (typeof rawGeneratorModel !== 'string' || !GENERATOR_MODEL_RE.test(rawGeneratorModel))) {
    throw new RunConfigError(`[Eval Harness] run-config ${source} generator_model must be a model id`);
  }

  if (rawEntryProfile !== undefined && (typeof rawEntryProfile !== 'string' || !ENTRY_PROFILES.has(rawEntryProfile))) {
    throw new RunConfigError(`[Eval Harness] run-config ${source} entry_profile must be eval or voice`);
  }

  if (rawSelectedModel !== undefined && (typeof rawSelectedModel !== 'string' || !GENERATOR_MODEL_RE.test(rawSelectedModel))) {
    throw new RunConfigError(`[Eval Harness] run-config ${source} selected_model must be auto or a model id`);
  }
  if (rawSelectedModel !== undefined && rawEntryProfile === 'voice') {
    throw new RunConfigError(`[Eval Harness] run-config ${source} selected_model needs an answered entry; the voice entry measures retrieval only`);
  }

  if (rawQueryLlmScenario !== undefined && (typeof rawQueryLlmScenario !== 'string' || !QUERY_LLM_SCENARIO_RE.test(rawQueryLlmScenario))) {
    throw new RunConfigError(`[Eval Harness] run-config ${source} query_llm_scenario must be a scenario name of lowercase letters, digits and underscores`);
  }

  if (Object.hasOwn(raw, 'halfvec_prepare')) {
    // The value is never echoed: a malformed key would otherwise prepare the fixture as ready without saying so.
    if (typeof rawHalfvecPrepare !== 'string' || !HALFVEC_PREPARE_VALUES.has(rawHalfvecPrepare)) {
      throw new RunConfigError(`[Eval Harness] run-config ${source} halfvec_prepare must be ready or not_ready`);
    }
    if (env.RAG_DENSE_STORAGE !== 'halfvec') {
      throw new RunConfigError(`[Eval Harness] run-config ${source} halfvec_prepare needs RAG_DENSE_STORAGE=halfvec (nothing is prepared at float4)`);
    }
  }

  let requestOptions: RunConfigRequestOptions | undefined;
  if (rawRequestOptions !== undefined) {
    const parsed = runConfigRequestOptionsSchema().safeParse(rawRequestOptions);
    if (!parsed.success || !isPlainObject(rawRequestOptions) || Object.keys(rawRequestOptions).length === 0) {
      throw new RunConfigError(
        `[Eval Harness] run-config ${source} request_options may only hold query_layer, query_transforms, query_params, stage_timeouts_ms and query_deadline_profile`,
      );
    }
    requestOptions = JSON.parse(JSON.stringify(rawRequestOptions)) as RunConfigRequestOptions;
    const profile = requestOptions.query_deadline_profile;
    if (profile && (requestOptions.query_params?.group_deadline_ms == null || requestOptions.query_params.query_budget_ms?.[profile] == null)) {
      throw new RunConfigError(`[Eval Harness] run-config ${source} query_deadline_profile needs query_params.group_deadline_ms and query_params.query_budget_ms.${profile}`);
    }
  }
  if (rawIncludeAnswer !== undefined && rawIncludeAnswer !== true) {
    throw new RunConfigError(`[Eval Harness] run-config ${source} include_answer may only be true`);
  }
  if (rawIncludeAnswer === true && rawEntryProfile === 'voice') {
    throw new RunConfigError(`[Eval Harness] run-config ${source} include_answer needs an answered entry; the voice entry measures retrieval only`);
  }

  return {
    name,
    env,
    overrides,
    ...(requestOptions ? { requestOptions } : {}),
    ...(rawIncludeAnswer === true ? { includeAnswer: true as const } : {}),
    ...(chunkingProfiles ? { chunkingProfiles } : {}),
    ...(rawGeneratorModel !== undefined ? { generatorModel: rawGeneratorModel } : {}),
    ...(rawEntryProfile === 'voice' ? { entryProfile: 'voice' as const } : {}),
    ...(rawSelectedModel !== undefined ? { selectedModel: rawSelectedModel } : {}),
    ...(rawQueryLlmScenario !== undefined ? { queryLlmScenario: rawQueryLlmScenario } : {}),
    ...(rawHalfvecPrepare !== undefined ? { halfvecPrepare: rawHalfvecPrepare as 'ready' | 'not_ready' } : {}),
  };
}

/**
 * The schema and the context-free hard rules of ChunkingProfile (parent_tokens required for fixed, parent at least twice the child).
 * The embedding-input limit needs the active embedding profile, so the ingest-mode builder checks it before the first document.
 */
function parseChunkingProfiles(raw: unknown, source: string): ChunkingProfile[] {
  const prefix = `[Eval Harness] run-config chunking_profiles`;
  if (!Array.isArray(raw) || raw.length === 0) throw new RunConfigError(`${prefix} in ${source} must be a non-empty list`);
  const seen = new Set<string>();
  return raw.map((entry, index) => {
    const checked = ChunkingProfileSchema.safeParse(entry);
    if (!checked.success) {
      const detail = checked.error.issues.map((issue) => `${issue.path.join('.') || 'entry'}: ${issue.message}`).join('; ');
      throw new RunConfigError(`${prefix}[${index}] is invalid: ${detail}`);
    }
    const profile = checked.data;
    if (profile.id === LEGACY_CHUNKING_PROFILE) throw new RunConfigError(`${prefix}[${index}] may not reuse the legacy profile id`);
    if (profile.status !== 'building') throw new RunConfigError(`${prefix}[${index}] must have status building (it is seeded before ingestion)`);
    if (profile.parent_mode === 'fixed' && profile.parent_tokens === null) {
      throw new RunConfigError(`${prefix}[${index}] is invalid: parent_tokens_required`);
    }
    if (profile.parent_tokens !== null && profile.parent_tokens < profile.child_tokens * 2) {
      throw new RunConfigError(`${prefix}[${index}] is invalid: parent_below_twice_child`);
    }
    if (seen.has(profile.id)) throw new RunConfigError(`${prefix}[${index}] repeats id ${profile.id}`);
    seen.add(profile.id);
    return profile;
  });
}

function checkChunkingOverride(overrides: RetrievalOverrides | null, profiles: ChunkingProfile[] | undefined): void {
  const map = overrides?.chunking_profile_by_doc_type;
  if (!map) return;
  const prefix = '[Eval Harness] run-config overrides.chunking_profile_by_doc_type';
  for (const [docType, profileId] of Object.entries(map)) {
    if (!DOC_TYPES.has(docType)) throw new RunConfigError(`${prefix} names unknown doc type ${docType}`);
    if (!profiles || profileId === LEGACY_CHUNKING_PROFILE) continue;
    if (!profiles.some((profile) => profile.id === profileId && profile.doc_type === docType)) {
      throw new RunConfigError(`${prefix} ${docType}: ${profileId} is not a seeded ${docType} profile`);
    }
  }
}

export function loadRunConfig(file: string): RunConfig {
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    throw new RunConfigError(`[Eval Harness] run-config file not found or unreadable: ${file}`);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new RunConfigError(`[Eval Harness] run-config file is not valid JSON: ${file}`);
  }
  return parseRunConfig(raw, file);
}
