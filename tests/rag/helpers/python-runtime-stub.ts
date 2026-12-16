import { verifyRetrieveToken } from '@/lib/rag/tenant/retrieve-token';
import type { RetrievalCoreReply } from '@/lib/rag/v2/python-core';

// Plan 08-25: a stub sidecar behind RagDeps.fetch. It answers POST /v1/retrieve only, verifies the token against the exact payload
// string with the shared secret, records the claims, and answers what the test scripts. Every other URL is counted as a stray call.

export const STUB_SIDECAR_URL = 'http://sidecar.stub.invalid';
export const STUB_SIDECAR_SECRET = 'stub-shared-secret';
export const STUB_TOKEN_SECRET = 'stub-retrieve-token-secret-0123456789abcdef';

export const PYTHON_RUNTIME_ENV = {
  RAG_RETRIEVAL_RUNTIME: 'python',
  RAG_SIDECAR_URL: STUB_SIDECAR_URL,
  RAG_SIDECAR_SECRET: STUB_SIDECAR_SECRET,
  RAG_RETRIEVE_TOKEN_SECRET: STUB_TOKEN_SECRET,
} as const;

export const FIXTURE_CHUNK = '00000000-0000-4000-8000-000000000001';
export const FIXTURE_DOCUMENT = '00000000-0000-4000-8000-0000000000d1';

/** The fixture hybrid_search_chunks row the TS arm reads; the stub's default reply carries the same hit. */
export const FIXTURE_HYBRID_ROWS = [
  {
    leg: 'dense',
    rank: 1,
    chunk_id: FIXTURE_CHUNK,
    document_id: FIXTURE_DOCUMENT,
    content: 'fixture chunk body',
    metadata: null,
    chunk_index: 0,
    similarity: 0.9,
    lexical_score: null,
    doc_type: null,
    language: 'en',
    parent_id: null,
    section_path: null,
    chunk_kind: null,
    document_filename: 'fixture.md',
    document_created_at: null,
    document_metadata: null,
    document_content_preview: null,
    dense_mode: 'exact',
  },
];

const NOT_APPLIED = { decision: 'not_applied', basis: 'none', reason: 'switch_off', top_score: null, threshold: null, cell_key: null } as const;

type WireRank = {
  rerank: { action: string; status?: string; reason?: string; detail?: string | null; reranker?: unknown };
  refusal: { floor_text: number; threshold_enabled: boolean; floor_translated?: boolean };
};

/** The rank block and stages the core writes for a record plan (as python-core-rank.test.ts's rankedReply), over 0 or 1 hit. */
function withRank(reply: RetrievalCoreReply, rank: WireRank | undefined): RetrievalCoreReply {
  if (!rank) return reply;
  const top = reply.fused_hits[0]?.hit.similarity ?? null;
  const floor = rank.refusal.floor_text;
  const decision =
    top === null
      ? { ...NOT_APPLIED, reason: 'no_candidates' }
      : top > floor
        ? { decision: 'answer', basis: 'none', reason: 'above_similarity_floor', top_score: top, threshold: floor, cell_key: null }
        : { decision: 'refuse', basis: 'similarity_floor', reason: 'below_similarity_floor', top_score: top, threshold: floor, cell_key: null };
  const gateReason = !rank.refusal.threshold_enabled ? 'switch_off' : rank.rerank.reranker ? 'reranker_unavailable' : 'reranker_disabled';
  const countKey = { answer: 'answered', refuse: 'refused', not_applied: 'not_applied' }[decision.decision as 'answer' | 'refuse' | 'not_applied'];
  const n = reply.fused_hits.length;
  return {
    ...reply,
    stages: [
      ...reply.stages,
      {
        name: 'rerank',
        status: rank.rerank.status,
        reason: rank.rerank.reason,
        started_ms: 2,
        ended_ms: 2,
        candidates_in: n,
        candidates_out: null,
        ...(rank.rerank.detail ? { detail: rank.rerank.detail } : {}),
      },
      {
        name: 'refusal',
        status: 'ok',
        started_ms: 2,
        ended_ms: 3,
        candidates_in: n,
        candidates_out: null,
        counts: { [countKey]: 1, ...(rank.refusal.floor_translated ? { floor_translated_candidates: 0 } : {}) },
        detail: decision.basis !== 'none' ? decision.basis : decision.reason,
      },
    ],
    rank: { rerank: { status: rank.rerank.status }, refusal: { decision, gate: { ...NOT_APPLIED, reason: gateReason } } },
  } as RetrievalCoreReply;
}

export function stubReply(requestId: string, hits: 'one' | 'none' = 'one', rank?: unknown): RetrievalCoreReply {
  return withRank(baseReply(requestId, hits), rank as WireRank | undefined);
}

function baseReply(requestId: string, hits: 'one' | 'none'): RetrievalCoreReply {
  const fused =
    hits === 'none'
      ? []
      : [
          {
            hit: {
              rank: 1,
              chunk_id: FIXTURE_CHUNK,
              document_id: FIXTURE_DOCUMENT,
              parent_id: null,
              content: 'fixture chunk body',
              metadata: {},
              chunk_index: 0,
              section_path: [],
              chunk_kind: null,
              similarity: 0.9,
              lexical_score: null,
              doc_type: null,
              language: 'en',
              document: { filename: 'fixture.md', created_at: null, metadata: {}, content_preview: '' },
            },
            score: 1 / 61,
            ranks: { 'dense:0': 1 },
          },
        ];
  const n = fused.length;
  return {
    contract_version: 1,
    request_id: requestId,
    fused_hits: fused,
    dedupe_counts: { candidates_in: n, deduped: 0, rerank_input: n, capped_from: n },
    dense_modes: ['exact'],
    stages: [
      { name: 'search', status: 'ok', started_ms: 0, ended_ms: 1, candidates_in: null, candidates_out: n, counts: { dense: n, lexical: 0 } },
      { name: 'fuse', status: 'ok', started_ms: 1, ended_ms: 1, candidates_in: null, candidates_out: n },
      {
        name: 'dedupe',
        status: 'ok',
        started_ms: 1,
        ended_ms: 2,
        candidates_in: n,
        candidates_out: n,
        counts: { candidates_in: n, deduped: 0, rerank_input: n, capped_from: n },
      },
    ],
    rpc_calls: 1,
  } as RetrievalCoreReply;
}

export type StubBehaviour =
  | { kind: 'reply'; hits?: 'one' | 'none'; delayMs?: number }
  | { kind: 'status'; status: number; body?: unknown }
  | { kind: 'body'; text: string }
  | { kind: 'hang' }
  | { kind: 'unserved' };

export interface StubCall {
  url: string;
  headers: Record<string, string>;
  claims: Extract<ReturnType<typeof verifyRetrieveToken>, { ok: true }>["claims"] | null;
  tokenReason: string | null;
  payload: Record<string, unknown>;
}

export interface StubSidecar {
  fetch: typeof fetch;
  calls: StubCall[];
  stray: string[];
  behave(next: StubBehaviour): void;
}

function abortError(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException('aborted', 'AbortError');
}

export function stubSidecar(initial: StubBehaviour = { kind: 'reply' }, passThrough?: typeof fetch): StubSidecar {
  let behaviour = initial;
  const calls: StubCall[] = [];
  const stray: string[] = [];
  const stubFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url !== `${STUB_SIDECAR_URL}/v1/retrieve`) {
      if (passThrough) return passThrough(input, init);
      stray.push(url);
      throw new Error(`stub sidecar: unexpected fetch ${url}`);
    }
    const headers = Object.fromEntries(new Headers(init?.headers).entries());
    const body = JSON.parse(String(init?.body)) as { token: string; payload: string };
    const verified = verifyRetrieveToken(body.token, { secret: STUB_TOKEN_SECRET, payload: body.payload });
    const payload = JSON.parse(body.payload) as Record<string, unknown>;
    calls.push({ url, headers, claims: verified.ok ? verified.claims : null, tokenReason: verified.ok ? null : verified.reason, payload });
    const signal = init?.signal ?? undefined;
    const current = behaviour;
    if (current.kind === 'hang' || (current.kind === 'reply' && current.delayMs)) {
      await new Promise<void>((resolve, reject) => {
        const timer = current.kind === 'reply' ? setTimeout(resolve, current.delayMs) : null;
        signal?.addEventListener('abort', () => {
          if (timer) clearTimeout(timer);
          reject(abortError(signal));
        });
      });
    }
    if (current.kind === 'status') return new Response(JSON.stringify(current.body ?? { error: 'stub' }), { status: current.status });
    if (current.kind === 'body') return new Response(current.text, { status: 200 });
    if (current.kind === 'unserved') {
      return new Response(JSON.stringify({ ...baseReply(String(payload.request_id), 'one'), rank: { unserved: 'rerank_key_missing' } }), { status: 200 });
    }
    return new Response(JSON.stringify(stubReply(String(payload.request_id), current.kind === 'reply' ? current.hits : 'one', payload.rank)), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  return {
    fetch: stubFetch,
    calls,
    stray,
    behave(next) {
      behaviour = next;
    },
  };
}
