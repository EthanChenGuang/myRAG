import crypto from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { env } from '@/lib/env';
import { mintScope } from '@/lib/rag/tenant/scope';
import { mintVoiceToken } from '@/lib/rag/tenant/voice-token';
import { verifyRetrieveToken } from '@/lib/rag/tenant/retrieve-token';
import type { StageRecord } from '@/lib/rag/types';
import { startPythonRetrievalWorker, type PythonRetrievalWorker } from '../../../eval/harness/python-retrieval.mts';
import { V2_CANARY_QUERY, V2_CONTRACT_QUESTION, seedTwoTenantV2, type TwoTenantV2Seed, type V2TenantLabel } from '../../../eval/harness/two-tenant-v2.mts';
import { chatRequest } from '../../helpers/chat-route-fakes';
import { INTERNAL_API_KEY, startRouteFixture, systemTextOf, type RouteFixture } from '../../helpers/route-fixture';

// Plan 08-25 Task 2 (PYR-04; D-02, D-23, D-35; T-08-55, T-08-56, T-08-73): route canaries of the production hand-off. The chat, embed
// and voice-rag routes run on the two-tenant fixture under RAG_PIPELINE=v2 with RAG_RETRIEVAL_RUNTIME=python and the real Python worker
// as the sidecar (it reaches the same fixture database through the fake edge). A fetch spy records every sidecar call and verifies its
// token; it can fail the sidecar (HTTP 500) and the TS search (the edge's hybrid_search_chunks) to prove the fallback rules.

const h = await vi.hoisted(async () => {
  const fakes = await import('../../helpers/chat-route-fakes');
  const session: { userId: string | null } = { userId: null };
  return {
    capture: fakes.createStreamTextCapture(),
    exa: fakes.createExaFake(),
    session,
    traces: [] as Array<{ status: string; reason?: string; stages: StageRecord[] }>,
    ssr: {
      auth: {
        getUser: async () => ({ data: { user: session.userId ? { id: session.userId } : null }, error: null }),
      },
    },
  };
});

vi.mock('ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('ai')>()),
  streamText: async (params: Record<string, unknown>) => ({
    ...(await h.capture.streamText(params)),
    toUIMessageStreamResponse: () => new Response('model stream'),
  }),
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.ssr }));
vi.mock('@openrouter/ai-sdk-provider', () => ({
  createOpenRouter: () => (modelId: string) => ({ specificationVersion: 'v3', provider: 'fake', modelId }),
}));
vi.mock('exa-js', () => ({ default: h.exa.Exa }));
vi.mock('@/lib/rag/trace/finish', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/trace/finish')>();
  return {
    ...actual,
    finishTrace: (...args: Parameters<typeof actual.finishTrace>) => {
      h.traces.push({ status: args[1].status, reason: args[1].reason, stages: [...args[1].stages] });
      return actual.finishTrace(...args);
    },
  };
});

const SIDECAR_SECRET = crypto.randomBytes(24).toString('hex');
const TOKEN_SECRET = crypto.randomBytes(32).toString('hex');
const VOICE_SECRET = crypto.randomBytes(24).toString('hex');
const UNAVAILABLE = 'Information Not Available';
const KB_UNAVAILABLE = 'The knowledge base is temporarily unavailable';
const processEnv = process.env as Record<string, string | undefined>;
const SWITCHES = ['RAG_PIPELINE', 'RAG_LEXICAL_SEARCH', 'RAG_RERANKER', 'RAG_RETRIEVAL_RUNTIME', 'RAG_SIDECAR_URL', 'RAG_SIDECAR_SECRET', 'RAG_RETRIEVE_TOKEN_SECRET', 'RAG_EMBED_TENANT'];

type Runtime = 'ts' | 'python';

interface SidecarCall {
  claims: Extract<ReturnType<typeof verifyRetrieveToken>, { ok: true }>['claims'] | null;
  payload: string;
}

const wire = {
  sidecarUrl: '',
  failSidecar: false,
  failTsSearch: false,
  calls: [] as SidecarCall[],
};

function configuredModelId(): string {
  const models = JSON.parse(env.NEXT_PUBLIC_OPENROUTER_MODELS) as Array<{ id: string }>;
  return models.map((model) => model.id).find((id) => !/gpt-4|o1|chatgpt/.test(id) && !id.includes('claude') && id !== 'auto') as string;
}

function readSseText(body: string): string {
  let text = '';
  for (const line of body.split('\n')) {
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (payload === '' || payload === '[DONE]') continue;
    try {
      const chunk = JSON.parse(payload) as { type?: string; delta?: string; errorText?: string };
      if (chunk.type === 'text-delta' && typeof chunk.delta === 'string') text += chunk.delta;
      if (chunk.type === 'error' && typeof chunk.errorText === 'string') text += chunk.errorText;
    } catch {
      continue;
    }
  }
  return text;
}

const runtimeRecords = (stages: StageRecord[]) => stages.filter((stage) => stage.name === 'python_runtime');

describe('Python runtime route canaries (plan 08-25)', () => {
  let fixture: RouteFixture;
  let seed: TwoTenantV2Seed;
  let worker: PythonRetrievalWorker;
  const model = configuredModelId();
  const realFetch = globalThis.fetch;

  beforeAll(async () => {
    fixture = await startRouteFixture({
      deploymentMode: 'multi-tenant',
      twoTenant: true,
      seed: async (db) => {
        seed = await seedTwoTenantV2(db);
      },
    });
    worker = await startPythonRetrievalWorker({
      edgeUrl: fixture.edge.url,
      serviceKey: processEnv.SUPABASE_SERVICE_ROLE_KEY ?? 'placeholder-service-key',
      secrets: { sidecar: SIDECAR_SECRET, token: TOKEN_SECRET },
    });
    wire.sidecarUrl = worker.url;
  }, 120_000);

  afterAll(async () => {
    await worker?.close();
    await fixture?.close();
  });

  beforeEach(() => {
    h.capture.reset();
    h.exa.reset();
    h.session.userId = null;
    h.traces.length = 0;
    wire.failSidecar = false;
    wire.failTsSearch = false;
    wire.calls = [];
    for (const method of ['log', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => undefined);
    // Installed before each route load, so the deps module binds this fetch.
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.startsWith(`${wire.sidecarUrl}/v1/retrieve`)) {
        const body = JSON.parse(String(init?.body)) as { token: string; payload: string };
        const verified = verifyRetrieveToken(body.token, { secret: TOKEN_SECRET, payload: body.payload });
        wire.calls.push({ claims: verified.ok ? verified.claims : null, payload: body.payload });
        if (wire.failSidecar) return new Response(JSON.stringify({ error: 'stub' }), { status: 500 });
      }
      if (wire.failTsSearch && url.includes('/rpc/hybrid_search_chunks')) {
        return new Response(JSON.stringify({ code: 'XX000', message: 'fixture search outage' }), { status: 500, headers: { 'content-type': 'application/json' } });
      }
      return realFetch(input, init);
    });
  });

  afterEach(async () => {
    for (const name of SWITCHES) delete processEnv[name];
    const deps = await import('@/lib/rag/deps');
    deps.resetRagDepsForTests();
    vi.restoreAllMocks();
  });

  function useEnv(runtime: Runtime, extra: Record<string, string> = {}): void {
    for (const name of SWITCHES) delete processEnv[name];
    Object.assign(processEnv, { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', RAG_VOICE_TOKEN_SECRET: VOICE_SECRET });
    if (runtime === 'python') {
      Object.assign(processEnv, {
        RAG_RETRIEVAL_RUNTIME: 'python',
        RAG_SIDECAR_URL: wire.sidecarUrl,
        RAG_SIDECAR_SECRET: SIDECAR_SECRET,
        RAG_RETRIEVE_TOKEN_SECRET: TOKEN_SECRET,
      });
    }
    Object.assign(processEnv, extra);
  }

  const tenant = (label: V2TenantLabel) => seed.tenants[label];

  async function chat(runtime: Runtime, label: V2TenantLabel, question: string, data: Record<string, unknown> = {}) {
    h.capture.reset();
    useEnv(runtime);
    const { POST } = await fixture.loadRoute<{ POST: (request: NextRequest) => Promise<Response> }>('chat');
    h.session.userId = tenant(label).userId;
    const response = await POST(
      chatRequest({
        messages: [{ role: 'user', content: question }],
        data: { ragMode: 'strict', organizationId: tenant(label).organizationId, settings: { webSearch: false, model }, ...data },
      }),
    );
    const body = await response.text();
    return { body, prompt: h.capture.calls.length > 0 ? systemTextOf(h.capture.calls[0]) : '' };
  }

  async function embed(runtime: Runtime, label: V2TenantLabel, question: string) {
    h.capture.reset();
    useEnv(runtime, { RAG_EMBED_TENANT: tenant(label).scopeKey });
    const { POST } = await fixture.loadRoute<{ POST: (request: NextRequest) => Promise<Response> }>('embed/chat');
    const response = await POST(
      new NextRequest('http://localhost/api/embed/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.9' },
        body: JSON.stringify({ messages: [{ role: 'user', content: question }], tenantKey: tenant(label === 'a' ? 'b' : 'a').scopeKey }),
      }),
    );
    const body = await response.text();
    return { body, prompt: h.capture.calls.length > 0 ? systemTextOf(h.capture.calls[0]) : '' };
  }

  it('chat with a healthy sidecar: python_runtime ok, the model context equals the TS-only run', async () => {
    const ts = await chat('ts', 'a', V2_CANARY_QUERY);
    expect(wire.calls).toHaveLength(0);
    expect(runtimeRecords(h.traces.at(-1)!.stages)).toHaveLength(0);
    const py = await chat('python', 'a', V2_CANARY_QUERY);
    expect(wire.calls).toHaveLength(1);
    expect(runtimeRecords(h.traces.at(-1)!.stages)).toEqual([expect.objectContaining({ status: 'ok' })]);
    expect(py.prompt).not.toBe('');
    expect(py.prompt).toBe(ts.prompt);
  });

  it('embed with a healthy sidecar: the token tenant is the embed tenant from server configuration and the context equals TS-only', async () => {
    const ts = await embed('ts', 'b', V2_CANARY_QUERY);
    const py = await embed('python', 'b', V2_CANARY_QUERY);
    expect(wire.calls).toHaveLength(1);
    expect(wire.calls[0]!.claims?.tk).toBe(tenant('b').scopeKey);
    expect(wire.calls[0]!.claims?.pf).toBe('embed');
    // The embed route finishes its trace in after(), which this harness does not run: no fallback line means Python served.
    const fallbacks = vi.mocked(console.warn).mock.calls.filter((call) => String(call[0]).startsWith('[Python Runtime]'));
    expect(fallbacks).toHaveLength(0);
    expect(py.prompt).not.toBe('');
    expect(py.prompt).toBe(ts.prompt);
  });

  it("two tenants: each chat request's token names its own tenant; a body field naming the other tenant changes nothing", async () => {
    await chat('python', 'a', V2_CANARY_QUERY, { tenantKey: tenant('b').scopeKey, scopeKey: tenant('b').scopeKey });
    await chat('python', 'b', V2_CANARY_QUERY, { tenantKey: tenant('a').scopeKey, scopeKey: tenant('a').scopeKey });
    expect(wire.calls).toHaveLength(2);
    expect(wire.calls.map((call) => call.claims?.tk)).toEqual([tenant('a').scopeKey, tenant('b').scopeKey]);
    for (const call of wire.calls) expect(call.payload).not.toMatch(/"(tenant_key|tk|scope_key)"/);
  });

  it('strict, web search off, a question with no answer, Python failing: information not available, never the unavailable message', async () => {
    const own = await chat('ts', 'b', V2_CONTRACT_QUESTION);
    expect(own.prompt, 'control: the owner finds the contract text').not.toBe('');
    wire.failSidecar = true;
    const foreign = await chat('python', 'a', V2_CONTRACT_QUESTION);
    expect(wire.calls).toHaveLength(1);
    expect(h.capture.calls).toHaveLength(0);
    const text = readSseText(foreign.body);
    expect(text).toContain(UNAVAILABLE);
    expect(text).not.toContain(KB_UNAVAILABLE);
    const trace = h.traces.at(-1)!;
    expect(runtimeRecords(trace.stages)).toEqual([expect.objectContaining({ status: 'skipped', detail: 'http_500' })]);
    expect(trace.status).toBe('empty');
  });

  it('an answerable question after a fallback: the same context as TS-only and status ok, never degraded by the marker', async () => {
    const ts = await chat('ts', 'a', V2_CANARY_QUERY);
    const tsStatus = h.traces.at(-1)!.status;
    wire.failSidecar = true;
    const py = await chat('python', 'a', V2_CANARY_QUERY);
    expect(wire.calls).toHaveLength(1);
    expect(py.prompt).not.toBe('');
    expect(py.prompt).toBe(ts.prompt);
    const trace = h.traces.at(-1)!;
    expect(runtimeRecords(trace.stages)).toEqual([expect.objectContaining({ status: 'skipped', detail: 'http_500' })]);
    expect(tsStatus).toBe('ok');
    expect(trace.status).toBe(tsStatus);
  });

  it('strict, the knowledge base failing in TS too: the unavailable message, as today', async () => {
    wire.failSidecar = true;
    wire.failTsSearch = true;
    const result = await chat('python', 'a', V2_CANARY_QUERY);
    const text = readSseText(result.body);
    expect(text).toContain(KB_UNAVAILABLE);
    expect(text).not.toContain(UNAVAILABLE);
    expect(h.capture.calls).toHaveLength(0);
    expect(runtimeRecords(h.traces.at(-1)!.stages)).toEqual([expect.objectContaining({ status: 'skipped', detail: 'http_500' })]);
  });

  it('voice-rag with the switch effective: no sidecar call and no python_runtime record', async () => {
    useEnv('python');
    const { POST } = await fixture.loadRoute<{ POST: (request: NextRequest) => Promise<Response> }>('internal/voice-rag');
    const t = tenant('a');
    const minted = mintVoiceToken({ scope: mintScope(t.organizationId ? 'org' : 'personal', t.userId, t.organizationId), secret: VOICE_SECRET, ttlSeconds: 600 });
    if (!minted.ok) throw new Error(`mint failed: ${minted.reason}`);
    const response = await POST(
      new NextRequest('http://localhost/api/internal/voice-rag', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': INTERNAL_API_KEY, 'x-rag-scope-token': minted.token },
        body: JSON.stringify({ query: V2_CANARY_QUERY, matchCount: 5 }),
      }),
    );
    expect(response.status).toBe(200);
    const json = (await response.json()) as { results?: unknown[] };
    expect(json.results?.length ?? 0).toBeGreaterThan(0);
    expect(wire.calls).toHaveLength(0);
    for (const trace of h.traces) expect(runtimeRecords(trace.stages)).toHaveLength(0);
  });
});
