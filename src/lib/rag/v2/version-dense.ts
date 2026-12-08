/**
 * Plan 09-34 (CAP-05, D-26, D-27, D-35, D-40): query-time dense scoring of superseded versions. A superseded version keeps no vector
 * (D-58), so under a non-current version scope the lexical leg returns it with similarity null. This decorator embeds those rows with
 * the document side of the serving profile, scores them by cosine against the query vector of the search that found them, and merges
 * them into that search's dense list before fusion, so the floors, fusion and assembly read them as they read a current version.
 *
 * It reads only the legs its own backend call returned (SQL filtered them by tenant, access keys, readiness and version scope), builds
 * no request of its own, names no tenant and keeps its memo for one request. Codes and counts only; no text or id leaves it.
 */
import type { BackendLegs, BackendSearchRequest, RankedHit, RetrievalBackend } from '../backend/types';
import type { RpcClient } from '../backend/supabase-rpc';
import { getRagDeps } from '../deps';
import type { EmbeddingProfile } from '../embeddings/active-profile';
import { canonicalModelId } from '../embeddings/types';
import { cosine } from '../embeddings/verify-route';
import { attributeHeaderEnabled, chunkHeadersFor } from '../ingest/attributes/header';
import { getProcessingProfile, type DocType } from '../ingest/profiles/load';
import { buildEmbeddingText } from '../ingest/text/embedding-text';
import { scopeKey } from '../tenant/scope';

/** The search stage detail codes; one per request, the worst wins, none when nothing was attempted. */
export const VERSION_DENSE_SERVED = 'version_dense_query_time';
export const VERSION_DENSE_DEADLINE = 'version_dense_deadline';
export const VERSION_DENSE_FAILED = 'version_dense_failed';

type Outcome = 'served' | 'failed' | 'deadline';

/** The per-request state: memo, cap, turn order, outcomes and the chunk-id sets behind the four counts. */
export interface VersionDenseState {
  memo: Map<string, Promise<number[] | null>>;
  claimed: number;
  lastRelease: Promise<void>;
  outcomes: Outcome[];
  scored: Set<string>;
  overCap: Set<string>;
  unscorable: Set<string>;
  failed: Set<string>;
}

export interface VersionDenseOptions {
  state: VersionDenseState;
  /** The request's QueryEmbedding.profile; null while embedding profiles are off (the legacy embedder). */
  servingProfile: EmbeddingProfile | null;
  servingProfileId: string;
  maxTexts: number;
  deadlineMs: number;
  /** What one search stage may spend; an attempt ends before what is left of it since this wrapper's first search. */
  stageBudgetMs: number;
  /** The RPC client of the attribute header read; called only while RAG_ATTRIBUTE_HEADER is effective. */
  client: () => RpcClient;
  now?: () => number;
}

export function createVersionDenseState(): VersionDenseState {
  return {
    memo: new Map(),
    claimed: 0,
    lastRelease: Promise.resolve(),
    outcomes: [],
    scored: new Set(),
    overCap: new Set(),
    unscorable: new Set(),
    failed: new Set(),
  };
}

export function versionDenseCode(state: VersionDenseState): string | undefined {
  if (state.outcomes.includes('failed')) return VERSION_DENSE_FAILED;
  if (state.outcomes.includes('deadline')) return VERSION_DENSE_DEADLINE;
  if (state.outcomes.includes('served')) return VERSION_DENSE_SERVED;
  return undefined;
}

export function versionDenseCounts(state: VersionDenseState): Record<string, number> {
  return {
    version_dense_scored: state.scored.size,
    version_dense_over_cap: state.overCap.size,
    version_dense_unscorable: state.unscorable.size,
    version_dense_failed: state.failed.size,
  };
}

/** True only after a failed or late attempt; rows over the cap and unscorable rows are deterministic, not outages. */
export function versionDenseIncomplete(state: VersionDenseState): boolean {
  return state.outcomes.includes('failed') || state.outcomes.includes('deadline');
}

function hasHeaderTemplate(docType: string | null): boolean {
  if (!docType) return false;
  try {
    return Boolean(getProcessingProfile(docType as DocType).embedding_text_template?.header);
  } catch {
    return false;
  }
}

/**
 * The text ingest embedded for the chunk, rebuilt from the hit: section path, the stored attribute header when one came back, content.
 * Null (unscorable) when the document type has a header template and no stored header came back (the hit lacks the document columns the
 * template needs), or when the text is empty. An unknown document type gets no header, as the re-embed job does.
 */
export function versionDenseText(hit: Pick<RankedHit, 'sectionPath' | 'content' | 'docType'>, header?: string | null): string | null {
  const stored = header !== undefined && header !== null;
  if (!stored && hasHeaderTemplate(hit.docType)) return null;
  const text = buildEmbeddingText({
    section_path: hit.sectionPath,
    content: hit.content,
    template_header: '',
    ...(stored ? { attribute_header: header } : {}),
  });
  return text.trim().length === 0 ? null : text;
}

class AttemptDeadline extends Error {
  constructor() {
    super('version_dense_deadline');
    this.name = 'AttemptDeadline';
  }
}

class AttemptFailure extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'AttemptFailure';
  }
}

function eligible(req: BackendSearchRequest, servingProfileId: string): req is BackendSearchRequest & { denseVector: number[] } {
  return (
    req.versionScope !== undefined &&
    req.versionScope !== 'current' &&
    req.denseVector !== null &&
    req.denseLimit > 0 &&
    req.lexicalLimit > 0 &&
    req.embeddingProfileId === servingProfileId
  );
}

function needsScore(hit: RankedHit): boolean {
  return hit.isCurrent === false && (hit.similarity === null || !Number.isFinite(hit.similarity));
}

/** Similarity descending, then chunk id ascending (the SQL order); existing dense rows keep their order. */
function mergeDense(existing: readonly RankedHit[], scored: readonly RankedHit[], limit: number): RankedHit[] {
  const sim = (hit: RankedHit) => (hit.similarity !== null && Number.isFinite(hit.similarity) ? hit.similarity : Number.NEGATIVE_INFINITY);
  const incoming = [...scored].sort((a, b) => sim(b) - sim(a) || (a.chunkId < b.chunkId ? -1 : a.chunkId > b.chunkId ? 1 : 0));
  const merged: RankedHit[] = [];
  let i = 0;
  let j = 0;
  while (i < existing.length || j < incoming.length) {
    const left = existing[i];
    const right = incoming[j];
    const takeRight =
      right !== undefined && (left === undefined || sim(right) > sim(left) || (sim(right) === sim(left) && right.chunkId < left.chunkId));
    if (takeRight) {
      merged.push(right);
      j += 1;
    } else {
      merged.push(left!);
      i += 1;
    }
  }
  return merged.slice(0, limit).map((hit, index) => ({ ...hit, rank: index + 1 }));
}

/** Runs the embedder under the attempt signal and rejects at the attempt deadline even if the embedder ignores its signal. */
async function embedWithin(texts: string[], profile: EmbeddingProfile | null, requestSignal: AbortSignal, budgetMs: number) {
  const attempt = new AbortController();
  const onAbort = () => attempt.abort(requestSignal.reason);
  requestSignal.addEventListener('abort', onAbort, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      attempt.abort(new AttemptDeadline());
      reject(new AttemptDeadline());
    }, Math.max(1, budgetMs));
  });
  try {
    return await Promise.race([getRagDeps().documentEmbedder(texts, { signal: attempt.signal, profile }), deadline]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    requestSignal.removeEventListener('abort', onAbort);
  }
}

/**
 * The backend as seen by the legs of one leg run under a non-current version scope. Every member but search is the backend's own; a
 * request that is not eligible (current scope, no query vector such as term:0, another profile such as a binding leg) passes through.
 */
export function withVersionDense(backend: RetrievalBackend, options: VersionDenseOptions): RetrievalBackend {
  const { state } = options;
  const now = options.now ?? (() => Date.now());
  let firstCallAt: number | null = null;
  const wrapped = Object.create(backend) as RetrievalBackend;
  Object.defineProperty(wrapped, 'search', {
    value: async (req: BackendSearchRequest): Promise<BackendLegs> => {
      firstCallAt ??= now();
      if (!eligible(req, options.servingProfileId)) return backend.search(req);
      // The turn is taken before the backend call, so the cap is claimed in the order the searches were started.
      const previous = state.lastRelease;
      let release!: () => void;
      state.lastRelease = new Promise<void>((resolve) => {
        release = resolve;
      });
      let released = false;
      const releaseTurn = () => {
        if (!released) {
          released = true;
          release();
        }
      };
      let legs: BackendLegs;
      let claimedIds: string[] = [];
      let claimedTexts: string[] = [];
      const fresh: RankedHit[] = [];
      const reused: RankedHit[] = [];
      try {
        legs = await backend.search(req);
        await previous;
        const inDense = new Set(legs.dense.map((hit) => hit.chunkId));
        const selected = legs.lexical.filter((hit) => needsScore(hit) && !inDense.has(hit.chunkId));
        if (selected.length === 0) return legs;
        for (const hit of selected) (state.memo.has(hit.chunkId) ? reused : fresh).push(hit);
        const toRead = fresh.filter((hit) => !state.overCap.has(hit.chunkId) && !state.unscorable.has(hit.chunkId));
        let headers = new Map<string, string>();
        if (toRead.length > 0 && attributeHeaderEnabled()) {
          try {
            const tenantKey = scopeKey(req.scope).toLowerCase();
            headers = await chunkHeadersFor(
              toRead.map((hit) => ({ chunkId: hit.chunkId, tenantKey })),
              { signal: req.signal, db: options.client() },
            );
          } catch (error) {
            if (req.signal.aborted) throw error;
            for (const hit of toRead) {
              state.memo.set(hit.chunkId, Promise.resolve(null));
              state.failed.add(hit.chunkId);
            }
            state.outcomes.push('failed');
            return legs;
          }
        }
        for (const hit of toRead) {
          const text = versionDenseText(hit, headers.get(hit.chunkId));
          if (text === null) {
            state.unscorable.add(hit.chunkId);
            continue;
          }
          if (state.claimed >= options.maxTexts) {
            state.overCap.add(hit.chunkId);
            continue;
          }
          state.claimed += 1;
          claimedIds.push(hit.chunkId);
          claimedTexts.push(text);
        }
      } finally {
        releaseTurn();
      }

      if (claimedIds.length > 0) {
        let resolveVectors!: (vectors: number[][] | null) => void;
        const pending = new Promise<number[][] | null>((resolve) => {
          resolveVectors = resolve;
        });
        claimedIds.forEach((id, index) => state.memo.set(id, pending.then((vectors) => vectors?.[index] ?? null)));
        const elapsed = firstCallAt === null ? 0 : now() - firstCallAt;
        const budget = Math.max(1, Math.min(options.deadlineMs, options.stageBudgetMs - elapsed));
        try {
          const output = await embedWithin(claimedTexts, options.servingProfile, req.signal, budget);
          if (output.vectors.length !== claimedTexts.length) throw new AttemptFailure('count');
          if (output.vectors.some((vector) => vector.length !== req.denseVector.length)) throw new AttemptFailure('dims');
          const expected = options.servingProfile?.model ?? null;
          if (expected !== null && output.model !== null && canonicalModelId(output.model) !== canonicalModelId(expected)) {
            throw new AttemptFailure('model');
          }
          resolveVectors(output.vectors);
          state.outcomes.push('served');
        } catch (error) {
          resolveVectors(null);
          if (req.signal.aborted) throw error;
          for (const id of claimedIds) state.failed.add(id);
          state.outcomes.push(error instanceof AttemptDeadline ? 'deadline' : 'failed');
          return legs;
        } finally {
          claimedIds = [];
          claimedTexts = [];
        }
      }

      const scoredHits = new Map<string, RankedHit>();
      for (const hit of [...fresh, ...reused]) {
        const memo = state.memo.get(hit.chunkId);
        if (!memo) continue;
        const vector = await memo;
        if (vector === null) continue;
        const similarity = cosine(req.denseVector, vector);
        if (!Number.isFinite(similarity)) {
          state.unscorable.add(hit.chunkId);
          continue;
        }
        state.scored.add(hit.chunkId);
        scoredHits.set(hit.chunkId, { ...hit, similarity });
      }
      if (scoredHits.size === 0) return legs;
      return {
        ...legs,
        lexical: legs.lexical.map((hit) => scoredHits.get(hit.chunkId) ?? hit),
        dense: mergeDense(legs.dense, [...scoredHits.values()].map((hit) => ({ ...hit })), req.denseLimit),
      };
    },
  });
  return wrapped;
}
