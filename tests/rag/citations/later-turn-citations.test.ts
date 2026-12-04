import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod/v3';
import { env } from '@/lib/env';
import { CitationRecordSchema } from '@/lib/rag-eval/contracts.generated';
import { chatRequest } from '../../helpers/chat-route-fakes';
import { startRouteFixture, type RouteFixture } from '../../helpers/route-fixture';

// Debug rag-med-citations-latency (Symptom A): the 4th turn of a chat answered from the knowledge base without a single
// [S<n>] marker. The alias instruction sat at the end of the first of nine system messages, the history held one earlier
// answer (its markers stripped) and three refusals, and nothing near the question repeated the instruction.

const h = await vi.hoisted(async () => {
  const fakes = await import('../../helpers/chat-route-fakes');
  const { MockLanguageModelV3, convertArrayToReadableStream } = await import('ai/test');
  const state = { deltas: ['ok'] as string[] };
  const calls: Array<{ prompt: Array<{ role: string; content: unknown }> }> = [];
  const model = (modelId: string) =>
    new MockLanguageModelV3({
      modelId,
      doStream: async (options) => {
        calls.push({ prompt: options.prompt as Array<{ role: string; content: unknown }> });
        return {
          stream: convertArrayToReadableStream([
            { type: 'stream-start' as const, warnings: [] },
            { type: 'text-start' as const, id: 't1' },
            ...state.deltas.map((delta) => ({ type: 'text-delta' as const, id: 't1', delta })),
            { type: 'text-end' as const, id: 't1' },
            {
              type: 'finish' as const,
              finishReason: { unified: 'stop' as const, raw: 'stop' },
              usage: {
                inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
                outputTokens: { total: 1, text: 1, reasoning: 0 },
              },
            },
          ]),
        };
      },
    });
  return {
    state,
    calls,
    model,
    exa: fakes.createExaFake(),
    ssr: { auth: { getUser: async () => ({ data: { user: null }, error: null }) } },
  };
});

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.ssr }));
vi.mock('@openrouter/ai-sdk-provider', () => ({
  createOpenRouter: () => (modelId: string) => h.model(modelId),
}));
vi.mock('exa-js', () => ({ default: h.exa.Exa }));

const QUESTION = 'What is the refund window for annual plans?';
const INSTRUCTION = '[S<number>]';
const GPT_PATTERN = /gpt-4|o1|chatgpt/;

const HISTORY = [
  { role: 'user', content: 'Tell me about refunds.' },
  { role: 'assistant', content: '# Refunds\n\n- Refunds are possible [S2] within a window [S4].' },
  { role: 'user', content: 'Who won the regional cup last year?' },
  { role: 'assistant', content: '# Information not available\n\n- I did not find this in the knowledge base.' },
  { role: 'user', content: 'And the cup the year before?' },
  { role: 'assistant', content: '# Information not available\n\n- I did not find this in the knowledge base.' },
  { role: 'user', content: QUESTION },
];

function nonGptModel(): string {
  const models = JSON.parse(env.NEXT_PUBLIC_OPENROUTER_MODELS) as Array<{ id: string }>;
  const id = models.map((m) => m.id).find((candidate) => !GPT_PATTERN.test(candidate) && !candidate.includes('claude') && candidate !== 'auto');
  if (!id) throw new Error('no non-GPT fixture model configured');
  return id;
}

interface SseChunk {
  type?: string;
  delta?: string;
  messageMetadata?: Record<string, unknown>;
}

function parseSse(body: string): SseChunk[] {
  const chunks: SseChunk[] = [];
  for (const line of body.split('\n')) {
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (payload === '' || payload === '[DONE]') continue;
    try {
      chunks.push(JSON.parse(payload) as SseChunk);
    } catch {
      continue;
    }
  }
  return chunks;
}

function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((part) => (part && typeof part === 'object' && 'text' in part ? String((part as { text: unknown }).text) : '')).join('');
}

function prompt() {
  return h.calls.at(-1)?.prompt ?? [];
}

function systemPrompt(): string {
  return prompt().filter((message) => message.role === 'system').map((message) => textOf(message.content)).join('\n\n');
}

describe('chunk-alias citations on a later turn with history', () => {
  let fixture: RouteFixture;
  let model: string;

  beforeAll(async () => {
    fixture = await startRouteFixture({ deploymentMode: 'single-tenant' });
    model = nonGptModel();
  });

  afterAll(async () => {
    await fixture.close();
  });

  beforeEach(() => {
    h.calls.length = 0;
    h.state.deltas = ['ok'];
    h.exa.reset();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    delete process.env.RAG_CITATIONS;
  });

  async function post(messages: Array<{ role: string; content: string }>, data: Record<string, unknown>) {
    const { POST } = await fixture.loadRoute('chat');
    const response = await POST(chatRequest({ messages, data }));
    return parseSse(await response.text());
  }

  const citedData = (m: string) => ({ ragMode: 'strict', settings: { model: m, webSearch: false }, capabilities: { citations: true } });

  it('repeats the alias instruction in the question turn, after the whole history, with the question kept last', async () => {
    process.env.RAG_CITATIONS = 'true';
    await post(HISTORY, citedData(model));

    expect(systemPrompt()).toMatch(/^\[S1\] /m);
    const messages = prompt();
    const last = messages.at(-1);
    expect(last?.role).toBe('user');
    const lastText = textOf(last?.content);
    expect(lastText).toContain(INSTRUCTION);
    expect(lastText.trimEnd().endsWith(QUESTION)).toBe(true);
    // the reminder is the only copy of the instruction after the history
    const afterSystem = messages.filter((message) => message.role !== 'system').map((message) => textOf(message.content)).join('\n');
    expect(afterSystem.split(INSTRUCTION).length - 1).toBe(1);
  });

  it('keeps and verifies markers written in headings and list items on that later turn', async () => {
    process.env.RAG_CITATIONS = 'true';
    h.state.deltas = ['# Refund window [S1]\n\n', '- Annual plans: see the policy [S', '1].\n', '- Unknown [S9].'];
    const chunks = await post(HISTORY, citedData(model));
    const metadata = chunks.find((chunk) => chunk.type === 'finish')?.messageMetadata;
    const citations = z.array(CitationRecordSchema).parse(metadata?.citations);
    expect(citations.map((citation) => citation.alias)).toEqual(['S1']);
    expect(metadata?.citationStrategy).toBe('chunk-alias');
    expect(metadata?.invalidCitations).toBe(1);
  });

  it('adds nothing to the question with the switch off or without the capability', async () => {
    process.env.RAG_CITATIONS = 'false';
    await post(HISTORY, citedData(model));
    expect(textOf(prompt().at(-1)?.content)).toBe(QUESTION);

    process.env.RAG_CITATIONS = 'true';
    await post(HISTORY, { ragMode: 'strict', settings: { model, webSearch: false } });
    expect(textOf(prompt().at(-1)?.content)).toBe(QUESTION);
  });

  it('adds nothing to a first-turn question either way for the bypass mode', async () => {
    process.env.RAG_CITATIONS = 'true';
    await post([{ role: 'user', content: QUESTION }], { ragMode: 'bypass', settings: { model, webSearch: false }, capabilities: { citations: true } });
    expect(textOf(prompt().at(-1)?.content)).toBe(QUESTION);
  });

  it('logs no prompt, history or answer text outside development (counts only)', async () => {
    process.env.RAG_CITATIONS = 'true';
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    h.state.deltas = ['Quillfeather answer body [S1].'];
    const history = [
      { role: 'user', content: 'Tell me about refunds.' },
      { role: 'assistant', content: 'Marmalade history sentence about refunds.' },
      { role: 'user', content: QUESTION },
    ];
    await post(history, citedData(model));
    const logged = logSpy.mock.calls.map((args) => args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg) ?? '')).join(' '));
    expect(logged.filter((line) => /API ROUTE: (Message|System message) \d+/.test(line))).toEqual([]);
    for (const prefix of [ '[PARAM DEBUG] Messages being sent', '[AI STEP DEBUG] Text response', '[RAG SYSTEM DEBUG]', '[DEBUG] Context preview', '[DEBUG] System prompt after injection', '[DEBUG] Decoded prompt preview', '[DEBUG] RAG_SYSTEM_PROMPT raw']) {
      expect(logged.filter((line) => line.includes(prefix))).toEqual([]);
    }
    expect(logged.filter((line) => line.includes('Marmalade history sentence'))).toEqual([]);
    expect(logged.filter((line) => line.includes('Quillfeather answer body'))).toEqual([]);
    const timing = logged.filter((line) => line.includes('[Chat Timing] first_token'));
    expect(timing).toHaveLength(1);
    expect(timing[0]).toMatch(/"modelToFirstTokenMs":\d+/);
    expect(timing[0]).toMatch(/"retrievalMs":\d+/);
    expect(timing[0]).toMatch(/"scopeMs":\d+/);
  });

  it('sends no Gmail or Drive-upload instructions when the request offers no MCP tool', async () => {
    process.env.RAG_CITATIONS = 'true';
    await post(HISTORY, citedData(model));
    const system = systemPrompt();
    expect(system).not.toContain('YOU HAVE ACCESS TO THE google_drive_upload_file TOOL');
    expect(system).not.toContain('ANY Gmail tool');
    expect(system).not.toContain('generated media as an attachment');
    expect(prompt().filter((message) => message.role === 'system')).toHaveLength(6);
  });
});
