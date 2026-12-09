import type { RankedHit } from '../backend/types';

export interface RankedList {
  id: string;
  weight: number;
  hits: RankedHit[];
}

export interface FusedHit {
  hit: RankedHit;
  score: number;
  ranks: Record<string, number>;
  /** Set by the search stage with the query layer on: the dense similarity under the standalone variant (0 when absent). */
  standaloneSimilarity?: number;
  /**
   * Phase 6 D-06 revision 1, set only while RAG_REFUSAL_FLOOR_TRANSLATED is effective: the largest dense similarity of the chunk
   * under a variant of kind translated; absent when no translated variant's dense leg found it.
   */
  translatedSimilarity?: number;
  /**
   * Phase 6 D-06 revision 2, set only on a request that tracks the history-fallback floor (RAG_REFUSAL_FLOOR_HISTORY_FALLBACK
   * effective for the profile): the largest dense similarity of the chunk under the variant of kind history_fallback; absent when
   * that variant's dense leg did not find it.
   */
  historyFallbackSimilarity?: number;
  /**
   * Phase 6 D-06 revisions 1 and 2, set by the rank stage only while the translated floor is effective or the request tracks the
   * history-fallback floor: the value the refusal floor read.
   */
  floorSimilarity?: number;
}

export function rrf(lists: RankedList[], k = 60): FusedHit[] {
  const orderedLists = [...lists].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const acc = new Map<string, { score: number; ranks: Record<string, number>; hit: RankedHit }>();

  for (const list of orderedLists) {
    if (list.weight <= 0 || list.hits.length === 0) {
      continue;
    }
    for (const hit of list.hits) {
      const existing = acc.get(hit.chunkId);
      if (existing) {
        existing.score += list.weight / (k + hit.rank);
        existing.ranks[list.id] = hit.rank;
      } else {
        acc.set(hit.chunkId, {
          score: list.weight / (k + hit.rank),
          ranks: { [list.id]: hit.rank },
          hit,
        });
      }
    }
  }

  return [...acc.values()]
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.hit.chunkId < b.hit.chunkId ? -1 : a.hit.chunkId > b.hit.chunkId ? 1 : 0;
    })
    .map((entry) => ({
      hit: entry.hit,
      score: entry.score,
      ranks: entry.ranks,
    }));
}