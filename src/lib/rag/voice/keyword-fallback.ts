import type { SupabaseClient } from '@supabase/supabase-js';
import { logger } from '@/lib/logger';
import { accessTableFilter, withAccessGroups, type ScopeAccessFilter } from '../tenant/access-filter';
import { scopeKey, tenantPredicate, type TenantScope } from '../tenant/scope';

export interface VoiceChunk {
  id?: string;
  chunk_id?: string;
  document_id?: string;
  content?: string;
  similarity?: number;
  metadata?: Record<string, any> | null;
  keywordRelevance?: number;
  embedding?: number[];
}

export interface VoiceKeywords {
  cleanQuery: string;
  keywords: string[];
  searchKeywords: string[];
}

export interface VoiceKeywordFallbackInput {
  query: string;
  scope: TenantScope;
  admin: SupabaseClient;
  signal: AbortSignal;
  existing: VoiceChunk[];
  /** D-11: the request's access filter; every chunk and document read here carries it. */
  access: ScopeAccessFilter;
  /** The stage timeout; the database statement stops once it has passed. */
  timeoutMs?: number;
}

interface ChunkQueryResult {
  data: VoiceChunk[] | null;
  error: { message: string } | null;
}

interface ChunkFilter {
  eq(column: string, value: unknown): ChunkFilter;
  not(column: string, operator: string, value: unknown): ChunkFilter;
  or(filters: string): ChunkFilter;
  in(column: string, values: string[]): ChunkFilter;
  limit(count: number): { abortSignal(signal: AbortSignal): PromiseLike<{ data: unknown; error: { message: string } | null }> };
}

/**
 * Every chunk read here is restricted to current, ready chunks (D-08) the caller may see (D-11): a quarantined, superseded or
 * restricted chunk is never a keyword hit.
 */
function chunkSelect(admin: SupabaseClient, columns: string, keys: readonly string[] | null): ChunkFilter {
  return withAccessGroups((admin.from('document_chunks').select(columns) as unknown as ChunkFilter).eq('is_current', true).eq('status', 'ready'), keys);
}

const STOP_WORDS = new Set(['the', 'is', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'on', 'with', 'by', 'at', 'show', 'me', 'what', 'where', 'can', 'you', 'please', 'who']);

const SYNONYMS: Record<string, string[]> = {
  creator: ['created', 'maker', 'founder', 'built'],
  created: ['creator', 'maker', 'founder', 'built'],
  maker: ['creator', 'created', 'founder'],
  founder: ['creator', 'created'],
  logo: ['icon', 'symbol'],
};

const IMAGE_INTENT_WORDS = ['show', 'see', 'look', 'view', 'logo', 'image', 'picture', 'photo', 'icon', 'symbol', 'who', 'creator', 'created', 'founder', 'maker'];
const PERSON_QUERY_WORDS = ['who', 'creator', 'founder', 'created', 'maker'];
const PERSON_TERMS = ['carlos', 'marcial', 'creator', 'founder', 'maker', 'author'];

const CONTENT_MATCH_KEYWORDS = ['creator', 'created', 'founder', 'maker', 'carlos', 'marcial'];

const IMAGE_LIMIT = 20;
const PHRASE_LIMIT = 100;
const KEYWORD_LIMIT = 50;

// Used only while migration 1016 (rag_voice_keyword_candidates) is not applied.
const MAX_SCOPE_DOCUMENTS = 500;
const DOCUMENT_BATCH_SIZE = 100;
const MISSING_FUNCTION_CODES: ReadonlySet<string> = new Set(['PGRST202', '42883']);

export function deriveVoiceKeywords(query: string): VoiceKeywords {
  let cleanQuery = '';
  let keywords: string[] = [];
  let searchKeywords: string[] = [];

  if (query.split(' ').length < 15) {
    cleanQuery = query
      .toLowerCase()
      .replace(/['’]s/g, '')
      .replace(/[^\w\s]/g, '');

    keywords = cleanQuery.split(/\s+/).filter((w) => !STOP_WORDS.has(w) && w.length > 2);

    const expanded = [...keywords];
    keywords.forEach((kw) => {
      if (SYNONYMS[kw]) expanded.push(...SYNONYMS[kw]);
    });
    searchKeywords = [...new Set(expanded)];
  }

  return { cleanQuery, keywords, searchKeywords };
}

async function inScopeDocumentIds(
  admin: SupabaseClient,
  scope: TenantScope,
  signal: AbortSignal,
  keys: readonly string[] | null,
): Promise<string[] | null> {
  const predicate = tenantPredicate(scope);
  if (predicate.kind === 'none') return null;

  const base = withAccessGroups(admin.from('documents').select('id').eq('is_current', true).eq('status', 'ready'), keys);
  const scoped =
    predicate.kind === 'org' ? base.eq('organization_id', predicate.organizationId) : base.eq('user_id', predicate.userId).is('organization_id', null);
  const { data, error } = await scoped.limit(MAX_SCOPE_DOCUMENTS).abortSignal(signal);
  if (error) throw new Error(`[Voice Keyword Fallback] in-scope document lookup failed: ${error.message}`);

  const ids = ((data ?? []) as Array<{ id: string }>).map((row) => row.id);
  if (ids.length >= MAX_SCOPE_DOCUMENTS) {
    console.warn('[Document Search] Voice keyword fallback limited to the first in-scope documents', { limit: MAX_SCOPE_DOCUMENTS });
  }
  return ids;
}

async function queryChunks(
  admin: SupabaseClient,
  keys: readonly string[] | null,
  documentIds: string[] | null,
  signal: AbortSignal,
  columns: string,
  refine: (query: ChunkFilter) => ChunkFilter,
  limit: number,
): Promise<ChunkQueryResult> {
  if (documentIds === null) {
    const { data, error } = await refine(chunkSelect(admin, columns, keys)).limit(limit).abortSignal(signal);
    return { data: data as VoiceChunk[] | null, error };
  }
  if (documentIds.length === 0) return { data: [], error: null };

  const batches: string[][] = [];
  for (let i = 0; i < documentIds.length; i += DOCUMENT_BATCH_SIZE) batches.push(documentIds.slice(i, i + DOCUMENT_BATCH_SIZE));

  const responses = await Promise.all(
    batches.map((batch) => refine(chunkSelect(admin, columns, keys).in('document_id', batch)).limit(limit).abortSignal(signal)),
  );
  const failed = responses.find((response) => response.error);
  if (failed?.error) return { data: null, error: failed.error };
  const data = responses.flatMap((response) => (response.data ?? []) as VoiceChunk[]).slice(0, limit);
  return { data, error: null };
}

function matchesAny(text: string, terms: string[]): boolean {
  const lower = text.toLowerCase();
  return terms.some((term) => lower.includes(term));
}

function imageMeta(chunk: VoiceChunk): string {
  return `${chunk.metadata?.name || ''} ${chunk.metadata?.image_context || ''}`;
}

interface KeywordPlan {
  imagePatterns: string[] | null;
  phrasePattern: string;
  keywordPatterns: string[];
  contentPatterns: string[];
}

interface KeywordCandidates {
  image: { data: VoiceChunk[] | null; error: { message: string } | null };
  phrase: VoiceChunk[] | null;
  keyword: { data: VoiceChunk[] | null; error: { message: string } | null };
}

interface CandidateRow {
  query_kind: 'image' | 'phrase' | 'keyword';
  id: string;
  document_id: string;
  content: string;
  metadata: Record<string, any> | null;
}

function patterns(terms: string[]): string[] {
  return terms.map((term) => `%${term}%`);
}

/** One statement for the three reads (migration 1016): tenant key instead of the document-id lookup, the same predicates and caps. */
async function candidatesByRpc(
  admin: SupabaseClient,
  scope: TenantScope,
  keys: readonly string[] | null,
  plan: KeywordPlan,
  signal: AbortSignal,
  timeoutMs: number | undefined,
): Promise<KeywordCandidates | 'missing'> {
  const { data, error } = await admin
    .rpc('rag_voice_keyword_candidates', {
      p_tenant_key: scopeKey(scope),
      p_access_keys: keys === null ? null : [...keys],
      p_image_patterns: plan.imagePatterns,
      p_image_limit: IMAGE_LIMIT,
      p_phrase_pattern: plan.phrasePattern,
      p_phrase_limit: PHRASE_LIMIT,
      p_keyword_patterns: plan.keywordPatterns.length > 0 ? plan.keywordPatterns : null,
      p_content_patterns: plan.contentPatterns.length > 0 ? plan.contentPatterns : null,
      p_keyword_limit: KEYWORD_LIMIT,
      p_timeout_ms: timeoutMs !== undefined && Number.isFinite(timeoutMs) ? Math.max(0, Math.floor(timeoutMs)) : null,
    })
    .abortSignal(signal);
  if (error) {
    if (MISSING_FUNCTION_CODES.has((error as { code?: string }).code ?? '')) return 'missing';
    throw new Error(`[Voice Keyword Fallback] keyword candidates failed: ${error.message}`);
  }
  const rows = (data ?? []) as CandidateRow[];
  const of = (kind: CandidateRow['query_kind']): VoiceChunk[] =>
    rows.filter((row) => row.query_kind === kind).map((row) => ({ id: row.id, document_id: row.document_id, content: row.content, metadata: row.metadata }));
  return {
    image: { data: plan.imagePatterns ? of('image') : null, error: null },
    phrase: of('phrase'),
    keyword: { data: plan.keywordPatterns.length > 0 ? of('keyword') : null, error: null },
  };
}

let missingFunctionWarned = false;

/** The pre-1016 reads: document ids first, then one serial PostgREST read per query in batches of 100 document ids. */
async function candidatesByTableReads(
  admin: SupabaseClient,
  scope: TenantScope,
  keys: readonly string[] | null,
  plan: KeywordPlan,
  signal: AbortSignal,
): Promise<KeywordCandidates> {
  const documentIds = await inScopeDocumentIds(admin, scope, signal, keys);
  const columns = 'id, document_id, content, metadata';

  let image: KeywordCandidates['image'] = { data: null, error: null };
  if (plan.imagePatterns) {
    const imageConditions = plan.imagePatterns.map((p) => `metadata->>image_context.ilike.${p},metadata->>name.ilike.${p}`).join(',');
    image = await queryChunks(admin, keys, documentIds, signal, columns, (q) => q.not('metadata->>image_url', 'is', 'null').or(imageConditions), IMAGE_LIMIT);
  }

  const phraseConditions = [`metadata->>name.ilike.${plan.phrasePattern}`, `metadata->>image_context.ilike.${plan.phrasePattern}`];
  const { data: phrase } = await queryChunks(admin, keys, documentIds, signal, columns, (q) => q.or(phraseConditions.join(',')), PHRASE_LIMIT);

  let keyword: KeywordCandidates['keyword'] = { data: null, error: null };
  if (plan.keywordPatterns.length > 0) {
    const contentSet = new Set(plan.contentPatterns);
    const conditions: string[] = [];
    for (const p of plan.keywordPatterns) {
      conditions.push(`metadata->>image_context.ilike.${p}`);
      conditions.push(`metadata->>name.ilike.${p}`);
      if (contentSet.has(p)) conditions.push(`content.ilike.${p}`);
    }
    keyword = await queryChunks(admin, keys, documentIds, signal, columns, (q) => q.or(conditions.join(',')), KEYWORD_LIMIT);
  }
  return { image, phrase, keyword };
}

/**
 * Text-based retrieval for named entities that vector search can miss. In personal and org scopes every chunk read is restricted to
 * the scope's tenant key and to the documents the scope owns, so keyword hits cannot cross tenants.
 */
export async function voiceKeywordFallback(input: VoiceKeywordFallbackInput): Promise<VoiceChunk[]> {
  const { query, scope, admin, signal } = input;
  const chunks: VoiceChunk[] = input.existing.map((chunk) => ({ ...chunk }));

  const { keywords, searchKeywords } = deriveVoiceKeywords(query);
  if (searchKeywords.length === 0) return chunks;

  logger.db('[Document Search] Voice keyword search', { keywordCount: searchKeywords.length });

  const keys = accessTableFilter(input.access);
  const queryLower = query.toLowerCase();
  const isImageIntent = IMAGE_INTENT_WORDS.some((w) => queryLower.includes(w));
  const plan: KeywordPlan = {
    imagePatterns: isImageIntent ? patterns(searchKeywords) : null,
    phrasePattern: `%${keywords.join('%')}%`,
    keywordPatterns: patterns(searchKeywords),
    contentPatterns: patterns(searchKeywords.filter((kw) => CONTENT_MATCH_KEYWORDS.includes(kw))),
  };

  let candidates = await candidatesByRpc(admin, scope, keys, plan, signal, input.timeoutMs);
  if (candidates === 'missing') {
    if (!missingFunctionWarned) {
      missingFunctionWarned = true;
      console.warn('[Document Search] Voice keyword fallback uses table reads: apply migration 1016');
    }
    candidates = await candidatesByTableReads(admin, scope, keys, plan, signal);
  }

  // Single-tenant vector rows carry no id, so only chunks added here are deduplicated; kept for output parity.
  const existingIds = new Set(chunks.map((c) => c.id));

  if (isImageIntent) {
    const { data: imageData, error: imageError } = candidates.image;

    if (!imageError && imageData && imageData.length > 0) {
      let matchesToProcess = imageData;

      if (queryLower.includes('logo')) {
        const logoSpecific = imageData.filter(
          (img) => (img.metadata?.name || '').toLowerCase().includes('logo') || (img.metadata?.image_context || '').toLowerCase().includes('logo'),
        );
        if (logoSpecific.length > 0) matchesToProcess = logoSpecific;
      } else if (PERSON_QUERY_WORDS.some((w) => queryLower.includes(w))) {
        const creatorMatches = imageData.filter((img) => matchesAny(imageMeta(img), PERSON_TERMS));
        if (creatorMatches.length > 0) matchesToProcess = creatorMatches;
      }

      matchesToProcess.forEach((img) => {
        if (existingIds.has(img.id)) {
          const existingChunk = chunks.find((c) => c.id === img.id);
          if (existingChunk) existingChunk.similarity = 3.0;
        } else {
          chunks.push({ ...img, similarity: 3.0 });
          existingIds.add(img.id);
        }
      });
    }
  }

  const phraseData = candidates.phrase;
  if (phraseData && phraseData.length > 0) {
    const phraseIds = new Set(chunks.map((c) => c.id));
    for (const pc of phraseData) {
      if (!phraseIds.has(pc.id)) {
        chunks.push({ ...pc, similarity: 2.0 });
        phraseIds.add(pc.id);
      }
    }
  }

  if (plan.keywordPatterns.length > 0) {
    const { data: keywordData, error: keywordError } = candidates.keyword;

    if (!keywordError && keywordData && keywordData.length > 0) {
      const scored = keywordData.map((kc) => {
        const matchText = [kc.metadata?.image_context || '', kc.metadata?.name || '', kc.content || ''].join(' ').toLowerCase();

        let matchCount = 0;
        for (const kw of keywords) {
          if (matchText.includes(kw)) matchCount++;
        }

        const isLogoQuery = keywords.includes('logo');
        const isLogoContent = matchText.includes('logo');
        const isPersonQuery = ['creator', 'founder', 'carlos', 'who'].some((k) => keywords.includes(k));
        const isPersonContent = ['carlos', 'marcial', 'creator', 'founder'].some((k) => matchText.includes(k));

        let penalty = 0;
        if (isLogoQuery && !isLogoContent) penalty = 0.5;
        if (isLogoContent && !isLogoQuery) penalty = 0.2;

        let relevance = matchCount / Math.max(1, keywords.length);
        if (isLogoQuery && isLogoContent) relevance += 0.4;
        if (isPersonQuery && isPersonContent) relevance += 0.4;
        relevance -= penalty;

        return { ...kc, keywordRelevance: Math.max(0.1, relevance) };
      });

      scored.sort((a, b) => b.keywordRelevance - a.keywordRelevance);

      const relevantChunks = scored.filter((kc) => kc.keywordRelevance >= 0.25);

      const keywordIds = new Set(chunks.map((c) => c.id));
      for (const kc of relevantChunks.slice(0, 5)) {
        if (!keywordIds.has(kc.id)) {
          chunks.push({ ...kc, similarity: kc.keywordRelevance });
          keywordIds.add(kc.id);
        }
      }
    } else if (keywordError) {
      console.warn('[Document Search] Voice keyword fallback error', { message: keywordError.message });
    }
  }

  return chunks;
}
