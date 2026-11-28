import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackendLegs, RetrievalBackend } from '@/lib/rag/backend/types';
import { resetRetrievalBackendForTests, setRetrievalBackendForTests } from '@/lib/rag/backend/registry';
import { hit } from '../fusion/helpers';
import { verifyV2Startup, resetV2StartupForTests } from '@/lib/rag/v2/startup';
import { resetActiveChunkingProfilesForTests } from '@/lib/rag/chunking/active';
import { adminWithRpc, fakeAssemblyAdmin, fakeEmbedder, fakeRpcClient } from '../helpers/pipeline-fakes';
import { chatRequest, installChatPipeline, emptyRetrieval, readSse } from '../../helpers/chat-route-fakes';
import { withLanguagesUnset } from '../../helpers/language-env';

// 05.2.1-24 (D-62 e, D-03): the strict refusal for a verified empty result streams byte for byte as with the switches off,
// uncut and in the question's language, with RAG_CALC_TOOL, RAG_CALC_CHECK and RAG_PROMPT_BUDGET on.

const h = await vi.hoisted(async () => {
  const fakes = await import('../../helpers/chat-route-fakes');
  return fakes.createChatRouteHarness();
});

vi.mock('ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('ai')>()),
  streamText: h.capture.streamText,
}));
vi.mock('@/lib/document-processor', () => ({ getQueryEmbedding: vi.fn(async () => []) }));
vi.mock('@/lib/supabase', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase')>()),
  getSupabaseAdmin: () => h.supabase.client,
  searchSimilarChunks: vi.fn(async () => []),
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.ssr }));
vi.mock('@openrouter/ai-sdk-provider', () => ({
  createOpenRouter: () => (modelId: string) => ({ specificationVersion: 'v3', provider: 'fake', modelId }),
}));
vi.mock('exa-js', () => ({ default: h.exa.Exa }));

const SWITCHES = { RAG_CALC_TOOL: 'true', RAG_CALC_CHECK: 'true', RAG_PROMPT_BUDGET: 'true' } as const;
const V2_ENV = { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none' };

const QUESTIONS = {
  en: 'What is the total of the listed amounts after the stated deduction?',
  zh: '扣除所述金额后，列出的金额总计是多少？',
  it: 'Qual è il totale degli importi elencati dopo la detrazione indicata?',
} as const;

const REFUSAL = {
  en: 'Information Not Available',
  zh: '暂无相关信息',
  it: 'Informazione non disponibile',
} as const;

function v2Backend(similarity: number): RetrievalBackend {
  return {
    id: 'pgvector',
    search: async () => ({
      dense: [hit('chunk-1', { similarity, documentId: 'doc-1', content: 'neutral fixture text' })],
      lexical: [],
    } satisfies BackendLegs),
    health: async () => ({ ok: true }),
    isReady: async () => true,
  };
}

async function loadRoute(pipeline: 'legacy' | 'v2') {
  vi.resetModules();
  await installChatPipeline(h);
  if (pipeline === 'v2') {
    resetV2StartupForTests();
    resetRetrievalBackendForTests();
    resetActiveChunkingProfilesForTests();
    setRetrievalBackendForTests(v2Backend(0.4));
    const deps = await import('@/lib/rag/deps');
    deps.setRagDepsForTests({
      embedder: fakeEmbedder().embedder,
      adminClient: adminWithRpc(fakeRpcClient().client, fakeAssemblyAdmin()),
      ragEnv: () => V2_ENV,
    });
    await verifyV2Startup();
  }
  return import('@/app/api/chat/route');
}

async function refusalBody(pipeline: 'legacy' | 'v2', switches: boolean, question: string, language: string, extra: Record<string, string> = {}) {
  const names = [...Object.keys(SWITCHES), ...Object.keys(extra)];
  const saved = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  for (const name of Object.keys(SWITCHES)) delete process.env[name];
  Object.assign(process.env, extra);
  if (switches) Object.assign(process.env, SWITCHES);
  try {
    const { POST } = await loadRoute(pipeline);
    return await readSse(
      await POST(
        chatRequest({
          messages: [{ role: 'user', content: question }],
          data: { ragMode: 'strict', settings: { webSearch: false, language } },
        }),
      ),
    );
  } finally {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

function textOf(body: string): string {
  let text = '';
  for (const line of body.split('\n')) {
    if (!line.startsWith('data:')) continue;
    try {
      const chunk = JSON.parse(line.slice(5).trim()) as { type?: string; delta?: string };
      if (chunk.type === 'text-delta' && typeof chunk.delta === 'string') text += chunk.delta;
    } catch {
      continue;
    }
  }
  return text;
}

describe('strict refusal with RAG_CALC_TOOL, RAG_CALC_CHECK and RAG_PROMPT_BUDGET on (05.2.1-24)', () => {
  beforeEach(() => {
    h.capture.reset();
    h.retrieval.mockReset();
    h.retrieval.mockResolvedValue(emptyRetrieval());
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  });

  it.each(['legacy', 'v2'] as const)('%s: the English refusal stream equals the switches-off stream, uncut, with no model call', async (pipeline) => {
    const off = await refusalBody(pipeline, false, QUESTIONS.en, 'en');
    h.capture.reset();
    const on = await refusalBody(pipeline, true, QUESTIONS.en, 'en');

    expect(on).toContain(REFUSAL.en);
    expect(on).toBe(off);
    expect(textOf(on).length).toBe(textOf(off).length);
    expect(textOf(on).length).toBeGreaterThan(REFUSAL.en.length);
    expect(on).not.toContain('prompt_budget_exceeded');
    expect(h.capture.streamText).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it.each(['zh', 'it'] as const)('registry texts on: the %s question gets its own-language refusal, equal to the switches-off stream', async (language) => {
    const extra = { RAG_REGISTRY_TEXTS: 'true' };
    const off = await refusalBody('legacy', false, QUESTIONS[language], language, extra);
    h.capture.reset();
    const on = await refusalBody('legacy', true, QUESTIONS[language], language, extra);

    expect(on).toContain(REFUSAL[language]);
    expect(on).toBe(off);
    expect(h.capture.streamText).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('legacy texts with an es UI: the Spanish refusal is unchanged with the switches on', async () => {
    const [off, on] = await withLanguagesUnset(async () => {
      const before = await refusalBody('legacy', false, QUESTIONS.en, 'es');
      const after = await refusalBody('legacy', true, QUESTIONS.en, 'es');
      return [before, after];
    });

    expect(on).toContain('Información no disponible');
    expect(on).toBe(off);
    expect(h.capture.streamText).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
