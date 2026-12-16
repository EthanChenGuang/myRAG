import { logger } from '@/lib/logger';
import { describeStageCause } from '../stage-error-cause';
import { RetrievalBackendError } from '../backend/supabase-rpc';
import { isMissingPhase4Function, markV2Unavailable, resolveEffectivePipeline, V2_UNAVAILABLE } from './readiness';
import { historyFallbackFloorFor, loadRagConfig, retrievalRuntimeFor } from '../config';
import { getRagDeps } from '../deps';
import { evalReferenceNow } from '../eval-clock';
import { LEGACY_PROFILE } from '../embeddings/active-profile';
import { classifyProfileFailure, type QueryEmbedding } from '../embeddings/query-embedding';
import { assembleVoiceResults, voiceContext, type VoiceResults } from '../context/voice';
import { scopeGateEnabledFor, validResultCount, warnInjectionCheckDisabled } from '../config';
import { downweightOrder, failure, injectionDropped, requireValue, runInjectionStage, runStage, stageSpec, StageError } from '../pipeline';
import { injectionItems, releasedRulesFromRows } from '../security/injection-check';
import { scopeAccessFilter, type ScopeAccessFilter } from '../tenant/access';
import { assertTenantScope } from '../tenant/scope';
import type { TraceCollector } from '../trace/collector';
import type { FusedHit } from '../fusion/rrf';
import type { Candidate, InjectionSummary, Profile, RetrievalResult, RunRetrievalInput } from '../types';
import { evalRetrievalOverrides } from './overrides';
import { effectiveRetrievalParams } from './retrieval-params';
import { evalFinalTopK, evalResultCap, fusedToCandidate, runContextStages } from './stages/context';
import { documentBudgetOf } from '../context/pack';
import { runQueryStages } from './stages/query';
import { pythonRankPlan, runRankStages } from './stages/rank';
import { resolveCalibratedFloor, type CalibratedFloorState } from '../refusal/calibrated-floor';
import {
  embedForRetrieval,
  embedVariantTexts,
  runSearchStages,
  runSpeculativeSearch,
  speculativeSearchApplies,
  type QueryLexicalOptions,
  type SearchIdentifiers,
  type SearchStagesInput,
} from './stages/search';
import { runPythonCoreOrFallback, runPythonRetrievalCore, runPythonRuntime, type PythonRetrievalCoreOutput } from './python-core';
import { speculativeVariant, type SpeculativeHandle, type SpeculativeSeam } from '../query/speculative';
import { lexicalOptionsOn, resolveLexicalOptions } from '../lexical/resolve-options';
import {
  bindingHashFields,
  planBindingLegs,
  startBindingEmbeds,
  unresolvedEvalOverride,
  type BindingEmbed,
  type BindingLegsPlan,
} from './stages/binding-legs';
import { buildCacheHitResult, buildOutOfScopeResult, buildSmallTalkResult, buildV2Result, fusedHitsToVoiceChunks, requestRetrievalConfigHash } from './result';
import { buildRetrievalFilters, effectiveAsOf, effectiveOnFor } from '../query/filters';
import { queryLanguage as detectQueryLanguage } from '../query/language';
import { effectiveQueryLayerConfig, queryLayerOverrides } from '../query/layer-config';
import { effectiveQueryParams } from '../query/query-params';
import { queryLayerHashComponent } from '../query/hash-part';
import {
  ATTRIBUTE_STATE_SKIPPED,
  REFERENCE_STATE_SKIPPED,
  type AttributeFilterHashStage,
  type GlossaryHashStage,
  type ReferenceHashStage,
  type RetrievalConfigHashQueryLayer,
  type TerminologyHashStage,
} from './config-hash';
import { hasTranslationWork, planTranslationLegs, translationHashFields, type TranslationLegsPlan } from './translation-legs';
import type { SemanticCacheSeam } from '../query/run-layer';
import { variantDenseTexts } from '../query/variants';
import type { VariantFilterRetry } from './port';
import { identifierSuggestionMessage } from '../generation/messages';
import { logScopeGateProblem, runScopeGateStage, scopeGateFailOpen } from '../scope/stage';
import { resolveRolloutArm, resolveRolloutQueryProfile, rolloutChunkingOverride, rolloutDetail } from '../rollout/resolve';

export const V2_PROFILES = ['chat', 'embed', 'eval', 'voice'] as const;

const VOICE_DEFAULT_MATCH_COUNT = 5;

const PROFILE_FAILURE_REASONS = {
  mismatch: 'embedding_profile_mismatch',
  unavailable: 'embedding_profile_unavailable',
} as const;

function profileFailureReason(original: unknown): string | null {
  const kind = classifyProfileFailure(original);
  return kind ? PROFILE_FAILURE_REASONS[kind] : null;
}

/** The document rows the scoped search returned for these hits (one per document version); no extra read. */
function documentRowsOf(hits: readonly FusedHit[]): Array<{ id: string; metadata: Record<string, unknown> | null }> {
  const rows = new Map<string, { id: string; metadata: Record<string, unknown> | null }>();
  for (const row of hits) {
    if (!rows.has(row.hit.documentId)) rows.set(row.hit.documentId, { id: row.hit.documentId, metadata: row.hit.document.metadata });
  }
  return [...rows.values()];
}

function precomputedVectors(entry: { text: string; embedding: QueryEmbedding } | undefined): Map<string, QueryEmbedding> | undefined {
  return entry ? new Map([[entry.text, entry.embedding]]) : undefined;
}

/** D-21: the cache stage's standalone vector plus the speculative embedding of the original, which the embed batch then skips. */
async function embedPrecomputed(
  cached: { text: string; embedding: QueryEmbedding } | undefined,
  speculative: SpeculativeHandle | null,
): Promise<Map<string, QueryEmbedding> | undefined> {
  const map = precomputedVectors(cached) ?? new Map<string, QueryEmbedding>();
  if (speculative && !map.has(speculative.text)) {
    const embedded = await speculative.embedding;
    if (embedded) map.set(speculative.text, embedded);
  }
  return map.size > 0 ? map : undefined;
}

/** D-21: whatever path the request leaves by, the speculation stops and its trace lands on the result (absent while off). */
export async function runV2Pipeline(
  input: RunRetrievalInput,
  collector: TraceCollector,
  accessFilter?: ScopeAccessFilter,
): Promise<RetrievalResult> {
  const speculation: SpeculationHolder = { handle: null };
  try {
    const result = await runV2PipelineBody(input, collector, accessFilter, speculation);
    if (speculation.handle) result.speculative = speculation.handle.trace(collector.startedAt);
    return result;
  } finally {
    speculation.handle?.abort('request_end');
  }
}

interface SpeculationHolder {
  handle: SpeculativeHandle | null;
}

/** The query-layer part of the config hash (research A-7); loaded only while the layer is on, so run-layer stays unimported otherwise. */
// Static imports: a cold dynamic import here stalled the first request after a transform timeout until the embed stage timed out.
function queryLayerHashFor(input: RunRetrievalInput, config: ReturnType<typeof loadRagConfig>, profile: Profile): RetrievalConfigHashQueryLayer {
  const overrides = queryLayerOverrides(profile, input.stageOverrides);
  return queryLayerHashComponent(effectiveQueryLayerConfig(config.queryLayer, overrides), effectiveQueryParams(profile, overrides?.queryParams), {
    subqFilters: config.queryAdditions.effective.subqFilters,
    additions: config.queryAdditions.effective,
    ...(overrides?.deadlineProfile ? { deadlineProfile: overrides.deadlineProfile } : {}),
  });
}

async function runV2PipelineBody(
  input: RunRetrievalInput,
  collector: TraceCollector,
  accessFilter: ScopeAccessFilter | undefined,
  speculation: SpeculationHolder,
): Promise<RetrievalResult> {
  const deps = getRagDeps();
  const scope = input.scope;

  if (scope === null) {
    return failure(collector, 'empty', 'no_tenant', null);
  }
  // D-05, D-09: computed once per request by runRetrieval; a direct caller reads it here (a missing scope throws while the switch is on).
  const access = accessFilter ?? scopeAccessFilter(scope);

  const { signal, profile } = input;
  const config = loadRagConfig(deps.ragEnv());
  const spec = (name: Parameters<typeof stageSpec>[2], onFail: Parameters<typeof stageSpec>[3]) =>
    stageSpec(config, profile, name, onFail, input.stageOverrides);
  const params = effectiveRetrievalParams(profile, config, evalRetrievalOverrides(profile, input.stageOverrides?.retrievalOverrides));

  let queryContext = null;
  let embedding: QueryEmbedding;
  let assembly = null;
  let candidates: RetrievalResult['candidates'] = [];
  let refusal = null;
  let identifierState: (SearchIdentifiers & { nearMissDropped: number }) | null = null;
  let identifierRefusal = false;
  let queryLanguage: RetrievalResult['queryLanguage'] = null;
  let preRefusalCandidates: Candidate[] | undefined;
  let voice: VoiceResults | null = null;
  let voiceRankCandidates: Candidate[] | undefined;
  let injection: InjectionSummary | undefined;
  let injectionStalled = false;
  let packing: RetrievalResult['packing'];
  let bindingPlan: BindingLegsPlan | null = null;
  let queryPlan: RetrievalResult['queryPlan'] | null = null;
  let searchesCounted: number | undefined;
  let layerTranslate = false;
  let effectiveOn: string | undefined;
  let queryLayerHash: RetrievalConfigHashQueryLayer | undefined;
  let cacheTicket: RetrievalResult['cacheTicket'];
  let scopeGate: RetrievalResult['scopeGate'];
  // D-21: set by the terminology stage before semantic_cache builds its key; enabled but not reached reads as unavailable.
  let terminologyStage: TerminologyHashStage = spec('terminology', 'skip').enabled ? { enabled: true, version: null } : { enabled: false };
  // QRY-01, QRY-03: set when a condense or HyDE prompt carried the terminology glossary; only then the block names its prompt version.
  let terminologyPrompt = false;
  // D-30: set by the attribute stage before semantic_cache builds its key; enabled but not reached reads as skipped.
  let attributeStage: AttributeFilterHashStage =
    config.v2.attributeFilter !== 'off' && spec('attribute_resolve', 'skip').enabled ? { enabled: true, state: ATTRIBUTE_STATE_SKIPPED } : { enabled: false };
  // D-14: set by the query layer before semantic_cache builds its key, only while RAG_TRANSLATION_GLOSSARY is effective.
  let glossaryStage: GlossaryHashStage = { enabled: false };
  // CAP-08 (D-40): set by reference_resolve before semantic_cache builds its key; enabled but not reached reads as skipped.
  let referenceStage: ReferenceHashStage =
    config.v2.referenceKeys && (profile === 'chat' || profile === 'embed' || profile === 'eval') && spec('reference_resolve', 'skip').enabled
      ? { enabled: true, state: REFERENCE_STATE_SKIPPED }
      : { enabled: false };
  let sourceRecheck: RetrievalResult['sourceRecheck'];
  let versionDenseIncomplete = false;
  const security = deps.securityConfig();
  if (security.injectionCheck !== 'off') warnInjectionCheckDisabled(config, security.injectionCheck);

  // LANG-11 (07-47): the tenant's rollout arm, from the verified scope and the rollout tables only; nothing is read while
  // RAG_ROLLOUTS is off, and eval's explicit overrides win over a rollout.
  const rolloutArms = config.rollouts.enabled && profile !== 'eval' ? await resolveRolloutQueryProfile(await resolveRolloutArm(scope, config)) : null;
  const rolloutProfile = rolloutArms?.profile;
  const rolloutChunking = rolloutChunkingOverride(rolloutArms?.resolutions);
  const rolloutSpanDetail = rolloutDetail(rolloutArms?.resolutions);

  // LANG-07 (D-08, D-09): the tenant's query-side lexical options, resolved once per request from the verified scope only while a
  // switch is on; the search stage and both config hashes (result and semantic-cache key) read the same resolution.
  const lexicalSwitchOn = lexicalOptionsOn(config);
  let lexicalPending: Promise<QueryLexicalOptions> | null = null;
  const resolveQueryLexical = (): Promise<QueryLexicalOptions> =>
    (lexicalPending ??= resolveLexicalOptions(scope, config, { language: detectQueryLanguage(input.query), signal }).then(
      (resolved) => ({
        options: resolved.options,
        stamp: resolved.stamp,
        unavailable: config.v2.lexicalDictionary && (resolved.stamp.dictVersion === null || resolved.warnings.includes('lexical_dictionary_unavailable')),
      }),
      (error: unknown) => {
        if (signal.aborted) throw error;
        logger.warn('RAG Lexical', 'Query lexical options unavailable; default tokens used', { code: 'lexical_options_unavailable' });
        return { options: undefined, stamp: { dictVersion: null, patterns: null }, unavailable: true };
      },
    ));
  if (lexicalSwitchOn) resolveQueryLexical().catch(() => undefined);
  const lexicalStampFor = async () => (lexicalSwitchOn ? { lexicalStamp: (await resolveQueryLexical()).stamp } : {});
  let queryLexical: QueryLexicalOptions | undefined;

  // D-18: the binding plan reads only the request's doc-type filter, so the cache stage may plan it before the query stages end.
  let earlyBindingPlan: Promise<BindingLegsPlan> | null = null;
  const planBindingsEarly = (): Promise<BindingLegsPlan> =>
    (earlyBindingPlan ??= planBindingLegs({
      profile,
      config,
      scope,
      filters: buildRetrievalFilters({ explicit: input.retrievalFilters, referencedDocumentIds: [] }),
      options: input.options,
    }));
  const layerHash = async (): Promise<RetrievalConfigHashQueryLayer> => {
    queryLayerHash ??= queryLayerHashFor(input, config, profile);
    return queryLayerHash;
  };
  // XLG-04: one translation state lookup per request and embedding profile, shared by the cache key and the search stage.
  const translationPlans = new Map<string, Promise<TranslationLegsPlan>>();
  const planTranslations = (embeddingProfileId: string): Promise<TranslationLegsPlan> => {
    let pending = translationPlans.get(embeddingProfileId);
    if (!pending) {
      pending = planTranslationLegs({
        profile,
        config,
        scope,
        queryLanguage: detectQueryLanguage(input.query),
        embeddingProfileId,
        signal,
      });
      translationPlans.set(embeddingProfileId, pending);
    }
    return pending;
  };
  let translationPlan: TranslationLegsPlan | null = null;
  // D-34: one calibrated floor resolution per request and embedding profile, made only while RAG_REFUSAL_FLOOR_CALIBRATED is effective;
  // the cache key, the rank stages and the result hash read the same one.
  const calibratedFloors = new Map<string, Promise<CalibratedFloorState>>();
  const resolveFloorFor = (embedded: QueryEmbedding): Promise<CalibratedFloorState> | null => {
    if (!config.v2.refusalFloorCalibrated) return null;
    const id = embedded.profile?.id ?? LEGACY_PROFILE.id;
    let pending = calibratedFloors.get(id);
    if (!pending) {
      pending = resolveCalibratedFloor(embedded);
      calibratedFloors.set(id, pending);
    }
    return pending;
  };
  let calibratedFloor: CalibratedFloorState | undefined;
  const cacheSeam: SemanticCacheSeam = {
    embed: async (text, embedSignal) => (await embedForRetrieval(input, [text], embedSignal, rolloutProfile))[0]!,
    retrievalConfigHash: async (embedded) =>
      requestRetrievalConfigHash({
        input,
        config,
        profile,
        embeddingProfileId: embedded.profile?.id ?? LEGACY_PROFILE.id,
        queryLanguage: detectQueryLanguage(input.query),
        security,
        bindingHash: bindingHashFields(await planBindingsEarly()),
        translationHash: translationHashFields(await planTranslations(embedded.profile?.id ?? LEGACY_PROFILE.id), params),
        queryLayerHash: await layerHash(),
        ...(config.effectiveDates ? { effectiveOn: effectiveOnFor(config, evalReferenceNow(input, deps.now), effectiveAsOf(config, profile, input.retrievalFilters, input.channel).asOf) } : {}),
        terminology: terminologyStage,
        ...(await lexicalStampFor()),
        attributeFilter: attributeStage,
        glossary: glossaryStage,
        ...(config.v2.refusalFloorCalibrated ? { calibratedFloor: (await resolveFloorFor(embedded)) ?? undefined } : {}),
        ...(rolloutChunking ? { rolloutChunkingOverride: rolloutChunking } : {}),
        reference: referenceStage,
      }),
  };

  // D-21, P-29: the same embed call and original-variant request the embed and search stages make, lent to the query layer.
  const speculativeSeam: SpeculativeSeam | undefined = speculativeSearchApplies(config, input)
    ? {
        deps: {
          embed: async (text, embedSignal) => (await embedForRetrieval(input, [text], embedSignal, rolloutProfile))[0]!,
          search: async (args) => {
            // T-06.2-67: the speculation searches under the request's own scope only.
            if (args.scope !== scope) throw new Error('speculative scope mismatch');
            return runSpeculativeSearch({
              input,
              scope,
              config,
              params,
              access,
              ...(lexicalSwitchOn ? { lexical: await resolveQueryLexical() } : {}),
              variant: speculativeVariant(args.text, detectQueryLanguage(input.query)),
              embedding: args.embedding,
              filters: args.filters,
              signal: args.signal,
              ...(rolloutChunking ? { rolloutChunkingOverride: rolloutChunking } : {}),
            });
          },
          now: () => collector.now(),
        },
        onStart: (handle) => {
          speculation.handle = handle;
        },
        embedTimeoutMs: spec('embed', 'throw').timeoutMs,
        searchTimeoutMs: spec('search', 'throw').timeoutMs,
      }
    : undefined;

  try {
    const query = await runQueryStages({
      input,
      scope,
      access,
      config,
      profile,
      signal,
      collector,
      stageOverrides: input.stageOverrides,
      cache: cacheSeam,
      onTerminology: (stage) => {
        terminologyStage = stage.enabled && terminologyPrompt ? { ...stage, prompt: true } : stage;
      },
      onTerminologyPrompt: () => {
        terminologyPrompt = true;
        if (terminologyStage.enabled) terminologyStage = { ...terminologyStage, prompt: true };
      },
      onAttributeFilter: (stage) => {
        attributeStage = stage;
      },
      onGlossary: (stage) => {
        glossaryStage = stage;
      },
      onReference: (stage) => {
        referenceStage = stage;
      },
      ...(rolloutChunking ? { rolloutChunkingOverride: rolloutChunking } : {}),
      ...(speculativeSeam ? { speculative: speculativeSeam } : {}),
    });

    queryContext = query.queryContext;
    queryLanguage = query.queryLanguage;
    queryPlan = query.queryLayer?.plan ?? null;
    layerTranslate = query.queryLayer?.handledTranslate === true;
    effectiveOn = query.filters.effectiveOn;
    if (query.queryLayer) await layerHash();
    cacheTicket = query.queryLayer?.cacheTicket;

    // D-10: small talk under the layer skips the search, rank and context groups; the model answers without KB context.
    if (query.queryLayer?.shortCircuit?.kind === 'small_talk') {
      return buildSmallTalkResult({ collector, profile, queryContext, queryLanguage, queryPlan });
    }

    // D-32: a cache hit skips the search, rank and context groups; the entry point streams the cached answer.
    if (query.queryLayer?.shortCircuit?.kind === 'cache_hit' && query.queryLayer.cacheHit) {
      return buildCacheHitResult({
        collector,
        queryContext,
        queryLanguage,
        queryPlan,
        cacheHit: query.queryLayer.cacheHit,
        ...(query.queryLayer.cacheTicket ? { retrievalConfigHash: query.queryLayer.cacheTicket.key.retrievalConfigHash } : {}),
      });
    }

    // D-18: planned before the embed stage, so the binding map is known before anything reads the config hash.
    bindingPlan = earlyBindingPlan
      ? await earlyBindingPlan
      : await planBindingLegs({ profile, config, scope, filters: query.filters, options: input.options });
    // 03.1.1-10: an eval binding override naming a profile that cannot be resolved fails the request; it never measures the global profile.
    const unresolved = profile === 'eval' ? unresolvedEvalOverride(bindingPlan) : null;
    if (unresolved) {
      const reason = unresolved.resolveFailure === 'mismatch' ? PROFILE_FAILURE_REASONS.mismatch : PROFILE_FAILURE_REASONS.unavailable;
      const at = collector.now();
      collector.record({
        name: 'embed',
        status: 'error',
        reason: 'failed',
        startedAt: at,
        endedAt: at,
        detail: `${unresolved.resolveKind ?? unresolved.resolveFailure}:${unresolved.docType}`,
      });
      return failure(collector, 'error', reason, queryContext);
    }
    const originalText = query.variants.find((variant) => variant.kind === 'original')?.text ?? input.query;
    const bindingEmbeds: Promise<BindingEmbed>[] =
      bindingPlan.legs.length > 0 ? startBindingEmbeds(bindingPlan.legs, originalText, signal, config.v2.domainEmbeddings.timeoutMs) : [];

    const variantEmbeddings = requireValue(
      await runStage(
        spec('embed', 'throw'),
        signal,
        async (stageSignal) =>
          embedVariantTexts(
            input,
            variantDenseTexts(query.variants),
            stageSignal,
            speculation.handle
              ? await embedPrecomputed(query.queryLayer?.precomputed, speculation.handle)
              : precomputedVectors(query.queryLayer?.precomputed),
            rolloutProfile,
          ),
        collector,
        { detail: (value) => value[0]?.profile?.id },
      ),
      'embed',
    );
    embedding = variantEmbeddings[0]!;

    // D-26: scores the embeddings already made against the tenant's cached centroids; only out_of_scope skips search, rank and context.
    if (scopeGateEnabledFor(config, profile)) {
      const gateSpec = spec('scope_gate', 'skip');
      if (gateSpec.enabled) {
        const embeddingProfileId = embedding.profile?.id ?? LEGACY_PROFILE.id;
        const gate = await runStage(
          gateSpec,
          signal,
          () =>
            runScopeGateStage({
              scope,
              embeddingProfileId,
              ragMode: input.options?.ragMode ?? 'strict',
              evalRun: profile === 'eval',
              variants: query.variants,
              embeddings: variantEmbeddings,
              queryPlan: queryPlan ?? null,
            }),
          collector,
          { detail: (value) => value.label },
        );
        if (gate.skipped) {
          logScopeGateProblem(gate.reason);
          scopeGate = scopeGateFailOpen(gate.reason === 'timeout' ? 'timeout' : 'failed');
        } else {
          scopeGate = gate.value;
        }
        if (scopeGate.label === 'out_of_scope') {
          // D-21: an out_of_scope turn searches nothing; the speculative results are discarded and counted as wasted.
          speculation.handle?.discard();
          return buildOutOfScopeResult({ collector, queryContext, queryLanguage, queryPlan: queryPlan ?? null, scopeGate, ...(cacheTicket ? { cacheTicket } : {}) });
        }
      }
    }
    translationPlan = await planTranslations(embedding.profile?.id ?? LEGACY_PROFILE.id);
    if (lexicalSwitchOn) queryLexical = await resolveQueryLexical();

    const searchInput: SearchStagesInput = {
      input,
      scope,
      config,
      profile,
      params,
      embedding,
      signal,
      collector,
      stageOverrides: input.stageOverrides,
      variants: query.variants,
      variantEmbeddings,
      ...(query.queryLayer ? { trackStandalone: true } : {}),
      ...(query.queryLayer?.asOfProposal ? { asOfProposal: query.queryLayer.asOfProposal } : {}),
      // Phase 6 D-06 revision 1: the translated floor value is computed only while the switch is effective under the layer.
      ...(query.queryLayer && config.v2.refusalFloorTranslated ? { trackTranslated: true } : {}),
      // Phase 6 D-06 revision 2: the history-fallback floor value is computed only while historyFallbackFloorFor holds for the profile.
      ...(query.queryLayer && historyFallbackFloorFor(config, profile) ? { trackHistoryFallback: true } : {}),
      ...(speculation.handle ? { speculative: speculation.handle } : {}),
      ...(query.queryLayer?.searchDelegate ? { searchDelegate: query.queryLayer.searchDelegate } : {}),
      filters: query.filters,
      bindings: { plan: bindingPlan, embeds: bindingEmbeds },
      ...(hasTranslationWork(translationPlan) ? { translations: translationPlan } : {}),
      // D-31: term:0 is searched only when the stage's accounting kept it.
      ...(query.terminology && query.terminology.termSearch && query.terminology.expansionTokens.length > 0
        ? {
            terminology: {
              tokens: query.terminology.expansionTokens,
              expansionWeight: query.terminology.expansionWeight,
              reserveSlots: query.terminology.reserveSlots,
            },
          }
        : {}),
      ...(query.terminology ? { terminologyDenseWeight: query.terminology.denseWeight } : {}),
      ...(queryLexical ? { lexical: queryLexical } : {}),
      ...(query.attributes ? { attributes: query.attributes } : {}),
      ...(query.references ? { references: query.references } : {}),
      access,
      ...(rolloutChunking ? { rolloutChunkingOverride: rolloutChunking } : {}),
      ...(rolloutSpanDetail ? { rolloutDetail: rolloutSpanDetail } : {}),
      // Phase 6.2 D-08, P-10: the layer's cap on searches; filter retries stay within it.
      ...(query.queryLayer
        ? {
            maxSearches: effectiveQueryParams(profile, profile === 'eval' ? input.stageOverrides?.queryLayer?.queryParams : undefined)
              .max_searches,
          }
        : {}),
    };
    // D-07: the sub-question coverage window of the rank stages (query layer only).
    const rankCoverage = query.queryLayer
      ? {
          enabled: params.sub_question_coverage,
          topK:
            profile === 'voice'
              ? (validResultCount(input.options?.maxResults) ?? VOICE_DEFAULT_MATCH_COUNT)
              : evalFinalTopK(profile, input, params.final_top_k),
        }
      : undefined;
    // Phase 8 D-31: the eval-only Python core seam; absent by default, so every other request runs runSearchStages as before.
    const pythonCore = deps.retrievalCore && profile === 'eval' ? deps.retrievalCore : null;
    // Plan 08-25 (PYR-04): the production hand-off, chat and embed only; ts (the default) never reaches it.
    const pythonRuntime = !pythonCore && retrievalRuntimeFor(config, profile) === 'python';
    // Plan 08-22: the rank plan is built before the call (Python keeps nothing between requests); withFilterRetries later changes
    // neither the plan's presence, its standalone text nor its sub-question count.
    const pythonRankDecision = pythonCore || pythonRuntime
      ? pythonRankPlan({
          input,
          config,
          profile,
          embedding,
          queryLanguage: query.queryLanguage,
          stageOverrides: input.stageOverrides,
          variants: query.variants,
          ...(query.queryLayer ? { queryPlan, coverage: rankCoverage } : {}),
        })
      : undefined;
    const search: PythonRetrievalCoreOutput = pythonCore
      ? deps.retrievalCoreFallback
        ? ((await runPythonCoreOrFallback(searchInput, pythonCore, pythonRankDecision)) ?? (await runSearchStages(searchInput)))
        : await runPythonRetrievalCore(searchInput, pythonCore, pythonRankDecision)
      : ((pythonRuntime
          ? await runPythonRuntime({ search: searchInput, rank: pythonRankDecision!, env: deps.ragEnv(), fetch: deps.fetch })
          : null) ?? (await runSearchStages(searchInput)));
    searchesCounted = search.searchesCounted;
    sourceRecheck = search.sourceRecheck;
    versionDenseIncomplete = search.versionDenseIncomplete === true;
    if (queryPlan && search.filterRetries) queryPlan = withFilterRetries(queryPlan, search.filterRetries);

    // D-31, D-51: strict with no asked identifier in the tenant answers nothing; rank and context are not run for it.
    const searchIdentifiers = search.identifiers;
    identifierRefusal = searchIdentifiers?.notFound === true && (input.options?.ragMode ?? 'strict') === 'strict';
    if (searchIdentifiers) identifierState = { ...searchIdentifiers, nearMissDropped: 0 };
    if (!identifierRefusal) {
      calibratedFloor = (await resolveFloorFor(embedding)) ?? undefined;
      const rank = await runRankStages({
        input,
        config,
        profile,
        embedding,
        queryLanguage: query.queryLanguage,
        fusedHits: search.fusedHits,
        referenced: query.referenced,
        signal,
        collector,
        stageOverrides: input.stageOverrides,
        variants: query.variants,
        dedupeCounts: search.dedupeCounts,
        queryContext: query.queryContext,
        access,
        finalTopK:
          profile === 'voice'
            ? (validResultCount(input.options?.maxResults) ?? VOICE_DEFAULT_MATCH_COUNT)
            : evalFinalTopK(profile, input, params.final_top_k),
        embeddingProfileId: embedding.profile?.id ?? LEGACY_PROFILE.id,
        ...(calibratedFloor ? { calibratedFloor } : {}),
        ...(searchIdentifiers && searchIdentifiers.asked.length > 0
          ? {
              identifiers: {
                askedNorms: [...new Set([...searchIdentifiers.asked, ...searchIdentifiers.found])],
                patterns: searchIdentifiers.patterns,
                ...(searchIdentifiers.filtered
                  ? { filteredBy: { norms: searchIdentifiers.found, spellings: searchIdentifiers.foundSpellings } }
                  : {}),
              },
            }
          : {}),
        ...(query.queryLayer ? { queryPlan, coverage: rankCoverage } : {}),
        ...(search.pythonRank ? { pythonRank: search.pythonRank } : {}),
      });
      refusal = rank.decision;
      if (identifierState && rank.identifierGuard) identifierState = { ...identifierState, nearMissDropped: rank.identifierGuard.dropped };

      if (profile === 'voice') {
        const matchCount = validResultCount(input.options?.maxResults) ?? VOICE_DEFAULT_MATCH_COUNT;
        let chunks = fusedHitsToVoiceChunks(rank.survivors, rank.rerank.scoreByChunk);
        let flaggedForRender: ReadonlySet<string> | undefined;
        if (security.injectionCheck !== 'off') {
          // Voice runs the rules only (injectionDetectorsFor); released ids come from the scoped search rows.
          const run = await runInjectionStage({
            spec: spec('injection_check', 'skip'),
            signal,
            collector,
            scope,
            profile,
            security,
            mode: security.injectionCheck,
            items: injectionItems(chunks, null, null),
            candidates: chunks,
            referenced: null,
            released: releasedRulesFromRows(documentRowsOf(rank.survivors)),
          });
          injectionStalled = run.stalled;
          if (run.applied) {
            injection = run.applied.summary;
            if (injectionDropped(run.applied.summary)) chunks = run.applied.candidates;
            if (run.applied.marks) {
              flaggedForRender = run.applied.marks.chunkIds;
              chunks = downweightOrder(chunks, flaggedForRender);
            }
          }
        }
        if (input.evalEntry) {
          // 04.4-25: the text-branch candidate semantics (top-k in rank order, injection drops removed), for the eval route only.
          const dropped = injection && injectionDropped(injection) ? new Set(injection.droppedChunkIds) : null;
          voiceRankCandidates = rank.survivors
            .slice(0, matchCount)
            .filter((row) => !dropped?.has(row.hit.chunkId))
            .map((row) => fusedToCandidate(row, rank.rerank.scoreByChunk.get(row.hit.chunkId)));
        }
        const voiceChunks = chunks;
        const assembled = await runStage(
          spec('assemble', 'skip'),
          signal,
          () =>
            assembleVoiceResults({
              query: input.query,
              chunks: voiceChunks,
              matchCount,
              documentTokenBudget: documentBudgetOf(input.options?.documentTokenBudget),
            }),
          collector,
          { candidatesIn: voiceChunks.length, candidatesOut: (value) => value.results.length },
        );
        if (assembled.skipped) {
          voice = { results: [], source_images: [] };
        } else {
          const { packing: voicePacking, ...payload } = assembled.value;
          voice = payload;
          packing = voicePacking;
        }
        if (security.contextTagging && !assembled.skipped) {
          const context = voiceContext(voice.results, flaggedForRender);
          if (context !== null) voice = { ...voice, context };
        }
      } else {
        const context = await runContextStages({
          input,
          access,
          config,
          profile,
          params,
          fusedHits: rank.survivors,
          referenced: query.referenced,
          signal,
          collector,
          stageOverrides: input.stageOverrides,
          rerank: rank.rerank,
          ...(rank.alsoIn ? { alsoIn: rank.alsoIn } : {}),
          security,
          versionScope: search.versionScope,
          queryLanguage: query.queryLanguage,
          ...(search.tableRows ? { tableRows: search.tableRows } : {}),
          variants: query.variants,
          ...(searchIdentifiers?.notFound
            ? { identifierSuggestionLine: identifierSuggestionMessage(query.queryLanguage ?? 'en', searchIdentifiers.suggestions) }
            : {}),
        });
        assembly = context.assembly;
        candidates = context.candidates;
        injection = context.injection;
        injectionStalled = context.injectionStalled ?? false;
        packing = context.packing;
      }
      if (profile === 'eval' && rank.decision.decision === 'refuse') {
        const dropped = new Set(injection?.droppedChunkIds ?? []);
        const cap = evalResultCap(profile, input);
        const kept = rank.preRefusalHits.filter((row) => !dropped.has(row.hit.chunkId));
        preRefusalCandidates = (cap === null ? kept : kept.slice(0, cap)).map((row) => ({
          chunk_id: row.hit.chunkId,
          document_id: row.hit.documentId,
          content: row.hit.content,
          similarity: row.hit.similarity ?? 0,
          metadata: row.hit.metadata,
          temporal_score: 0,
          financial_score: 0,
          final_score: row.score,
          fused_score: row.score,
          match_reason: `fused: ${row.score.toFixed(4)}`,
          parent_id: row.hit.parentId,
          legs: Object.fromEntries(Object.entries(row.ranks).map(([key, value]) => [key, value])),
          language: row.hit.language,
          ...(rank.rerank.scoreByChunk.has(row.hit.chunkId)
            ? { rerank_score: rank.rerank.scoreByChunk.get(row.hit.chunkId) }
            : {}),
          ...(row.standaloneSimilarity !== undefined ? { standaloneSimilarity: row.standaloneSimilarity } : {}),
          ...(row.floorSimilarity !== undefined ? { floorSimilarity: row.floorSimilarity } : {}),
        }));
      }
    }
  } catch (error) {
    if (error instanceof StageError) {
      if (error.reason === 'aborted') return failure(collector, 'error', 'aborted', queryContext);
      const profileReason = profileFailureReason(error.original);
      if (profileReason) return failure(collector, 'error', profileReason, queryContext);
      if (error.original instanceof RetrievalBackendError) {
        // D-07: only a defaulted v2 turns a missing Phase 4 function into a legacy fallback; an explicit v2 keeps backend_error.
        if (isMissingPhase4Function(error.original) && resolveEffectivePipeline().source === 'default') {
          markV2Unavailable(error.original.rpc);
          return failure(collector, 'error', V2_UNAVAILABLE, queryContext);
        }
        logger.error('RAG Pipeline', 'Backend error', { rpc: error.original.rpc, code: error.original.code });
        return failure(collector, 'error', 'backend_error', queryContext);
      }
      logger.error('RAG Pipeline', 'Stage failure', { stage: error.stage, reason: error.reason, ...describeStageCause(error.original) });
      return failure(collector, 'error', `${error.stage}_${error.reason}`, queryContext);
    }
    if (signal.aborted) return failure(collector, 'error', 'aborted', queryContext);
    throw error;
  }

  // D-34: the result hash reads the same resolution as the cache key and the rank stages (memoized per embedding profile).
  if (config.v2.refusalFloorCalibrated && calibratedFloor === undefined) calibratedFloor = (await resolveFloorFor(embedding!)) ?? undefined;
  const result = await buildV2Result({
    input,
    config,
    profile,
    params,
    embedding: embedding!,
    assembly,
    candidates,
    collector,
    queryContext,
    refusal,
    queryLanguage,
    preRefusalCandidates,
    voice,
    injection,
    injectionStalled,
    security,
    ...(packing ? { packing } : {}),
    ...(bindingPlan ? { bindingHash: bindingHashFields(bindingPlan) } : {}),
    ...(translationPlan ? { translationHash: translationHashFields(translationPlan, params) } : {}),
    queryPlan,
    ...(searchesCounted !== undefined ? { searchesCounted } : {}),
    ...(layerTranslate ? { layerTranslate } : {}),
    ...(effectiveOn ? { effectiveOn } : {}),
    ...(queryLayerHash ? { queryLayerHash } : {}),
    ...(cacheTicket ? { cacheTicket } : {}),
    terminology: terminologyStage,
    ...(identifierState ? { identifiers: identifierState } : {}),
    ...(identifierRefusal ? { identifierRefusal } : {}),
    ...(queryLexical ? { lexicalStamp: queryLexical.stamp } : {}),
    attributeFilter: attributeStage,
    glossary: glossaryStage,
    ...(calibratedFloor ? { calibratedFloor } : {}),
    ...(sourceRecheck ? { sourceRecheck } : {}),
    ...(versionDenseIncomplete ? { versionDenseIncomplete } : {}),
    ...(rolloutChunking ? { rolloutChunkingOverride: rolloutChunking } : {}),
    reference: referenceStage,
  });
  const withVoiceRank = voiceRankCandidates
    ? { ...result, voiceRankCandidates: refusal?.decision === 'refuse' ? [] : voiceRankCandidates }
    : result;
  return scopeGate ? { ...withVoiceRank, scopeGate } : withVoiceRank;
}

/** Phase 6.2 D-08: the search stage's retry outcome on each filtered sub-question's filter_trace entry. */
function withFilterRetries(plan: NonNullable<RetrievalResult['queryPlan']>, retries: readonly VariantFilterRetry[]): NonNullable<RetrievalResult['queryPlan']> {
  if (!plan.filter_trace) return plan;
  const byIndex = new Map(retries.map((entry) => [entry.subQuestionIndex, entry]));
  return {
    ...plan,
    filter_trace: plan.filter_trace.map((entry) => {
      const outcome = byIndex.get(entry.index);
      return outcome ? { ...entry, retried: outcome.retried, retry_skipped_cap: outcome.retrySkippedCap } : entry;
    }),
  };
}

export function isV2RetrievalProfile(profile: Profile): boolean {
  return (V2_PROFILES as readonly string[]).includes(profile);
}