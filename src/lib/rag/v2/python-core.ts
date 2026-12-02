import { assertExternalAccess } from '../backend/external';
import { denseScanArgs } from '../backend/pgvector';
import { resolveRetrievalBackend } from '../backend/factory';
import { sourceRecheckDecision } from '../backend/source-recheck';
import type { BackendSearchRequest, RankedHit, RetrievalFilters } from '../backend/types';
import type { DedupeCounts } from '../fusion/dedupe';
import type { FusedHit } from '../fusion/rrf';
import { StageError, stageSpec } from '../pipeline';
import { effectiveVersionScope } from '../query/filters';
import { scopeAccessFilter } from '../tenant/access';
import { scopeKey } from '../tenant/scope';
import { sanitizeStageCounts, type TraceCollector } from '../trace/collector';
import type { QueryVariant, StageRunStatus } from '../types';
import { requestChunkingOverride } from './overrides';
import { variantSearchRequest } from './port';
import { getV2StartupVerdict } from './startup';
import { hasBindingWork } from './stages/binding-legs';
import { backendAttributes, lexicalScoringArg, VERSIONS_IGNORED, type SearchStagesInput, type SearchStagesOutput } from './stages/search';
import { hasTranslationWork } from './translation-legs';

// Phase 8 stage 1 (D-31): the eval-only hand-off of the search, fuse and dedupe stages to the Python retrieval core. TS keeps
// embedding, tokenizing, refusal and context; there is no fallback to runSearchStages, so a Python arm never shows equality it did
// not compute.

type IterativeScan = 'off' | 'relaxed_order' | 'strict_order';

export interface RetrievalCoreFilters {
  current_only: true;
  date_range?: { from?: string; to?: string; include_undated?: boolean };
  sources?: string[];
  document_ids?: string[];
  doc_types?: string[];
  languages?: string[];
  invoice?: { supplier?: string; amount_min?: number; amount_max?: number; currency?: string };
  scopes?: string[];
  scopes_include_untagged?: true;
  effective_on?: string;
}

export interface RetrievalCoreVariant {
  index: number;
  embedding_profile_id: string;
  dense_vector: number[] | null;
  lexical_tokens: string[];
  lexical_languages: string[] | null;
  dense_limit: number;
  lexical_limit: number;
  dense_factor: number;
  filters: RetrievalCoreFilters;
  chunking_profile_override: Record<string, string> | null;
  version_scope: 'current' | 'all' | { from?: string; to?: string } | null;
  identifiers_norm: string[] | null;
}

/** POST /v1/eval/retrieve-core request body (rag_sidecar.retrieval.models.CoreRequest). */
export interface RetrievalCoreRequest {
  tenant_key: string;
  access: { mode: 'off' | 'admin_all' | 'keys'; keys: string[] };
  scan: {
    iterative_scan: IterativeScan;
    exact_scan_cutoff: number;
    forced?: { access_exact_cutoff: number; access_iterative_scan: IterativeScan };
  };
  params: { rrf_k: number; leg_weight_dense: number; leg_weight_lexical: number; rerank_input_cap: number; dedupe_by_parent: boolean };
  timeouts_ms: { search: number; fuse: number; dedupe: number };
  variants: RetrievalCoreVariant[];
}

export interface RetrievalCoreHit {
  rank: number;
  chunk_id: string;
  document_id: string;
  parent_id: string | null;
  content: string;
  metadata: Record<string, unknown>;
  chunk_index: number | null;
  section_path: string[];
  chunk_kind: string | null;
  similarity: number | null;
  lexical_score: number | null;
  doc_type: string | null;
  language: string | null;
  document: { filename: string; created_at: string | null; metadata: Record<string, unknown>; content_preview: string };
  dup_cluster_id?: string;
  is_current?: boolean;
  document_version?: number;
}

export interface RetrievalCoreStage {
  name: 'search' | 'fuse' | 'dedupe';
  status: StageRunStatus;
  reason?: 'failed' | 'timeout' | 'aborted' | 'disabled';
  started_ms: number;
  ended_ms: number;
  candidates_in: number | null;
  candidates_out: number | null;
  counts?: Record<string, number>;
  detail?: string;
}

/** POST /v1/eval/retrieve-core reply (rag_sidecar.retrieval.models.CoreResult). */
export interface RetrievalCoreReply {
  fused_hits: Array<{ hit: RetrievalCoreHit; score: number; ranks: Record<string, number> }>;
  dedupe_counts: DedupeCounts;
  dense_modes: Array<'ann' | 'exact' | null>;
  stages: RetrievalCoreStage[];
  rpc_calls: number;
}

/** Eval harness only (RagDeps.retrievalCore); absent in production. */
export type RetrievalCoreDelegate = (request: RetrievalCoreRequest, ctx: { signal: AbortSignal }) => Promise<RetrievalCoreReply>;

/**
 * The closed refusal list (plan 08-04): the 17 conditions a member of SearchStagesInput drives, then the 8 the configuration drives,
 * in the order assertStage1Supported checks them. Stage 4 gives every code a disposition; a code leaves only when Python performs it.
 */
export const PYTHON_CORE_UNSUPPORTED_CODES = [
  'filters_missing',
  'multiple_variants',
  'variant_kind',
  'variant_filters',
  'version_scope',
  'bindings',
  'search_delegate',
  'translations',
  'terminology',
  'lexical_options',
  'attributes',
  'speculative',
  'track_standalone',
  'track_translated',
  'max_searches',
  'rollout',
  'stage_overrides',
  'backend_not_pgvector',
  'lexical_search',
  'lexical_scoring',
  'identifier_filter',
  'table_lookup',
  'exact_id_lookup',
  'source_recheck',
  'stage_disabled',
] as const;

export type PythonCoreUnsupportedCode = (typeof PYTHON_CORE_UNSUPPORTED_CODES)[number];

/** How the seam treats one member of SearchStagesInput: sent (or used) as it is, inert in stage 1, or refused with these codes. */
export type SearchInputDisposition = 'sent' | 'inert' | readonly PythonCoreUnsupportedCode[];

/**
 * Every member of SearchStagesInput, classified. A member added to SearchStagesInput fails the type check here until it is
 * classified; the seam test compares the keys with the interface in the source file.
 */
export const SEARCH_INPUT_DISPOSITION = {
  input: 'sent',
  scope: 'sent',
  config: 'sent',
  profile: 'sent',
  params: 'sent',
  embedding: 'sent',
  signal: 'sent',
  collector: 'sent',
  stageOverrides: ['stage_overrides', 'stage_disabled'],
  variants: ['multiple_variants', 'variant_kind', 'variant_filters', 'version_scope'],
  variantEmbeddings: 'sent',
  filters: ['filters_missing'],
  trackStandalone: ['track_standalone'],
  trackTranslated: ['track_translated'],
  bindings: ['bindings'],
  searchDelegate: ['search_delegate'],
  translations: ['translations'],
  terminology: ['terminology'],
  terminologyDenseWeight: 'inert',
  lexical: ['lexical_options'],
  attributes: ['attributes'],
  access: 'sent',
  maxSearches: ['max_searches'],
  speculative: ['speculative'],
  rolloutChunkingOverride: ['rollout'],
  rolloutDetail: ['rollout'],
} as const satisfies Record<keyof SearchStagesInput, SearchInputDisposition>;

/** The request needs a branch of runSearchStages the stage-1 Python core does not perform; nothing was sent. */
export class PythonCoreUnsupportedError extends Error {
  readonly code: PythonCoreUnsupportedCode;

  constructor(code: PythonCoreUnsupportedCode) {
    super(`[RAG Python Core] unsupported: ${code}`);
    this.name = 'PythonCoreUnsupportedError';
    this.code = code;
  }
}

/** The worker's reply does not have the shape of a core result. */
export class PythonCoreReplyError extends Error {
  constructor(reason: string) {
    super(`[RAG Python Core] invalid reply: ${reason}`);
    this.name = 'PythonCoreReplyError';
  }
}

export const PYTHON_RUNTIME_STAGE = 'python_runtime';
const CORE_STAGE_NAMES = ['search', 'fuse', 'dedupe'] as const;

function variantScopeIgnored(ctx: SearchStagesInput, variant: QueryVariant): boolean {
  return variant.versionScope !== undefined && effectiveVersionScope(ctx.config, ctx.profile, variant.versionScope, ctx.input.channel).ignored;
}

/** As runSearchStages reads them: a variant's own version scope that TS ignores (P-35) is dropped. */
function requestVariants(ctx: SearchStagesInput): QueryVariant[] {
  return (ctx.variants ?? [{ text: ctx.input.query, language: null, kind: 'original' as const }]).map((variant) => {
    if (!variantScopeIgnored(ctx, variant)) return variant;
    const { versionScope: _ignored, ...rest } = variant;
    return rest;
  });
}

/** TS adds versions_ignored to the detail of a search that ran (ok or degraded), never to a failed one. */
function searchDetail(stage: RetrievalCoreStage, versionsIgnored: boolean): string | undefined {
  if (stage.name !== 'search' || !versionsIgnored || (stage.status !== 'ok' && stage.status !== 'degraded')) return stage.detail;
  return [stage.detail, VERSIONS_IGNORED].filter((part): part is string => part !== undefined && part.length > 0).join(';');
}

function refuse(code: PythonCoreUnsupportedCode): never {
  throw new PythonCoreUnsupportedError(code);
}

/**
 * The closed refusal list (PYTHON_CORE_UNSUPPORTED_CODES, in this order): every branch of runSearchStages other than the per-variant search, list
 * building, RRF and dedupe of one original variant on pgvector. A condition is refused whenever TS would run or record something for it.
 */
export function assertStage1Supported(ctx: SearchStagesInput): void {
  const { input, config, profile, stageOverrides } = ctx;
  const variants = requestVariants(ctx);
  const variant = variants[0];

  if (ctx.filters === undefined) refuse('filters_missing');
  if (variants.length !== 1 || !variant) refuse('multiple_variants');
  if (variant.kind !== 'original') refuse('variant_kind');
  if (variant.filters !== undefined && variant.filterApplied === true) refuse('variant_filters');
  const versions = effectiveVersionScope(config, profile, input.retrievalFilters?.versionScope, input.channel);
  // An ignored ask (RAG_VERSION_SCOPE off) reads the current versions and only adds versions_ignored; requestVariants drops an
  // ignored variant scope. A scope TS honours reads superseded versions, which stage 1 does not perform.
  if (versions.scope !== 'current' || variant.versionScope !== undefined) refuse('version_scope');
  if (ctx.bindings && hasBindingWork(ctx.bindings.plan)) refuse('bindings');
  if (ctx.searchDelegate !== undefined) refuse('search_delegate');
  if (hasTranslationWork(ctx.translations)) refuse('translations');
  if (ctx.terminology !== undefined && ctx.terminology !== null) refuse('terminology');
  if (ctx.lexical !== undefined) refuse('lexical_options');
  if (ctx.attributes !== undefined) refuse('attributes');
  if (ctx.speculative !== undefined) refuse('speculative');
  if (ctx.trackStandalone) refuse('track_standalone');
  if (ctx.trackTranslated) refuse('track_translated');
  if (ctx.maxSearches !== undefined) refuse('max_searches');
  if (ctx.rolloutChunkingOverride !== undefined || ctx.rolloutDetail !== undefined) refuse('rollout');
  if (stageOverrides?.retrievalOverrides !== undefined || input.stageOverrides?.retrievalOverrides !== undefined) refuse('stage_overrides');

  const resolved = resolveRetrievalBackend(profile, config, stageOverrides?.retrievalOverrides);
  if (resolved.choice !== 'pgvector' || resolved.backend.id !== 'pgvector') refuse('backend_not_pgvector');
  if (config.v2.lexicalSearch) refuse('lexical_search');
  if (lexicalScoringArg(config).lexicalScoring !== undefined) refuse('lexical_scoring');
  if (config.v2.identifierFilter) refuse('identifier_filter');
  if (config.v2.tableLookup) refuse('table_lookup');
  if (config.exactIdLookup) refuse('exact_id_lookup');
  if (sourceRecheckDecision('pgvector', config.sourceRecheck).run) refuse('source_recheck');
  for (const name of CORE_STAGE_NAMES) {
    if (!stageSpec(config, profile, name, name === 'dedupe' ? 'skip' : 'throw', stageOverrides).enabled) refuse('stage_disabled');
  }
}

function wireFilters(filters: RetrievalFilters): RetrievalCoreFilters {
  const out: RetrievalCoreFilters = { current_only: true };
  if (filters.dateRange) {
    out.date_range = {
      ...(filters.dateRange.from !== undefined ? { from: filters.dateRange.from } : {}),
      ...(filters.dateRange.to !== undefined ? { to: filters.dateRange.to } : {}),
      ...(filters.dateRange.includeUndated !== undefined ? { include_undated: filters.dateRange.includeUndated } : {}),
    };
  }
  if (filters.sources !== undefined) out.sources = [...filters.sources];
  if (filters.documentIds !== undefined) out.document_ids = [...filters.documentIds];
  if (filters.docTypes !== undefined) out.doc_types = [...filters.docTypes];
  if (filters.languages !== undefined) out.languages = [...filters.languages];
  if (filters.invoice) {
    const invoice = filters.invoice;
    out.invoice = {
      ...(invoice.supplier !== undefined ? { supplier: invoice.supplier } : {}),
      ...(invoice.amountMin !== undefined ? { amount_min: invoice.amountMin } : {}),
      ...(invoice.amountMax !== undefined ? { amount_max: invoice.amountMax } : {}),
      ...(invoice.currency !== undefined ? { currency: invoice.currency } : {}),
    };
  }
  if (filters.scopes !== undefined) out.scopes = [...filters.scopes];
  if (filters.scopesIncludeUntagged === true) out.scopes_include_untagged = true;
  if (filters.effectiveOn !== undefined) out.effective_on = filters.effectiveOn;
  return out;
}

function wireVariant(index: number, request: BackendSearchRequest, denseFactor: number): RetrievalCoreVariant {
  return {
    index,
    embedding_profile_id: request.embeddingProfileId,
    dense_vector: request.denseVector,
    lexical_tokens: [...request.lexicalTokens],
    lexical_languages: request.lexicalLanguages,
    dense_limit: request.denseLimit,
    lexical_limit: request.lexicalLimit,
    dense_factor: denseFactor,
    filters: wireFilters(request.filters),
    chunking_profile_override: request.chunkingProfileOverride ?? null,
    version_scope: request.versionScope ?? null,
    identifiers_norm: request.identifiersNorm ?? null,
  };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Structural check, fail closed; the generated schema replaces it with plan 08-08. */
function checkReply(reply: unknown): RetrievalCoreReply {
  if (!isObject(reply)) throw new PythonCoreReplyError('not_an_object');
  if (!Array.isArray(reply.fused_hits)) throw new PythonCoreReplyError('fused_hits');
  for (const row of reply.fused_hits) {
    if (!isObject(row) || !isObject(row.hit) || !isObject(row.ranks)) throw new PythonCoreReplyError('fused_hit');
    const hit = row.hit;
    if (typeof hit.chunk_id !== 'string' || typeof hit.document_id !== 'string') throw new PythonCoreReplyError('hit_ids');
    if (!isFiniteNumber(row.score)) throw new PythonCoreReplyError('score');
    if (!isFiniteNumber(hit.rank)) throw new PythonCoreReplyError('rank');
    if (hit.similarity !== null && !isFiniteNumber(hit.similarity)) throw new PythonCoreReplyError('similarity');
    if (hit.lexical_score !== null && !isFiniteNumber(hit.lexical_score)) throw new PythonCoreReplyError('lexical_score');
    if (!isObject(hit.document) || !Array.isArray(hit.section_path) || !isObject(hit.metadata)) throw new PythonCoreReplyError('hit_shape');
    if (Object.values(row.ranks).some((rank) => !isFiniteNumber(rank))) throw new PythonCoreReplyError('ranks');
  }
  const counts = reply.dedupe_counts;
  if (!isObject(counts) || !['candidates_in', 'deduped', 'rerank_input', 'capped_from'].every((key) => isFiniteNumber(counts[key]))) {
    throw new PythonCoreReplyError('dedupe_counts');
  }
  if (!Array.isArray(reply.dense_modes)) throw new PythonCoreReplyError('dense_modes');
  if (!Array.isArray(reply.stages) || reply.stages.length !== CORE_STAGE_NAMES.length) throw new PythonCoreReplyError('stages');
  reply.stages.forEach((stage, index) => {
    if (!isObject(stage) || stage.name !== CORE_STAGE_NAMES[index]) throw new PythonCoreReplyError('stage_name');
    if (typeof stage.status !== 'string' || !isFiniteNumber(stage.started_ms) || !isFiniteNumber(stage.ended_ms)) {
      throw new PythonCoreReplyError('stage_record');
    }
  });
  if (!isFiniteNumber(reply.rpc_calls)) throw new PythonCoreReplyError('rpc_calls');
  return reply as unknown as RetrievalCoreReply;
}

function toRankedHit(hit: RetrievalCoreHit): RankedHit {
  return {
    rank: hit.rank,
    chunkId: hit.chunk_id,
    documentId: hit.document_id,
    parentId: hit.parent_id,
    content: hit.content,
    metadata: hit.metadata,
    chunkIndex: hit.chunk_index,
    sectionPath: hit.section_path,
    chunkKind: hit.chunk_kind,
    similarity: hit.similarity,
    lexicalScore: hit.lexical_score,
    docType: hit.doc_type,
    language: hit.language,
    document: {
      filename: hit.document.filename,
      createdAt: hit.document.created_at,
      metadata: hit.document.metadata,
      contentPreview: hit.document.content_preview,
    },
    ...(hit.dup_cluster_id !== undefined ? { dupClusterId: hit.dup_cluster_id } : {}),
    ...(hit.is_current !== undefined ? { isCurrent: hit.is_current } : {}),
    ...(hit.document_version !== undefined ? { documentVersion: hit.document_version } : {}),
  };
}

/**
 * D-05: the check the pgvector backend runs before any SQL (the request's filter must be the one its scope resolves to), run on every
 * variant request before anything reaches the worker. A mismatch fails the search stage as runStage records a failed search in TS.
 */
async function assertRequestAccess(requests: readonly BackendSearchRequest[], collector: TraceCollector): Promise<void> {
  const startedAt = collector.now();
  try {
    for (const request of requests) await assertExternalAccess(request, 'hybrid_search_chunks');
  } catch (error) {
    collector.record({ name: 'search', status: 'error', reason: 'failed', startedAt, endedAt: collector.now(), candidatesIn: null });
    throw new StageError('search', 'failed', error);
  }
}

export async function runPythonRetrievalCore(ctx: SearchStagesInput, delegate: RetrievalCoreDelegate): Promise<SearchStagesOutput> {
  assertStage1Supported(ctx);
  const { input, scope, config, profile, params, embedding, signal, collector, stageOverrides } = ctx;
  const variants = requestVariants(ctx);
  const access = ctx.access ?? scopeAccessFilter(scope);
  const filters = ctx.filters as RetrievalFilters;
  const resolved = resolveRetrievalBackend(profile, config, stageOverrides?.retrievalOverrides);
  const chunkingOverride = requestChunkingOverride(profile, stageOverrides?.retrievalOverrides, ctx.rolloutChunkingOverride);
  const verdict = getV2StartupVerdict();
  const lexicalEnabled = config.v2.lexicalSearch && verdict.icuAvailable;
  const versionsIgnored = effectiveVersionScope(config, profile, input.retrievalFilters?.versionScope, input.channel).ignored;

  const searchRequests = variants.map((variant, index) =>
    variantSearchRequest({
      scope,
      variant,
      embedding: ctx.variantEmbeddings?.[index] ?? embedding,
      filters,
      pool: params.candidate_pool_size,
      lexicalEnabled,
      signal,
      chunkingProfileOverride: chunkingOverride,
      access,
    }),
  );
  await assertRequestAccess(searchRequests, collector);
  const wireVariants = searchRequests.map((request, index) => wireVariant(index, request, 1));
  const scan = denseScanArgs(access, config, verdict.pgvectorVersion);
  const weights = params.leg_weights ?? { dense: 1, lexical: 1, exact_id: 1 };
  const timeout = (name: (typeof CORE_STAGE_NAMES)[number]) =>
    stageSpec(config, profile, name, name === 'dedupe' ? 'skip' : 'throw', stageOverrides).timeoutMs;
  const request: RetrievalCoreRequest = {
    tenant_key: scopeKey(scope),
    access: access.mode === 'keys' ? { mode: 'keys', keys: [...access.keys] } : { mode: access.mode, keys: [] },
    scan: {
      iterative_scan: scan.iterativeScan,
      exact_scan_cutoff: scan.exactScanCutoff,
      ...(scan.forced
        ? { forced: { access_exact_cutoff: scan.forced.accessExactCutoff, access_iterative_scan: scan.forced.accessIterativeScan } }
        : {}),
    },
    params: {
      rrf_k: params.rrf_k,
      leg_weight_dense: weights.dense,
      leg_weight_lexical: weights.lexical,
      rerank_input_cap: params.rerank_input_cap,
      dedupe_by_parent: config.v2.parentChild,
    },
    timeouts_ms: { search: timeout('search'), fuse: timeout('fuse'), dedupe: timeout('dedupe') },
    variants: wireVariants,
  };

  const t0 = collector.now();
  const reply = checkReply(await delegate(request, { signal }));
  const t1 = collector.now();

  let pythonStagesMs = 0;
  for (const stage of reply.stages) {
    pythonStagesMs += Math.max(0, stage.ended_ms - stage.started_ms);
    const counts = stage.counts ? sanitizeStageCounts(stage.counts) : undefined;
    const detail = searchDetail(stage, versionsIgnored);
    collector.record({
      name: stage.name,
      status: stage.status,
      ...(stage.reason !== undefined ? { reason: stage.reason } : {}),
      startedAt: t0 + stage.started_ms,
      endedAt: t0 + stage.ended_ms,
      candidatesIn: stage.candidates_in,
      candidatesOut: stage.candidates_out,
      ...(counts !== undefined ? { counts } : {}),
      ...(stage.name === 'search' ? { attributes: backendAttributes(resolved.selection()) } : {}),
      ...(detail !== undefined ? { detail } : {}),
    });
  }
  collector.record({
    name: PYTHON_RUNTIME_STAGE,
    status: 'ok',
    startedAt: t0,
    endedAt: t0 + Math.max(0, t1 - t0 - pythonStagesMs),
    counts: { rpc_calls: reply.rpc_calls },
  });

  const fusedHits: FusedHit[] = reply.fused_hits.map((row) => ({ hit: toRankedHit(row.hit), score: row.score, ranks: { ...row.ranks } }));
  return {
    fusedHits,
    dedupeCounts: {
      candidates_in: reply.dedupe_counts.candidates_in,
      deduped: reply.dedupe_counts.deduped,
      rerank_input: reply.dedupe_counts.rerank_input,
      capped_from: reply.dedupe_counts.capped_from,
    },
    versionScope: 'current',
  };
}
