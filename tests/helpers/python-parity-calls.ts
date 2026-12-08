// Plan 08-21: the call-sequence normalisation of the same-calls tests. Concurrent search calls (variants, retries, the dense call
// beside the BM25 call) have no defined arrival order at the edge, so every maximal run of consecutive search calls is sorted by
// path and argument text (key order kept, so a different key order still differs). The strict start order is held by the shared
// ladder vectors, where one search runs alone.

export interface ComparableCall {
  path: string;
  args?: Record<string, unknown> | undefined;
}

export interface ComparableCallsOptions {
  /** Leave out the lexical statistics readiness read; each process caches it on its own (plan 08-21, Task 3). */
  dropReadiness?: boolean;
}

const SEARCH_FUNCTIONS = new Set(['hybrid_search_chunks', 'rag_bm25_search_chunks']);
const READINESS_FUNCTION = 'rag_lexstats_status';

function functionName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

function sortKey(call: ComparableCall): string {
  return `${call.path}\u0000${JSON.stringify(call.args ?? null)}`;
}

export function comparableCalls<T extends ComparableCall>(calls: readonly T[], options: ComparableCallsOptions = {}): T[] {
  const kept = options.dropReadiness ? calls.filter((call) => functionName(call.path) !== READINESS_FUNCTION) : [...calls];
  const out: T[] = [];
  let run: T[] = [];
  const flush = (): void => {
    const keyed = run.map((call) => ({ call, key: sortKey(call) }));
    keyed.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    out.push(...keyed.map((entry) => entry.call));
    run = [];
  };
  for (const call of kept) {
    if (SEARCH_FUNCTIONS.has(functionName(call.path))) {
      run.push(call);
      continue;
    }
    flush();
    out.push(call);
  }
  flush();
  return out;
}
