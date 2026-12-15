import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { NextRequest } from 'next/server';
import { RagTraceSchema } from '@/lib/rag-eval/contracts.generated';
import { installChatPipeline, retrievalWith } from '../helpers/chat-route-fakes';

const SECRET = 'a'.repeat(48);
const ENV_NAMES = ['RAG_EVAL_SECRET', 'RAG_EVAL_ENDPOINT_ENABLED', 'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE'] as const;
const env = process.env as Record<string, string | undefined>;

const h = await vi.hoisted(async () => {
  const fakes = await import('../helpers/chat-route-fakes');
  return { ...fakes.createChatRouteHarness(), floorValues: null as Record<string, number> | null };
});

vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase')>()),
  getSupabaseAdmin: () => h.supabase.client,
}));

let saved: Record<string, string | undefined>;

/** The trace candidate keys before Phase 6 D-06 revision 1 (the contract fills the nullable defaults). */
const TODAY_KEYS = [
  'chunk_id',
  'content',
  'document_id',
  'document_name',
  'final_score',
  'fused_score',
  'has_image',
  'language',
  'match_reason',
  'rank',
  'rerank_score',
  'similarity',
];

function row(id: string, similarity: number) {
  return {
    chunk_id: `chunk-${id}`,
    document_id: `doc-${id}`,
    content: `Synthetic probe chunk ${id}`,
    similarity,
    metadata: null,
    temporal_score: 0,
    financial_score: 0,
    final_score: similarity,
    match_reason: 'similarity',
  };
}

async function loadRoute() {
  vi.resetModules();
  // Stands in for a request with RAG_REFUSAL_FLOOR_TRANSLATED effective: the pipeline sets Candidate.floorSimilarity.
  vi.doMock('@/lib/rag', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/rag')>();
    return {
      ...actual,
      runRetrieval: async (input: Parameters<typeof actual.runRetrieval>[0]) => {
        const result = await actual.runRetrieval(input);
        const values = h.floorValues;
        if (!values) return result;
        return {
          ...result,
          candidates: result.candidates.map((candidate) =>
            values[candidate.chunk_id] !== undefined ? { ...candidate, floorSimilarity: values[candidate.chunk_id] } : candidate,
          ),
        };
      },
    };
  });
  await installChatPipeline(h);
  return import('@/app/api/internal/rag/run/route');
}

async function runTrace() {
  const route = await loadRoute();
  const response = await route.POST(
    new NextRequest('http://localhost/api/internal/rag/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-rag-eval-secret': SECRET },
      body: JSON.stringify({ schema_version: 1, query: 'What does the synthetic probe say?', rag_mode: 'flexible' }),
    }),
  );
  const body = await response.text();
  return { status: response.status, trace: JSON.parse(body) as { candidates: Array<Record<string, unknown>> } };
}

describe('eval route trace candidate floor_similarity (Phase 6 D-06 revision 1)', () => {
  beforeEach(() => {
    saved = Object.fromEntries(ENV_NAMES.map((name) => [name, env[name]]));
    env.RAG_EVAL_SECRET = SECRET;
    env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    h.floorValues = null;
    h.supabase.store.reset();
    h.supabase.store.documents = ['1', '2'].map((id) => ({
      id: `doc-${id}`,
      filename: `probe-${id}.md`,
      created_at: '2026-01-01T00:00:00.000Z',
      content: 'synthetic probe',
      metadata: {},
    }));
    h.supabase.store.document_chunks = [
      { id: 'chunk-1', document_id: 'doc-1', metadata: null },
      { id: 'chunk-2', document_id: 'doc-2', metadata: null },
    ];
    h.retrieval.mockReset();
    h.retrieval.mockResolvedValue(retrievalWith([row('1', 0.9), row('2', 0.8)]));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    for (const name of ENV_NAMES) {
      if (saved[name] === undefined) delete env[name];
      else env[name] = saved[name];
    }
    h.floorValues = null;
    vi.resetModules();
  });

  it('switch effective: each trace candidate carries floor_similarity, the value the floor read', async () => {
    h.floorValues = { 'chunk-1': 0.71, 'chunk-2': 0.42 };
    const { status, trace } = await runTrace();
    expect(status).toBe(200);
    const byId = new Map(trace.candidates.map((candidate) => [candidate.chunk_id, candidate]));
    expect(byId.get('chunk-1')?.floor_similarity).toBe(0.71);
    expect(byId.get('chunk-2')?.floor_similarity).toBe(0.42);
    expect(byId.get('chunk-1')?.similarity).toBe(0.9);
  });

  it('switch off: no trace candidate has floor_similarity and the candidate keys are those of today', async () => {
    const { status, trace } = await runTrace();
    expect(status).toBe(200);
    expect(trace.candidates.length).toBe(2);
    for (const candidate of trace.candidates) {
      expect('floor_similarity' in candidate).toBe(false);
      expect(Object.keys(candidate).sort().join(',')).toBe(TODAY_KEYS.join(','));
    }
  });

  it('a request tracking the history-fallback floor (revision 2): floor_similarity carries the larger value the floor read', async () => {
    // Stands in for a request with RAG_REFUSAL_FLOOR_HISTORY_FALLBACK effective and a history_fallback variant.
    h.floorValues = { 'chunk-1': 0.93, 'chunk-2': 0.8 };
    const { status, trace } = await runTrace();
    expect(status).toBe(200);
    const byId = new Map(trace.candidates.map((candidate) => [candidate.chunk_id, candidate]));
    expect(byId.get('chunk-1')?.floor_similarity).toBe(0.93);
    expect(byId.get('chunk-2')?.floor_similarity).toBe(0.8);
    expect(Object.keys(byId.get('chunk-1') ?? {}).sort()).toEqual([...TODAY_KEYS, 'floor_similarity'].sort());
  });

  it('the route names both switches at its floor_similarity line', () => {
    const source = readFileSync('src/app/api/internal/rag/run/route.ts', 'utf8');
    const at = source.indexOf('floor_similarity: chunk.floorSimilarity');
    expect(at).toBeGreaterThan(0);
    const comment = source.slice(Math.max(0, at - 400), at);
    expect(comment).toContain('RAG_REFUSAL_FLOOR_TRANSLATED');
    expect(comment).toContain('RAG_REFUSAL_FLOOR_HISTORY_FALLBACK');
  });

  it('the generated trace candidate schema accepts a candidate with and without floor_similarity', () => {
    const candidate = RagTraceSchema.shape.candidates.element;
    const base = { chunk_id: 'c', content: 'x', document_id: 'd', has_image: false, rank: 1, similarity: 0.5 };
    expect(candidate.safeParse(base).success).toBe(true);
    expect(candidate.safeParse({ ...base, floor_similarity: 0.71 }).success).toBe(true);
    expect('floor_similarity' in candidate.parse(base)).toBe(false);
  });
});
