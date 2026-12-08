import type { RetrievalFilters } from '../../backend/types';
import { terminologyDenseFor, type RagConfig, type StageName } from '../../config';
import { legacyAnalyze } from '../../legacy/enhanced-retrieval';
import { buildRetrievalFilters, effectiveAsOf, effectiveOnFor, effectiveVersionScope } from '../../query/filters';
import { getRagDeps } from '../../deps';
import { mergeLayerDateRange } from '../../query/layer-filters';
import { queryLanguage } from '../../query/language';
import { getTranslator, NONE_TRANSLATOR, NONE_TRANSLATOR_NAME } from '../../query/translate';
import { buildQueryVariantSet, PHASE4_VARIANT_LIMITS, queryLayerVariantLimits, textKey, type TranslatedQuery, type VariantLimits } from '../../query/variants';
import { evalReferenceNow } from '../../eval-clock';
import { timeframeToDateRange } from '../../query/timeframe';
import { defaultQueryContext, type TemporalQueryContext } from '../../query/temporal-query-detector';
import { runRefsStage, runStage, stageSpec, type StageSpec } from '../../pipeline';
import { scopeAccessFilter, type ScopeAccessFilter } from '../../tenant/access';
import type { TenantScope } from '../../tenant/scope';
import type { TraceCollector } from '../../trace/collector';
import type { Profile, QueryVariant, QueryVariantKind, ReferencedState, RunRetrievalInput, StageOverrides } from '../../types';
import type { QueryLayerOutcome, SemanticCacheSeam } from '../../query/run-layer';
import type { SpeculativeSeam } from '../../query/speculative';
import type { QueryLanguage } from '../../refusal/gate';
import type { TerminologyMatch } from '@/lib/rag-eval/contracts.generated';
import { expandMatches, substituteCanonicals, terminologyParams } from '../../terminology/expand';
import { terminologyBudget } from '../../terminology/budget';
import { terminologyMatcherFor } from '../../terminology/load';
import { normalizeLexical } from '../../lexical/tokenize';
import { getV2StartupVerdict } from '../startup';
import type { TraceCollector as Collector } from '../../trace/collector';
import {
  ATTRIBUTE_STATE_NONE,
  ATTRIBUTE_STATE_SKIPPED,
  REFERENCE_STATE_NONE,
  REFERENCE_STATE_SKIPPED,
  type AttributeFilterHashStage,
  type GlossaryHashStage,
  type ReferenceHashStage,
  type TerminologyHashStage,
} from '../config-hash';
import { effectiveQueryParams } from '../../query/query-params';
import { AttributeFilterError, resolveAttributeFilter, type AttributeResolution } from '../../retrieval/attributes';
import { attributeFilterConfig } from '../../retrieval/attribute-filter-config';
import { requestChunkingOverride } from '../overrides';
import { runReferenceResolveStage, type ReferenceResolveOutcome } from '../../references/resolve';

export interface QueryStagesInput {
  input: RunRetrievalInput;
  scope: TenantScope;
  /** D-05: the access filter runRetrieval computed once; absent reads it from the scope (an unresolved scope throws while the switch is on). */
  access?: ScopeAccessFilter;
  config: RagConfig;
  profile: Profile;
  signal: AbortSignal;
  collector: TraceCollector;
  stageOverrides?: StageOverrides;
  /** Lent to the query layer's semantic_cache stage. */
  cache?: SemanticCacheSeam;
  /** D-21: told how the terminology stage ended, before semantic_cache builds its key. */
  onTerminology?: (stage: TerminologyHashStage) => void;
  /** D-30: told how the attribute_resolve stage ended, before semantic_cache builds its key. */
  onAttributeFilter?: (stage: AttributeFilterHashStage) => void;
  /** D-14: told the glossary state while RAG_TRANSLATION_GLOSSARY is effective, before semantic_cache builds its key. */
  onGlossary?: (stage: GlossaryHashStage) => void;
  /** Phase 6.2 D-21: lent to the query layer only while speculative retrieval can apply. */
  speculative?: SpeculativeSeam;
  /** QRY-01, QRY-03: told when a condense or HyDE prompt carried the terminology glossary. */
  onTerminologyPrompt?: () => void;  /** CAP-08 (D-40): told how the reference_resolve stage ended, before semantic_cache builds its key; never called while the switch is off. */
  onReference?: (stage: ReferenceHashStage) => void;
  /** LANG-11: the tenant's rollout chunking profiles, for the reference lookup's chunking override. */
  rolloutChunkingOverride?: Record<string, string>;
}

export interface QueryStagesOutput {
  referenced: ReferencedState | null;
  queryContext: TemporalQueryContext;
  queryLanguage: QueryLanguage | null;
  filters: RetrievalFilters;
  variants: QueryVariant[];
  /** D-11: the query layer's whole outcome; absent while the layer is off. */
  queryLayer?: QueryLayerOutcome;
  /** D-20: what the terminology stage applied to retrieval; null when it was disabled, skipped or not reached. */
  terminology: TerminologyOutcome | null;
  /** D-29: what the attribute stage hands the search stage; absent when it was disabled, skipped, not reached or resolved nothing. */
  attributes?: AttributeSearchInput;
  /** CAP-08: what reference_resolve found; absent while the switch is off, the stage disabled or skipped, or not reached. */
  references?: ReferenceResolveOutcome;
}

/** D-29: the search stage's attribute input: the soft list and the filters the one fallback round uses. */
export interface AttributeSearchInput {
  mode: 'hard' | 'soft';
  /** Documents the attr:0 list searches; empty adds no list. */
  softIds: string[];
  softWeight: number;
  /** The filters without the automatic hard ids; null when no automatic id was intersected (no fallback). */
  fallbackFilters: RetrievalFilters | null;
}

export const ATTRIBUTE_FILTER_TOO_BROAD = 'attribute_filter_too_broad';
export const ATTRIBUTE_LEXICON_TRUNCATED = 'attribute_lexicon_truncated';
export const ATTRIBUTE_LEXICON_UNAVAILABLE = 'attribute_lexicon_unavailable';
export const ATTRIBUTE_ALIAS_UNAVAILABLE = 'attribute_alias_unavailable';
export const ATTRIBUTE_EXPLICIT_REJECTED = 'attribute_explicit_rejected';

/** D-29: the ids the attribute stage applied; a rejected explicit filter matches nothing. */
export type AttributeStageOutcome =
  | { kind: 'rejected' }
  | {
      kind: 'resolved';
      resolution: AttributeResolution;
      /** Explicit ids (capped when too broad); null without an explicit filter. */
      explicitIds: string[] | null;
      /** Automatic hard ids intersected in hard mode; null otherwise. */
      automaticIds: string[] | null;
      softIds: string[];
    };

class AttributeResolveError extends Error {
  constructor() {
    super('[RAG Attributes] attribute resolution failed');
    this.name = 'AttributeResolveError';
  }
}

function hasExplicitAttributes(explicit: Record<string, readonly string[]> | undefined): boolean {
  return explicit !== undefined && Object.values(explicit).some((values) => values.length > 0);
}

function attributeCounts(value: AttributeStageOutcome): Record<string, number> {
  if (value.kind === 'rejected') {
    return { explicit_keys: 0, matched_keys: 0, alias_matches: 0, ambiguous: 0, explicit_ids: 0, hard_ids: 0, soft_ids: 0, too_broad: 0, lexicon_truncated: 0, explicit_rejected: 1 };
  }
  const { resolution } = value;
  return {
    explicit_keys: resolution.counts.explicitKeys,
    matched_keys: resolution.counts.matchedKeys,
    alias_matches: resolution.counts.aliasMatches,
    ambiguous: resolution.counts.ambiguous,
    explicit_ids: value.explicitIds?.length ?? 0,
    hard_ids: resolution.hardIds?.length ?? 0,
    soft_ids: value.softIds.length,
    too_broad: resolution.tooBroad ? 1 : 0,
    lexicon_truncated: resolution.lexiconTruncated ? 1 : 0,
    explicit_rejected: 0,
  };
}

function attributeDetail(value: AttributeStageOutcome): string | undefined {
  if (value.kind === 'rejected') return ATTRIBUTE_EXPLICIT_REJECTED;
  const { resolution } = value;
  const codes = [
    resolution.tooBroad ? ATTRIBUTE_FILTER_TOO_BROAD : undefined,
    resolution.lexiconTruncated ? ATTRIBUTE_LEXICON_TRUNCATED : undefined,
    resolution.lexiconUnavailable ? ATTRIBUTE_LEXICON_UNAVAILABLE : undefined,
    resolution.aliasUnavailable ? ATTRIBUTE_ALIAS_UNAVAILABLE : undefined,
  ].filter((code): code is string => code !== undefined);
  return codes.length > 0 ? codes.join(';') : undefined;
}

/** D-29: the document ids the attribute stage applied; undefined when it applied none. */
function attributeIdsOf(applied: AttributeStageOutcome | null): string[] | undefined {
  if (applied === null) return undefined;
  if (applied.kind === 'rejected') return [];
  return intersectIds(applied.explicitIds, applied.automaticIds) ?? undefined;
}

function intersectIds(a: readonly string[] | null, b: readonly string[] | null): string[] | null {
  if (a === null) return b === null ? null : [...b];
  if (b === null) return [...a];
  const keep = new Set(b);
  return a.filter((id) => keep.has(id));
}

/**
 * D-29: the attribute stage on the standalone query. Without an explicit filter a failure or timeout records skipped and the request
 * continues unfiltered; with one it fails the request (never widened). An unknown explicit key matches nothing. Detail and counts carry
 * fixed codes and counts only (D-37).
 */
export async function runAttributeResolveStage(args: {
  standalone: string;
  scope: TenantScope;
  /** The request's access filter; absent reads scopeAccessFilter(scope). */
  access?: ScopeAccessFilter;
  explicit: Record<string, readonly string[]> | undefined;
  mode: 'hard' | 'soft';
  spec: StageSpec;
  signal: AbortSignal;
  collector: TraceCollector;
}): Promise<AttributeStageOutcome | null> {
  const explicitPresent = hasExplicitAttributes(args.explicit);
  const outcome = await runStage(
    { ...args.spec, onFail: explicitPresent ? 'throw' : 'skip' },
    args.signal,
    async (stageSignal): Promise<AttributeStageOutcome> => {
      let resolution: AttributeResolution;
      try {
        resolution = await resolveAttributeFilter(args.scope, args.standalone, explicitPresent ? args.explicit : null, {
          signal: stageSignal,
          access: args.access ?? scopeAccessFilter(args.scope),
        });
      } catch (error) {
        if (error instanceof AttributeFilterError) return { kind: 'rejected' };
        if (stageSignal.aborted) throw error;
        throw explicitPresent ? new AttributeResolveError() : error;
      }
      // Automatic resolution that could not read the tenant's values is a failure of this stage, not an empty match.
      if (resolution.lexiconUnavailable && !explicitPresent) throw new AttributeResolveError();
      const explicitIds = explicitPresent ? (resolution.explicitIds ?? resolution.explicitCappedIds ?? []) : null;
      const automaticIds = args.mode === 'hard' ? resolution.hardIds : null;
      const softIds =
        args.mode === 'soft' && resolution.hardIds
          ? [...new Set([...resolution.softIds, ...resolution.hardIds])].sort()
          : [...resolution.softIds];
      return { kind: 'resolved', resolution, explicitIds, automaticIds, softIds };
    },
    args.collector,
    { detail: attributeDetail, counts: attributeCounts },
  );
  return outcome.skipped ? null : outcome.value;
}

/** D-20: the matches and version applied to retrieval, plus the expansion the search group turns into the term:0 list. */
export interface TerminologyOutcome {
  matches: TerminologyMatch[];
  version: string;
  expansionTokens: string[];
  /** D-16: factor on the lexical leg weight in force for the term:0 list. */
  expansionWeight: number;
  capped: boolean;
  /** D-31: whether the term:0 list is searched; false when it has no tokens or the protected variants fill max_searches. */
  termSearch: boolean;
  /** D-18: factor on the dense leg weight in force for the terminology variant's dense list. */
  denseWeight: number;
  /** D-34: rerank-input places term:0-only hits may take; 0 turns the reservation off. */
  reserveSlots: number;
}

function terminologyDetail(value: TerminologyOutcome): string {
  return `matches=${value.matches.length} tokens=${value.expansionTokens.length} capped=${value.capped} version=${value.version}`;
}

function terminologyCounts(value: TerminologyOutcome, versions: { shared: number; workspace: number }): Record<string, number> {
  return {
    matches: value.matches.length,
    tokens: value.expansionTokens.length,
    capped: value.capped ? 1 : 0,
    shared_version: versions.shared,
    workspace_version: versions.workspace,
  };
}

/**
 * D-15: the terminology stage on the standalone query only. A load failure or a timeout records skipped (the request is then
 * degraded by deriveStatus); the detail and counts never carry query, variant or canonical text (D-21).
 */
export async function runTerminologyStage(args: {
  standalone: string;
  scope: TenantScope;
  spec: StageSpec;
  signal: AbortSignal;
  collector: TraceCollector;
}): Promise<TerminologyOutcome | null> {
  const params = terminologyParams();
  const versions = { shared: 0, workspace: 0 };
  const outcome = await runStage(
    args.spec,
    args.signal,
    async (stageSignal): Promise<TerminologyOutcome> => {
      const { dictionary, matcher } = await terminologyMatcherFor(args.scope, { signal: stageSignal, minHanChars: params.min_han_chars });
      versions.shared = dictionary.sharedVersion;
      versions.workspace = dictionary.workspaceVersion;
      const expansion = expandMatches(args.standalone, matcher.match(args.standalone), params);
      return {
        matches: expansion.matches,
        version: dictionary.version,
        expansionTokens: expansion.tokens,
        expansionWeight: params.expansion_weight,
        capped: expansion.capped,
        termSearch: expansion.tokens.length > 0,
        denseWeight: params.dense_weight,
        reserveSlots: params.reserve_slots,
      };
    },
    args.collector,
    { detail: terminologyDetail, counts: (value) => terminologyCounts(value, versions) },
  );
  return outcome.skipped ? null : outcome.value;
}

/** D-18: the standalone query with each matched surface replaced by its canonical; null when nothing changed. */
function terminologyVariant(standalone: string, outcome: TerminologyOutcome, language: string | null): QueryVariant | null {
  if (outcome.matches.length === 0) return null;
  const normalized = normalizeLexical(standalone);
  const text = substituteCanonicals(normalized, outcome.matches).trim();
  if (text === '' || text === normalized.trim()) return null;
  return { text, language, kind: 'terminology', legs: 'dense' };
}

const PROTECTED_KINDS: ReadonlySet<QueryVariantKind> = new Set(['original', 'condensed', 'history_fallback', 'translated', 'sub_question']);
const MULTI_QUERY_KINDS: ReadonlySet<QueryVariantKind> = new Set(['expanded', 'hyde']);

/** D-31 (3): the cuts are counts on the stage's own record; the record was written before the variant list was final. */
function recordTerminologyCuts(collector: Collector, cuts: { search_cut: 0 | 1; variant_cut: 0 | 1 }): void {
  const record = collector
    .stages()
    .reverse()
    .find((row) => row.name === 'terminology' && row.status === 'ok');
  if (!record) return;
  record.counts = { ...(record.counts ?? {}), ...cuts };
  if (cuts.search_cut === 1 || cuts.variant_cut === 1) record.detail = record.detail ? `${record.detail} cut=cap` : 'cut=cap';
}

/** D-04: the layer runs only when the configuration turned it on (v2 only); an eval request can switch it off, never on. */
function queryLayerActive(config: RagConfig, profile: Profile, overrides: StageOverrides | undefined): boolean {
  if (!config.queryLayer.enabled) return false;
  return !(profile === 'eval' && overrides?.queryLayer?.enabled === false);
}

const HANDLED_BY_QUERY_LAYER = 'handled_by_query_layer';

function analyzeDetail(context: TemporalQueryContext, now: number): string | undefined {
  const range = timeframeToDateRange(context.timeframe, new Date(now));
  if (!range) return undefined;
  return `derived_date_range=${range.from}..${range.to} applied=false`;
}

function referencedDocumentIds(referenced: ReferencedState | null): string[] {
  if (!referenced) return [];
  return referenced.usedDocuments.map((doc) => doc.id);
}

export async function runQueryStages(ctx: QueryStagesInput): Promise<QueryStagesOutput> {
  const { input, scope, config, profile, signal, collector, stageOverrides } = ctx;
  const spec = (name: StageName, onFail: StageSpec['onFail']) => stageSpec(config, profile, name, onFail, stageOverrides);

  const referenced = await runRefsStage(input, scope, spec('refs', 'skip'), collector, ctx.access ?? scopeAccessFilter(scope));

  const analysis = await runStage(
    spec('analyze', 'skip'),
    signal,
    () => legacyAnalyze(input.query),
    collector,
    { detail: (value) => analyzeDetail(value, evalReferenceNow(input, getRagDeps().now)) },
  );
  const queryContext = analysis.skipped ? defaultQueryContext() : analysis.value;
  const language = queryLanguage(input.query);

  // D-15: after the last query transform and before semantic_cache and embed, on the standalone query only.
  let terminology: TerminologyOutcome | null = null;
  let terminologyRan = false;
  let terminologyStandalone = input.query;
  // D-29: the attribute stage runs right after the terminology stage, in the same closure, so semantic_cache keys on its state.
  let attributeOutcome: AttributeStageOutcome | null = null;
  const attributeMode = config.v2.attributeFilter;
  // CAP-08: what reference_resolve found, kept for the search group (plan 09-15).
  let referenceOutcome: ReferenceResolveOutcome | null = null;
  // The filters before the query layer's date range; the reference lookup and the search stage read the same document ids.
  const baseFilters = (attributeDocumentIds: string[] | undefined): RetrievalFilters =>
    buildRetrievalFilters({
      explicit: input.retrievalFilters,
      referencedDocumentIds: referencedDocumentIds(referenced),
      ...(config.effectiveDates ? { effectiveOn: effectiveOnFor(config, evalReferenceNow(input, getRagDeps().now), effectiveAsOf(config, profile, input.retrievalFilters, input.channel).asOf) } : {}),
      ...(attributeDocumentIds !== undefined ? { attributeDocumentIds } : {}),
    });
  const terminologyStage = async (standalone: string): Promise<void> => {
    terminologyRan = true;
    terminologyStandalone = standalone;
    const termSpec = spec('terminology', 'skip');
    const outcome = await runTerminologyStage({ standalone, scope, spec: termSpec, signal, collector });
    terminology = outcome;
    ctx.onTerminology?.(termSpec.enabled ? { enabled: true, version: outcome?.version ?? null } : { enabled: false });

    const attrSpec = spec('attribute_resolve', 'skip');
    if (!attrSpec.enabled || attributeMode === 'off') {
      await runStage({ ...attrSpec, enabled: false }, signal, () => undefined, collector);
      ctx.onAttributeFilter?.({ enabled: false });
    } else {
      attributeOutcome = await runAttributeResolveStage({
        standalone,
        scope,
        access: ctx.access ?? scopeAccessFilter(scope),
        explicit: input.retrievalFilters?.attributes,
        mode: attributeMode,
        spec: attrSpec,
        signal,
        collector,
      });
      const state =
        attributeOutcome === null
          ? ATTRIBUTE_STATE_SKIPPED
          : attributeOutcome.kind === 'rejected'
            ? ATTRIBUTE_EXPLICIT_REJECTED
            : (attributeOutcome.resolution.stateDigest ?? ATTRIBUTE_STATE_NONE);
      ctx.onAttributeFilter?.({ enabled: true, state });
    }

    // D-40, D-41, D-48: after the attribute stage and before semantic_cache; only here, so the switch off writes no record.
    if (config.v2.referenceKeys && (profile === 'chat' || profile === 'embed' || profile === 'eval')) {
      const refSpec = spec('reference_resolve', 'skip');
      if (!refSpec.enabled) {
        await runStage(refSpec, signal, () => undefined, collector);
        ctx.onReference?.({ enabled: false });
        return;
      }
      const lookupFilters = baseFilters(attributeIdsOf(attributeOutcome as AttributeStageOutcome | null));
      const versions = effectiveVersionScope(config, profile, input.retrievalFilters?.versionScope, input.channel);
      const chunkingOverride = requestChunkingOverride(profile, stageOverrides?.retrievalOverrides, ctx.rolloutChunkingOverride);
      const outcome = await runReferenceResolveStage({
        standalone,
        original: input.query,
        scope,
        access: ctx.access ?? scopeAccessFilter(scope),
        ...(versions.scope !== 'current' ? { versionScope: versions.scope } : {}),
        ...(lookupFilters.effectiveOn ? { effectiveOn: lookupFilters.effectiveOn } : {}),
        ...(lookupFilters.documentIds ? { documentIds: lookupFilters.documentIds } : {}),
        ...(chunkingOverride ? { chunkingOverride } : {}),
        spec: refSpec,
        signal,
        collector,
      });
      referenceOutcome = outcome !== null && outcome.kind !== 'timeout' ? outcome : null;
      const state =
        outcome === null || outcome.kind === 'timeout' ? REFERENCE_STATE_SKIPPED : (outcome.stateDigest ?? REFERENCE_STATE_NONE);
      ctx.onReference?.({ enabled: true, state });
    }
  };

  let queryLayer: QueryLayerOutcome | undefined;
  if (queryLayerActive(config, profile, stageOverrides)) {
    const { runQueryLayer } = await import('../../query/run-layer');
    queryLayer = await runQueryLayer({
      input,
      config,
      profile,
      signal,
      collector,
      stageOverrides,
      scope,
      ...(ctx.access ? { access: ctx.access } : {}),
      ...(ctx.cache ? { cache: ctx.cache } : {}),
      afterTransforms: terminologyStage,
      ...(ctx.onGlossary ? { onGlossary: ctx.onGlossary } : {}),
      // D-21: the filters the search stage will send before the attribute stage has run; adoption checks they did not change.
      ...(ctx.speculative
        ? {
            speculative: {
              ...ctx.speculative,
              filtersFor: (range) => {
                const built = buildRetrievalFilters({
                  explicit: input.retrievalFilters,
                  referencedDocumentIds: referencedDocumentIds(referenced),
                  ...(config.effectiveDates ? { effectiveOn: effectiveOnFor(config, evalReferenceNow(input, getRagDeps().now), effectiveAsOf(config, profile, input.retrievalFilters, input.channel).asOf) } : {}),
                });
                return range ? mergeLayerDateRange(built, range) : built;
              },
            },
          }
        : {}),
      ...(ctx.onTerminologyPrompt ? { onTerminologyPrompt: ctx.onTerminologyPrompt } : {}),
    });
  }

  let translated: TranslatedQuery[] = [];
  if (queryLayer?.handledTranslate) {
    // The trace keys stages by name: when the layer ran translate itself, its record is the one that stays.
    if (!collector.stages().some((record) => record.name === 'translate')) {
      const at = collector.now();
      collector.record({ name: 'translate', status: 'disabled', reason: 'disabled', startedAt: at, endedAt: at, detail: HANDLED_BY_QUERY_LAYER });
    }
  } else {
    const translator = config.monolingual ? NONE_TRANSLATOR : getTranslator();
    const translation = await runStage(
      spec('translate', 'skip'),
      signal,
      (stageSignal) => translator.translate(input.query, { signal: stageSignal, sourceLanguage: language }),
      collector,
      { detail: () => (translator.name === NONE_TRANSLATOR_NAME ? 'translator_none' : undefined) },
    );
    if (!translation.skipped) translated = translation.value;
  }

  // The layer runs the stage after its parallel group; without the layer (or when it stood down early) it runs here, after translate.
  if (!terminologyRan && queryLayer?.shortCircuit?.kind !== 'small_talk') await terminologyStage(input.query);

  const applied = attributeOutcome as AttributeStageOutcome | null;
  const attributeIds = attributeIdsOf(applied);
  const filtersWith = (attributeDocumentIds: string[] | undefined): RetrievalFilters => {
    const built = baseFilters(attributeDocumentIds);
    return queryLayer?.dateRange ? mergeLayerDateRange(built, queryLayer.dateRange) : built;
  };
  const filters = filtersWith(attributeIds);
  let attributes: AttributeSearchInput | undefined;
  if (applied?.kind === 'resolved' && (applied.automaticIds !== null || applied.softIds.length > 0)) {
    attributes = {
      mode: attributeMode === 'soft' ? 'soft' : 'hard',
      softIds: applied.softIds,
      softWeight: attributeFilterConfig().soft_weight,
      fallbackFilters: applied.automaticIds !== null ? filtersWith(applied.explicitIds ?? undefined) : null,
    };
  }

  const provided = [...(queryLayer?.variants ?? []), ...(input.queryVariants ?? [])];
  // D-18, D-19: the dense variant needs its switch and never runs in voice. TS narrows `terminology` to null across the closure.
  const term = terminology as TerminologyOutcome | null;
  const termVariant = term && terminologyDenseFor(config, profile) ? terminologyVariant(terminologyStandalone, term, language) : null;
  let termSearch = term ? term.termSearch && config.v2.lexicalSearch && getV2StartupVerdict().icuAvailable : false;
  let searchCut: 0 | 1 = 0;

  // D-08: the layer's max_searches and group limits replace the Phase 4 cap of three; every cut is recorded on the plan.
  let limits: VariantLimits = PHASE4_VARIANT_LIMITS;
  if (queryLayer) {
    const queryParams = effectiveQueryParams(profile, profile === 'eval' ? stageOverrides?.queryLayer?.queryParams : undefined);
    limits = queryLayerVariantLimits(queryParams);
    if (term) {
      // D-31: term:0 and the terminology variant count against max_searches and the multi-query limit; protected variants never move.
      const protectedSet = buildQueryVariantSet(
        input.query,
        language,
        translated,
        provided.filter((variant) => PROTECTED_KINDS.has(variant.kind)),
        limits,
      );
      const budget = terminologyBudget({
        protectedCount: protectedSet.variants.length,
        multiQuery: [
          ...(termVariant && !protectedSet.variants.some((variant) => textKey(variant.text) === textKey(termVariant.text)) ? [termVariant] : []),
          ...provided.filter((variant) => MULTI_QUERY_KINDS.has(variant.kind)),
        ],
        termSearch,
        maxSearches: queryParams.max_searches,
        maxMultiQuery: queryParams.max_llm_variants,
      });
      limits = { ...limits, cap: budget.variantCap };
      termSearch = budget.termSearch;
      searchCut = budget.search_cut;
    }
  }
  const { variants, cuts, terminologyCut } = buildQueryVariantSet(input.query, language, translated, provided, limits, termVariant);
  if (queryLayer?.plan && cuts.length > 0) {
    queryLayer = { ...queryLayer, plan: { ...queryLayer.plan, skipped: [...(queryLayer.plan.skipped ?? []), ...cuts] } };
  }
  if (term) {
    terminology = { ...term, termSearch };
    recordTerminologyCuts(collector, { search_cut: searchCut, variant_cut: terminologyCut ? 1 : 0 });
  }

  return {
    referenced,
    queryContext,
    queryLanguage: language,
    filters,
    variants,
    ...(queryLayer ? { queryLayer } : {}),
    terminology,
    ...(attributes ? { attributes } : {}),
    ...(referenceOutcome ? { references: referenceOutcome as ReferenceResolveOutcome } : {}),
  };
}