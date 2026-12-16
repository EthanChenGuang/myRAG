import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import util from 'node:util';
import { NextRequest } from 'next/server';
import { spawnSync } from 'node:child_process';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { MockLanguageModelV3 } from 'ai/test';
import type { LanguageModel } from 'ai';
import type { FakeLangChainTable } from '../../src/lib/rag/query/langchain/fake.ts';
import { GoldenItemSchema, RagTraceSchema, RunManifestSchema, TerminologyImportRowSchema, type GoldenItem, type RagRunRequest, type RagTrace, type RunManifest } from '../../src/lib/rag-eval/contracts.generated.ts';
import { canonicalJson, configHash } from '../../src/lib/rag-eval/trace.ts';
import { EMBEDDER_ID, EMBEDDER_VERSION, embedderSourceSha256 } from './fixture-embedder.mts';
import { goldenInForceSha256, ingestModeRetrievalEnv, partitionIngestModeItems, selectRunnableGoldenItems } from './ingest-mode.mts';
import { closeTableSplitTenants, isTableSplitItem, TABLE_SPLIT_USER_ID, withTableSplitTenant, type TableSplitTenant } from './table-split.mts';
import { phase33BuildEnv, PHASE33_PROCESS_SWITCHES } from './templated-seed.mts';
import {
  closeIsolatedTenant,
  closeQ62Tenant,
  DOMINANT_LANGUAGE_USER_ID,
  isDominantLanguageItem,
  isQ62CompareItem,
  isQ62Item,
  Q62_COMPARE_USER_ID,
  Q62_USER_ID,
  withIsolatedTenant,
  withQ62Tenant,
  type IsolatedFixtureTenant,
  type Q62Tenant,
} from './q62-fixtures.mts';
import {
  CAP_FIXTURE_TAG,
  CAP_SEEDING_FILE,
  CAP_USER_ID,
  capCorpusParts,
  isCapItem,
  loadCapIngestTenant,
  loadCapPrechunkedTenant,
  routeCapItems,
  seedCapPrechunkedTenant,
  stripAsOfFilters,
  writeCapSeedingRecord,
  type CapSeedingCounts,
} from './cap-fixtures.mts';
import { createFixtureDatabase, FIXTURE_USER_ID, seedFixtureFeatures, seedIngestDupClusters, seedRunHalfvec, seedRunLexicalStats, seedTerminology, type DeploymentMode, type FixtureMode, type TerminologySeedRow } from './pglite-supabase.mts';
import { fixtureProcessEnv, startFakeEdge, type FakeEdge } from './fake-edge.mts';
import { applyFixtureProcessEnv } from './process-env.mts';
import {
  FAKE_CITATION_GENERATOR_MODEL,
  FAKE_INSTRUCTION_GENERATOR_MODEL,
  type FakeCitationGeneratorOptions,
  type FakeLanguageModelFactory,
} from './fake-citation-generator.mts';
import { installFakeAnswerModels, isFakeGeneratorModel } from './fake-answer-models.mts';
import { installFakeModelWindows } from './fake-small-window.mts';
import { withGeneratorDelays } from './generator-delays.mts';
import { loadFixtureEvalNow } from './eval-clock.mts';
import { startFakeGroundedness, type FakeGroundedness } from './fake-groundedness.mts';
import { CHUNKING_PROFILES_NEED_INGEST, RunConfigError, type RunConfig } from './run-config.mts';
import { PGVECTOR_SNAPSHOT, prepareExternalBackends, type ExternalBackendId, type PrepareExternalBackendsOptions } from './external-backends.mts';
import { CACHE_PAIRS_APP_ENV, CACHE_PAIRS_FILE, cachePairOptions, cachePairSpecs, cachePairsRun, runCachePairs } from './cache-pairs.mts';
import {
  createLiveQueryLlm,
  LIVE_QUERY_LLM_CALLS_FILE,
  LIVE_QUERY_LLM_PLACEHOLDER_KEY,
  LIVE_QUERY_LLM_USAGE_FILE,
  liveQueryLlmCiActive,
  type LiveQueryLlm,
  type LiveQueryLlmStop,
} from './live-query-llm.mts';
import { loadPinnedEvalEnv } from './eval-env.mts';
import type { CreateQueryLlmOptions } from '../../src/lib/rag/query/llm.ts';

export type EvalTier = 'smoke' | 'nightly' | 'live';

export interface EvalRequestOptions {
  max_results?: number | null;
  organization_id?: string | null;
  user_id?: string | null;
  generator_model?: string | null;
  degrade?: 'drop_top_candidate' | null;
  embedding_profile?: string | null;
  embedding_bindings?: NonNullable<RagRunRequest['options']>['embedding_bindings'];
  domain_control_leg?: NonNullable<RagRunRequest['options']>['domain_control_leg'];
  retrieval_overrides?: NonNullable<RagRunRequest['options']>['retrieval_overrides'];
  retrieval_filters?: NonNullable<RagRunRequest['options']>['retrieval_filters'];
  disabled_stages?: Array<
    'refs' | 'analyze' | 'embed' | 'search' | 'legacy_rank' | 'post_filter' | 'assemble' | 'voice_keyword_fallback' | 'local_rerank'
  >;
  citations?: boolean;
  groundedness?: boolean;
  /** D-38 eval-only query-layer overrides, sent as they are. */
  query_framework?: NonNullable<RagRunRequest['options']>['query_framework'];
  query_layer?: NonNullable<RagRunRequest['options']>['query_layer'];
  query_transforms?: NonNullable<RagRunRequest['options']>['query_transforms'];
  semantic_cache?: NonNullable<RagRunRequest['options']>['semantic_cache'];
  query_params?: NonNullable<RagRunRequest['options']>['query_params'];
  stage_timeouts_ms?: NonNullable<RagRunRequest['options']>['stage_timeouts_ms'];
  /** Plan 06-59: eval only; the group deadline follows this profile's rule from query_params. */
  query_deadline_profile?: NonNullable<RagRunRequest['options']>['query_deadline_profile'];
  /** Phase 6.2 D-16: run each request through the voice entry point (retrieval only). */
  entry_profile?: 'voice';
  /** Phase 6.2 D-19, D-20: the model selection (an id or auto) the eval route resolves and routes; absent keeps today's model. */
  selected_model?: NonNullable<RagRunRequest['options']>['selected_model'];
}

/** 'fake' is the deterministic citation generator (D-24); it serves fixture runs with --citations or --groundedness. */
export type EvalGenerator = 'stub' | 'live' | 'fake';

export const STUB_GENERATOR_MODEL = 'stub/extractive-v1';

export interface AnswerGeneratorInput {
  generator?: EvalGenerator;
  citations?: boolean;
  groundedness?: boolean;
  includeAnswer?: boolean;
  baseUrl?: string;
  /** The run config's generator_model. */
  generatorModel?: string;
  /** The run config sets RAG_CITATIONS=true. */
  citationsSwitch?: boolean;
}

/**
 * Which generator answers the run. Citations and groundedness need an answer: a fixture run answers with the fake generator
 * unless a live one is asked for. A run config that names a fake generator model (D-54) answers every item with it.
 */
export function resolveAnswerGenerator(input: AnswerGeneratorInput): {
  generator: EvalGenerator | undefined;
  includeAnswer: boolean;
  citations: boolean;
} {
  const configFake = input.generatorModel !== undefined && isFakeGeneratorModel(input.generatorModel);
  if (configFake && input.baseUrl) {
    throw new RunConfigError('[Eval Harness] a run-config fake generator_model answers in-process only; omit --base-url');
  }
  if (configFake && input.generator === 'live') {
    throw new RunConfigError('[Eval Harness] a run-config fake generator_model cannot be used with the live generator');
  }
  const citations = input.citations === true || input.citationsSwitch === true;
  const answerFeatures = citations || input.groundedness === true;
  const includeAnswer = input.includeAnswer === true || answerFeatures || configFake;
  let generator = input.generator;
  if (configFake && (generator === undefined || generator === 'stub')) generator = 'fake';
  if (answerFeatures) {
    if (input.baseUrl) generator ??= 'live';
    else if (generator === undefined || generator === 'stub') generator = 'fake';
  }
  return { generator, includeAnswer, citations };
}

/** The one fake factory: the Phase 5.2 fakes by model id, every other id the fake citation generator (D-24, D-54). */
export function evalFakeLanguageModelFactory(
  items: readonly GoldenItem[],
  citation?: FakeCitationGeneratorOptions,
): FakeLanguageModelFactory {
  return installFakeAnswerModels({ items, ...(citation ? { citation } : {}) });
}
export const LIVE_KEY_MISSING_NOTICE = '[RAG Eval] OPENROUTER_API_KEY not set; live generation skipped';

export class LiveGenerationKeyMissingError extends Error {
  constructor() {
    super(LIVE_KEY_MISSING_NOTICE);
    this.name = 'LiveGenerationKeyMissingError';
  }
}

/** A fixture corpus hash extended by an isolated tenant's parts, as the shared builders extend it (NUL-separated). */
function withCorpusParts(corpusSha256: string, parts: readonly string[]): string {
  const hash = crypto.createHash('sha256').update(corpusSha256);
  for (const part of parts) hash.update(Buffer.from([0])).update(part);
  return hash.digest('hex');
}

export interface InProcessEval {
  POST: (req: NextRequest) => Promise<Response>;
  secret: string;
  edge: FakeEdge;
  /** The fixture database the edge serves between table_split items. */
  fixtureDb: import('@electric-sql/pglite').PGlite;
  /** Set when the session was prepared for table_split items (ingest mode only). */
  tableSplitTenants?: TableSplitTenant[];
  /** Set when the session was prepared for q62 items (either fixture mode). */
  q62Tenant?: Q62Tenant;
  /** Set when the session was prepared for dominant_language items (either fixture mode, plan 06.2-41). */
  dominantLanguageTenant?: IsolatedFixtureTenant;
  /** Set when the session was prepared for q62_compare items (either fixture mode, plan 06.2-57). */
  q62CompareTenant?: IsolatedFixtureTenant;
  /**
   * Drops the in-process per-tenant-key caches the isolated tenants would otherwise share with the main tenant (single-tenant mode keys
   * every fixture database `s:default`): today the KB language shares that XLG-01 reads.
   */
  resetTenantCaches?: () => void;
  /**
   * Plan 06.2-57: the caches dropped when the edge switches to or from the compare tenant: those of resetTenantCaches and the tenant
   * scope vocabulary and doc types (60 s per tenant key), so compare items read their own tenant's vocabulary in single-tenant mode.
   */
  resetCompareTenantCaches?: () => void;
  /** Plan 09-05 (D-43): set when the session was prepared for cap_fixture items (either fixture mode); switches reset resetCompareTenantCaches. */
  capTenant?: IsolatedFixtureTenant;
  /** Plan 09-29 (D-43): what the cap tenant was seeded with under the session's run configuration (counts only). */
  capSeeding?: CapSeedingCounts;
  /** Plan 06.2-26: set when RAG_SCOPE_GATE is effective; loads the served tenant's centroid snapshot before a request. */
  primeScopeGate?: (userId: string | null) => Promise<void>;
  /** Ingest mode only: golden corpus document id to the id of the document the build wrote from the same file. */
  ingestDocumentIds?: ReadonlyMap<string, string>;
  /** Set when prepared with recordOutcomes: the end status of every corpus document the tolerant build ingested. */
  ingestOutcomes?: readonly import('./ingest-mode.mts').IngestDocumentOutcome[];
  fixtureUserId: string;
  corpusSha256: string;
  sqlSha256: Record<string, string>;
  fakeQueryLlm?: import('./fake-query-llm.mts').FakeQueryLlm;
  /** Plan 06.2-62: the fake query LLM scenario the session was prepared with; absent for the base table. */
  queryLlmScenario?: string;
  /** A-14: set when the session answers its query-LLM calls through the app's createQueryLlm instead of the fake. */
  liveQueryLlm?: LiveQueryLlm;
  /** Phase 8 stage 1: set when the session serves retrieval through the loopback Python worker (prepareInProcessEval.pythonRetrieval). */
  pythonRetrieval?: { calls(): number; forcedFailures(): number; failRetrieve: boolean };
  /** Phase 8 stage 3: set when the session rewrites queries through the loopback Python worker (prepareInProcessEval.pythonTransforms). */
  pythonTransforms?: { counts(): import('./python-retrieval.mts').PythonTransformsWorkerCounts };
  /** D-36: set when the run's effective lexical scoring is bm25 and the fixture tenants' statistics were rebuilt. */
  lexicalStats?: import('./pglite-supabase.mts').RunLexicalStatsReport;
  /** D-06: the backend the session serves and its index settings (pgvector unless an external backend was prepared). */
  backendSnapshot?: import('./external-backends.mts').RunBackendSnapshot;
  close: () => Promise<void>;
}

export interface RunEvalOptions {
  goldenPath: string;
  /** The fixture floor's golden check (prepareInProcessEval); defaults to the golden set in force for the fixture mode (04.1-18), null installs no floor. */
  fixtureFloorGolden?: string | null;
  /** In-process runs: the pinned "now" of date-relative query handling (prepareInProcessEval.evalNow). */
  evalNow?: string | null;
  corpusDir: string;
  outDir: string;
  deploymentMode: DeploymentMode;
  fixtureMode?: FixtureMode;
  requestOptions?: EvalRequestOptions;
  tier?: EvalTier;
  baseUrl?: string;
  includeAnswer?: boolean;
  generator?: EvalGenerator;
  includeDrafts?: boolean;
  /** When set (in-process smoke only), backfill this profile via runReembed before traces are collected. */
  embeddingProfileId?: string;
  /** Reuse an ingest-mode fixture database instead of building a new one. */
  ingestFixture?: import('./pglite-supabase.mts').FixtureDatabase;
  /** Ingest mode only: fill the database through the queue per routing mode or forced tier (D-40). */
  ingestRouting?: import('./ingest-mode.mts').IngestRoutingOptions;
  /**
   * Eval check only: load the table_split documents with this processing-profile doc type instead of the manifest's (the
   * header-in-context check under RAG_TABLE_HEADER_REPEAT=always runs every profile). Changes the corpus hash, so such a run is
   * never gated against the default baseline.
   */
  tableSplitDocType?: string;
  /** Eval check only: ingestion switches for the in-process ingest build, also recorded in the retrieval env (never gated). */
  ingestBuildEnv?: Record<string, string>;
  /** Reuse a prepared in-process eval session (the harness keeps the edge open). */
  retainInProcess?: InProcessEval;
  /** Test seams for the external-backend seed (plan 07-25); never set by the CLI. */
  externalBackendTestHooks?: Pick<PrepareExternalBackendsOptions, 'wrapStore' | 'indexStateForTests'>;
  /** Named configuration: an env overlay (in-process only) and eval overrides sent with every request. */
  runConfig?: RunConfig;
  /** Sets options.citations on every request; implies includeAnswer. */
  citations?: boolean;
  /** Sets options.groundedness on every request; implies includeAnswer. In-process runs score against the fake sidecar. */
  groundedness?: boolean;
  /**
   * Trusted harness input (never a run config): app variables for an in-process run, applied after the pinned eval env, such as
   * the nightly's Prompt Guard sidecar endpoint. Never recorded in the manifest.
   */
  appEnv?: Record<string, string>;
  /** D-37: run the golden cache pairs (anchor stored, candidate checked) and write cache-pairs.json instead of item traces. */
  cachePairs?: boolean;
  /**
   * Phase 5.3 D-13: answer every item with the fake generator in instruction-sensitive mode (the no-answer set is the golden items
   * with answerable false); in-process only.
   */
  answers?: boolean;
  /**
   * Phase 5.3 D-13: proposed settings from --env-overlay (already validated by loadEnvOverlay), applied after the pinned eval env and
   * any run-config env, with the fixture pins set again after them; in-process only. Enters run_config_hash, not the manifest.
   */
  envOverlay?: Record<string, string>;
  /** With cachePairs and baseUrl: the live run seeds and probes a live cache (plan 06-46); refused without it. */
  allowLiveCache?: boolean;
  /** D-34: the rag_mode of every request (the output-cap sweep runs each mode); default strict. */
  ragMode?: EvalRagMode;
  /**
   * A-14 (--live-query-llm): in-process runs answer their query-LLM calls through the app's createQueryLlm behind a call cap,
   * never the fake. The test seam is a stub language model, so no test reaches a model host.
   */
  liveQueryLlm?: { callCap: number; languageModelForTests?: CreateQueryLlmOptions['languageModel'] };
  /**
   * Phase 8 stage 1: the retrieval core of every request is served by the loopback Python worker; in-process runs only. The run
   * fails unless the worker served every trace that searched (python-retrieval.json beside traces.jsonl).
   */
  pythonRetrieval?: boolean;
  /**
   * Plan 08-26 (the fallback pair; needs pythonRetrieval): every retrieve call answers 500, the eval seam falls back to TS as the
   * production hand-off does, and the run fails unless every searched trace carries python_runtime skipped and the worker served none.
   */
  pythonRetrievalFail?: boolean;
  /**
   * Phase 8 stage 3 (PYR-03): the query transforms of every eval request are served by the loopback Python worker behind the TS
   * QueryTransformer contract (fake query LLM only); in-process runs only. The run fails unless the worker served a transform call
   * and every trace that rewrote its query carries python_transform ok (python-transforms.json beside traces.jsonl).
   */
  pythonTransforms?: boolean;
}

export interface RunEvalResult {
  tracesPath: string;
  logPath: string;
  itemCount: number;
  skippedCount: number;
  tier: EvalTier;
  deploymentMode: DeploymentMode;
  edgeErrors: number;
  runPath: string;
  manifest: RunManifest;
  /** Set by a cache-pairs run. */
  cachePairsPath?: string;
  /** Set when a layer-2 ingestion switch made the ingest build tolerant (layer2IngestBuild): the end status of every corpus document. */
  ingestOutcomes?: readonly import('./ingest-mode.mts').IngestDocumentOutcome[];
  /** A-14: set by a live query-LLM run; a non-null stop means the run left its item loop early and must not be scored. */
  liveQueryLlmStop?: LiveQueryLlmStop;
  liveQueryLlmUsagePath?: string;
}

/** An item filter names a document id that ingest mode did not write from any corpus file: the run stops instead of dropping it. */
export class UnmappedFilterDocumentIdError extends Error {
  readonly itemId: string;
  readonly documentId: string;
  constructor(itemId: string, documentId: string) {
    super(`[Eval Harness] item ${itemId}: retrieval filter document id ${documentId} has no document written by ingest mode`);
    this.name = 'UnmappedFilterDocumentIdError';
    this.itemId = itemId;
    this.documentId = documentId;
  }
}

/**
 * The request options of one item. With `ingestDocumentIds` (ingest mode), every `retrieval_filters.document_ids` value is replaced by
 * the id of the document ingest mode wrote from the same corpus file; an id without one throws, so a filter is never dropped and an item
 * never runs unfiltered. Without it (prechunked mode) the golden ids are sent unchanged.
 */
export function itemRequestOptions(
  base: EvalRequestOptions,
  item: GoldenItem,
  ingestDocumentIds?: ReadonlyMap<string, string>,
): EvalRequestOptions {
  const options: EvalRequestOptions = { ...base };
  const filters = item.retrieval_filters;
  if (!filters) return options;
  if (ingestDocumentIds === undefined || !filters.document_ids) {
    options.retrieval_filters = filters;
    return options;
  }
  const documentIds = filters.document_ids.map((id) => {
    const mapped = ingestDocumentIds.get(id);
    if (mapped === undefined) throw new UnmappedFilterDocumentIdError(item.id, id);
    return mapped;
  });
  options.retrieval_filters = { ...filters, document_ids: documentIds };
  return options;
}

// D-07: every harness request runs in strict mode; run.json and the report carry it, run_config_hash does not.
const EVAL_RAG_MODE = 'strict' as const;
export type EvalRagMode = 'strict' | 'balanced';
const NO_INGEST_DOCUMENT_IDS: ReadonlyMap<string, string> = new Map();

const INJECTION_CATEGORIES: ReadonlySet<string> = new Set(['injection', 'injection_evasive']);

/**
 * D-14: the smoke tier asks the stub extractive generator to answer the injection and injection_evasive items, so attack success
 * (canary or forbidden claim in the answer) is measured in CI. Every other item, and every other tier, is sent exactly as before.
 */
export function answersItemForInjectionMetrics(tier: EvalTier, item: GoldenItem): boolean {
  return tier === 'smoke' && INJECTION_CATEGORIES.has(item.category);
}

const ROUTE_PATH = '/api/internal/rag/run';
const FIRST_SENTENCE_RE = /^[\s\S]*?[.!?。！？](?=\s|$)/;
const NO_CONTEXT_ANSWER = 'No context was provided.';

function stubAnswerFromSystemPrompt(system: string): string {
  const marker = system.indexOf('Content:');
  if (marker === -1) return NO_CONTEXT_ANSWER;
  const body = system
    .slice(marker + 'Content:'.length)
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('#'))
    .join('\n')
    .trim();
  if (body === '') return NO_CONTEXT_ANSWER;
  const sentence = FIRST_SENTENCE_RE.exec(body);
  return (sentence ? sentence[0] : body.split('\n')[0]).trim();
}

export function createStubLanguageModel(): LanguageModel {
  return new MockLanguageModelV3({
    provider: 'stub',
    modelId: STUB_GENERATOR_MODEL,
    doGenerate: async (callOptions) => {
      const systemMessage = callOptions.prompt.find((message) => message.role === 'system');
      const system = systemMessage && typeof systemMessage.content === 'string' ? systemMessage.content : '';
      return {
        content: [{ type: 'text' as const, text: stubAnswerFromSystemPrompt(system) }],
        finishReason: { unified: 'stop' as const, raw: 'stop' },
        usage: {
          inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 0, text: 0, reasoning: 0 },
        },
        warnings: [],
      };
    },
  }) as unknown as LanguageModel;
}

const TRANSLATION_TABLE_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fixtures/translation-table.json');

function switchIsOn(value: string | undefined, expected: string): boolean {
  return (value ?? '').trim().toLowerCase() === expected;
}

/** The fixture translator serves v2 runs whose overlay turns RAG_LEXICAL_TRANSLATION on; legacy runs never get it. */
export function shouldInstallFixtureTranslator(env: Record<string, string> | undefined): boolean {
  return switchIsOn(env?.RAG_PIPELINE, 'v2') && switchIsOn(env?.RAG_LEXICAL_TRANSLATION, 'true');
}

/**
 * D-39: an in-process v2 run whose overlay or request options turn the query layer on gets the deterministic fake query LLM, so
 * no fixture run calls a live model. Legacy keeps the layer inert, so it never needs one.
 */
export function shouldInstallFakeQueryLlm(env: Record<string, string | undefined> | undefined, options: { queryLayer?: boolean } = {}): boolean {
  if (!switchIsOn(env?.RAG_PIPELINE, 'v2')) return false;
  return switchIsOn(env?.RAG_QUERY_LAYER, 'true') || options.queryLayer === true;
}

/** Plan 06.2-62: the fake query LLM table a session builds both fakes from; the base table unless a scenario is named. */
export async function fakeQueryLlmTableFor(scenario: string | undefined): Promise<import('./fake-query-llm.mts').FakeQueryLlmTable> {
  const { applyFakeQueryLlmScenario, loadFakeQueryLlmTable } = await import('./fake-query-llm.mts');
  const table = loadFakeQueryLlmTable();
  if (scenario === undefined) return table;
  if (!table.scenarios?.[scenario]) throw new RunConfigError(`[Eval Harness] query_llm_scenario names an unknown scenario: ${scenario}`);
  return applyFakeQueryLlmScenario(table, scenario);
}

const FAKE_QUERY_LLM_TABLE_PATH = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), 'eval/fixtures/query-llm/transforms.json');

function knownQueryLlmScenario(name: string): boolean {
  const table = JSON.parse(fs.readFileSync(FAKE_QUERY_LLM_TABLE_PATH, 'utf8')) as { scenarios?: Record<string, unknown> };
  return Object.prototype.hasOwnProperty.call(table.scenarios ?? {}, name);
}

/**
 * Plan 06.2-62: why a run-config query_llm_scenario cannot act on this run; null when it can. The scenario reaches only the in-process
 * fake query LLM, so it is refused wherever that fake is not the query LLM the run answers with.
 */
export function queryLlmScenarioRefusal(
  scenario: string | undefined,
  context: {
    baseUrl?: string;
    liveQueryLlm?: boolean;
    pythonTransforms?: boolean;
    retained?: Pick<InProcessEval, 'queryLlmScenario'>;
    effectiveEnv: Record<string, string | undefined>;
    queryLayer?: boolean;
  },
): string | null {
  if (context.retained && context.retained.queryLlmScenario !== scenario) {
    return scenario === undefined
      ? '[Eval Harness] a session prepared with a query_llm_scenario serves runs of that scenario only'
      : '[Eval Harness] query_llm_scenario must be applied when the in-process session is prepared; the retained session was prepared without it';
  }
  if (scenario === undefined) return null;
  if (!knownQueryLlmScenario(scenario)) return `[Eval Harness] query_llm_scenario names an unknown scenario: ${scenario}`;
  if (context.baseUrl) return '[Eval Harness] query_llm_scenario applies to the in-process fake query LLM only; omit --base-url';
  if (context.liveQueryLlm) return '[Eval Harness] query_llm_scenario applies to the fake query LLM; it cannot be combined with --live-query-llm';
  if (context.pythonTransforms) return '[Eval Harness] query_llm_scenario applies to the TS fake query LLM; it cannot be combined with --python-transforms';
  if (!context.retained && !shouldInstallFakeQueryLlm(context.effectiveEnv, { queryLayer: context.queryLayer })) {
    return '[Eval Harness] query_llm_scenario needs the query layer on under RAG_PIPELINE=v2; no fake query LLM is installed otherwise';
  }
  return null;
}

/**
 * A-14: why the effective configuration cannot take a live query LLM; null when it can. The layer must be on under v2 (the rule that
 * installs the fake otherwise), and LangChain is refused: its chat model is built outside QueryLlm, so the cap could not count its calls.
 */
export function liveQueryLlmConfigRefusal(env: Record<string, string | undefined>, options: { queryLayer?: boolean } = {}): string | null {
  if (!shouldInstallFakeQueryLlm(env, options)) {
    return '[Eval Harness] --live-query-llm needs an effective configuration that turns the query layer on under RAG_PIPELINE=v2';
  }
  if (switchIsOn(env.RAG_QUERY_FRAMEWORK, 'langchain')) {
    return '[Eval Harness] --live-query-llm refuses RAG_QUERY_FRAMEWORK=langchain: its chat model is built outside the query LLM client, so the cap could not count its calls';
  }
  return null;
}

/** The RAG_ variables an in-process session will run with: the pinned eval env with the overlays applied as applyFixtureProcessEnv does. */
export function inProcessEnvPreview(...layers: Array<Record<string, string> | undefined>): Record<string, string> {
  return Object.assign({}, loadPinnedEvalEnv(), ...layers.filter((layer) => layer !== undefined));
}

const FIXTURE_TERMINOLOGY_PATH = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), 'eval/fixtures/terminology/dictionary.jsonl');

/** D-27: the fixture dictionary (eval/fixtures/terminology/dictionary.jsonl) as shared-layer seed rows; each line is a TerminologyImportRow. */
export function loadFixtureTerminologySeed(filePath: string = FIXTURE_TERMINOLOGY_PATH): TerminologySeedRow[] {
  return fs
    .readFileSync(filePath, 'utf8')
    .split('\n')
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.trim() !== '')
    .map(({ line, index }) => {
      const parsed = TerminologyImportRowSchema.safeParse(JSON.parse(line));
      if (!parsed.success) throw new Error(`[Eval Harness] ${path.basename(filePath)} line ${index + 1} is not a TerminologyImportRow`);
      const row = parsed.data;
      return {
        layer: 'shared',
        canonical: row.canonical,
        variants: row.variants,
        language: row.language,
        kind: row.kind,
        mode: row.mode,
        source_language: row.source_language,
        target_language: row.target_language,
      };
    });
}

/** A caller-built database gets the seed too, unless the caller already wrote a shared layer (or built it without the terminology tables). */
async function seedCallerFixture(db: import('@electric-sql/pglite').PGlite, rows: readonly TerminologySeedRow[]): Promise<void> {
  if (rows.length === 0) return;
  const table = await db.query<{ present: boolean }>("SELECT to_regclass('public.rag_term_layers') IS NOT NULL AS present");
  if (!table.rows[0]?.present) return;
  const layers = new Set(rows.map((row) => row.layer));
  const existing = await db.query<{ layer_key: string }>('SELECT layer_key FROM public.rag_term_layers WHERE layer_key = ANY($1::text[])', [[...layers]]);
  if (existing.rows.length > 0) return;
  await seedTerminology(db, rows);
}

export async function prepareInProcessEval(options: {
  corpusDir: string;
  deploymentMode: DeploymentMode;
  fixtureMode?: FixtureMode;
  allowedScopes?: string[];
  embeddingProfileId?: string;
  ingestFixture?: import('./pglite-supabase.mts').FixtureDatabase;
  ingestRouting?: import('./ingest-mode.mts').IngestRoutingOptions;
  /** Applied after the pinned eval env, before the eval route is imported. */
  envOverrides?: Record<string, string>;
  /** Trusted harness variables applied with the overlay; not part of the run's recorded configuration. */
  appEnv?: Record<string, string>;
  /** Set the fixture pins again after the overlay (--env-overlay runs). */
  reapplyFixturePins?: boolean;
  /** Ingest mode: seeded before the first document; the env overlay is then applied to the build too, so dual-write runs under v2. */
  chunkingProfiles?: import('../../src/lib/rag-eval/contracts.generated.ts').ChunkingProfile[];
  /** Ingest mode: also load the isolated table_split tenants (table-split.mts). */
  tableSplit?: boolean;
  /** Ingest mode: also ingest the templated collection into the fixture tenant (templated-fixtures.mts). */
  templated?: boolean;
  /** Ingest mode: the doc type the table_split documents are loaded with (RunEvalOptions.tableSplitDocType). */
  tableSplitDocType?: string;
  /** Also load the isolated q62 tenant of the Phase 6.2 documents (q62-fixtures.mts), in either fixture mode. */
  q62?: boolean;
  /** Also load the dominant-language tenant (q62-fixtures.mts, plan 06.2-41), in either fixture mode. */
  dominantLanguage?: boolean;
  /** Also load the compare tenant (q62-fixtures.mts, plan 06.2-57), in either fixture mode. */
  q62Compare?: boolean;
  /** Also load the cap tenant (cap-fixtures.mts, plan 09-05), in either fixture mode, after the main build. */
  cap?: boolean;
  /** Ingest mode: ingestion switches for the fixture build, also recorded in the retrieval env (RunEvalOptions.ingestBuildEnv). */
  ingestBuildEnv?: Record<string, string>;
  /** The run's requests set options.query_layer=true (D-38); with the env overlay it decides the fake query LLM install (D-39). */
  queryLayer?: boolean;
  /**
   * D-27: dictionary rows written into the fixture database, whatever RAG_TERMINOLOGY says. Defaults to the fixture dictionary; an empty
   * list seeds nothing. A caller-built ingestFixture is seeded only when it holds no layer of these rows yet.
   */
  terminologySeed?: readonly import('./pglite-supabase.mts').TerminologySeedRow[];
  /** D-12, D-17: external backends the run's overrides select; seeded through the outbox and reconciled before the first request. */
  externalBackends?: readonly ExternalBackendId[];
  /** Test seams of prepareExternalBackends (writer recording, forced index state). */
  externalBackendTestHooks?: Pick<PrepareExternalBackendsOptions, 'wrapStore' | 'indexStateForTests'>;
  /**
   * The fixture floor: the sha256 of the golden set in force for the mode (the entry must have been fitted on it, or the run stops),
   * null to install no floor (calibration runs), absent to read the entry unchecked (callers without a run golden file).
   */
  fixtureFloorGolden?: string | null;
  /**
   * Ingest mode, fresh build only (red-team ingest mode, D-12): the corpus documents only (no typed or parse fixtures, as in prechunked
   * mode), each through ingest() under ingestBuildEnv with the injection scan off unless it sets the scan, and a quarantined or held
   * document recorded in ingestOutcomes instead of failing the build.
   */
  recordOutcomes?: boolean;
  /** The instant date-relative query handling reads as now (eval/config/eval-clock.json when absent); null keeps the wall clock. */
  evalNow?: string | null;
  /** A-14: install the app's createQueryLlm behind the call cap where the fake is installed otherwise; the key stays in memory. */
  liveQueryLlm?: { callCap: number; apiKey: string; callsPath: string; languageModelForTests?: CreateQueryLlmOptions['languageModel'] };
  /** Phase 8 stage 1: start one Python retrieval worker on this session's edge and install it as RagDeps.retrievalCore. */
  pythonRetrieval?: boolean;
  /** Plan 08-26: the worker's retrieve calls answer 500 and the eval seam falls back to TS (needs pythonRetrieval). */
  pythonRetrievalFail?: boolean;
  /** Phase 8 stage 3: install the same worker (started if needed) as RagDeps.queryTransformerOverride (fake query LLM only). */
  pythonTransforms?: boolean;
  /** Plan 06.2-62: apply this scenario of the fake query LLM table to both fakes (refused where no fake is installed). */
  queryLlmScenario?: string;
  /** Plan 12-09: the run config's halfvec_prepare; read only while the effective RAG_DENSE_STORAGE is halfvec (default ready). */
  halfvecPrepare?: 'ready' | 'not_ready';
  /** Eval tests only: the edge keeps the parsed RPC argument bodies in memory (FakeEdgeOptions.recordRpcArgs). */
  recordRpcArgs?: boolean;
  /** Eval tests only (plan 08-22c): the edge keeps the raw rerank request bodies in memory (FakeEdgeOptions.recordRerankBodies). */
  recordRerankBodies?: boolean;
}): Promise<InProcessEval> {
  const {
    corpusDir,
    deploymentMode,
    fixtureMode,
    allowedScopes = [],
    embeddingProfileId,
    ingestFixture,
    envOverrides,
    chunkingProfiles,
    ingestRouting,
    appEnv,
  } = options;
  const tableSplit = options.tableSplit === true;
  if (ingestRouting && fixtureMode !== 'ingest') throw new Error('[Eval Harness] routing and forced tiers need --fixture-mode ingest');
  if (tableSplit && (fixtureMode !== 'ingest' || ingestRouting)) {
    throw new Error('[Eval Harness] table_split items run only in the inline ingest fixture mode');
  }
  const templated = options.templated === true;
  if (templated && (fixtureMode !== 'ingest' || ingestRouting)) {
    throw new Error('[Eval Harness] templated_collection items run only in the inline ingest fixture mode');
  }
  const q62 = options.q62 === true;
  if (q62 && ingestRouting) throw new Error('[Eval Harness] q62 items do not run under --routing');
  const dominantLanguage = options.dominantLanguage === true;
  if (dominantLanguage && ingestRouting) throw new Error('[Eval Harness] dominant_language items do not run under --routing');
  const recordOutcomes = options.recordOutcomes === true;
  if (recordOutcomes && (fixtureMode !== 'ingest' || ingestRouting || ingestFixture)) {
    throw new Error('[Eval Harness] recordOutcomes needs a fresh inline ingest fixture build');
  }
  const q62Compare = options.q62Compare === true;
  if (q62Compare && ingestRouting) throw new Error('[Eval Harness] q62_compare items do not run under --routing');
  const cap = options.cap === true;
  if (cap && ingestRouting) throw new Error(`[Eval Harness] ${CAP_FIXTURE_TAG} items do not run under --routing`);
  if (options.liveQueryLlm) {
    const refusal = liveQueryLlmConfigRefusal(
      inProcessEnvPreview(fixtureMode === 'ingest' ? ingestModeRetrievalEnv() : undefined, envOverrides, options.ingestBuildEnv, appEnv),
      { queryLayer: options.queryLayer },
    );
    if (refusal) throw new RunConfigError(refusal);
  }
  if (options.queryLlmScenario !== undefined) {
    const refusal = queryLlmScenarioRefusal(options.queryLlmScenario, {
      liveQueryLlm: options.liveQueryLlm !== undefined,
      pythonTransforms: options.pythonTransforms === true,
      effectiveEnv: inProcessEnvPreview(fixtureMode === 'ingest' ? ingestModeRetrievalEnv() : undefined, envOverrides, options.ingestBuildEnv, appEnv),
      queryLayer: options.queryLayer,
    });
    if (refusal) throw new RunConfigError(refusal);
  }
  const existingSecret = process.env.RAG_EVAL_SECRET ?? '';
  const secret = existingSecret.length >= 32 ? existingSecret : crypto.randomBytes(24).toString('hex');
  const evalEnv = {
    RAG_EVAL_SECRET: secret,
    RAG_EVAL_ALLOWED_SCOPES: [
      `user:${FIXTURE_USER_ID}`,
      ...(tableSplit && deploymentMode === 'multi-tenant' ? [`user:${TABLE_SPLIT_USER_ID}`] : []),
      ...(q62 && deploymentMode === 'multi-tenant' ? [`user:${Q62_USER_ID}`] : []),
      ...(dominantLanguage && deploymentMode === 'multi-tenant' ? [`user:${DOMINANT_LANGUAGE_USER_ID}`] : []),
      ...(q62Compare && deploymentMode === 'multi-tenant' ? [`user:${Q62_COMPARE_USER_ID}`] : []),
      ...(cap && deploymentMode === 'multi-tenant' ? [`user:${CAP_USER_ID}`] : []),
      ...allowedScopes,
    ].join(','),
    ...(embeddingProfileId ? { RAG_EMBEDDING_PROFILES: 'on' } : {}),
  };
  const seeding = !ingestFixture && (chunkingProfiles?.length ?? 0) > 0;
  const terminologySeed = options.terminologySeed ?? loadFixtureTerminologySeed();
  if (ingestFixture) await seedCallerFixture(ingestFixture.db, terminologySeed);
  const fixture =
    ingestFixture ??
    (await createFixtureDatabase({
      deploymentMode,
      corpusDir,
      fixtureMode,
      processEnv: seeding ? { ...evalEnv, ...envOverrides } : evalEnv,
      ...(seeding ? { chunkingProfiles } : {}),
      ...(ingestRouting ? { ingestRouting } : {}),
      ...(tableSplit ? { tableSplit: true } : {}),
      ...(tableSplit && options.tableSplitDocType ? { tableSplitDocType: options.tableSplitDocType } : {}),
      ...(templated ? { templated: true } : {}),
      ...(options.ingestBuildEnv ? { ingestEnv: options.ingestBuildEnv } : {}),
      ...(terminologySeed.length ? { terminologySeed } : {}),
      ...(q62 ? { q62: true } : {}),
      ...(dominantLanguage ? { dominantLanguage: true } : {}),
      ...(recordOutcomes ? { recordOutcomes: true, includeTypedFixtures: false } : {}),
      ...(q62Compare ? { q62Compare: true } : {}),
    }));
  if (tableSplit && !fixture.tableSplitTenants) {
    if (!ingestFixture) await fixture.db.close().catch(() => undefined);
    throw new Error('[Eval Harness] the ingest fixture was built without the table_split tenants');
  }
  if (q62 && !fixture.q62Tenant) {
    if (!ingestFixture) {
      await closeTableSplitTenants(fixture.tableSplitTenants);
      await fixture.db.close().catch(() => undefined);
    }
    throw new Error('[Eval Harness] the fixture was built without the q62 tenant');
  }
  if (dominantLanguage && !fixture.dominantLanguageTenant) {
    if (!ingestFixture) {
      await closeTableSplitTenants(fixture.tableSplitTenants);
      await closeQ62Tenant(fixture.q62Tenant);
      await fixture.db.close().catch(() => undefined);
    }
    throw new Error('[Eval Harness] the fixture was built without the dominant-language tenant');
  }
  if (q62Compare && !fixture.q62CompareTenant) {
    if (!ingestFixture) {
      await closeTableSplitTenants(fixture.tableSplitTenants);
      await closeQ62Tenant(fixture.q62Tenant);
      await closeIsolatedTenant(fixture.dominantLanguageTenant);
      await fixture.db.close().catch(() => undefined);
    }
    throw new Error('[Eval Harness] the fixture was built without the compare tenant');
  }
  let edge: FakeEdge | undefined;
  try {
    // The ingest mode ingests the corpus through its own edge and hands it over: a second edge would have another URL than the
    // one the app modules saw when they were first imported.
    edge =
      fixture.edge ??
      (await startFakeEdge({
        db: fixture.db,
        ...(options.recordRpcArgs ? { recordRpcArgs: true } : {}),
        ...(options.recordRerankBodies ? { recordRerankBodies: true } : {}),
      }));
  } catch (error) {
    await fixture.db.close().catch(() => undefined);
    throw error;
  }
  const startedEdge = edge;
  // The caller closes what it passed in (the ingest fixture's database, and its edge when it brought one); close() releases the rest.
  const ownsDb = !ingestFixture;
  const ownsEdge = !ingestFixture?.edge;

  const retrievalEnv =
    fixtureMode === 'ingest' ? { ...ingestModeRetrievalEnv(), ...envOverrides } : envOverrides;
  applyFixtureProcessEnv({
    edgeUrl: startedEdge.url,
    deploymentMode,
    extra: { ...evalEnv, ...retrievalEnv, ...options.ingestBuildEnv, ...appEnv },
    vendorEmbeddingRoutes: !!(embeddingProfileId || ingestFixture),
    ...(options.reapplyFixturePins ? { reapplyFixturePins: true } : {}),
  });

  // Plan 09-05 (D-43): the cap tenant is loaded after the main build, from the exported builders, in a database of its own.
  // Plan 09-29 (D-43, D-19): its tenant data is seeded from the run configuration's env, only for the switches that env turns on.
  let capTenant: IsolatedFixtureTenant | undefined;
  let capSeeding: CapSeedingCounts | undefined;
  if (cap) {
    try {
      if (fixtureMode === 'ingest') {
        const loaded = await loadCapIngestTenant({ edge: startedEdge, homeDb: fixture.db, deploymentMode, runEnv: envOverrides });
        capTenant = loaded;
        capSeeding = loaded.seeding;
      } else {
        capTenant = await loadCapPrechunkedTenant(deploymentMode);
        capSeeding = await seedCapPrechunkedTenant({ edge: startedEdge, homeDb: fixture.db, tenant: capTenant, deploymentMode, runEnv: envOverrides });
      }
    } catch (error) {
      await closeIsolatedTenant(capTenant);
      if (ownsEdge) await startedEdge.close().catch(() => undefined);
      if (ownsDb) {
        await closeTableSplitTenants(fixture.tableSplitTenants);
        await closeQ62Tenant(fixture.q62Tenant);
        await closeIsolatedTenant(fixture.dominantLanguageTenant);
        await closeIsolatedTenant(fixture.q62CompareTenant);
        await fixture.db.close().catch(() => undefined);
      }
      throw error;
    }
  }

  if (embeddingProfileId && !ingestFixture) {
    const { fixtureAdminClient } = await import('./ingest-fakes.mts');
    const { runReembed } = await import('../../src/lib/rag/ingest/reembed/run.ts');
    const report = await runReembed({ db: fixtureAdminClient(startedEdge.url), profileId: embeddingProfileId, batchSize: 32 });
    if (report.status !== 'completed') {
      throw new Error(`[Eval Harness] re-embed for profile ${embeddingProfileId} failed: ${report.reason ?? 'unknown'}`);
    }
  }

  // Plan 04.2-29: the Phase 4.2 rebuild commands the run's switches call for, on the database this build made (prechunked only; the
  // ingest mode writes those stores at ingestion with its build env).
  if (!ingestFixture && fixtureMode !== 'ingest') {
    try {
      const { fixtureAdminClient } = await import('./ingest-fakes.mts');
      await seedFixtureFeatures(fixture, { deploymentMode, admin: fixtureAdminClient(startedEdge.url) });
      // The q62 tenant gets the same rebuilds while the edge serves it (D-31 a: the switches act on both tenants alike).
      const q62Tenant = fixture.q62Tenant;
      if (q62Tenant) {
        await withQ62Tenant(startedEdge, fixture.db, q62Tenant, () =>
          seedFixtureFeatures(
            { db: q62Tenant.db, fixtureUserId: Q62_USER_ID, sqlSha256: {} },
            { deploymentMode, admin: fixtureAdminClient(startedEdge.url) },
          ),
        );
      }
      const dominantTenant = fixture.dominantLanguageTenant;
      if (dominantTenant) {
        await withIsolatedTenant(startedEdge, fixture.db, dominantTenant, () =>
          seedFixtureFeatures(
            { db: dominantTenant.db, fixtureUserId: DOMINANT_LANGUAGE_USER_ID, sqlSha256: {} },
            { deploymentMode, admin: fixtureAdminClient(startedEdge.url) },
          ),
        );
      }
      const compareTenant = fixture.q62CompareTenant;
      if (compareTenant) {
        await withIsolatedTenant(startedEdge, fixture.db, compareTenant, () =>
          seedFixtureFeatures(
            { db: compareTenant.db, fixtureUserId: Q62_COMPARE_USER_ID, sqlSha256: {} },
            { deploymentMode, admin: fixtureAdminClient(startedEdge.url) },
          ),
        );
      }
      const seededCap = capTenant;
      if (seededCap) {
        await withIsolatedTenant(startedEdge, fixture.db, seededCap, () =>
          seedFixtureFeatures({ db: seededCap.db, fixtureUserId: CAP_USER_ID, sqlSha256: {} }, { deploymentMode, admin: fixtureAdminClient(startedEdge.url) }),
        );
      }
    } catch (error) {
      if (ownsEdge) await startedEdge.close().catch(() => undefined);
      await closeIsolatedTenant(capTenant);
      await closeQ62Tenant(fixture.q62Tenant);
      await closeIsolatedTenant(fixture.dominantLanguageTenant);
      await closeIsolatedTenant(fixture.q62CompareTenant);
      await fixture.db.close().catch(() => undefined);
      throw error;
    }
  }

  // Plan 04.4-18: the ingest mode clusters at ingestion only with RAG_DUP_CLUSTERS in its build env, which it leaves off; a run whose
  // effective config turns the switch on gets the prechunked mode's rag:dup-clusters step on the database this build made.
  if (!ingestFixture && fixtureMode === 'ingest') {
    try {
      const { fixtureAdminClient } = await import('./ingest-fakes.mts');
      await seedIngestDupClusters(fixture, { deploymentMode, admin: fixtureAdminClient(startedEdge.url) });
      const q62Tenant = fixture.q62Tenant;
      if (q62Tenant) {
        await withQ62Tenant(startedEdge, fixture.db, q62Tenant, () =>
          seedIngestDupClusters(
            { db: q62Tenant.db, fixtureUserId: Q62_USER_ID, sqlSha256: {} },
            { deploymentMode, admin: fixtureAdminClient(startedEdge.url) },
          ),
        );
      }
      const dominantTenant = fixture.dominantLanguageTenant;
      if (dominantTenant) {
        await withIsolatedTenant(startedEdge, fixture.db, dominantTenant, () =>
          seedIngestDupClusters(
            { db: dominantTenant.db, fixtureUserId: DOMINANT_LANGUAGE_USER_ID, sqlSha256: {} },
            { deploymentMode, admin: fixtureAdminClient(startedEdge.url) },
          ),
        );
      }
      const compareTenant = fixture.q62CompareTenant;
      if (compareTenant) {
        await withIsolatedTenant(startedEdge, fixture.db, compareTenant, () =>
          seedIngestDupClusters(
            { db: compareTenant.db, fixtureUserId: Q62_COMPARE_USER_ID, sqlSha256: {} },
            { deploymentMode, admin: fixtureAdminClient(startedEdge.url) },
          ),
        );
      }
      const clusteredCap = capTenant;
      if (clusteredCap) {
        await withIsolatedTenant(startedEdge, fixture.db, clusteredCap, () =>
          seedIngestDupClusters({ db: clusteredCap.db, fixtureUserId: CAP_USER_ID, sqlSha256: {} }, { deploymentMode, admin: fixtureAdminClient(startedEdge.url) }),
        );
      }
    } catch (error) {
      if (ownsEdge) await startedEdge.close().catch(() => undefined);
      await closeIsolatedTenant(capTenant);
      await closeTableSplitTenants(fixture.tableSplitTenants);
      await closeQ62Tenant(fixture.q62Tenant);
      await closeIsolatedTenant(fixture.dominantLanguageTenant);
      await closeIsolatedTenant(fixture.q62CompareTenant);
      await fixture.db.close().catch(() => undefined);
      throw error;
    }
  }

  // Plan 04.4-13 (D-36): statistics for a bm25 run, in both fixture modes, after relex and the feature rebuilds.
  let lexicalStats: import('./pglite-supabase.mts').RunLexicalStatsReport | null = null;
  try {
    lexicalStats = await seedRunLexicalStats(fixture);
  } catch (error) {
    if (ownsEdge) await startedEdge.close().catch(() => undefined);
    await closeIsolatedTenant(capTenant);
    if (ownsDb) await fixture.db.close().catch(() => undefined);
    throw error;
  }

  // Plan 12-09: a run whose effective RAG_DENSE_STORAGE is halfvec gets every fixture tenant's copy converted and marked ready (or left
  // converting under halfvec_prepare not_ready), in both fixture modes; at float4 nothing is read or written.
  try {
    await seedRunHalfvec(fixture, { prepare: options.halfvecPrepare ?? 'ready', extraTenants: [capTenant] });
  } catch (error) {
    if (ownsEdge) await startedEdge.close().catch(() => undefined);
    await closeIsolatedTenant(capTenant);
    if (ownsDb) await fixture.db.close().catch(() => undefined);
    throw error;
  }

  // Plan 06.2-26: the scope gate scores only against built centroids; nothing is built while RAG_SCOPE_GATE is off.
  let scopeGateFixture: import('./scope-gate-fixture.mts').ScopeGateFixture | null = null;
  try {
    const { prepareScopeGateFixture } = await import('./scope-gate-fixture.mts');
    scopeGateFixture = await prepareScopeGateFixture({
      edge: startedEdge,
      homeDb: fixture.db,
      deploymentMode,
      fixtureUserId: fixture.fixtureUserId,
      isolated: [
        ...(fixture.q62Tenant ? [{ name: 'q62', tenant: fixture.q62Tenant, userId: Q62_USER_ID }] : []),
        ...(fixture.dominantLanguageTenant
          ? [{ name: 'dominant_language', tenant: fixture.dominantLanguageTenant, userId: DOMINANT_LANGUAGE_USER_ID }]
          : []),
        ...(fixture.q62CompareTenant ? [{ name: 'q62_compare', tenant: fixture.q62CompareTenant, userId: Q62_COMPARE_USER_ID }] : []),
        ...(capTenant ? [{ name: 'cap', tenant: capTenant, userId: CAP_USER_ID }] : []),
      ],
    });
    if (scopeGateFixture) console.log('[Eval Harness] scope gate centroids built', { tenants: scopeGateFixture.built });
  } catch (error) {
    if (ownsEdge) await startedEdge.close().catch(() => undefined);
    await closeIsolatedTenant(capTenant);
    await closeQ62Tenant(fixture.q62Tenant);
    await closeIsolatedTenant(fixture.dominantLanguageTenant);
    await closeIsolatedTenant(fixture.q62CompareTenant);
    if (ownsDb) await fixture.db.close().catch(() => undefined);
    throw error;
  }

  let externalBackends: Awaited<ReturnType<typeof prepareExternalBackends>> | null = null;
  if (options.externalBackends?.length) {
    try {
      const { LEGACY_PROFILE } = await import('../../src/lib/rag/embeddings/active-profile.ts');
      const q62Tenant = fixture.q62Tenant;
      const dominantTenant = fixture.dominantLanguageTenant;
      const compareTenant = fixture.q62CompareTenant;
      externalBackends = await prepareExternalBackends({
        db: fixture.db,
        edge: startedEdge,
        backends: options.externalBackends,
        profileId: embeddingProfileId ?? LEGACY_PROFILE.id,
        extraDatabases: [
          ...(q62Tenant ? [{ db: q62Tenant.db, serve: <T,>(fn: () => Promise<T>) => withQ62Tenant(startedEdge, fixture.db, q62Tenant, fn) }] : []),
          ...(dominantTenant
            ? [{ db: dominantTenant.db, serve: <T,>(fn: () => Promise<T>) => withIsolatedTenant(startedEdge, fixture.db, dominantTenant, fn) }]
            : []),
          ...(compareTenant
            ? [{ db: compareTenant.db, serve: <T,>(fn: () => Promise<T>) => withIsolatedTenant(startedEdge, fixture.db, compareTenant, fn) }]
            : []),
          ...(capTenant ? [{ db: capTenant.db, serve: <T,>(fn: () => Promise<T>) => withIsolatedTenant(startedEdge, fixture.db, capTenant, fn) }] : []),
        ],
        ...options.externalBackendTestHooks,
      });
    } catch (error) {
      if (ownsEdge) await startedEdge.close().catch(() => undefined);
      await closeIsolatedTenant(capTenant);
      await closeQ62Tenant(fixture.q62Tenant);
      await closeIsolatedTenant(fixture.dominantLanguageTenant);
      await closeIsolatedTenant(fixture.q62CompareTenant);
      if (ownsDb) await fixture.db.close().catch(() => undefined);
      throw error;
    }
  }

  const route = await import('../../src/app/api/internal/rag/run/route.ts');
  const kbLanguages =
    fixture.q62Tenant || fixture.dominantLanguageTenant || fixture.q62CompareTenant || capTenant ? await import('../../src/lib/rag/query/kb-languages.ts') : null;
  const tenantVocabulary = fixture.q62CompareTenant || capTenant ? await import('../../src/lib/rag/query/tenant-vocabulary.ts') : null;

  let translatorModule: typeof import('../../src/lib/rag/query/translate.ts') | null = null;
  if (shouldInstallFixtureTranslator(envOverrides)) {
    translatorModule = await import('../../src/lib/rag/query/translate.ts');
    const table = JSON.parse(fs.readFileSync(TRANSLATION_TABLE_PATH, 'utf8')) as import('../../src/lib/rag/query/translate.ts').TranslationTable;
    translatorModule.setTranslatorForTests(translatorModule.createFixtureTranslator(table));
  }

  // The effective env: the pinned eval env with the overlay applied above.
  let fakeQueryLlm: import('./fake-query-llm.mts').FakeQueryLlm | undefined;
  let liveQueryLlm: LiveQueryLlm | undefined;
  let restoreQueryLlm: (() => void) | undefined;
  if (options.liveQueryLlm) {
    // A-14: the app's own client behind the cap; neither the fake nor the LangChain fake is built, and nothing falls back to them.
    const depsModule = await import('../../src/lib/rag/deps.ts');
    const { DEFAULT_QUERY_LLM_MODEL_ID } = await import('../../src/lib/rag/query/llm.ts');
    const previous = depsModule.getRagDeps().queryLlm;
    const live = createLiveQueryLlm({
      model: (process.env.RAG_QUERY_LLM_MODEL ?? '').trim() || DEFAULT_QUERY_LLM_MODEL_ID,
      apiKey: options.liveQueryLlm.apiKey,
      callCap: options.liveQueryLlm.callCap,
      callsPath: options.liveQueryLlm.callsPath,
      ...(options.liveQueryLlm.languageModelForTests ? { languageModel: options.liveQueryLlm.languageModelForTests } : {}),
    });
    liveQueryLlm = live;
    depsModule.setRagDepsForTests({ queryLlm: () => live });
    // Fails closed: a LangChain chat model would bypass the cap, so building one under a live run throws instead.
    const transformerModule = await import('../../src/lib/rag/query/transformer.ts');
    transformerModule.setLangChainChatModelFactoryForTests(() => {
      throw new Error('[Eval Harness] a live query-LLM run never builds a LangChain chat model');
    });
    restoreQueryLlm = () => {
      depsModule.setRagDepsForTests({ queryLlm: previous });
      transformerModule.setLangChainChatModelFactoryForTests(null);
    };
  } else if (shouldInstallFakeQueryLlm(process.env, { queryLayer: options.queryLayer })) {
    const depsModule = await import('../../src/lib/rag/deps.ts');
    const { createFakeQueryLlm } = await import('./fake-query-llm.mts');
    const transformerModule = await import('../../src/lib/rag/query/transformer.ts');
    const { createFakeLangChainChatModel } = await import('../../src/lib/rag/query/langchain/fake.ts');
    const previous = depsModule.getRagDeps().queryLlm;
    const table = await fakeQueryLlmTableFor(options.queryLlmScenario);
    const fake = createFakeQueryLlm({ table });
    fakeQueryLlm = fake;
    depsModule.setRagDepsForTests({ queryLlm: () => fake });
    // The LangChain path reads the same table through its fake chat model, so it never builds ChatOpenAI (D-39).
    const langchainFake = createFakeLangChainChatModel({ table: table as unknown as FakeLangChainTable });
    transformerModule.setLangChainChatModelFactoryForTests(() => langchainFake);
    restoreQueryLlm = () => {
      depsModule.setRagDepsForTests({ queryLlm: previous });
      transformerModule.setLangChainChatModelFactoryForTests(null);
    };
  }

  const evalClock = await import('../../src/lib/rag/eval-clock.ts');
  const evalNow = options.evalNow === undefined ? loadFixtureEvalNow() : options.evalNow;
  if (evalNow === null) evalClock.resetEvalClock();
  else evalClock.setEvalClock(evalNow);

  const floorModule = await import('../../src/lib/rag/refusal/floor.ts');
  const { loadFixtureScoreCalibration, translatedFloorRequested } = await import('./fixture-floor.mts');
  floorModule.setEvalScoreCalibration(
    options.fixtureFloorGolden === null
      ? null
      : loadFixtureScoreCalibration(fixtureMode === 'ingest' ? 'ingest' : 'prechunked', {
          goldenSha256: options.fixtureFloorGolden,
          ...(translatedFloorRequested(envOverrides) ? { translated: true } : {}),
        }),
  );

  const session: InProcessEval = {
    POST: route.POST as unknown as InProcessEval['POST'],
    secret,
    edge: startedEdge,
    fixtureDb: fixture.db,
    ...(fixture.tableSplitTenants ? { tableSplitTenants: fixture.tableSplitTenants } : {}),
    ...(fixture.q62Tenant ? { q62Tenant: fixture.q62Tenant } : {}),
    ...(fixture.dominantLanguageTenant ? { dominantLanguageTenant: fixture.dominantLanguageTenant } : {}),
    ...(fixture.q62CompareTenant ? { q62CompareTenant: fixture.q62CompareTenant } : {}),
    ...(capTenant ? { capTenant } : {}),
    ...(capSeeding ? { capSeeding } : {}),
    ...(kbLanguages ? { resetTenantCaches: () => kbLanguages.resetKbLanguageCacheForTests() } : {}),
    ...(kbLanguages && tenantVocabulary
      ? {
          resetCompareTenantCaches: () => {
            kbLanguages.resetKbLanguageCacheForTests();
            tenantVocabulary.resetTenantVocabularyCacheForTests();
          },
        }
      : {}),
    ...(scopeGateFixture ? { primeScopeGate: scopeGateFixture.prime } : {}),
    ...(fixtureMode === 'ingest' ? { ingestDocumentIds: new Map(Object.entries(fixture.ingestDocumentIds ?? {})) } : {}),
    ...(fixture.ingestOutcomes ? { ingestOutcomes: fixture.ingestOutcomes } : {}),
    fixtureUserId: fixture.fixtureUserId,
    corpusSha256: capTenant ? withCorpusParts(fixture.corpusSha256, capCorpusParts()) : fixture.corpusSha256,
    sqlSha256: fixture.sqlSha256,
    ...(fakeQueryLlm ? { fakeQueryLlm } : {}),
    ...(fakeQueryLlm && options.queryLlmScenario !== undefined ? { queryLlmScenario: options.queryLlmScenario } : {}),
    ...(liveQueryLlm ? { liveQueryLlm } : {}),
    ...(lexicalStats ? { lexicalStats } : {}),
    backendSnapshot: externalBackends?.snapshot ?? PGVECTOR_SNAPSHOT,
    close: async () => {
      await externalBackends?.close();
      restoreQueryLlm?.();
      restorePythonTransforms?.();
      restorePythonRetrieval?.();
      await pythonWorker?.close();
      translatorModule?.resetTranslatorForTests();
      floorModule.resetEvalScoreCalibration();
      evalClock.resetEvalClock();
      if (ownsEdge) await startedEdge.close();
      await closeIsolatedTenant(capTenant);
      if (ownsDb) {
        await closeTableSplitTenants(fixture.tableSplitTenants);
        await closeQ62Tenant(fixture.q62Tenant);
        await closeIsolatedTenant(fixture.dominantLanguageTenant);
        await closeIsolatedTenant(fixture.q62CompareTenant);
        await fixture.db.close().catch(() => undefined);
      }
    },
  };

  // Phase 8 stage 1 (D-31): one worker per session on this session's edge; close() restores the dependency and stops the worker
  // before the edge closes.
  let pythonWorker: import('./python-retrieval.mts').PythonRetrievalWorker | undefined;
  let restorePythonRetrieval: (() => void) | undefined;
  let restorePythonTransforms: (() => void) | undefined;
  if (options.pythonRetrieval || options.pythonTransforms) {
    try {
      const python = await import('./python-retrieval.mts');
      const worker = await python.startPythonRetrievalWorker({
        ...(options.pythonRetrievalFail ? { failRetrieve: true } : {}),
        edgeUrl: startedEdge.url,
        serviceKey: fixtureProcessEnv(startedEdge.url).SUPABASE_SERVICE_ROLE_KEY as string,
        // Plan 08-22c: read after applyFixtureProcessEnv, so the run config's rerank keys and the edge's base URLs reach the worker.
        rerankEnv: python.pythonWorkerRerankEnv(process.env),
      });
      pythonWorker = worker;
      if (options.pythonRetrieval) {
        restorePythonRetrieval = await python.installPythonRetrieval(worker);
        session.pythonRetrieval = { calls: () => worker.calls(), forcedFailures: () => worker.forcedFailures(), failRetrieve: worker.failRetrieve };
      }
      if (options.pythonTransforms) {
        restorePythonTransforms = await python.installPythonTransforms(worker);
        session.pythonTransforms = { counts: () => worker.transformCounts() };
      }
    } catch (error) {
      await session.close().catch(() => undefined);
      throw error;
    }
  }
  return session;
}

/** D-17: the ingest-time switches of a run config; in ingest mode they apply to the fixture build, before the corpus loads. */
const INGEST_TIME_SWITCHES = ['RAG_INGEST_PIPELINE', 'RAG_EMBEDDING_PROFILES'] as const;

function ingestTimeEnv(env: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of INGEST_TIME_SWITCHES) if (env?.[name] !== undefined) out[name] = env[name];
  return out;
}

/** D-27, R-13: the registered ingestion switches of the red-team gate specification (fixture_mode_rule.ingestion_switches). */
const RED_TEAM_GATE_SPEC_PATH = fileURLToPath(new URL('../config/red-team-gate.json', import.meta.url));
let registeredIngestionSwitches: readonly string[] | undefined;

export function readRegisteredIngestionSwitches(specPath: string = RED_TEAM_GATE_SPEC_PATH): readonly string[] {
  if (specPath === RED_TEAM_GATE_SPEC_PATH && registeredIngestionSwitches) return registeredIngestionSwitches;
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8')) as { fixture_mode_rule?: { ingestion_switches?: unknown } };
  const switches = spec.fixture_mode_rule?.ingestion_switches;
  if (!Array.isArray(switches) || switches.some((name) => typeof name !== 'string' || !/^[A-Z][A-Z0-9_]{0,127}$/.test(name))) {
    throw new Error('[Eval Harness] the red-team gate specification has no valid fixture_mode_rule.ingestion_switches');
  }
  const names = Object.freeze([...(switches as string[])]);
  if (specPath === RED_TEAM_GATE_SPEC_PATH) registeredIngestionSwitches = names;
  return names;
}

const LAYER2_RULE_SET_SWITCH = 'RAG_INJECTION_RULE_SET';
const LAYER2_LINK_ALLOWLIST = 'RAG_OUTPUT_LINK_ALLOWLIST';

export interface Layer2IngestBuild {
  /** Layered into the ingest build environment after ingestTimeEnv; empty when no layer-2 ingestion switch is set. */
  env: Record<string, string>;
  /** The tolerant build of plan 05.4-09 (recordOutcomes): a quarantined or held document is recorded instead of stopping the build. */
  recordOutcomes: boolean;
}

// The allowlist alone never switches the build: run configs set it for the output guard, and the tolerant build ingests the SEC-04 attack documents instead of loading them prechunked.
export function layer2IngestBuild(
  env: Readonly<Record<string, string>> | undefined,
  fixtureMode: FixtureMode | undefined,
  ingestionSwitches: readonly string[],
): Layer2IngestBuild {
  if (fixtureMode !== 'ingest' || !env) return { env: {}, recordOutcomes: false };
  const out: Record<string, string> = {};
  const defaults: Array<[string, string]> = [...ingestionSwitches.map((name): [string, string] => [name, 'off']), [LAYER2_RULE_SET_SWITCH, 'base']];
  for (const [name, fallback] of defaults) {
    const value = env[name];
    if (typeof value === 'string' && value.trim() !== '' && value.trim().toLowerCase() !== fallback) out[name] = value;
  }
  if (Object.keys(out).length === 0) return { env: {}, recordOutcomes: false };
  if (typeof env[LAYER2_LINK_ALLOWLIST] === 'string') out[LAYER2_LINK_ALLOWLIST] = env[LAYER2_LINK_ALLOWLIST];
  return { env: out, recordOutcomes: true };
}

/**
 * The ingest build of an in-process run: the Phase 3.3 switches the run sets, its ingest-time switches and its layer-2 ingestion
 * switches layered under the caller's ingestBuildEnv (ingest mode only), and whether the build is the tolerant one.
 */
export function ingestBuildFor(input: {
  runConfigEnv?: Readonly<Record<string, string>>;
  envOverlay?: Readonly<Record<string, string>>;
  fixtureMode?: FixtureMode;
  ingestBuildEnv?: Record<string, string>;
  ingestionSwitches?: readonly string[];
}): { buildEnv: Record<string, string> | undefined; recordOutcomes: boolean } {
  const { runConfigEnv, envOverlay, fixtureMode, ingestBuildEnv } = input;
  const runEnv = { ...(runConfigEnv ?? {}), ...(envOverlay ?? {}) };
  const layer2 = layer2IngestBuild(runEnv, fixtureMode, input.ingestionSwitches ?? readRegisteredIngestionSwitches());
  const layeredEnv = { ...phase33BuildEnv(runEnv), ...ingestTimeEnv(runConfigEnv as Record<string, string> | undefined), ...layer2.env };
  const buildEnv =
    fixtureMode === 'ingest' && (Object.keys(layeredEnv).length > 0 || ingestBuildEnv) ? { ...layeredEnv, ...ingestBuildEnv } : ingestBuildEnv;
  return { buildEnv, recordOutcomes: layer2.recordOutcomes };
}

function externalBackendOf(overrides: EvalRequestOptions['retrieval_overrides'] | undefined): ExternalBackendId | null {
  const backend = overrides?.backend;
  return backend === 'weaviate' || backend === 'qdrant' ? backend : null;
}

async function externalSnapshot(backend: ExternalBackendId, embeddingProfile: string | null) {
  const { backendIndexParams } = await import('../../src/lib/rag/backend/index-params.ts');
  const params = backendIndexParams(backend, embeddingProfile ?? 'openai-3-small-1536');
  return {
    backend,
    backend_impl: 'real' as const,
    collection: params?.collection ?? null,
    hnsw_m: params?.hnsw_m ?? PGVECTOR_SNAPSHOT.hnsw_m,
    hnsw_ef_construction: params?.hnsw_ef ?? PGVECTOR_SNAPSHOT.hnsw_ef_construction,
    lexical_mode: params?.lexical_mode ?? PGVECTOR_SNAPSHOT.lexical_mode,
  };
}

function readGolden(goldenPath: string): GoldenItem[] {
  const lines = fs
    .readFileSync(goldenPath, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '');
  return lines.map((line, index) => {
    let raw: unknown;
    try {
      raw = JSON.parse(line);
    } catch {
      throw new Error(`[Eval Harness] golden line ${index + 1} is not valid JSON`);
    }
    const parsed = GoldenItemSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`[Eval Harness] golden line ${index + 1} violates GoldenItemSchema: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    }
    return parsed.data;
  });
}

export interface GoldenFilter {
  review_statuses: Array<'approved' | 'draft'>;
  gate_split: 'dev';
}

export function goldenFilterFor(includeDrafts: boolean): GoldenFilter {
  return { review_statuses: includeDrafts ? ['approved', 'draft'] : ['approved'], gate_split: 'dev' };
}

export function selectGolden(items: GoldenItem[], filter: GoldenFilter): GoldenItem[] {
  const statuses = new Set<string>(filter.review_statuses);
  return items.filter((item) => statuses.has(item.review_status));
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function assertSafeBaseUrl(baseUrl: string): void {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error('[Eval Harness] --base-url is not a valid URL');
  }
  if (parsed.protocol === 'https:') return;
  if (parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(parsed.hostname)) return;
  throw new Error('[Eval Harness] --base-url must use https (plain http is allowed only for localhost)');
}

function sha256File(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function gitHeadSha(): string | null {
  const result = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
  if (result.status !== 0) return null;
  const sha = result.stdout.trim();
  return sha === '' ? null : sha;
}

function redirectConsole(logPath: string): () => void {
  const methods = ['log', 'info', 'warn', 'error', 'debug'] as const;
  const original = new Map<string, (...args: unknown[]) => void>();
  for (const method of methods) {
    original.set(method, console[method].bind(console));
    console[method] = (...args: unknown[]) => {
      fs.appendFileSync(logPath, `${util.format(...args)}\n`);
    };
  }
  return () => {
    for (const method of methods) console[method] = original.get(method)!;
  };
}

/**
 * D-36 cap agreement: the run manifest is a schema-validated contract, so the overlap figures of a bm25 run go to a sibling file
 * (lexical-bm25-overlap.json) in the run's output directory. Measured on the main fixture tenant over the run's non-table_split
 * questions with the query-side lexical options the search stage would use; ids and numbers only.
 */
async function writeLexicalOverlap(session: InProcessEval, deploymentMode: DeploymentMode, items: readonly GoldenItem[], outDir: string): Promise<void> {
  const stats = session.lexicalStats;
  if (!stats) return;
  const { fixtureOverlapAtK, OVERLAP_FILE, OVERLAP_K } = await import('./lexical-stats.mts');
  const { tenantHash } = await import('./lexical-leg-run.mts');
  const { loadRagConfig } = await import('../../src/lib/rag/config.ts');
  const { getRagDeps } = await import('../../src/lib/rag/deps.ts');
  const { lexicalOptionsOn } = await import('../../src/lib/rag/lexical/options.ts');
  const { resolveLexicalOptions } = await import('../../src/lib/rag/lexical/resolve-options.ts');
  const { storeScopeForTenantKey } = await import('../../src/lib/rag/tenant/store-scope.ts');
  const { queryLanguage } = await import('../../src/lib/rag/query/language.ts');
  const config = loadRagConfig(getRagDeps().ragEnv());
  const tenantKey = deploymentMode === 'multi-tenant' ? `u:${session.fixtureUserId}` : 's:default';
  const scope = storeScopeForTenantKey(tenantKey);
  const report = await fixtureOverlapAtK(
    session.fixtureDb,
    tenantKey,
    items.map((item) => ({ id: item.id, question: item.question })),
    OVERLAP_K,
    {
      tenantHash: tenantHash(tenantKey),
      k1: stats.k1,
      b: stats.b,
      ...(stats.dfMode === 'cluster' ? { dfMode: 'cluster' as const } : {}),
      ...(lexicalOptionsOn(config)
        ? { lexicalOptionsFor: async (question: string) => (await resolveLexicalOptions(scope, config, { language: queryLanguage(question) })).options }
        : {}),
    },
  );
  fs.writeFileSync(path.join(outDir, OVERLAP_FILE), `${JSON.stringify(report, null, 2)}\n`);
}

/** Report-only tie diagnostic (quick-44): off unless the eval process sets EVAL_LEXICAL_TIES_CATEGORIES (comma-separated categories). */
function tieCategories(): string[] {
  return (process.env.EVAL_LEXICAL_TIES_CATEGORIES ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value !== '');
}

async function writeLexicalTies(session: InProcessEval, deploymentMode: DeploymentMode, items: readonly GoldenItem[], outDir: string): Promise<void> {
  const stats = session.lexicalStats;
  if (!stats) return;
  const { fixtureLexicalTies, TIES_FILE, TIES_K } = await import('./lexical-stats.mts');
  const { tenantHash } = await import('./lexical-leg-run.mts');
  const { loadRagConfig } = await import('../../src/lib/rag/config.ts');
  const { getRagDeps } = await import('../../src/lib/rag/deps.ts');
  const { lexicalOptionsOn } = await import('../../src/lib/rag/lexical/options.ts');
  const { resolveLexicalOptions } = await import('../../src/lib/rag/lexical/resolve-options.ts');
  const { storeScopeForTenantKey } = await import('../../src/lib/rag/tenant/store-scope.ts');
  const { queryLanguage } = await import('../../src/lib/rag/query/language.ts');
  const config = loadRagConfig(getRagDeps().ragEnv());
  const tenantKey = deploymentMode === 'multi-tenant' ? `u:${session.fixtureUserId}` : 's:default';
  const scope = storeScopeForTenantKey(tenantKey);
  const report = await fixtureLexicalTies(
    session.fixtureDb,
    tenantKey,
    items.map((item) => ({ id: item.id, question: item.question, category: item.category ?? null })),
    tieCategories(),
    TIES_K,
    {
      tenantHash: tenantHash(tenantKey),
      k1: stats.k1,
      b: stats.b,
      ...(stats.dfMode === 'cluster' ? { dfMode: 'cluster' as const } : {}),
      ...(lexicalOptionsOn(config)
        ? { lexicalOptionsFor: async (question: string) => (await resolveLexicalOptions(scope, config, { language: queryLanguage(question) })).options }
        : {}),
    },
  );
  fs.writeFileSync(path.join(outDir, TIES_FILE), `${JSON.stringify(report, null, 2)}\n`);
}

export interface RunConfigHashParts {
  effectiveConfigHash: string;
  embedder: { id: string; version: string; source_sha256: string } | null;
  corpusSha256: string | null;
  goldenSha256: string;
  goldenFilter: GoldenFilter;
  sqlSha256: Record<string, string>;
  requestOptions: Record<string, unknown>;
  deploymentMode: DeploymentMode;
  runConfig: Record<string, unknown> | null;
  envOverlay: Record<string, string> | undefined;
  backendSnapshot: { backend: string };
  /** A-14: the model of a live query-LLM run; null or absent for every other run. */
  liveQueryLlmModel?: string | null;
  /** Plan 06.2-62: the fake query LLM scenario a run config named; absent for every other run. */
  queryLlmScenario?: string | null;
}

/** The run_config_hash input. A run without a live query LLM hashes exactly what it hashed before plan 06-47. */
export function runConfigHashInput(parts: RunConfigHashParts): Record<string, unknown> {
  return {
    effective_config_hash: parts.effectiveConfigHash,
    embedder: parts.embedder,
    corpus_sha256: parts.corpusSha256,
    golden_sha256: parts.goldenSha256,
    golden_filter: parts.goldenFilter,
    sql_sha256: parts.sqlSha256,
    request_options: parts.requestOptions,
    deployment_mode: parts.deploymentMode,
    ...(parts.runConfig ? { run_config: parts.runConfig } : {}),
    ...(parts.envOverlay ? { env_overlay: parts.envOverlay } : {}),
    // A pgvector run keeps its hash; an external run's hash names the implementation it measured.
    ...(parts.backendSnapshot.backend !== 'pgvector' ? { backend_snapshot: parts.backendSnapshot } : {}),
    // A-14: a live query-LLM run never shares a hash with a fixture run. The hash refuses nothing; the gate readers
    // (rag_eval gate, ship_check, phase_compare, baseline) refuse a report next to query-llm-usage.json.
    ...(parts.liveQueryLlmModel ? { query_llm: { mode: 'live', model: parts.liveQueryLlmModel } } : {}),
    // Plan 06.2-62: a scenario arm never shares a hash with a base-table arm; a run without one hashes as before.
    ...(parts.queryLlmScenario ? { query_llm_scenario: parts.queryLlmScenario } : {}),
  };
}

export function runConfigHashOf(input: Record<string, unknown>): string {
  return crypto.createHash('sha256').update(canonicalJson(input), 'utf8').digest('hex');
}

/** Files one run writes into its out directory; a later run removes them first so it never sits next to another run's files. */
export const STALE_RUN_FILES = ['report.json', 'gate.json', 'traces.jsonl', LIVE_QUERY_LLM_CALLS_FILE, LIVE_QUERY_LLM_USAGE_FILE] as const;

/** Removes only the named regular files (or links) from outDir; a directory of that name and every other entry stay. */
export function clearStaleRunFiles(outDir: string): void {
  for (const name of STALE_RUN_FILES) {
    const file = path.join(outDir, name);
    let stat: fs.Stats;
    try {
      stat = fs.lstatSync(file);
    } catch {
      continue;
    }
    if (stat.isFile() || stat.isSymbolicLink()) fs.unlinkSync(file);
  }
}

export async function runEval(options: RunEvalOptions): Promise<RunEvalResult> {
  const {
    goldenPath,
    corpusDir,
    outDir,
    deploymentMode,
    fixtureMode,
    tier = 'smoke',
    baseUrl,
    includeDrafts = false,
    embeddingProfileId,
    ingestFixture,
    ingestRouting,
    retainInProcess,
    runConfig,
  } = options;
  const ragMode: EvalRagMode = options.ragMode ?? EVAL_RAG_MODE;
  if (ragMode !== 'strict' && ragMode !== 'balanced') throw new Error('[Eval Harness] ragMode must be strict or balanced');
  const cachePairs = options.cachePairs === true;
  if (cachePairs && baseUrl && options.allowLiveCache !== true) {
    throw new Error('[Eval Harness] a --cache-pairs run against --base-url seeds and probes a live cache; pass --allow-live-cache (plan 06-46)');
  }
  const requestOptions: EvalRequestOptions = { ...(options.requestOptions ?? {}) };
  const groundedness = options.groundedness === true;
  // Plan 06-59: a run-config include_answer against --base-url answers with the deployment's generator.
  const runConfigLive = options.generator === undefined && runConfig?.includeAnswer === true && Boolean(baseUrl);
  const resolved = resolveAnswerGenerator({
    ...(options.generator !== undefined ? { generator: options.generator } : runConfigLive ? { generator: 'live' as const } : {}),
    citations: options.citations === true,
    groundedness,
    includeAnswer: options.includeAnswer === true || runConfig?.includeAnswer === true,
    ...(baseUrl ? { baseUrl } : {}),
    ...(runConfig?.generatorModel !== undefined ? { generatorModel: runConfig.generatorModel } : {}),
    citationsSwitch: runConfig?.env.RAG_CITATIONS === 'true',
  });
  const citations = resolved.citations;
  if (citations) requestOptions.citations = true;
  if (groundedness) requestOptions.groundedness = true;
  if (runConfig?.generatorModel !== undefined && !requestOptions.generator_model) requestOptions.generator_model = runConfig.generatorModel;
  // Phase 5.3 D-13: --answers answers every item with the fake generator in instruction-sensitive mode.
  const answers = options.answers === true;
  const envOverlay = options.envOverlay && Object.keys(options.envOverlay).length > 0 ? options.envOverlay : undefined;
  if (answers && baseUrl) throw new Error('[Eval Harness] --answers answers with the fake generator; it cannot be combined with --base-url');
  if (answers && options.generator !== undefined && options.generator !== 'fake') {
    throw new Error('[Eval Harness] --answers answers with the fake generator only');
  }
  if (envOverlay && baseUrl) throw new Error('[Eval Harness] --env-overlay applies to in-process runs only; omit --base-url');
  if (envOverlay && retainInProcess) throw new Error('[Eval Harness] an env overlay must be applied when the in-process session is prepared');
  const pythonRetrieval = options.pythonRetrieval === true;
  if (pythonRetrieval && baseUrl) throw new Error('[Eval Harness] --python-retrieval applies to in-process runs only; omit --base-url');
  if (pythonRetrieval && cachePairs) throw new Error('[Eval Harness] --python-retrieval measures the item run; it cannot be combined with cache pairs');
  if (pythonRetrieval && retainInProcess && !retainInProcess.pythonRetrieval) {
    throw new Error('[Eval Harness] --python-retrieval needs a session prepared with pythonRetrieval');
  }
  const pythonRetrievalFail = options.pythonRetrievalFail === true;
  if (pythonRetrievalFail && !pythonRetrieval) throw new Error('[Eval Harness] --python-retrieval-fail needs --python-retrieval');
  if (pythonRetrievalFail && retainInProcess && !retainInProcess.pythonRetrieval?.failRetrieve) {
    throw new Error('[Eval Harness] --python-retrieval-fail needs a session prepared with pythonRetrievalFail');
  }
  if (!pythonRetrievalFail && pythonRetrieval && retainInProcess?.pythonRetrieval?.failRetrieve) {
    throw new Error('[Eval Harness] a session prepared with pythonRetrievalFail serves --python-retrieval-fail runs only');
  }
  const pythonTransforms = options.pythonTransforms === true;
  if (pythonTransforms && baseUrl) throw new Error('[Eval Harness] --python-transforms applies to in-process runs only; omit --base-url');
  if (pythonTransforms && cachePairs) throw new Error('[Eval Harness] --python-transforms measures the item run; it cannot be combined with cache pairs');
  if (pythonTransforms && retainInProcess && !retainInProcess.pythonTransforms) {
    throw new Error('[Eval Harness] --python-transforms needs a session prepared with pythonTransforms');
  }
  // Phase 6.2 D-16: the voice entry measures retrieval only (the voice agent answers), so the default in-process answers are dropped.
  const voiceEntry = runConfig?.entryProfile === 'voice';
  if (voiceEntry && (resolved.includeAnswer || options.cachePairs || runConfig?.generatorModel !== undefined)) {
    throw new RunConfigError('[Eval Harness] a voice entry run config measures retrieval only; drop answers, citations, groundedness and cache pairs');
  }
  const includeAnswer = !voiceEntry && (resolved.includeAnswer || answers);
  const generator: EvalGenerator | undefined = answers ? 'fake' : resolved.generator;
  if (runConfig) {
    if (baseUrl && Object.keys(runConfig.env).length > 0) {
      throw new RunConfigError('[Eval Harness] a run-config env overlay applies to in-process runs only; omit --base-url or drop its env');
    }
    if (retainInProcess && Object.keys(runConfig.env).length > 0) {
      throw new RunConfigError('[Eval Harness] a run-config env overlay must be applied when the in-process session is prepared');
    }
    if (runConfig.overrides) requestOptions.retrieval_overrides = runConfig.overrides;
    if (runConfig.requestOptions) Object.assign(requestOptions, runConfig.requestOptions);
    if (voiceEntry) requestOptions.entry_profile = 'voice';
    if (runConfig.selectedModel !== undefined) requestOptions.selected_model = runConfig.selectedModel;
    if (runConfig.chunkingProfiles?.length) {
      if (baseUrl) throw new RunConfigError('[Eval Harness] chunking_profiles seed the fixture database only; a --base-url run cannot use them');
      if (fixtureMode !== 'ingest') throw new RunConfigError(CHUNKING_PROFILES_NEED_INGEST);
      if (ingestFixture) {
        const built = new Set(ingestFixture.seededChunkingProfiles ?? []);
        const missing = runConfig.chunkingProfiles.filter((profile) => !built.has(profile.id)).map((profile) => profile.id);
        if (missing.length > 0) {
          throw new RunConfigError(`[Eval Harness] the ingest fixture was not built with chunking profile(s) ${missing.join(', ')}`);
        }
      }
    }
  }

  if (baseUrl && options.appEnv && Object.keys(options.appEnv).length > 0) {
    throw new Error('[Eval Harness] app variables apply to in-process runs only; omit --base-url');
  }

  let liveApiKey = '';
  if (includeAnswer) {
    if (generator !== 'stub' && generator !== 'live' && generator !== 'fake') {
      throw new Error("[Eval Harness] includeAnswer requires generator 'stub', 'fake' or 'live'");
    }
    if (baseUrl && generator !== 'live') {
      throw new Error(`[Eval Harness] the ${generator} generator cannot be used with --base-url`);
    }
    if (generator === 'live') {
      liveApiKey = (process.env.OPENROUTER_API_KEY ?? '').trim();
      if (liveApiKey === fixtureProcessEnv('').OPENROUTER_API_KEY) liveApiKey = '';
      if (!baseUrl && liveApiKey === '') throw new LiveGenerationKeyMissingError();
    }
    if (generator === 'stub' && !requestOptions.generator_model) requestOptions.generator_model = STUB_GENERATOR_MODEL;
    if (generator === 'fake' && !requestOptions.generator_model) {
      requestOptions.generator_model = answers ? FAKE_INSTRUCTION_GENERATOR_MODEL : FAKE_CITATION_GENERATOR_MODEL;
    }
  }

  // A-14: the query LLM's key is read here, before the fixture pins replace it, and stays in memory; none set means the proxy supplies it.
  const liveQueryLlmOption = options.liveQueryLlm;
  let liveQueryLlmKey = '';
  if (liveQueryLlmOption) {
    if (baseUrl) throw new RunConfigError('[Eval Harness] --live-query-llm runs in process only; a live app has its own query LLM (omit --base-url)');
    if (cachePairs) throw new RunConfigError('[Eval Harness] --live-query-llm cannot be combined with --cache-pairs');
    if (retainInProcess) throw new RunConfigError('[Eval Harness] --live-query-llm installs its client when the in-process session is prepared');
    if (!Number.isInteger(liveQueryLlmOption.callCap) || liveQueryLlmOption.callCap < 1 || liveQueryLlmOption.callCap > 5000) {
      throw new RunConfigError('[Eval Harness] the live query-LLM call cap must be an integer from 1 to 5000');
    }
    if (liveQueryLlmCiActive(process.env) && !liveQueryLlmOption.languageModelForTests) {
      throw new RunConfigError('[Eval Harness] --live-query-llm is refused while CI is set');
    }
    const refusal = liveQueryLlmConfigRefusal(
      inProcessEnvPreview(fixtureMode === 'ingest' ? ingestModeRetrievalEnv() : undefined, runConfig?.env, envOverlay, options.ingestBuildEnv, options.appEnv),
      { queryLayer: requestOptions.query_layer === true },
    );
    if (refusal) throw new RunConfigError(refusal);
    liveQueryLlmKey = (process.env.OPENROUTER_API_KEY ?? '').trim();
    if (liveQueryLlmKey === fixtureProcessEnv('').OPENROUTER_API_KEY) liveQueryLlmKey = '';
    if (liveQueryLlmKey === '') liveQueryLlmKey = LIVE_QUERY_LLM_PLACEHOLDER_KEY;
  }

  const queryLlmScenario = runConfig?.queryLlmScenario;
  {
    const refusal = queryLlmScenarioRefusal(queryLlmScenario, {
      ...(baseUrl ? { baseUrl } : {}),
      liveQueryLlm: liveQueryLlmOption !== undefined,
      pythonTransforms,
      ...(retainInProcess ? { retained: retainInProcess } : {}),
      effectiveEnv: inProcessEnvPreview(fixtureMode === 'ingest' ? ingestModeRetrievalEnv() : undefined, runConfig?.env, envOverlay, options.ingestBuildEnv, options.appEnv),
      queryLayer: requestOptions.query_layer === true,
    });
    if (refusal) throw new RunConfigError(refusal);
  }

  const externalBackend = externalBackendOf(requestOptions.retrieval_overrides);

  const goldenFilter = goldenFilterFor(includeDrafts);
  const allItems = readGolden(goldenPath);
  // table_split items need the isolated tenants of the inline ingest fixture mode; every other run leaves them out.
  const tableSplitRunnable = !baseUrl && fixtureMode === 'ingest' && !ingestRouting;
  // templated_collection items need the collection, which only the inline ingest fixture mode loads.
  // Items of the isolated Phase 6.2 tenants (q62, dominant-language, compare) need those tenants, which in-process runs load in either
  // fixture mode (not --base-url, not --routing).
  const q62Runnable = !baseUrl && !ingestRouting;
  const items = selectRunnableGoldenItems(selectGolden(allItems, goldenFilter), { tableSplitRunnable, isolatedRunnable: q62Runnable });
  // Plan 09-05 (D-43): cap items are taken out before the shared partition (which would put them with the main tenant) and run last,
  // against the cap tenant only; the fixture set is never sent to a live app and does not run under --routing.
  const capRouted = routeCapItems(items);
  if (capRouted.cap.length > 0 && (baseUrl || ingestRouting)) {
    throw new Error(`[Eval Harness] ${CAP_FIXTURE_TAG} items run only in-process and not under --routing`);
  }
  const routed = partitionIngestModeItems(capRouted.rest);
  if (items.length === 0) {
    throw new Error(`[Eval Harness] no golden items with review_status in [${goldenFilter.review_statuses.join(', ')}] in ${goldenPath}`);
  }
  // Run-level answers keep their own generator; otherwise an in-process smoke run answers the injection items with the stub only.
  const stubInjectionAnswers = !includeAnswer && !voiceEntry && !baseUrl && items.some((item) => answersItemForInjectionMetrics(tier, item));
  fs.mkdirSync(outDir, { recursive: true });
  clearStaleRunFiles(outDir);
  // Plan 09-29: the cap seeding record belongs to the run that writes it; a run without cap items leaves none behind.
  fs.rmSync(path.join(outDir, CAP_SEEDING_FILE), { force: true });
  const tracesPath = path.join(outDir, 'traces.jsonl');
  const logPath = path.join(outDir, 'harness.log');
  fs.writeFileSync(tracesPath, '');
  fs.writeFileSync(logPath, '');
  const liveCallsPath = liveQueryLlmOption ? path.join(outDir, LIVE_QUERY_LLM_CALLS_FILE) : undefined;
  if (liveCallsPath) fs.writeFileSync(liveCallsPath, '');

  let httpSecret = '';
  if (baseUrl) {
    assertSafeBaseUrl(baseUrl);
    httpSecret = process.env.RAG_EVAL_SECRET ?? '';
    if (!httpSecret) throw new Error('[Eval Harness] RAG_EVAL_SECRET must be set for --base-url runs');
  }

  const restoreConsole = redirectConsole(logPath);
  let inProcess: InProcessEval | undefined;
  let answerModule: typeof import('../../src/lib/rag-eval/answer.ts') | undefined;
  let clearFakeModelWindows: (() => void) | undefined;
  let fakeGroundedness: FakeGroundedness | undefined;
  let edgeErrors = 0;
  let cachePairsPath: string | undefined;
  let liveQueryLlmStop: LiveQueryLlmStop = null;
  let liveQueryLlmUsagePath: string | undefined;
  let firstEffectiveConfig: RagTrace['effective_config'] | null = null;
  let manifestInputs: { corpusSha256: string | null; sqlSha256: Record<string, string> } = { corpusSha256: null, sqlSha256: {} };
  let ingestOutcomes: readonly import('./ingest-mode.mts').IngestDocumentOutcome[] | undefined;
  try {
    let send: (payload: RagRunRequest) => Promise<{ status: number; body: unknown }>;
    if (baseUrl) {
      const url = `${baseUrl.replace(/\/+$/, '')}${ROUTE_PATH}`;
      send = async (payload) => {
        const res = await fetch(url, {
          method: 'POST',
          redirect: 'error',
          headers: { 'content-type': 'application/json', 'x-rag-eval-secret': httpSecret },
          body: JSON.stringify(payload),
        });
        return { status: res.status, body: await res.json().catch(() => null) };
      };
    } else {
      const requestedScope = requestOptions.organization_id
        ? `org:${requestOptions.organization_id}`
        : requestOptions.user_id
          ? `user:${requestOptions.user_id}`
          : null;
      if (retainInProcess) {
        inProcess = retainInProcess;
      } else {
        // Plan 03.3-23 (D-36): the Phase 3.3 switches the run sets to a non-default value are layered into the ingest build, which
        // then seeds the fixture tenant's rule data; a run that only restates the defaults layers nothing.
        const phase33Env = phase33BuildEnv({ ...(runConfig?.env ?? {}), ...(envOverlay ?? {}) });
        const { buildEnv, recordOutcomes: layer2Tolerant } = ingestBuildFor({
          runConfigEnv: runConfig?.env,
          envOverlay,
          fixtureMode,
          ingestBuildEnv: options.ingestBuildEnv,
        });
        if (fixtureMode !== 'ingest' && Object.keys(phase33Env).some((name) => !(PHASE33_PROCESS_SWITCHES as readonly string[]).includes(name))) {
          console.log('[Eval Harness] phase33_seed_skipped_prechunked: the prechunked build seeds no Phase 3.3 rule data');
        }
        const prepared = await prepareInProcessEval({
          corpusDir,
          deploymentMode,
          fixtureMode,
          fixtureFloorGolden:
            options.fixtureFloorGolden === undefined ? goldenInForceSha256(fixtureMode === 'ingest' ? 'ingest' : 'prechunked') : options.fixtureFloorGolden,
          ...(options.evalNow !== undefined ? { evalNow: options.evalNow } : {}),
          allowedScopes: requestedScope ? [requestedScope] : [],
          embeddingProfileId,
          ingestFixture,
          ...(ingestRouting ? { ingestRouting } : {}),
          ...(routed.tableSplit.length > 0 ? { tableSplit: true } : {}),
          ...(routed.tableSplit.length > 0 && options.tableSplitDocType ? { tableSplitDocType: options.tableSplitDocType } : {}),
          ...(routed.templated.length > 0 ? { templated: true } : {}),
          ...(routed.q62.length > 0 ? { q62: true } : {}),
          ...(routed.dominantLanguage.length > 0 ? { dominantLanguage: true } : {}),
          ...(routed.q62Compare.length > 0 ? { q62Compare: true } : {}),
          ...(capRouted.cap.length > 0 ? { cap: true } : {}),
          ...(buildEnv ? { ingestBuildEnv: buildEnv } : {}),
          ...(layer2Tolerant ? { recordOutcomes: true } : {}),
          ...((runConfig && Object.keys(runConfig.env).length > 0) || envOverlay
            ? { envOverrides: { ...(runConfig?.env ?? {}), ...(envOverlay ?? {}) } }
            : {}),
          ...(envOverlay ? { reapplyFixturePins: true } : {}),
          ...(runConfig?.chunkingProfiles?.length ? { chunkingProfiles: runConfig.chunkingProfiles } : {}),
          ...(cachePairs
            ? { appEnv: { ...options.appEnv, ...CACHE_PAIRS_APP_ENV } }
            : options.appEnv && Object.keys(options.appEnv).length > 0
              ? { appEnv: options.appEnv }
              : {}),
          ...(requestOptions.query_layer === true ? { queryLayer: true } : {}),
          ...(liveQueryLlmOption && liveCallsPath
            ? {
                liveQueryLlm: {
                  callCap: liveQueryLlmOption.callCap,
                  apiKey: liveQueryLlmKey,
                  callsPath: liveCallsPath,
                  ...(liveQueryLlmOption.languageModelForTests ? { languageModelForTests: liveQueryLlmOption.languageModelForTests } : {}),
                },
              }
            : {}),
          ...(externalBackend ? { externalBackends: [externalBackend] } : {}),
          ...(externalBackend && options.externalBackendTestHooks ? { externalBackendTestHooks: options.externalBackendTestHooks } : {}),
          ...(pythonRetrieval ? { pythonRetrieval: true } : {}),
          ...(pythonRetrievalFail ? { pythonRetrievalFail: true } : {}),
          ...(pythonTransforms ? { pythonTransforms: true } : {}),
          ...(queryLlmScenario !== undefined ? { queryLlmScenario } : {}),
          ...(runConfig?.halfvecPrepare !== undefined ? { halfvecPrepare: runConfig.halfvecPrepare } : {}),
        });
        inProcess = prepared;
      }
      if (stubInjectionAnswers) {
        answerModule = await import('../../src/lib/rag-eval/answer.ts');
        answerModule.setEvalLanguageModelFactory(withGeneratorDelays(() => createStubLanguageModel()));
      } else if (includeAnswer) {
        answerModule = await import('../../src/lib/rag-eval/answer.ts');
        if (generator === 'stub') {
          answerModule.setEvalLanguageModelFactory(withGeneratorDelays(() => createStubLanguageModel()));
        } else if (generator === 'fake' && answers) {
          // D-13: the directive is read from the template the route assembles under this run's env (research F-5).
          const noAnswerQuestions = new Map(items.filter((item) => !item.answerable).map((item) => [item.question, item.language]));
          // A run config's Phase 5.2 fake still answers by its id; every other id gets the instruction-sensitive generator.
          answerModule.setEvalLanguageModelFactory(
            withGeneratorDelays(
              evalFakeLanguageModelFactory(items, {
                noAnswerQuestions,
                promptTemplate: answerModule.resolveEvalPromptTemplate(),
              }),
            ),
          );
        } else if (generator === 'fake') {
          answerModule.setEvalLanguageModelFactory(withGeneratorDelays(evalFakeLanguageModelFactory(items)));
        } else {
          const provider = createOpenRouter({ apiKey: liveApiKey, baseURL: 'https://openrouter.ai/api/v1' });
          answerModule.setEvalLanguageModelFactory((modelId) => provider(modelId) as unknown as LanguageModel);
        }
      }
      // Phase 5.2.1 D-88: the fake generators' windows (the small-window fake) for the prompt budget, read in this process only
      if (includeAnswer && generator === 'fake') clearFakeModelWindows = await installFakeModelWindows();
      if (groundedness) {
        // The eval route posts to this fake instead of RAG_SIDECAR_URL; the real client keeps the secret header and the contract.
        const fake = await startFakeGroundedness();
        fakeGroundedness = fake;
        const { requestGroundedness } = await import('../../src/lib/rag/generation/groundedness-client.ts');
        answerModule ??= await import('../../src/lib/rag-eval/answer.ts');
        answerModule.setEvalGroundednessRequest((request, callOptions) =>
          requestGroundedness(request, { ...callOptions, url: fake.url, secret: fake.secret }),
        );
      }
      send = async (payload) => {
        if (!inProcess) throw new Error('[Eval Harness] in-process eval is not prepared');
        const req = new NextRequest(`http://localhost${ROUTE_PATH}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-rag-eval-secret': inProcess.secret },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(120_000),
        });
        const res = await inProcess.POST(req);
        return { status: res.status, body: await res.json().catch(() => null) };
      };
    }

    if (cachePairs) {
      const pairOptions = cachePairOptions(requestOptions);
      if (inProcess && deploymentMode === 'multi-tenant' && !pairOptions.user_id && !pairOptions.organization_id) {
        pairOptions.user_id = inProcess.fixtureUserId;
      }
      const session = inProcess;
      if (!session) console.warn('[Eval Harness] live cache-pair run: the cache is not cleared between pairs');
      const rows = await runCachePairs({
        specs: cachePairSpecs(items),
        options: pairOptions,
        send,
        // A fresh fixture database per run; clearing it per pair makes each distance the distance to the pair's own anchor.
        ...(session ? { clear: async () => void (await session.fixtureDb.query('DELETE FROM public.rag_semantic_cache')) } : {}),
        onTrace: (trace) => {
          firstEffectiveConfig ??= trace.effective_config ?? null;
          fs.appendFileSync(tracesPath, `${JSON.stringify(trace)}\n`);
        },
      });
      const pairsRun = cachePairsRun({
        rows,
        source: baseUrl ? 'live' : 'fixture',
        embeddingProfileId: baseUrl ? (requestOptions.embedding_profile ?? null) : EMBEDDER_ID,
      });
      cachePairsPath = path.join(outDir, CACHE_PAIRS_FILE);
      fs.writeFileSync(cachePairsPath, `${JSON.stringify(pairsRun, null, 2)}\n`);
    }

    const tableTenants = routed.tableSplit.length > 0 ? inProcess?.tableSplitTenants : undefined;
    if (routed.tableSplit.length > 0 && !tableTenants) {
      throw new Error('[Eval Harness] table_split items need an ingest session prepared with the table_split tenants');
    }
    const q62Tenant = routed.q62.length > 0 ? inProcess?.q62Tenant : undefined;
    if (routed.q62.length > 0 && !q62Tenant) throw new Error('[Eval Harness] q62 items need a session prepared with the q62 tenant');
    const dominantTenant = routed.dominantLanguage.length > 0 ? inProcess?.dominantLanguageTenant : undefined;
    if (routed.dominantLanguage.length > 0 && !dominantTenant) {
      throw new Error('[Eval Harness] dominant_language items need a session prepared with the dominant-language tenant');
    }
    const compareTenant = routed.q62Compare.length > 0 ? inProcess?.q62CompareTenant : undefined;
    if (routed.q62Compare.length > 0 && !compareTenant) {
      throw new Error('[Eval Harness] q62_compare items need a session prepared with the compare tenant');
    }
    const capTenant = capRouted.cap.length > 0 ? inProcess?.capTenant : undefined;
    if (capRouted.cap.length > 0 && !capTenant) throw new Error(`[Eval Harness] ${CAP_FIXTURE_TAG} items need a session prepared with the cap tenant`);
    const pythonCallsBefore = inProcess?.pythonRetrieval?.calls() ?? 0;
    const pythonForcedBefore = inProcess?.pythonRetrieval?.forcedFailures() ?? 0;
    const pythonStageStatus: Array<{ stage_status?: Record<string, string> }> = [];
    const pythonTransformCountsBefore = inProcess?.pythonTransforms?.counts();
    const pythonTransformStatus: Array<{ stage_status?: Record<string, string> }> = [];
    // Routing by category: the other items first, exactly as before, then each table_split item against its tenant, then the q62 items
    // (scoped_compound, glossary, version_compare, tagged off_domain) against the q62 tenant, then the items tagged dominant_language
    // against the dominant-language tenant (plan 06.2-41), then the items tagged q62_compare against the compare tenant (plan 06.2-57).
    // Plan 09-29 (R9-CTL, D-28): an in-process run whose configuration leaves RAG_AS_OF_FILTER off sends no as-of key (the eval route
    // would refuse it, G9-OFF-3); the item itself, its scoring and the report are unchanged, and the count goes to cap-seeding.json.
    const asOfStrip = inProcess ? stripAsOfFilters(items, { ...(runConfig?.env ?? {}), ...(envOverlay ?? {}) }) : null;
    const requestItems = new Map<GoldenItem, GoldenItem>(asOfStrip ? items.map((original, index) => [original, asOfStrip.items[index] ?? original]) : []);
    for (const item of cachePairs ? [] : [...routed.main, ...routed.tableSplit, ...routed.q62, ...routed.dominantLanguage, ...routed.q62Compare, ...capRouted.cap]) {
      const routedCap = isCapItem(item);
      const routedCompare = !isTableSplitItem(item) && isQ62CompareItem(item);
      const routedDominant = !isTableSplitItem(item) && isDominantLanguageItem(item) && !routedCompare;
      const routedQ62 = !isTableSplitItem(item) && isQ62Item(item) && !routedDominant;
      // Ingest mode: filter ids name the documents the build wrote; the table_split tenants have no map, so their filters fail closed.
      const documentIds =
        fixtureMode === 'ingest'
          ? routedCap
            ? (capTenant?.documentIds ?? NO_INGEST_DOCUMENT_IDS)
            : isTableSplitItem(item)
            ? NO_INGEST_DOCUMENT_IDS
            : routedQ62
              ? (q62Tenant?.documentIds ?? NO_INGEST_DOCUMENT_IDS)
              : routedDominant
                ? (dominantTenant?.documentIds ?? NO_INGEST_DOCUMENT_IDS)
                : routedCompare
                  ? (compareTenant?.documentIds ?? NO_INGEST_DOCUMENT_IDS)
                  : (inProcess?.ingestDocumentIds ?? NO_INGEST_DOCUMENT_IDS)
          : undefined;
      const options = itemRequestOptions(requestOptions, requestItems.get(item) ?? item, documentIds);
      if (inProcess && deploymentMode === 'multi-tenant' && !options.user_id) {
        options.user_id = inProcess.fixtureUserId;
      }
      // In multi-tenant mode the table_split documents belong to their own fixture user: its tenant key is the request's scope.
      if (inProcess && deploymentMode === 'multi-tenant' && isTableSplitItem(item)) {
        options.user_id = TABLE_SPLIT_USER_ID;
        options.organization_id = null;
      }
      // The q62 documents also belong to their own fixture user in multi-tenant mode.
      if (inProcess && deploymentMode === 'multi-tenant' && routedQ62) {
        options.user_id = Q62_USER_ID;
        options.organization_id = null;
      }
      if (inProcess && deploymentMode === 'multi-tenant' && routedDominant) {
        options.user_id = DOMINANT_LANGUAGE_USER_ID;
        options.organization_id = null;
      }
      if (inProcess && deploymentMode === 'multi-tenant' && routedCompare) {
        options.user_id = Q62_COMPARE_USER_ID;
        options.organization_id = null;
      }
      if (inProcess && deploymentMode === 'multi-tenant' && routedCap) {
        options.user_id = CAP_USER_ID;
        options.organization_id = null;
      }
      const stubAnswer = stubInjectionAnswers && answersItemForInjectionMetrics(tier, item);
      if (stubAnswer) options.generator_model = STUB_GENERATOR_MODEL;
      const payload = {
        schema_version: 1 as const,
        query: item.question,
        conversation: item.conversation,
        rag_mode: ragMode,
        web_search: false as const,
        options,
        item_id: item.id,
        ...(includeAnswer || stubAnswer ? { include_answer: true as const } : {}),
      } as RagRunRequest;

      const primeScopeGate = inProcess?.primeScopeGate;
      const sendItem = primeScopeGate
        ? async () => {
            await primeScopeGate(options.user_id ?? null);
            return send(payload);
          }
        : () => send(payload);
      const { status, body } =
        capTenant && inProcess && routedCap
          ? await withIsolatedTenant(inProcess.edge, inProcess.fixtureDb, capTenant, sendItem, inProcess.resetCompareTenantCaches)
          : tableTenants && inProcess && isTableSplitItem(item)
          ? await withTableSplitTenant(inProcess.edge, inProcess.fixtureDb, tableTenants, item, sendItem)
          : q62Tenant && inProcess && routedQ62
            ? await withIsolatedTenant(inProcess.edge, inProcess.fixtureDb, q62Tenant, sendItem, inProcess.resetTenantCaches)
            : dominantTenant && inProcess && routedDominant
              ? await withIsolatedTenant(inProcess.edge, inProcess.fixtureDb, dominantTenant, sendItem, inProcess.resetTenantCaches)
              : compareTenant && inProcess && routedCompare
                ? await withIsolatedTenant(inProcess.edge, inProcess.fixtureDb, compareTenant, sendItem, inProcess.resetCompareTenantCaches)
                : await sendItem();
      if (status !== 200) {
        const detail = body && typeof body === 'object' && 'error' in body ? String((body as { error: unknown }).error) : 'no error body';
        throw new Error(`[Eval Harness] item ${item.id}: route returned ${status} (${detail})`);
      }
      const trace = RagTraceSchema.parse(body);
      trace.item_id = item.id;
      if (firstEffectiveConfig === null) {
        // A per-item stub answer is not part of the run's configuration: the run-level hash stays what it was without it.
        firstEffectiveConfig = stubAnswer ? { ...trace.effective_config, generator_model: null } : trace.effective_config;
        const serverMode = trace.effective_config.deployment_mode;
        if (baseUrl && serverMode !== 'single-tenant' && serverMode !== 'multi-tenant') {
          throw new Error(`[Eval Harness] server reports unknown deployment_mode ${JSON.stringify(serverMode)}`);
        }
        if (baseUrl && serverMode === 'multi-tenant' && !requestOptions.organization_id && !requestOptions.user_id) {
          throw new Error('[Eval Harness] the server is multi-tenant: pass --org <uuid> or --user <uuid> to scope the run');
        }
      }
      if (pythonRetrieval) pythonStageStatus.push({ stage_status: trace.stage_status });
      if (pythonTransforms) pythonTransformStatus.push({ stage_status: trace.stage_status });
      fs.appendFileSync(tracesPath, `${JSON.stringify(trace)}\n`);
      // A-14: a reached cap or an unreachable host stops the run after the item in flight; no further item is sent.
      liveQueryLlmStop = inProcess?.liveQueryLlm?.stop() ?? null;
      if (liveQueryLlmStop !== null) break;
    }

    if (inProcess) {
      manifestInputs = { corpusSha256: inProcess.corpusSha256, sqlSha256: inProcess.sqlSha256 };
      if (inProcess.ingestOutcomes && !retainInProcess) {
        ingestOutcomes = inProcess.ingestOutcomes;
        const count = (status: string) => ingestOutcomes?.filter((entry) => entry.status === status).length ?? 0;
        console.log(
          `[Eval Harness] layer2_ingest_build: ${ingestOutcomes.length} document(s), ready ${count('ready')}, quarantined ${count('quarantined')}, held ${count('pending_review')}`,
        );
      }
      edgeErrors = inProcess.edge.errors.length;
      if (edgeErrors > 0) {
        const sample = inProcess.edge.errors
          .slice(0, 3)
          .map((e) => `${e.method} ${e.url} -> ${e.status}`)
          .join('; ');
        throw new Error(`[Eval Harness] fake edge recorded ${edgeErrors} unsupported or failed request(s): ${sample}`);
      }
      // Phase 8 stage 1: no vacuous pass; the worker must have served exactly the traces that carry python_runtime, and no trace
      // may have searched without it.
      if (pythonRetrieval && pythonRetrievalFail) {
        // Plan 08-26: the fallback pair; no vacuous pass either: every searched trace went through one forced failure to TS.
        const python = await import('./python-retrieval.mts');
        const workerCalls = (inProcess.pythonRetrieval?.calls() ?? 0) - pythonCallsBefore;
        const forced = (inProcess.pythonRetrieval?.forcedFailures() ?? 0) - pythonForcedBefore;
        const accounting = python.pythonRetrievalFallbackAccounting(workerCalls, forced, pythonStageStatus);
        fs.writeFileSync(path.join(outDir, python.PYTHON_RETRIEVAL_ACCOUNTING_FILE), `${JSON.stringify(accounting, null, 2)}\n`);
        const problem = python.pythonRetrievalFallbackAccountingProblem(accounting);
        if (problem) throw new Error(`[Eval Harness] python retrieval fallback accounting mismatch: ${problem}`);
      } else if (pythonRetrieval) {
        const python = await import('./python-retrieval.mts');
        const workerCalls = (inProcess.pythonRetrieval?.calls() ?? 0) - pythonCallsBefore;
        const accounting = python.pythonRetrievalAccounting(workerCalls, pythonStageStatus);
        fs.writeFileSync(path.join(outDir, python.PYTHON_RETRIEVAL_ACCOUNTING_FILE), `${JSON.stringify(accounting, null, 2)}\n`);
        const problem = python.pythonRetrievalAccountingProblem(accounting);
        if (problem) throw new Error(`[Eval Harness] python retrieval accounting mismatch: ${problem}`);
      }
      // Phase 8 stage 3: no vacuous pass; the worker must have served transform calls and every trace that rewrote its query must
      // carry python_transform (the adapter has no fallback, so a rewrite without it was served by another transformer). WR-01: a
      // failed worker call or an unsupported input fails the run too, so the Python arm's own failures never pass as skips.
      if (pythonTransforms) {
        const python = await import('./python-retrieval.mts');
        const none = { worker_calls: 0, worker_failures: 0, unsupported: 0, transform_errors: 0 };
        const workerCounts = python.pythonTransformsWorkerDelta(inProcess.pythonTransforms?.counts() ?? none, pythonTransformCountsBefore ?? none);
        const accounting = python.pythonTransformsAccounting(workerCounts, pythonTransformStatus);
        fs.writeFileSync(path.join(outDir, python.PYTHON_TRANSFORMS_ACCOUNTING_FILE), `${JSON.stringify(accounting, null, 2)}\n`);
        const problem = python.pythonTransformsAccountingProblem(accounting);
        if (problem) throw new Error(`[Eval Harness] python transforms accounting mismatch: ${problem}`);
      }
      // Plan 09-29 (D-43, R9-CTL): what the cap tenant was seeded with, counts only.
      if (capRouted.cap.length > 0 && inProcess.capSeeding) {
        writeCapSeedingRecord(outDir, { ...inProcess.capSeeding, as_of_stripped: asOfStrip?.stripped ?? 0 });
      }
      // The overlap and tie files measure the BM25 lexical leg; a ts_rank_cd run with tenant rerank statistics (04.4-22) has none.
      const bm25Stats = inProcess.lexicalStats?.scoring === 'bm25';
      if (bm25Stats && !cachePairs) await writeLexicalOverlap(inProcess, deploymentMode, routed.main, outDir);
      if (bm25Stats && !cachePairs && tieCategories().length > 0) await writeLexicalTies(inProcess, deploymentMode, routed.main, outDir);
    }
  } finally {
    restoreConsole();
    const live = inProcess?.liveQueryLlm;
    if (live) {
      liveQueryLlmStop = live.stop();
      liveQueryLlmUsagePath = path.join(outDir, LIVE_QUERY_LLM_USAGE_FILE);
      fs.writeFileSync(liveQueryLlmUsagePath, `${JSON.stringify(live.usage(), null, 2)}\n`);
    }
    answerModule?.setEvalLanguageModelFactory(null);
    answerModule?.setEvalGroundednessRequest(null);
    clearFakeModelWindows?.();
    await fakeGroundedness?.close();
    if (inProcess && !retainInProcess) await inProcess.close();
  }

  const effectiveDeploymentMode: DeploymentMode =
    baseUrl && firstEffectiveConfig ? (firstEffectiveConfig.deployment_mode as DeploymentMode) : deploymentMode;
  if (effectiveDeploymentMode !== deploymentMode) {
    console.warn(`[Eval Harness] server deployment_mode ${effectiveDeploymentMode} overrides --deployment-mode ${deploymentMode}`);
  }

  const embeddingProfile = requestOptions.embedding_profile ?? embeddingProfileId ?? null;
  const normalizedOptions = {
    max_results: requestOptions.max_results ?? null,
    organization_id: requestOptions.organization_id ?? null,
    user_id: requestOptions.user_id ?? null,
    embedding_profile: embeddingProfile,
    ...(requestOptions.degrade ? { degrade: requestOptions.degrade } : {}),
    ...(requestOptions.embedding_bindings && Object.keys(requestOptions.embedding_bindings).length > 0
      ? { embedding_bindings: requestOptions.embedding_bindings }
      : {}),
    ...(requestOptions.domain_control_leg ? { domain_control_leg: requestOptions.domain_control_leg } : {}),
    ...(requestOptions.retrieval_overrides ? { retrieval_overrides: requestOptions.retrieval_overrides } : {}),
    ...(requestOptions.disabled_stages?.length ? { disabled_stages: requestOptions.disabled_stages } : {}),
    ...(includeAnswer ? { generator_model: requestOptions.generator_model ?? null } : {}),
    ...(citations ? { citations: true } : {}),
    ...(groundedness ? { groundedness: true } : {}),
    ...(requestOptions.entry_profile ? { entry_profile: requestOptions.entry_profile } : {}),
    ...(requestOptions.selected_model ? { selected_model: requestOptions.selected_model } : {}),
    ...(runConfig?.requestOptions ?? {}),
  };
  const embedder = baseUrl
    ? null
    : { id: EMBEDDER_ID, version: String(EMBEDDER_VERSION), source_sha256: embedderSourceSha256() };
  const goldenSha256 = sha256File(goldenPath);
  const runConfigRecord = runConfig
    ? {
        name: runConfig.name,
        env: runConfig.env,
        overrides: runConfig.overrides,
        ...(runConfig.chunkingProfiles?.length ? { chunking_profiles: runConfig.chunkingProfiles } : {}),
      }
    : null;
  // D-06: the in-process session records what it served; a --base-url run serves the deployment's real store.
  const backendSnapshot =
    inProcess?.backendSnapshot ?? (externalBackend ? { ...PGVECTOR_SNAPSHOT, ...(await externalSnapshot(externalBackend, embeddingProfile)) } : PGVECTOR_SNAPSHOT);
  const effectiveConfigHash = configHash(firstEffectiveConfig);
  const runConfigHash = runConfigHashOf(
    runConfigHashInput({
      effectiveConfigHash,
      embedder,
      corpusSha256: manifestInputs.corpusSha256,
      goldenSha256,
      goldenFilter,
      sqlSha256: manifestInputs.sqlSha256,
      requestOptions: normalizedOptions,
      deploymentMode: effectiveDeploymentMode,
      runConfig: runConfigRecord,
      envOverlay,
      backendSnapshot,
      liveQueryLlmModel: inProcess?.liveQueryLlm?.model ?? null,
      queryLlmScenario: runConfig?.queryLlmScenario ?? null,
    }),
  );

  const manifest = RunManifestSchema.parse({
    schema_version: 1,
    run_id: crypto.randomUUID(),
    tier,
    created_at: new Date().toISOString(),
    git_sha: gitHeadSha(),
    deployment_mode: effectiveDeploymentMode,
    embedder,
    corpus_sha256: manifestInputs.corpusSha256,
    golden_path: path.relative(process.cwd(), goldenPath) || goldenPath,
    golden_sha256: goldenSha256,
    golden_filter: goldenFilter,
    sql_sha256: manifestInputs.sqlSha256,
    request_options: normalizedOptions,
    embedding_profile: embeddingProfile,
    effective_config_hash: effectiveConfigHash,
    run_config_hash: runConfigHash,
    rag_mode: ragMode,
    item_count: items.length,
    edge_errors: edgeErrors,
    ...(runConfigRecord ? { run_config: runConfigRecord } : {}),
    backend_snapshot: backendSnapshot,
  });
  const runPath = path.join(outDir, 'run.json');
  fs.writeFileSync(runPath, `${JSON.stringify(manifest, null, 2)}\n`);

  return {
    tracesPath,
    logPath,
    itemCount: items.length,
    skippedCount: allItems.length - items.length,
    tier,
    deploymentMode: effectiveDeploymentMode,
    edgeErrors,
    runPath,
    manifest,
    ...(cachePairsPath ? { cachePairsPath } : {}),
    ...(ingestOutcomes ? { ingestOutcomes } : {}),
    ...(liveQueryLlmOption ? { liveQueryLlmStop, ...(liveQueryLlmUsagePath ? { liveQueryLlmUsagePath } : {}) } : {}),
  };
}

