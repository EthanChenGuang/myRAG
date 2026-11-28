import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assertQuestionLast, type BudgetMessage } from '@/lib/rag/context/prompt-budget';
import { fixedText } from '@/lib/rag/lang/texts';
import { chatRequest, installChatPipeline, readSse, retrievalWith } from '../../helpers/chat-route-fakes';

const MODEL = 'anthropic/claude-sonnet-4.5';
const QUESTION = 'What do the sample notes say about the listed items?';
const DRAFT_LABEL = fixedText('labels.earlier_draft', 'en');

const h = await vi.hoisted(async () => {
  const fakes = await import('../../helpers/chat-route-fakes');
  return {
    ...fakes.createChatRouteHarness(),
    retrievals: [] as Array<Record<string, any>>,
    plans: [] as Array<{ output: Record<string, any> }>,
    finals: [] as Array<{ input: Record<string, any>; output: Record<string, any> }>,
    traces: [] as Array<{ stages: () => Array<Record<string, any>> }>,
    scheduled: [] as Array<Record<string, any>>,
    drafts: [] as Array<Record<string, any>>,
    draftFailAt: null as number | null,
  };
});

vi.mock('@/lib/rag', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag')>();
  return {
    ...actual,
    runRetrieval: async (input: Parameters<typeof actual.runRetrieval>[0]) => {
      h.retrievals.push(input as unknown as Record<string, any>);
      return actual.runRetrieval(input);
    },
  };
});
vi.mock('@/lib/rag/context/prompt-budget', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/context/prompt-budget')>();
  return {
    ...actual,
    planPromptBudget: (input: Parameters<typeof actual.planPromptBudget>[0]) => {
      const output = actual.planPromptBudget(input);
      h.plans.push({ output: output as unknown as Record<string, any> });
      return output;
    },
    finalizePromptBudget: (...args: Parameters<typeof actual.finalizePromptBudget>) => {
      const output = actual.finalizePromptBudget(...args);
      h.finals.push({ input: args[1] as unknown as Record<string, any>, output: output as unknown as Record<string, any> });
      return output;
    },
  };
});
vi.mock('@/lib/rag/trace/collector', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/trace/collector')>();
  return {
    ...actual,
    createTraceCollector: (options: Parameters<typeof actual.createTraceCollector>[0]) => {
      const collector = actual.createTraceCollector(options);
      h.traces.push(collector as never);
      return collector;
    },
  };
});
vi.mock('@/lib/rag/generation/answer-finish', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rag/generation/answer-finish')>()),
  scheduleAnswerFinish: (input: Record<string, any>) => {
    h.scheduled.push(input);
    return Promise.resolve(null);
  },
}));
vi.mock('@/lib/rag/trace/schedule', () => ({
  scheduleAfterResponse: (task: () => Promise<void>) => {
    void task();
  },
}));
vi.mock('ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('ai')>()),
  streamText: h.capture.streamText,
  generateText: vi.fn(async (params: Record<string, any>) => {
    h.drafts.push(params);
    const index = h.drafts.length;
    if (h.draftFailAt === index) throw new Error('provider failure');
    return { text: `Draft ${index} names [S${index}].` };
  }),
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

const ENV_NAMES = ['RAG_PROMPT_BUDGET', 'RAG_CONTEXT_TOKEN_BUDGET', 'RAG_CONTEXT_OVERFLOW', 'RAG_CITATIONS', 'RAG_ANSWER_FEEDBACK'] as const;

type Message = { role: string; content: unknown };

function seed(count: number, words: number) {
  const docs = Array.from({ length: count }, (_, i) => ({
    id: `doc-rf-${i + 1}`,
    filename: `note-${i + 1}.txt`,
    created_at: '2026-01-01T00:00:00.000Z',
    content: null,
    metadata: {},
  }));
  const chunks = docs.map((doc, i) => ({
    chunk_id: `chunk-rf-${i + 1}`,
    document_id: doc.id,
    content: `Item ${i + 1} is listed in the sample note. ${'word '.repeat(words)}`,
    similarity: 0.95 - i * 0.01,
    metadata: {},
    temporal_score: 0,
    financial_score: 0,
    final_score: 0.95 - i * 0.01,
    match_reason: 'similarity',
  }));
  h.supabase.store.documents = docs;
  h.supabase.store.document_chunks = chunks.map((c) => ({ id: c.chunk_id, document_id: c.document_id, content: c.content, metadata: {} }));
  h.retrieval.mockResolvedValue(retrievalWith(chunks));
}

async function post(data: Record<string, unknown> = {}) {
  vi.resetModules();
  await installChatPipeline(h);
  const { POST } = await import('@/app/api/chat/route');
  const response = await POST(
    chatRequest({
      messages: [{ role: 'user', content: QUESTION }],
      data: { ragMode: 'strict', settings: { webSearch: false, model: MODEL }, capabilities: { citations: true }, ...data },
    }),
  );
  const body = await readSse(response);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { response, body, params: h.capture.calls[0] };
}

function capture(params: Record<string, any> | undefined) {
  if (!params) return null;
  return {
    messages: JSON.stringify(params.messages),
    tools: Object.keys(params.tools ?? {}).sort(),
    maxOutputTokens: params.maxOutputTokens ?? null,
    providerOptions: JSON.stringify(params.providerOptions ?? null),
  };
}

function systemText(params: Record<string, any>): string {
  return (params.messages as Message[])
    .filter((m) => m.role === 'system')
    .map((m) => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content)))
    .join('\n');
}

function budgetSpan() {
  return h.traces.flatMap((t) => t.stages()).find((stage) => stage.name === 'prompt_budget');
}

function packingBudget(): number {
  return h.plans[0]!.output.packingBudget as number;
}

function enableBudget(overflow?: 'truncate' | 'refine') {
  process.env.RAG_PROMPT_BUDGET = 'true';
  process.env.RAG_CONTEXT_TOKEN_BUDGET = '1000';
  process.env.RAG_CITATIONS = 'true';
  if (overflow) process.env.RAG_CONTEXT_OVERFLOW = overflow;
}

describe('chat route refine overflow (05.2.1-26)', () => {
  beforeEach(() => {
    h.capture.reset();
    h.retrieval.mockReset();
    for (const list of [h.retrievals, h.plans, h.finals, h.traces, h.scheduled, h.drafts]) list.length = 0;
    h.draftFailAt = null;
    for (const name of ENV_NAMES) delete process.env[name];
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    for (const name of ENV_NAMES) delete process.env[name];
    vi.restoreAllMocks();
  });

  it('truncate (the default): the request equals an explicit truncate, one budget for retrieval, no draft call', async () => {
    seed(6, 330);
    enableBudget();
    const unset = capture((await post()).params);
    const unsetBudget = h.retrievals.at(-1)?.options?.documentTokenBudget;
    h.capture.reset();
    h.plans.length = 0;
    h.traces.length = 0;
    process.env.RAG_CONTEXT_OVERFLOW = 'truncate';
    const explicit = capture((await post()).params);

    expect(explicit).toEqual(unset);
    expect(h.retrievals.at(-1)?.options?.documentTokenBudget).toBe(unsetBudget);
    expect(unsetBudget).toBe(packingBudget());
    expect(h.drafts).toHaveLength(0);
    expect(h.capture.calls).toHaveLength(1);
    expect(Object.keys(budgetSpan()?.attributes ?? {})).not.toContain('overflow_result');
  });

  it('refine with evidence fitting one batch: the request equals truncate', async () => {
    seed(1, 20);
    enableBudget('truncate');
    const truncate = capture((await post()).params);
    h.capture.reset();
    h.plans.length = 0;
    h.traces.length = 0;
    process.env.RAG_CONTEXT_OVERFLOW = 'refine';
    const refine = capture((await post()).params);

    expect(refine).toEqual(truncate);
    expect(h.drafts).toHaveLength(0);
    expect(h.retrievals.at(-1)?.options?.documentTokenBudget).toBe(4 * packingBudget());
    expect(budgetSpan()?.attributes).toMatchObject({ overflow_mode: 'truncate', overflow_result: 'single_batch' });
  });

  it('refine with evidence over one batch: four budgets for retrieval, two non-streamed drafts, then the streamed call', async () => {
    seed(6, 330);
    enableBudget('refine');
    const { params, body } = await post();

    expect(h.retrievals.at(-1)?.options?.documentTokenBudget).toBe(4 * packingBudget());
    expect(h.drafts).toHaveLength(2);
    expect(h.capture.calls).toHaveLength(1);
    for (const draft of h.drafts) {
      expect(draft.tools).toBeUndefined();
      expect(draft.experimental_transform).toBeUndefined();
      expect(draft.onStepFinish).toBeUndefined();
      expect(draft.model).toEqual(params!.model);
      expect(systemText(draft)).not.toContain(DRAFT_LABEL);
    }
    expect(systemText(h.drafts[0]!)).toContain('Item 1 is listed');
    expect(systemText(h.drafts[0]!)).not.toContain('Item 6 is listed');
    const final = systemText(params!);
    expect(final).toContain(DRAFT_LABEL);
    expect(final).toContain('Draft 1 names [S1].');
    expect(final).toContain('Draft 2 names [S2].');
    expect(final).toContain('Item 6 is listed');
    expect(final).not.toContain('Item 1 is listed');
    for (const request of [...h.drafts, params!]) {
      const messages = request.messages as BudgetMessage[];
      expect(() => assertQuestionLast(messages, QUESTION)).not.toThrow();
    }
    expect(body).not.toContain('Draft 1 names');
    expect(budgetSpan()?.attributes).toMatchObject({ overflow_mode: 'refine', overflow_result: 'refine' });
    expect(budgetSpan()?.counts).toMatchObject({ overflow_calls: 3 });
    expect(JSON.stringify(budgetSpan())).not.toContain('Draft 1');
  });

  it('an intermediate failure: the turn proceeds as truncate and the trace records fallback_truncate', async () => {
    seed(6, 330);
    enableBudget('refine');
    h.draftFailAt = 2;
    const { params } = await post();

    expect(h.drafts).toHaveLength(2);
    expect(h.capture.calls).toHaveLength(1);
    const sentText = systemText(params!);
    expect(sentText).not.toContain(DRAFT_LABEL);
    expect(sentText).not.toContain('Draft 1 names');
    expect(sentText).toContain('Item 1 is listed');
    expect(sentText).not.toContain('Item 6 is listed');
    expect(h.finals.at(-1)?.output.status).toBe('ok');
    expect(budgetSpan()?.attributes).toMatchObject({ overflow_mode: 'truncate', overflow_result: 'fallback_truncate' });
    expect(budgetSpan()?.counts).toMatchObject({ overflow_calls: 3 });
  });

  it('a WhatsApp-shaped request never uses refine', async () => {
    seed(6, 330);
    enableBudget('refine');
    await post({ chatId: 'whatsapp-rf-1', systemPromptOverride: 'You answer short questions from the knowledge base. {{context}}', channel: 'whatsapp' });

    expect(h.retrievals.at(-1)?.options?.documentTokenBudget).toBe(packingBudget());
    expect(h.drafts).toHaveLength(0);
    expect(h.capture.calls).toHaveLength(1);
  });

  it('embed and voice-rag always truncate and never reach runRefine', () => {
    const root = path.resolve(__dirname, '../../..');
    for (const file of ['src/app/api/embed/chat/route.ts', 'src/app/api/internal/voice-rag/route.ts']) {
      const source = fs.readFileSync(path.join(root, file), 'utf8');
      expect(source, file).not.toMatch(/runRefine|prepareRefine|contextOverflow/);
    }
    expect(fs.readFileSync(path.join(root, 'src/app/api/embed/chat/route.ts'), 'utf8')).toContain("overflowMode: 'truncate'");
  });
});
