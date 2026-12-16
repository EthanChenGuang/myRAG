import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { Candidate, RetrievalResult, StageRecord } from '@/lib/rag/types';
import { installChatPipeline, retrievalWith } from '../helpers/chat-route-fakes';

const SECRET = 'a'.repeat(48);
const ENV_NAMES = ['RAG_EVAL_SECRET', 'RAG_EVAL_ENDPOINT_ENABLED', 'NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE', 'RAG_PIPELINE'] as const;
const env = process.env as Record<string, string | undefined>;

const h = await vi.hoisted(async () => {
  const fakes = await import('../helpers/chat-route-fakes');
  return { ...fakes.createChatRouteHarness(), decorate: { fn: null as null | ((result: RetrievalResult) => RetrievalResult) } };
});

vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase')>()),
  getSupabaseAdmin: () => h.supabase.client,
}));

let saved: Record<string, string | undefined>;

async function loadRoute() {
  vi.resetModules();
  vi.doMock('@/lib/rag', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/rag')>();
    return {
      ...actual,
      runRetrieval: async (input: Parameters<typeof actual.runRetrieval>[0]) => {
        const result = await actual.runRetrieval(input);
        return h.decorate.fn ? h.decorate.fn(result) : result;
      },
    };
  });
  await installChatPipeline(h);
  return import('@/app/api/internal/rag/run/route');
}

function evalRequest() {
  return new NextRequest('http://localhost/api/internal/rag/run', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rag-eval-secret': SECRET },
    body: JSON.stringify({ schema_version: 1, query: 'What does the neutral probe say?', rag_mode: 'flexible' }),
  });
}

function stage(name: string, status: StageRecord['status'], counts?: Record<string, number>, detail?: string): StageRecord {
  return { name, status, startedAt: 0, endedAt: 0, durationMs: 0, ...(counts ? { counts } : {}), ...(detail ? { detail } : {}) } as unknown as StageRecord;
}

function candidate(chunkId: string, legs: Record<string, number>): Candidate {
  return {
    chunk_id: chunkId,
    document_id: `doc-${chunkId}`,
    content: `body ${chunkId}`,
    similarity: 0,
    metadata: null,
    temporal_score: 0,
    financial_score: 0,
    final_score: 0,
    match_reason: 'fused',
    legs,
  };
}

const RESOLVE_COUNTS = { matched: 2, resolved: 1, unresolved: 1, ambiguous: 1, doc_only: 0, doc_missing: 1, capped: 0, rows: 3, timeouts: 0 };

function v2(result: RetrievalResult, stages: StageRecord[], candidates: Candidate[] = []): RetrievalResult {
  return { ...result, retrievalConfigHash: result.retrievalConfigHash ?? 'f'.repeat(64), stages: [...result.stages, ...stages], candidates: [...result.candidates, ...candidates] };
}

async function traceOf(): Promise<Record<string, unknown>> {
  const route = await loadRoute();
  const response = await route.POST(evalRequest());
  expect(response.status).toBe(200);
  return (await response.json()) as Record<string, unknown>;
}

describe('eval trace reference block (plan 09-03 contract, CAP-08)', () => {
  beforeEach(() => {
    saved = Object.fromEntries(ENV_NAMES.map((name) => [name, env[name]]));
    env.RAG_EVAL_SECRET = SECRET;
    env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE = 'single-tenant';
    h.decorate.fn = null;
    h.supabase.store.reset();
    h.supabase.store.documents = [{ id: 'doc-1', filename: 'probe-1.md', created_at: '2026-01-01T00:00:00.000Z', content: 'neutral probe', metadata: {} }];
    h.supabase.store.document_chunks = [{ id: 'chunk-1', document_id: 'doc-1', metadata: null }];
    h.retrieval.mockReset();
    h.retrieval.mockResolvedValue(
      retrievalWith([{ chunk_id: 'chunk-1', document_id: 'doc-1', content: 'neutral probe chunk', similarity: 0.9, metadata: null, temporal_score: 0, financial_score: 0, final_score: 0.9, match_reason: 'similarity' }]),
    );
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    for (const name of ENV_NAMES) {
      if (saved[name] === undefined) delete env[name];
      else env[name] = saved[name];
    }
    vi.resetModules();
  });

  it('a resolved reference carries resolve counts and the ref:0 chunk ids in list order', async () => {
    h.decorate.fn = (result) =>
      v2(
        result,
        [
          stage('reference_resolve', 'ok', RESOLVE_COUNTS),
          stage('reference_lookup', 'ok', { rows: 3, leg_only: 2, shared: 1 }),
          stage('dedupe', 'ok', { candidates_in: 4, deduped: 0, rerank_input: 4, capped_from: 4, ref_reserved: 1 }),
        ],
        [candidate('ref-b', { 'ref:0': 2, 'dense:0': 1 }), candidate('plain', { 'dense:0': 2 }), candidate('ref-a', { 'ref:0': 1 })],
      );
    const trace = await traceOf();
    expect(trace.reference).toEqual({
      resolve: { matched: 2, resolved: 1, unresolved: 1, ambiguous: 1, doc_only: 0, capped: 0 },
      leg: { chunk_ids: ['ref-a', 'ref-b'], leg_only: 2, reserved: 1 },
    });
  });

  it('an unresolved reference carries resolve only; a worker timeout sets timed_out', async () => {
    h.decorate.fn = (result) => v2(result, [stage('reference_resolve', 'degraded', { ...RESOLVE_COUNTS, resolved: 0, unresolved: 2, rows: 0, timeouts: 1 })]);
    const trace = await traceOf();
    expect(trace.reference).toEqual({ resolve: { matched: 2, resolved: 0, unresolved: 2, ambiguous: 1, doc_only: 0, capped: 0, timed_out: true } });
  });

  it('a stood-down leg names its code word and lists no chunk', async () => {
    h.decorate.fn = (result) => v2(result, [stage('reference_resolve', 'ok', RESOLVE_COUNTS), stage('reference_lookup', 'disabled', undefined, 'reference_leg_alone')]);
    const trace = await traceOf();
    expect(trace.reference).toEqual({
      resolve: { matched: 2, resolved: 1, unresolved: 1, ambiguous: 1, doc_only: 0, capped: 0 },
      leg: { chunk_ids: [], leg_only: 0, reserved: 0, stood_down: 'reference_leg_alone' },
    });
  });

  it('switch off (no reference records) or a disabled resolve stage: no reference key', async () => {
    h.decorate.fn = (result) => v2(result, []);
    expect(await traceOf()).not.toHaveProperty('reference');
    h.decorate.fn = (result) => v2(result, [stage('reference_resolve', 'disabled')]);
    expect(await traceOf()).not.toHaveProperty('reference');
  });
});
