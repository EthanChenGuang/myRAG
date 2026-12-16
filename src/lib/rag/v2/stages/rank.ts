import { env } from '@/lib/env';
import type { RawChunk } from '../../backend/supabase-rpc';
import { historyFallbackFloorFor, resolveFinalResultCount, validResultCount, type RagConfig, type RerankerKind, type StageName } from '../../config';
import { getRagDeps } from '../../deps';
import { LEGACY_PROFILE } from '../../embeddings/active-profile';
import type { QueryEmbedding } from '../../embeddings/query-embedding';
import type { FusedHit } from '../../fusion/rrf';
import { runStage, StageError, stageSpec, type StageSpec } from '../../pipeline';
import type { DedupeCounts } from '../../fusion/dedupe';
import { decideRefusal, type GateCandidate, type GateInput, type QueryLanguage } from '../../refusal/gate';
import { LEGACY_KEEP_FLOORS, legacyQueryTerms } from '../../context/relevance';
import {
  LEGACY_VOICE_DEFAULT_MATCH_COUNT,
  legacyPoolFromRows,
  legacyPoolRule,
  legacyVoicePoolRule,
  searchThresholdsFor,
  type LegacyPoolRule,
} from '../../legacy/enhanced-retrieval';
import { defaultQueryContext, type TemporalQueryContext } from '../../query/temporal-query-detector';
import {
  emptyLegacyPool,
  evalFloorCalibration,
  floorsFromCalibration,
  legacyRuleFloor,
  similarityFloor,
  textFloorKey,
  type FloorCalibrationOptions,
  type SimilarityFloors,
  type TextFloorKey,
} from '../../refusal/floor';
import {
  CALIBRATED_TEXT_KEY,
  CALIBRATED_TRANSLATED_KEY,
  FLOOR_CALIBRATED,
  FLOOR_CALIBRATION_EVAL_FIXTURE,
  FLOOR_CALIBRATION_MISSING,
  calibratedFloorCode,
  type CalibratedFloorState,
  type FloorCalibrationCode,
} from '../../refusal/calibrated-floor';
import { loadThresholds } from '../../refusal/thresholds';
import type { RefusalRecord } from '../../refusal/types';
import { LOCAL_BM25_LUCENE_POOL_MODEL, LOCAL_BM25_LUCENE_TENANT_MODEL, LOCAL_BM25_TENANT_MODEL } from '../../rerank/local-bm25';
import { createTenantLocalStatsProvider } from '../../rerank/local-stats';
import { describeReranker, resolveReranker, type ResolveRerankerResult } from '../../rerank/select';
import type { RpcClient } from '../../backend/supabase-rpc';
import { scopeKey } from '../../tenant/scope';
import { rerankText } from '../../rerank/text';
import { RERANK_TEXT_VERSION, type LocalStatsProvider, type LocalStatsSource, type Reranker, type RerankScore, type RerankSpan } from '../../rerank/types';
import type { TraceCollector } from '../../trace/collector';
import type { Profile, QueryVariant, ReferencedState, RunRetrievalInput, StageOverrides } from '../../types';
import type { QueryPlan, RetrieveResult, RetrieveSearchPayloadSchema } from '@/lib/rag-eval/contracts.generated';
import type { z } from 'zod/v3';
import { v2ProfileSettings } from '../profiles';
import { reserveSubQuestionCoverage, subQuestionsOf } from '../subq-coverage';
import { diversify, type AlsoIn, type DiversifyCounts } from '../diversify';
import { effectiveRetrievalParams } from '../retrieval-params';
import { effectiveTuningParams } from '../tuning-params';
import { evalTuningOverrides } from '../overrides';
import { guardNearMisses } from '../../retrieval/identifiers';
import { extractChunkIdentifiers } from '../../identifiers/extract';
import { EXACT_ID_LIMIT, mergeExactCandidates, type ExactIdRow } from '../../retrieval/exact-id';
import type { ContextRerankInput } from './context';
import { REFERENCE_LIST_ID } from './search';
import { fetchAssemblyRows } from '../../context/fetch-rows';
import type { ScopeAccessFilter } from '../../tenant/access';

export interface RankStagesInput {
  input: RunRetrievalInput;
  config: RagConfig;
  profile: Profile;
  embedding: QueryEmbedding;
  queryLanguage: QueryLanguage | null;
  fusedHits: FusedHit[];
  referenced: ReferencedState | null;
  signal: AbortSignal;
  collector: TraceCollector;
  stageOverrides?: StageOverrides;
  variants?: QueryVariant[];
  dedupeCounts?: DedupeCounts;
  /** The query analysis of the query stage; the legacy_rule floor replays the legacy search with it (default context when absent). */
  queryContext?: TemporalQueryContext;
  /** The request's access filter; the legacy_rule evidence read uses it (absent: off). */
  access?: ScopeAccessFilter;
  /** Query layer only (D-06): rerank and refusal read the plan's standalone query and Candidate.standaloneSimilarity. */
  queryPlan?: QueryPlan | null;
  /** D-07: sub-question coverage over the final top-k (retrieval-params `sub_question_coverage`). */
  coverage?: { enabled: boolean; topK: number };
  /** D-21: the final top-k the diversify window is sized from; defaults to the effective retrieval parameters. */
  finalTopK?: number;
  /** D-49: selects a per-profile tuning entry. */
  embeddingProfileId?: string;
  /**
   * D-31, D-51: the question's normalized identifiers (with the stored forms they resolved to) and the tenant's patterns; present only
   * while the identifier filter is on. filteredBy is set when every search leg was filtered to chunks carrying one of norms.
   */
  identifiers?: {
    askedNorms: readonly string[];
    patterns: readonly RegExp[];
    filteredBy?: { norms: readonly string[]; spellings: readonly string[] };
  };
  /** D-34: the request's one calibrated floor resolution; present only while config.v2.refusalFloorCalibrated is true. */
  calibratedFloor?: CalibratedFloorState;
  /**
   * Plan 08-22 (PYR-04, eval seam only): the rank stages Python served for this request. The rerank and refusal stage records were
   * written by the seam; runRankStages takes the decision as it is and continues with the identifier guard, diversify and reservation.
   */
  pythonRank?: PythonRankServed;
}

export interface RankRerankOutput extends ContextRerankInput {
  ran: boolean;
  status: 'ok' | 'skipped' | 'disabled';
  provider: RerankerKind;
  model: string | null;
  scoreByChunk: Map<string, number>;
}

export interface RankStagesOutput {
  /** Final routing record: the rerank threshold gate, else the similarity floor. */
  decision: RefusalRecord;
  /** The threshold gate's own record, kept when it was not applied and the floor decided. */
  gate: RefusalRecord;
  survivors: FusedHit[];
  /** Candidates before refusal, in rerank order when the rerank stage ran. */
  preRefusalHits: FusedHit[];
  rerank: RankRerankOutput;
  /** D-21: the dropped duplicates of each kept chunk; present only when the diversify stage ran. */
  alsoIn?: Map<string, AlsoIn[]>;
  /** D-31, D-51: how many look-alike candidates the identifier_guard stage removed; present only when it ran. */
  identifierGuard?: { dropped: number };
}

interface RerankGateState {
  reranker: GateInput['reranker'];
  status: 'ok' | 'skipped' | 'disabled';
  reranked: GateCandidate[];
}

interface RerankStageResult {
  hits: FusedHit[];
  output: RankRerankOutput;
  gate: RerankGateState;
}

export const GATE_LANGUAGES: readonly string[] = ['zh', 'en', 'it'];

export function hitHasImage(hit: FusedHit['hit']): boolean {
  const meta = hit.metadata as Record<string, unknown> | null;
  if (meta?.image_url) return true;
  const name = hit.document.filename.toLowerCase();
  return ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg'].some((ext) => name.endsWith(ext));
}

function gateLanguage(language: string | null): QueryLanguage | null {
  return language !== null && GATE_LANGUAGES.includes(language) ? (language as QueryLanguage) : null;
}

interface RefusalOutcome {
  record: RefusalRecord;
  gate: RefusalRecord;
  /** legacy_rule only: how many fused hits the legacy pool rule admitted. */
  poolSize?: number;
  /** legacy_rule only: how many of them came from the exact_id list. */
  exactMembers?: number;
  /** legacy_rule only: how many documents the evidence read returned; absent when no read happened. */
  evidenceRead?: number;
  /**
   * Phase 6 D-06 revision 1, present only while the translated floor is effective and a floor (not the rerank gate) decided: how many
   * candidates the floor read at their translated-variant value, and the threshold key it compared them with (absent for an
   * identifier match, which compares with none).
   */
  floorTranslated?: { candidates: number; key?: string };
  /**
   * Phase 6 D-06 revision 2, present only on a request that tracks the history-fallback floor and a floor (not the rerank gate)
   * decided: how many candidates the floor read at their history_fallback-variant value.
   */
  floorHistoryFallback?: { candidates: number };
  /** D-34, present only while RAG_REFUSAL_FLOOR_CALIBRATED is effective and the similarity floor decided: its code and compared key. */
  floorCalibrated?: { code: FloorCalibrationCode; key: string };
}

/** Phase 6 D-06 revision 1: the legacy keep rule's fixed floors, named in the refusal stage record. */
const LEGACY_KEEP_FLOOR_KEY = 'legacy_keep_floors';

function denseLegIndex(variants: QueryVariant[] | undefined): number {
  const original = (variants ?? []).findIndex((variant) => variant.kind === 'original');
  return original >= 0 ? original : 0;
}

const EXACT_ID_LEG = 'exact_id';

/** The rows of the exact_id list in lookup order, as many as the legacy lookup asks for (its default limit). */
function legacyExactRows(hits: FusedHit[]): ExactIdRow[] {
  const seen = new Set<string>();
  const rows: ExactIdRow[] = [];
  const listed = hits
    .filter((row) => row.ranks[EXACT_ID_LEG] !== undefined)
    .sort((a, b) => (a.ranks[EXACT_ID_LEG] as number) - (b.ranks[EXACT_ID_LEG] as number));
  for (const row of listed) {
    if (seen.has(row.hit.chunkId)) continue;
    seen.add(row.hit.chunkId);
    rows.push({ chunk_id: row.hit.chunkId, document_id: row.hit.documentId, content: row.hit.content, metadata: row.hit.metadata, matched_field: '' });
    if (rows.length >= EXACT_ID_LIMIT) break;
  }
  return rows;
}

interface LegacyPoolMember {
  row: FusedHit;
  /** D-28 revision: set for a row of the exact_id list, with the similarity legacy's merge gives it. */
  exactSimilarity?: number;
}

/**
 * The fused hits legacy would have judged: rows the original query's dense leg returned (never a lexical-only row), replayed through
 * the legacy search rule of the entry point (chat and embed: thresholds, match counts, fallback, eval override; voice: the legacy voice
 * search). D-28 revision: for chat and embed the rows of the exact_id list join that pool through mergeExactCandidates, as the legacy
 * pipeline merges its exact-identifier rows, and carry the similarity it gives them; a synthetic similarity from any other list admits
 * nothing, and the legacy voice search has no exact lookup.
 */
function legacyPoolMembers(ctx: RankStagesInput, hits: FusedHit[]): LegacyPoolMember[] {
  const leg = `dense:${denseLegIndex(ctx.variants)}`;
  const byChunk = new Map<string, FusedHit>();
  const rows: RawChunk[] = [];
  for (const row of hits) {
    const similarity = row.hit.similarity;
    if (row.ranks[leg] === undefined || similarity === null || !Number.isFinite(similarity)) continue;
    if (byChunk.has(row.hit.chunkId)) continue;
    byChunk.set(row.hit.chunkId, row);
    rows.push({
      chunk_id: row.hit.chunkId,
      document_id: row.hit.documentId,
      content: row.hit.content,
      similarity,
      metadata: row.hit.metadata,
    });
  }
  const options = ctx.input.options;
  const evalProfileId = ctx.profile === 'eval' ? options?.embeddingProfile : undefined;
  const queryContext = ctx.queryContext ?? defaultQueryContext();
  const thresholds = searchThresholdsFor(ctx.embedding.profile);
  const maxResults = resolveFinalResultCount(options?.maxResults, env.RAG_FINAL_RESULT_COUNT);
  const rule: LegacyPoolRule =
    ctx.profile === 'voice'
      ? legacyVoicePoolRule(thresholds, validResultCount(options?.maxResults) ?? LEGACY_VOICE_DEFAULT_MATCH_COUNT)
      : legacyPoolRule({
          queryContext,
          thresholds,
          maxResults,
          fallbackToLowerThreshold: options?.fallbackToLowerThreshold ?? true,
          profileRequireActive: !evalProfileId,
        });
  const replayed = legacyPoolFromRows(rule, queryContext, rows);
  const exactRows = ctx.profile === 'voice' ? [] : legacyExactRows(hits);
  if (exactRows.length === 0) {
    const pool = new Set(replayed.map((candidate) => candidate.chunk_id));
    return hits.filter((row) => pool.has(row.hit.chunkId) && byChunk.get(row.hit.chunkId) === row).map((row) => ({ row }));
  }
  const merged = mergeExactCandidates(replayed, exactRows, maxResults);
  const exactIds = new Set(exactRows.map((row) => row.chunk_id));
  const members: LegacyPoolMember[] = [];
  const taken = new Set<string>();
  for (const candidate of merged) {
    const exact = exactIds.has(candidate.chunk_id);
    const row = exact
      ? hits.find((entry) => entry.hit.chunkId === candidate.chunk_id && entry.ranks[EXACT_ID_LEG] !== undefined)
      : byChunk.get(candidate.chunk_id);
    if (!row || taken.has(candidate.chunk_id)) continue;
    taken.add(candidate.chunk_id);
    members.push(exact ? { row, exactSimilarity: candidate.similarity } : { row });
  }
  return members;
}

function bestDenseSimilarity(hits: FusedHit[]): number | null {
  let best: number | null = null;
  for (const row of hits) {
    const sim = row.hit.similarity;
    if (sim !== null && Number.isFinite(sim) && (best === null || sim > best)) best = sim;
  }
  return best;
}

/** CAP-08 (G9-C-4): a hit whose fused ranks name list ref:0 alone. */
function referenceLegOnly(row: FusedHit): boolean {
  const lists = Object.keys(row.ranks);
  return lists.length === 1 && lists[0] === REFERENCE_LIST_ID;
}

/** G9-C-4: the gate judges the reranked candidates without the ref:0-only hits (both arrays are in the rerank order). */
function gateCandidatesWithoutLegOnly(reranked: GateCandidate[], rows: readonly FusedHit[]): GateCandidate[] {
  if (reranked.length !== rows.length || !rows.some(referenceLegOnly)) return reranked;
  return reranked.filter((_, index) => !referenceLegOnly(rows[index]!));
}

/** D-31: the floors' reason when a candidate of an identifier-filtered search carries an asked identifier the tenant holds. */
export const IDENTIFIER_MATCH_REASON = 'identifier_match';

/**
 * D-31: the similarity floors stand in for relevance evidence. Under an applied identifier filter, a candidate that carries an asked
 * identifier (read with the ingestion extractor, as the guard reads it) is that evidence, as a query-term match is for legacy_rule.
 */
function identifierMatchRecord(
  ctx: RankStagesInput,
  allHits: FusedHit[],
  standalone: boolean,
  translated: boolean,
  historyFallback = false,
): RefusalRecord | null {
  const filteredBy = ctx.identifiers?.filteredBy;
  // G9-C-4: a hit only list ref:0 returned never turns a refusal into an answer; it stays in the context.
  const fusedHits = allHits.filter((row) => !referenceLegOnly(row));
  if (!filteredBy || filteredBy.norms.length === 0 || fusedHits.length === 0) return null;
  const wanted = new Set(filteredBy.norms);
  const patterns = ctx.identifiers?.patterns ?? [];
  if (!fusedHits.some((row) => extractChunkIdentifiers(row.hit.content, patterns).norm.some((norm) => wanted.has(norm)))) return null;
  let best: number | null = null;
  for (const row of fusedHits) {
    const sim = floorSimilarity(row, standalone, translated, historyFallback);
    if (sim !== null && Number.isFinite(sim) && (best === null || sim > best)) best = sim;
  }
  return { decision: 'answer', basis: 'none', reason: IDENTIFIER_MATCH_REASON, topScore: best, threshold: null, cellKey: null };
}

/** The text with every occurrence of the spellings removed (both sides NFKC, as the spellings were read from the question). */
function withoutSpellings(text: string, spellings: readonly string[]): string {
  if (spellings.length === 0) return text;
  let out = text.normalize('NFKC');
  for (const spelling of [...spellings].sort((a, b) => b.length - a.length)) {
    if (spelling.length > 0) out = out.split(spelling).join(' ');
  }
  return out.replace(/\s+/gu, ' ').trim();
}

/**
 * D-06: under the query layer the floor reads the standalone variant's similarity, never a HyDE or expanded list. Phase 6 D-06
 * revision 1: while translated is set (RAG_REFUSAL_FLOOR_TRANSLATED effective under the layer) it reads the larger of that and the
 * chunk's best translated-variant similarity, which only a variant of kind translated sets. Phase 6 D-06 revision 2: while
 * historyFallback is set (the request tracks RAG_REFUSAL_FLOOR_HISTORY_FALLBACK: chat, embed or eval with a history_fallback variant)
 * it also reads the chunk's similarity under the history_fallback variant, which only that variant sets; the largest value wins.
 */
export function floorSimilarity(row: FusedHit, standalone: boolean, translated: boolean, historyFallback = false): number | null {
  if (!standalone) return row.hit.similarity;
  const base = row.standaloneSimilarity ?? 0;
  const read = translated && fromTranslatedVariant(row, base) ? (row.translatedSimilarity as number) : base;
  return historyFallback && fromHistoryFallbackVariant(row, read) ? (row.historyFallbackSimilarity as number) : read;
}

function fromHistoryFallbackVariant(row: FusedHit, read: number): boolean {
  return row.historyFallbackSimilarity !== undefined && row.historyFallbackSimilarity > read;
}

/** Phase 6 D-06 revision 2: how many rows the floor reads at their history_fallback-variant value. */
export function historyFallbackFloorCount(rows: readonly FusedHit[], translated: boolean): number {
  return rows.filter((row) => fromHistoryFallbackVariant(row, floorSimilarity(row, true, translated) ?? 0)).length;
}

/**
 * Phase 6 D-06 revision 2: the request tracks the history-fallback floor only when the plan ran, historyFallbackFloorFor holds for
 * the profile (never voice or media) and the variants hold one of kind history_fallback (condense was asked for and skipped).
 */
function tracksHistoryFallback(ctx: Pick<RankStagesInput, 'config' | 'profile' | 'queryPlan' | 'variants'>): boolean {
  return (
    Boolean(ctx.queryPlan) &&
    historyFallbackFloorFor(ctx.config, ctx.profile) &&
    (ctx.variants ?? []).some((variant) => variant.kind === 'history_fallback')
  );
}

function fromTranslatedVariant(row: FusedHit, base: number): boolean {
  return row.translatedSimilarity !== undefined && row.translatedSimilarity > base;
}

/**
 * Phase 6 D-06 revisions 1 and 2: each row carries the value the floor reads, only while the translated floor is effective for the
 * request or the request tracks the history-fallback floor.
 */
function withFloorSimilarity(ctx: RankStagesInput, rows: FusedHit[]): FusedHit[] {
  const translated = Boolean(ctx.queryPlan) && ctx.config.v2.refusalFloorTranslated;
  const historyFallback = tracksHistoryFallback(ctx);
  if (!translated && !historyFallback) return rows;
  return rows.map((row) => ({ ...row, floorSimilarity: floorSimilarity(row, true, translated, historyFallback) ?? 0 }));
}

export function translatedFloorCount(rows: readonly FusedHit[]): number {
  return rows.filter((row) => fromTranslatedVariant(row, row.standaloneSimilarity ?? 0)).length;
}

/** The inputs RankStagesInput gives the similarity floor (and pythonRankPlan, plan 08-22): all known before search. */
export type SimilarityFloorContext = Pick<RankStagesInput, 'input' | 'config' | 'profile' | 'embedding' | 'variants' | 'queryPlan'>;

export interface SimilarityFloorInputs {
  calibration: Record<string, unknown>;
  floorOptions: FloorCalibrationOptions;
  floors: SimilarityFloors;
  floorKey: TextFloorKey;
  /** D-06: the floor reads the standalone similarity (the query layer's plan ran). */
  standalone: boolean;
  /** Phase 6 D-06 revision 1: RAG_REFUSAL_FLOOR_TRANSLATED effective under the layer. */
  translatedFloor: boolean;
}

/** The similarity floor's calibration, floors and key, as the similarity branch of applyRefusal reads them. */
export function similarityFloorInputs(ctx: SimilarityFloorContext): SimilarityFloorInputs {
  const { config, profile, embedding } = ctx;
  const standalone = Boolean(ctx.queryPlan);
  // Phase 6 D-06 revision 1: config.v2.refusalFloorTranslated is effective only under the layer; the plan must also have run here.
  const translatedFloor = standalone && config.v2.refusalFloorTranslated;
  const calibration = (evalFloorCalibration(profile, { evalEntry: ctx.input.evalEntry === true }) ??
    embedding.profile?.scoreCalibration ??
    LEGACY_PROFILE.scoreCalibration) as Record<string, unknown>;
  // Phase 6 D-06 revision 1: a plan with a translated variant may carry its own fitted text floor; every other request reads today's.
  const floorOptions = { translated: translatedFloor && (ctx.variants ?? []).some((variant) => variant.kind === 'translated') };
  return {
    calibration,
    floorOptions,
    floors: floorsFromCalibration(calibration, floorOptions),
    floorKey: textFloorKey(calibration, floorOptions),
    standalone,
    translatedFloor,
  };
}

interface RefusalOptions {
  /** legacy_rule only: read the pool members' whole document text when nothing else kept a member (the stage path, never the skip path). */
  evidence: boolean;
  signal: AbortSignal;
}

/**
 * legacy_rule evidence: the whole documents.content of the pool members' documents, read through the row fetch legacy assembles
 * from (the ids come from the request's own scoped hits, under the request's access filter). Legacy's query-term rule reads this text.
 */
async function legacyEvidenceText(ctx: RankStagesInput, members: FusedHit[], signal: AbortSignal): Promise<Map<string, string>> {
  const adminClient = getRagDeps().adminClient();
  if (!adminClient) throw new Error('[RAG Refusal] admin client unavailable');
  const rows = await fetchAssemblyRows(
    members.map((row) => ({
      chunk_id: row.hit.chunkId,
      document_id: row.hit.documentId,
      content: row.hit.content,
      similarity: row.hit.similarity ?? 0,
      metadata: row.hit.metadata,
    })),
    { adminClient, signal, access: ctx.access ?? { mode: 'off' } },
  );
  const wanted = new Set(members.map((row) => row.hit.documentId));
  const out = new Map<string, string>();
  for (const [id, doc] of rows.documents) {
    if (wanted.has(id) && typeof doc.content === 'string') out.set(id, doc.content);
  }
  return out;
}

async function applyRefusal(
  ctx: RankStagesInput,
  fusedHits: FusedHit[],
  rerankGate: RerankGateState,
  options: RefusalOptions,
): Promise<RefusalOutcome> {
  const { config, profile, embedding, queryLanguage } = ctx;
  const standalone = Boolean(ctx.queryPlan);
  const query = ctx.queryPlan ? ctx.queryPlan.standalone : ctx.input.query;
  const { cells } = loadThresholds();
  const gate = decideRefusal({
    enabled: config.v2.refusalThreshold,
    profile,
    reranker: rerankGate.reranker,
    rerankStatus: rerankGate.status,
    reranked: gateCandidatesWithoutLegOnly(rerankGate.reranked, fusedHits),
    queryLanguage,
    cells,
    versions: { lexical: config.v2.lexicalVersion, rerankText: RERANK_TEXT_VERSION },
    ragMode: ctx.input.options?.ragMode,
  });
  if (gate.decision !== 'not_applied') return { record: gate, gate };

  // Phase 6 D-06 revision 1: config.v2.refusalFloorTranslated is effective only under the layer; the plan must also have run here.
  const translatedFloor = standalone && config.v2.refusalFloorTranslated;
  const observed = (rows: readonly FusedHit[], key?: string): Pick<RefusalOutcome, 'floorTranslated'> =>
    translatedFloor ? { floorTranslated: { candidates: translatedFloorCount(rows), ...(key ? { key } : {}) } } : {};
  // Phase 6 D-06 revision 2: computed once; voice and media never track it (historyFallbackFloorFor).
  const historyFallback = tracksHistoryFallback(ctx);
  const observedFallback = (rows: readonly FusedHit[]): Pick<RefusalOutcome, 'floorHistoryFallback'> =>
    historyFallback ? { floorHistoryFallback: { candidates: historyFallbackFloorCount(rows, translatedFloor) } } : {};

  const identifierMatch = identifierMatchRecord(ctx, fusedHits, standalone, translatedFloor, historyFallback);
  if (identifierMatch) return { record: identifierMatch, gate, ...observed(fusedHits), ...observedFallback(fusedHits) };

  if (config.v2.refusalFloor === 'legacy_rule') {
    const members = legacyPoolMembers(ctx, fusedHits);
    if (members.length === 0 && fusedHits.length > 0) {
      return {
        record: emptyLegacyPool(bestDenseSimilarity(fusedHits)),
        gate,
        poolSize: 0,
        ...observed([], LEGACY_KEEP_FLOOR_KEY),
        ...observedFallback([]),
      };
    }
    const exactMembers = members.filter((member) => member.exactSimilarity !== undefined).length;
    const pool = {
      poolSize: members.length,
      ...(exactMembers > 0 ? { exactMembers } : {}),
      ...observed(
        members.filter((member) => member.exactSimilarity === undefined).map((member) => member.row),
        LEGACY_KEEP_FLOOR_KEY,
      ),
      ...observedFallback(members.filter((member) => member.exactSimilarity === undefined).map((member) => member.row)),
    };
    const terms = legacyQueryTerms(query);
    const judge = (textOf: (row: FusedHit) => string) =>
      legacyRuleFloor({
        floors: LEGACY_KEEP_FLOORS,
        terms,
        candidates: members.map(({ row, exactSimilarity }) => ({
          similarity: exactSimilarity ?? floorSimilarity(row, standalone, translatedFloor, historyFallback),
          hasImage: hitHasImage(row.hit),
          filename: row.hit.document.filename,
          text: textOf(row),
        })),
      });
    const record = judge((row) => `${row.hit.content} ${row.hit.document.contentPreview}`);
    if (record.decision !== 'refuse' || !options.evidence || terms.length === 0) return { record, gate, ...pool };
    // Nothing kept a member on similarity, image, filename, chunk text or preview: judge the whole document text, as legacy does.
    const evidence = await legacyEvidenceText(
      ctx,
      members.map((member) => member.row),
      options.signal,
    );
    const full = judge((row) => evidence.get(row.hit.documentId) ?? '');
    return { record: full.decision === 'answer' ? full : record, gate, ...pool, evidenceRead: evidence.size };
  }

  const fixture = evalFloorCalibration(profile, { evalEntry: ctx.input.evalEntry === true });
  let calibration: Record<string, unknown> = fixture ?? embedding.profile?.scoreCalibration ?? LEGACY_PROFILE.scoreCalibration;
  // Phase 6 D-06 revision 1: a plan with a translated variant may carry its own fitted text floor; every other request reads today's.
  const floorOptions: FloorCalibrationOptions = {
    translated: translatedFloor && (ctx.variants ?? []).some((variant) => variant.kind === 'translated'),
  };
  // D-34: only while the switch is effective; a harness fixture floor still wins, and every other doubt keeps today's value.
  let calibratedCode: FloorCalibrationCode | undefined;
  if (config.v2.refusalFloorCalibrated) {
    const state: CalibratedFloorState = ctx.calibratedFloor ?? { kind: 'unavailable' };
    if (fixture) {
      calibratedCode = FLOOR_CALIBRATION_EVAL_FIXTURE;
    } else if (state.kind === 'served') {
      calibration = {
        ...calibration,
        ...(state.text !== null ? { [CALIBRATED_TEXT_KEY]: state.text } : {}),
        ...(state.translated !== null ? { [CALIBRATED_TRANSLATED_KEY]: state.translated } : {}),
      };
      floorOptions.calibrated = true;
    } else {
      calibratedCode = calibratedFloorCode(state);
    }
  }
  const floors = floorsFromCalibration(calibration, floorOptions);
  const key = textFloorKey(calibration, floorOptions);
  const floorCalibrated =
    config.v2.refusalFloorCalibrated
      ? {
          floorCalibrated: {
            code: calibratedCode ?? (key === CALIBRATED_TEXT_KEY || key === CALIBRATED_TRANSLATED_KEY ? FLOOR_CALIBRATED : FLOOR_CALIBRATION_MISSING),
            key,
          },
        }
      : {};
  const record = similarityFloor({
    floors,
    candidates: fusedHits.map((row) => ({
      similarity: floorSimilarity(row, standalone, translatedFloor, historyFallback),
      hasImage: hitHasImage(row.hit),
    })),
  });
  return { record, gate, ...observed(fusedHits, key), ...observedFallback(fusedHits), ...floorCalibrated };
}

function descriptorFor(provider: RerankerKind, model: string | null): GateInput['reranker'] {
  if (provider === 'none' || model === null) return null;
  return { id: provider, model, scoreSemantics: provider === 'local_bm25' ? 'relative' : 'calibrated' };
}

function queryByDocument(hits: FusedHit[], variants: QueryVariant[], query: string): string[] {
  return hits.map((row) => {
    const language = row.hit.language;
    const variant = language === null ? undefined : variants.find((candidate) => candidate.language === language);
    return variant?.text ?? query;
  });
}

export function sortedByScore(hits: FusedHit[], scores: RerankScore[]): Array<{ row: FusedHit; score: number; index: number }> {
  const byIndex = new Map(scores.map((entry) => [entry.index, entry.score]));
  return hits
    .map((row, index) => ({ row, index, score: byIndex.get(index) ?? Number.NEGATIVE_INFINITY }))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.index - b.index));
}

function notRun(
  hits: FusedHit[],
  status: 'skipped' | 'disabled',
  provider: RerankerKind,
  model: string | null,
): RerankStageResult {
  return {
    hits,
    output: { ran: false, status, provider, model, scoreByChunk: new Map() },
    gate: { reranker: status === 'disabled' ? null : descriptorFor(provider, model), status, reranked: [] },
  };
}

/** 04.4-21 D-55: the stage detail codes of RAG_RERANK_LOCAL_STATS=tenant; nothing is recorded in pool mode. */
export const RERANK_STATS_TENANT = 'rerank_stats_tenant';
export const RERANK_STATS_UNAVAILABLE = 'rerank_stats_unavailable';

/** The tenant statistics provider of a local_bm25 call, only while tenant mode is effective; null when no client or scope is at hand. */
function localStatsFor(ctx: RankStagesInput, hits: FusedHit[]): LocalStatsProvider | null {
  const client = getRagDeps().adminClient() as RpcClient | null;
  if (!client || !ctx.input.scope) return null;
  return createTenantLocalStatsProvider({ client, tenantKey: scopeKey(ctx.input.scope), chunkIds: hits.map((row) => row.hit.chunkId) });
}

function recordSkipped(collector: TraceCollector, hits: FusedHit[], reason: 'failed' | 'timeout', detail: string): void {
  const at = collector.now();
  collector.record({ name: 'rerank', status: 'skipped', reason, startedAt: at, endedAt: at, candidatesIn: hits.length, detail });
}

/** The rerank record's usage counts: usage_<key lowercased, every other character as _> (plan 08-22c: shared with the seam). */
export function rerankUsageCounts(usage: Record<string, number> | undefined | null): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const [key, amount] of Object.entries(usage ?? {})) counts[`usage_${key.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`] = amount;
  return counts;
}

/** What the rerank stage of a request resolves to before any call (plan 08-22): shared by runRerankStage and pythonRankPlan. */
export type RerankStep =
  | { kind: 'stage_disabled'; spec: StageSpec; provider: RerankerKind }
  | { kind: 'auto_none'; spec: StageSpec }
  | { kind: 'resolved_none'; spec: StageSpec }
  | { kind: 'unavailable'; spec: StageSpec; resolved: ResolveRerankerResult; detail: 'missing_key' | 'reranker_unavailable' }
  | { kind: 'run'; spec: StageSpec; resolved: ResolveRerankerResult; reranker: Reranker };

export type RerankStepContext = Pick<RankStagesInput, 'config' | 'profile' | 'queryLanguage' | 'stageOverrides'>;

/**
 * The top of runRerankStage: a disabled stage (with the configured provider; never resolved, so no missing-key warning), RAG_RERANKER
 * none (auto or configured), a reranker that cannot be built (missing key or unavailable), or one to run. Throws what resolveReranker
 * throws.
 */
export function resolveRerankStep(ctx: RerankStepContext): RerankStep {
  const { config, profile, queryLanguage, stageOverrides } = ctx;
  const spec = stageSpec(config, profile, 'rerank', 'skip', stageOverrides);
  const deps = getRagDeps();

  if (!spec.enabled) {
    const provider =
      config.v2.reranker === 'auto'
        ? describeReranker(config, profile, queryLanguage ?? '', stageOverrides?.retrievalOverrides).id
        : config.v2.reranker;
    return { kind: 'stage_disabled', spec, provider };
  }

  const resolved = resolveReranker(config, profile, queryLanguage ?? '', stageOverrides?.retrievalOverrides, deps.ragEnv(), deps.fetch);
  if (resolved.provider === 'none') return resolved.auto ? { kind: 'auto_none', spec } : { kind: 'resolved_none', spec };
  if (resolved.reranker === null) {
    return { kind: 'unavailable', spec, resolved, detail: resolved.reason === 'missing_key' ? 'missing_key' : 'reranker_unavailable' };
  }
  return { kind: 'run', spec, resolved, reranker: resolved.reranker };
}

async function runRerankStage(ctx: RankStagesInput): Promise<RerankStageResult> {
  const { input, config, profile, queryLanguage, fusedHits: hits, signal, collector } = ctx;
  const step = resolveRerankStep(ctx);
  const baseSpec = step.spec;

  if (step.kind === 'stage_disabled') {
    await runStage(baseSpec, signal, async () => null, collector, { candidatesIn: hits.length });
    return notRun(hits, 'disabled', step.provider, null);
  }

  if (step.kind === 'auto_none') {
    if (signal.aborted) throw new StageError('rerank', 'aborted', signal.reason);
    const at = collector.now();
    collector.record({ name: 'rerank', status: 'disabled', reason: 'disabled', startedAt: at, endedAt: at, candidatesIn: hits.length, detail: 'auto:none' });
    return notRun(hits, 'disabled', 'none', null);
  }

  if (step.kind === 'resolved_none') {
    await runStage({ ...baseSpec, enabled: false }, signal, async () => null, collector, { candidatesIn: hits.length });
    return notRun(hits, 'disabled', 'none', null);
  }

  if (step.kind === 'unavailable') {
    recordSkipped(collector, hits, 'failed', step.detail);
    return notRun(hits, 'skipped', step.resolved.provider, step.resolved.model);
  }

  const { resolved, reranker } = step;

  // D-56, D-60: a tenant model only when tenant statistics served; the lucene pool model only when they did not.
  const servedModel = (source: LocalStatsSource | undefined, model: string | undefined): string => {
    if (model === LOCAL_BM25_TENANT_MODEL || model === LOCAL_BM25_LUCENE_TENANT_MODEL) return source === 'tenant' ? model : reranker.model;
    if (model === LOCAL_BM25_LUCENE_POOL_MODEL && source !== 'tenant') return model;
    return reranker.model;
  };

  const settings = v2ProfileSettings(profile, config);
  let timeoutMs = baseSpec.timeoutMs;
  if (settings.deadlineMs !== null) {
    const elapsed = collector.now() - collector.startedAt;
    const remainder = settings.deadlineMs - elapsed - (settings.rerankReserveMs ?? 0);
    if (remainder < (settings.rerankFloorMs ?? 0)) {
      recordSkipped(collector, hits, 'timeout', 'budget_exhausted');
      return notRun(hits, 'skipped', resolved.provider, reranker.model);
    }
    timeoutMs = Math.min(timeoutMs, remainder);
  }

  const wantSpans = settings.compression;
  const texts = hits.map((row) => rerankText({ sectionPath: row.hit.sectionPath, content: row.hit.content }));
  // D-31: under an applied identifier filter every candidate carries a found identifier, so a pool-statistics scorer drops its spelling.
  const constantSpellings = reranker.scoreSemantics === 'relative' ? (ctx.identifiers?.filteredBy?.spellings ?? []) : [];
  const forPool = (text: string) => withoutSpellings(text, constantSpellings);
  const rerankQuery = forPool(ctx.queryPlan ? ctx.queryPlan.standalone : input.query);
  // D-06: under the layer every document is scored against the standalone query, never a generated or translated text.
  const queryByDoc = ctx.queryPlan
    ? hits.map(() => rerankQuery)
    : queryByDocument(hits, ctx.variants ?? [{ text: input.query, language: queryLanguage, kind: 'original' as const }], input.query).map(forPool);
  const capturedFrom = ctx.dedupeCounts?.capped_from ?? hits.length;
  const tenantStats = config.v2.rerankLocalStats === 'tenant' && reranker.id === 'local_bm25';
  // D-60: only a local_bm25 call gets the idf mode, and only while lucene is effective, so every other call keeps its options.
  const luceneIdf = config.v2.rerankLocalIdf === 'lucene' && reranker.id === 'local_bm25';
  const localStats = tenantStats ? localStatsFor(ctx, hits) : null;
  const statsCode = (source: LocalStatsSource | undefined): string | undefined =>
    tenantStats ? (source === 'tenant' ? RERANK_STATS_TENANT : RERANK_STATS_UNAVAILABLE) : undefined;

  const outcome = await runStage(
    { ...baseSpec, timeoutMs },
    signal,
    async (stageSignal) => {
      if (hits.length === 0) return { scores: [] as RerankScore[], usage: undefined };
      const response = await reranker.rerank(
        rerankQuery,
        texts.map((entry) => entry.text),
        {
          signal: stageSignal,
          timeoutMs,
          wantSpans,
          ...(reranker.id === 'local_bm25' ? { queryByDoc } : {}),
          ...(localStats ? { localStats } : {}),
          ...(luceneIdf ? { localIdf: 'lucene' as const } : {}),
        },
      );
      if (response.scores.length !== hits.length) {
        throw new Error(`[RAG Rerank] expected ${hits.length} scores, got ${response.scores.length}`);
      }
      return response;
    },
    collector,
    {
      candidatesIn: hits.length,
      candidatesOut: (value) => value.scores.length,
      counts: (value) => {
        return { rerank_input: hits.length, capped_from: capturedFrom, ...rerankUsageCounts(value.usage) };
      },
      detail: (value) => {
        const base = resolved.auto ? `auto:${resolved.provider}` : `${reranker.id}:${servedModel(value.localStats, value.model)}`;
        const code = statsCode(value.localStats);
        return code ? `${base};${code}` : base;
      },
    },
  );

  if (outcome.skipped) return notRun(hits, 'skipped', resolved.provider, reranker.model);

  // D-56: the served model names the statistics that scored the request; bm25-v3-tenant only when tenant statistics served (D-60: the
  // bm25-v4-lucene ids under the lucene idf).
  const model = servedModel(outcome.value.localStats, outcome.value.model);
  const ordered = sortedByScore(hits, outcome.value.scores);
  const scoreByChunk = new Map<string, number>();
  const spansByChunk = new Map<string, RerankSpan[]>();
  const prefixLengthByChunk = new Map<string, number>();
  const spansByIndex = new Map(outcome.value.scores.map((entry) => [entry.index, entry.spans]));
  for (const entry of ordered) {
    const chunkId = entry.row.hit.chunkId;
    scoreByChunk.set(chunkId, entry.score);
    const spans = spansByIndex.get(entry.index);
    if (wantSpans && spans && spans.length > 0) {
      spansByChunk.set(chunkId, spans);
      prefixLengthByChunk.set(chunkId, texts[entry.index]?.prefixLength ?? 0);
    }
  }

  return {
    hits: ordered.map((entry) => entry.row),
    output: {
      ran: true,
      status: 'ok',
      provider: resolved.provider,
      model,
      scoreByChunk,
      ...(spansByChunk.size > 0 ? { spansByChunk, prefixLengthByChunk } : {}),
    },
    gate: {
      reranker: { id: reranker.id, model, scoreSemantics: reranker.scoreSemantics },
      status: 'ok',
      reranked: ordered.map((entry) => ({ score: entry.score, language: gateLanguage(entry.row.hit.language) })),
    },
  };
}

// --- Plan 08-22 (PYR-04, D-23): the rank stages Python performs on the eval seam -------------------------------------------------

/**
 * Why a request's rank stages stay in TS (checked in this order by pythonRankPlan; the first that applies wins). The code reaches the
 * trace only as the python_runtime count rank_ts_<code>.
 */
export const PYTHON_RANK_TS_CODES = [
  'eval_degrade',
  'refusal_legacy_rule',
  'refusal_floor_calibrated',
  'refusal_stage_disabled',
  'subq_coverage',
  'rerank_unresolved',
  'rerank_local',
  'rerank_budget',
] as const;

export type PythonRankTsCode = (typeof PYTHON_RANK_TS_CODES)[number];

/** The payload member `rank` (RetrieveRankPlan of rag_sidecar.contracts.retrieve). */
export type PythonRankWire = NonNullable<z.input<typeof RetrieveSearchPayloadSchema>['rank']>;
/** The result member `rank` (RetrieveRankResult) of a served reply: rerank and refusal present (plan 08-22c: not unserved). */
type RankReplyMember = NonNullable<RetrieveResult['rank']>;
export type PythonRankResult = Required<Pick<RankReplyMember, 'rerank' | 'refusal'>>;

export interface PythonRankPlan {
  wire: PythonRankWire;
  /**
   * What notRun gives runRankStages for the rerank stage TS resolved (the record Python writes); for a call action (plan 08-22c) the
   * provider and model of the call, and the status the reply then carries.
   */
  rerankOutput: { status: 'skipped' | 'disabled' | 'call'; provider: RerankerKind; model: string | null };
  /** The text floor's calibration key; the seam names it on the refusal record while the translated floor decided. */
  floorKey: TextFloorKey;
  translatedFloor: boolean;
  /** Plan 08-22c (call action): whether the call asks for spans. */
  wantSpans?: boolean;
}

export type PythonRankDecision = { kind: 'python'; plan: PythonRankPlan } | { kind: 'ts'; code: PythonRankTsCode };

export interface PythonRankServed {
  plan: PythonRankPlan;
  result: PythonRankResult;
}

/** The RankStagesInput members known before search, which pythonRankPlan reads. */
export type RankPlanInput = Pick<
  RankStagesInput,
  'input' | 'config' | 'profile' | 'embedding' | 'queryLanguage' | 'stageOverrides' | 'variants' | 'queryPlan' | 'coverage'
>;

/** D-07: the sub-question coverage expression of runRankStages. */
function coverageIsActive(ctx: Pick<RankStagesInput, 'coverage' | 'queryPlan' | 'variants'>): boolean {
  return (
    ctx.coverage !== undefined &&
    (ctx.queryPlan?.sub_questions?.length ?? 0) > 0 &&
    (ctx.variants ?? []).some((variant) => variant.subQuestionIndex !== undefined)
  );
}

function diversityIsOn(config: RagConfig, profile: Profile, stageOverrides: StageOverrides | undefined): boolean {
  return stageSpec(config, profile, 'diversify', 'skip', stageOverrides).enabled && config.v2.resultDiversity !== 'off';
}

function rerankRecord(
  step: RerankStep,
): { wire: PythonRankWire['rerank']; output: PythonRankPlan['rerankOutput'] } | PythonRankTsCode | 'hosted' {
  switch (step.kind) {
    case 'stage_disabled':
      return {
        wire: { action: 'record', status: 'disabled', reason: 'disabled', detail: null, reranker: null },
        output: { status: 'disabled', provider: step.provider, model: null },
      };
    case 'auto_none':
      return {
        wire: { action: 'record', status: 'disabled', reason: 'disabled', detail: 'auto:none', reranker: null },
        output: { status: 'disabled', provider: 'none', model: null },
      };
    case 'resolved_none':
      return {
        wire: { action: 'record', status: 'disabled', reason: 'disabled', detail: null, reranker: null },
        output: { status: 'disabled', provider: 'none', model: null },
      };
    case 'unavailable': {
      const { provider, model } = step.resolved;
      if (provider === 'local_bm25') return 'rerank_local';
      // descriptorFor gives the gate no reranker without a model; the record carries one, so such a step is not served.
      if ((provider !== 'cohere' && provider !== 'voyage') || model === null) return 'rerank_unresolved';
      return {
        wire: { action: 'record', status: 'skipped', reason: 'failed', detail: step.detail, reranker: { id: provider, model } },
        output: { status: 'skipped', provider, model },
      };
    }
    case 'run':
      // Local BM25 needs the tokenizer (TS); a hosted call is served by the sidecar (plan 08-22c), built by pythonRankPlan.
      return step.resolved.provider === 'local_bm25' || step.reranker.id === 'local_bm25' ? 'rerank_local' : 'hosted';
  }
}

/** Plan 08-22c: the cells that can apply to a call: the loaded cells of its provider, model and query language. */
function callCells(provider: string, model: string, queryLanguage: QueryLanguage | null): PythonRankWire['refusal']['cells'] {
  if (queryLanguage === null) return [];
  const prefix = `${provider}|${model}|${queryLanguage}|`;
  return [...loadThresholds().cells.values()]
    .filter((cell) => cell.key.startsWith(prefix))
    .map((cell) => ({
      key: cell.key,
      status: cell.status,
      threshold: cell.threshold,
      source: cell.source,
      tokenizer_version: cell.tokenizer_version,
      rerank_text_version: cell.rerank_text_version,
    }));
}

/**
 * Plan 08-22: whether Python performs this request's rank stages (rerank, refusal) and, if so, the plan it runs. TS resolves, Python
 * executes: every switch, floor, version and timeout is resolved here with the helpers runRerankStage and applyRefusal use. Built
 * before search at the eval seam's call site (D-22: Python keeps nothing between requests).
 */
export function pythonRankPlan(ctx: RankPlanInput): PythonRankDecision {
  const { config, profile, stageOverrides } = ctx;
  const ts = (code: PythonRankTsCode): PythonRankDecision => ({ kind: 'ts', code });
  if (evalDegrade(ctx)) return ts('eval_degrade');
  if (config.v2.refusalFloor === 'legacy_rule') return ts('refusal_legacy_rule');
  if (config.v2.refusalFloorCalibrated) return ts('refusal_floor_calibrated');
  const refusalSpec = stageSpec(config, profile, 'refusal', 'skip', stageOverrides);
  if (!refusalSpec.enabled) return ts('refusal_stage_disabled');
  if (coverageIsActive(ctx) && !diversityIsOn(config, profile, stageOverrides)) return ts('subq_coverage');

  let step: RerankStep;
  try {
    step = resolveRerankStep(ctx);
  } catch {
    return ts('rerank_unresolved');
  }
  const resolvedRecord = rerankRecord(step);
  let record: Exclude<typeof resolvedRecord, string>;
  let cells: PythonRankWire['refusal']['cells'] = [];
  let wantSpans: boolean | undefined;
  if (resolvedRecord === 'hosted') {
    if (v2ProfileSettings(profile, config).deadlineMs !== null) return ts('rerank_budget');
    const run = step as Extract<RerankStep, { kind: 'run' }>;
    const provider = run.resolved.provider;
    if (provider !== 'cohere' && provider !== 'voyage') return ts('rerank_unresolved');
    wantSpans = v2ProfileSettings(profile, config).compression;
    // Hosted rerankers are calibrated: the identifier-spelling strip of the pool scorer does not apply.
    record = {
      wire: {
        action: 'call',
        provider,
        model: run.reranker.model,
        query: ctx.queryPlan ? ctx.queryPlan.standalone : ctx.input.query,
        want_spans: wantSpans,
        timeout_ms: run.spec.timeoutMs,
        detail: run.resolved.auto ? `auto:${provider}` : `${run.reranker.id}:${run.reranker.model}`,
      },
      output: { status: 'call', provider, model: run.reranker.model },
    };
    cells = callCells(provider, run.reranker.model, ctx.queryLanguage);
  } else if (typeof resolvedRecord === 'string') {
    return ts(resolvedRecord);
  } else {
    record = resolvedRecord;
  }

  const floor = similarityFloorInputs(ctx);
  return {
    kind: 'python',
    plan: {
      wire: {
        rerank: record.wire,
        refusal: {
          timeout_ms: refusalSpec.timeoutMs,
          threshold_enabled: config.v2.refusalThreshold,
          fixture_cells_allowed: profile === 'eval',
          query_language: ctx.queryLanguage,
          gate_languages: [...GATE_LANGUAGES] as PythonRankWire['refusal']['gate_languages'],
          rag_mode: ctx.input.options?.ragMode ?? null,
          lexical_version: config.v2.lexicalVersion,
          rerank_text_version: RERANK_TEXT_VERSION,
          // A record action leaves the gate without reranked candidates, so no cell can apply; a call sends its model's cells.
          cells,
          floor_text: floor.floors.text,
          floor_image: floor.floors.image,
          floor_standalone: floor.standalone,
          floor_translated: floor.translatedFloor,
        },
      },
      rerankOutput: record.output,
      floorKey: floor.floorKey,
      translatedFloor: floor.translatedFloor,
      ...(wantSpans !== undefined ? { wantSpans } : {}),
    },
  };
}

function refusalRecordFrom(record: PythonRankResult['refusal']['decision']): RefusalRecord {
  return {
    decision: record.decision,
    basis: record.basis,
    reason: record.reason,
    topScore: record.top_score,
    threshold: record.threshold,
    cellKey: record.cell_key,
  };
}

/**
 * The rerank stage Python served: a record action is notRun as TS resolved it; a call (plan 08-22c) that came back ok gives the
 * reply's scores in the reply's order (the seam checked it against sortedByScore), with spans only when the plan asked for them.
 */
function servedRerank(hits: FusedHit[], served: PythonRankServed): RerankStageResult {
  const { status, provider, model } = served.plan.rerankOutput;
  if (status !== 'call') return notRun(hits, status, provider, model);
  const reply = served.result.rerank;
  if (!reply || reply.status !== 'ok' || !reply.scores || !reply.order) return notRun(hits, 'skipped', provider, model);
  const scores = reply.scores;
  const wantSpans = served.plan.wantSpans === true;
  const scoreByChunk = new Map<string, number>();
  const spansByChunk = new Map<string, RerankSpan[]>();
  const prefixLengthByChunk = new Map<string, number>();
  const ordered = reply.order.map((index) => ({ row: hits[index]!, index, score: scores[index]! }));
  for (const entry of ordered) {
    const chunkId = entry.row.hit.chunkId;
    scoreByChunk.set(chunkId, entry.score);
    const spans = reply.spans?.[entry.index];
    if (wantSpans && spans && spans.length > 0) {
      spansByChunk.set(chunkId, spans);
      prefixLengthByChunk.set(chunkId, rerankText({ sectionPath: entry.row.hit.sectionPath, content: entry.row.hit.content }).prefixLength);
    }
  }
  return {
    hits: ordered.map((entry) => entry.row),
    output: {
      ran: true,
      status: 'ok',
      provider,
      model,
      scoreByChunk,
      ...(spansByChunk.size > 0 ? { spansByChunk, prefixLengthByChunk } : {}),
    },
    gate: {
      reranker: descriptorFor(provider, model),
      status: 'ok',
      reranked: ordered.map((entry) => ({ score: entry.score, language: gateLanguage(entry.row.hit.language) })),
    },
  };
}

/** The CI degrade negative control: eval only, the same position legacy drops it (final order, before the refusal). */
function evalDegrade(ctx: Pick<RankStagesInput, 'profile' | 'input'>): boolean {
  return ctx.profile === 'eval' && ctx.input.options?.degrade === 'drop_top_candidate';
}

function dropTopCandidate(result: RerankStageResult): RerankStageResult {
  return { ...result, hits: result.hits.slice(1), gate: { ...result.gate, reranked: result.gate.reranked.slice(1) } };
}

export async function runRankStages(ctx: RankStagesInput): Promise<RankStagesOutput> {
  const { config, profile, signal, collector, stageOverrides } = ctx;
  const spec = (name: StageName, onFail: StageSpec['onFail']) => stageSpec(config, profile, name, onFail, stageOverrides);

  const degrade = evalDegrade(ctx);
  const served = ctx.pythonRank;
  // Plan 08-22: pythonRankPlan never serves the degrade control, and Python performs no identifier-match floor.
  if (served && degrade) throw new Error('[RAG Rank] a Python-served rank plan cannot carry the degrade control');
  if (served && ctx.identifiers?.filteredBy) throw new Error('[RAG Rank] a Python-served rank plan cannot carry an identifier filter');
  const rerankStage = served ? servedRerank(ctx.fusedHits, served) : await runRerankStage(ctx);
  const reranked = degrade ? dropTopCandidate(rerankStage) : rerankStage;
  const rankedHits = withFloorSimilarity(ctx, reranked.hits);
  const preRefusalHits = rankedHits;
  const variants = ctx.variants ?? [];
  // D-07: only when decomposition produced sub-questions; otherwise the stage output is exactly Phase 4's.
  const coverageActive = coverageIsActive(ctx);

  // D-48, D-38 h: rerank, refusal, diversify, reservation. With diversify disabled the reservation stays in the refusal stage.
  const diversifySpec = spec('diversify', 'skip');
  const diversityOn = diversifySpec.enabled && config.v2.resultDiversity !== 'off';

  const reserve = (hits: FusedHit[]) => {
    if (!coverageActive || !ctx.coverage) return { survivors: hits, reserved: 0 };
    const topK = Math.max(0, ctx.coverage.topK);
    const covered = reserveSubQuestionCoverage(hits.slice(0, topK), hits.slice(topK), variants, {
      enabled: ctx.coverage.enabled,
      max: 4,
    });
    return { survivors: [...covered.topK, ...covered.pool], reserved: covered.reserved };
  };

  const decide = async (options: RefusalOptions) => {
    const refusal = await applyRefusal(ctx, rankedHits, reranked.gate, options);
    if (refusal.record.decision === 'refuse') return { ...refusal, survivors: [] as FusedHit[], reserved: 0 };
    if (diversityOn) return { ...refusal, survivors: rankedHits, reserved: 0 };
    return { ...refusal, ...reserve(rankedHits) };
  };

  const servedRefusal = (result: PythonRankResult) => {
    const record = refusalRecordFrom(result.refusal.decision);
    const gateRecord = refusalRecordFrom(result.refusal.gate);
    if (record.decision === 'refuse') return { record, gate: gateRecord, survivors: [] as FusedHit[] };
    if (diversityOn) return { record, gate: gateRecord, survivors: rankedHits };
    return { record, gate: gateRecord, survivors: reserve(rankedHits).survivors };
  };

  const { record: decision, gate, survivors: refusalSurvivors } = served
    ? servedRefusal(served.result)
    : await runRefusalStage();

  async function runRefusalStage() {
    const refused = await runStage(
      spec('refusal', 'skip'),
      signal,
      async (stageSignal) => decide({ evidence: true, signal: stageSignal }),
      collector,
      {
        candidatesIn: rankedHits.length,
        counts: ({ record, reserved, evidenceRead, floorTranslated, floorHistoryFallback }): Record<string, number> => {
          const extra: Record<string, number> = {
            ...(coverageActive && !diversityOn ? { subq_reserved: reserved } : {}),
            ...(evidenceRead !== undefined ? { evidence_documents: evidenceRead } : {}),
            ...(floorTranslated ? { floor_translated_candidates: floorTranslated.candidates } : {}),
            ...(floorHistoryFallback ? { floor_history_fallback_candidates: floorHistoryFallback.candidates } : {}),
          };
          if (record.decision === 'refuse') return { refused: 1, ...extra };
          if (record.decision === 'answer') return { answered: 1, ...extra };
          return { not_applied: 1, ...extra };
        },
        detail: ({ record, gate, poolSize, exactMembers, floorCalibrated }) => {
          const base = record.basis !== 'none' ? record.basis : record.reason;
          const described =
            record === gate || config.v2.refusalFloor === 'similarity'
              ? base
              : poolSize === undefined
                ? `${base} floor=${config.v2.refusalFloor}`
                : `${base} floor=${config.v2.refusalFloor} pool=${poolSize}${exactMembers ? ` exact=${exactMembers}` : ''}`;
          // D-34: the calibration code, only while RAG_REFUSAL_FLOOR_CALIBRATED is effective and the similarity floor decided.
          const calibratedDetail = floorCalibrated ? `${described} floor_cal=${floorCalibrated.code}` : described;
          return degrade ? `${calibratedDetail} degrade=drop_top_candidate` : calibratedDetail;
        },
        // Phase 6 D-06 revision 1, D-34: the threshold key name only, present only while the translated or the calibrated floor is effective.
        attributes: ({ floorTranslated, floorCalibrated }) => {
          const key = floorTranslated?.key ?? floorCalibrated?.key;
          return key ? { floor_threshold_key: key } : undefined;
        },
      },
    );

    // A skipped refusal stage (disabled, failed or timed out) decides without the evidence read, on the hits' own text.
    return refused.skipped ? await decide({ evidence: false, signal }) : refused.value;
  }

  // D-31, D-51: rerank, refusal, identifier guard, diversify, reservation. The guard reads each candidate's identifiers in memory.
  let decided = refusalSurvivors;
  let identifierGuard: { dropped: number } | undefined;
  if (ctx.identifiers && ctx.identifiers.askedNorms.length > 0) {
    const { askedNorms, patterns } = ctx.identifiers;
    const guarded = await runStage(
      spec('identifier_guard', 'skip'),
      signal,
      async () => guardNearMisses(refusalSurvivors, askedNorms, { contentOf: (row) => row.hit.content, patterns }),
      collector,
      {
        candidatesIn: refusalSurvivors.length,
        candidatesOut: (value) => value.kept.length,
        counts: (value) => ({ dropped: value.dropped }),
      },
    );
    if (!guarded.skipped) {
      decided = guarded.value.kept;
      identifierGuard = { dropped: guarded.value.dropped };
    }
  }
  const output: RankStagesOutput = {
    decision,
    gate,
    survivors: decided,
    preRefusalHits,
    rerank: reranked.output,
    ...(identifierGuard ? { identifierGuard } : {}),
  };

  if (!diversityOn) {
    await runStage(diversifySpec, signal, async () => null, collector, { candidatesIn: decided.length });
    return output;
  }

  const mode = config.v2.resultDiversity;
  const tuning = effectiveTuningParams(
    profile,
    config,
    evalTuningOverrides(profile, stageOverrides?.retrievalOverrides),
    ctx.embeddingProfileId ? { embeddingProfileId: ctx.embeddingProfileId } : undefined,
  );
  const finalTopK = ctx.finalTopK ?? effectiveRetrievalParams(profile, config, null).final_top_k;
  const subQuestionOf = coverageActive ? (row: FusedHit) => [...subQuestionsOf(row, variants)] : undefined;
  const diversified = await runStage(
    diversifySpec,
    signal,
    async (): Promise<{ hits: FusedHit[]; alsoIn: Map<string, AlsoIn[]>; counts: DiversifyCounts; reserved: number }> => {
      const result = diversify(decided, {
        mode,
        lambda: tuning.diversity.mmr_lambda,
        windowFactor: tuning.diversity.mmr_window_factor,
        finalTopK,
        ...(reranked.output.ran ? { relevanceByChunk: reranked.output.scoreByChunk } : {}),
        ...(subQuestionOf ? { subQuestionOf } : {}),
      });
      const covered = reserve(result.hits);
      return { hits: covered.survivors, alsoIn: result.alsoIn, counts: result.counts, reserved: covered.reserved };
    },
    collector,
    {
      candidatesIn: decided.length,
      candidatesOut: (value) => value.hits.length,
      counts: (value): Record<string, number> => ({
        ...value.counts,
        ...(coverageActive ? { subq_reserved: value.reserved } : {}),
      }),
      detail: () => `mode=${mode}`,
    },
  );

  if (diversified.skipped) return { ...output, survivors: reserve(decided).survivors };
  return { ...output, survivors: diversified.value.hits, alsoIn: diversified.value.alsoIn };
}
