import { describe, expect, it } from 'vitest';
import type { CalcTrace } from '@/lib/rag-eval/contracts.generated';
import { calcBlocksFromRetrieval } from '@/lib/rag/calc/blocks';
import { checkCalculation } from '@/lib/rag/calc/check';
import { evaluateCalc } from '@/lib/rag/calc/evaluate';
import { createCalcTraceHolder } from '@/lib/rag/calc/trace-holder';
import { buildCalculateTool } from '@/lib/rag/generation/calc-tool';

type Request = CalcTrace['request'];

const REQUEST = {
  operands: [
    { name: 'base', value: '120', unit: 'units', source: { kind: 'chunk', alias: 'S1' } },
    { name: 'extra', value: '30', unit: 'units', source: { kind: 'chunk', alias: 'S1' } },
  ],
  steps: [{ id: 'total', op: 'add', args: ['base', 'extra'] }],
  result: 'total',
} as unknown as Request;

const INVENTED = {
  ...REQUEST,
  operands: [REQUEST.operands[0], { ...REQUEST.operands[1], value: '1200' }],
} as unknown as Request;

async function exec(request: Request, withSources: boolean) {
  const t = buildCalculateTool({
    aliases: new Set(['S1']),
    holder: createCalcTraceHolder(),
    ...(withSources
      ? { sources: { blockText: (a: string) => (a === 'S1' ? 'Base 120 units, extra 30 units.' : null), blockLanguage: () => 'en', question: 'Total?', answerLanguage: 'en' } }
      : {}),
  });
  return (t.execute as unknown as (input: Request, o: unknown) => Promise<{ status: string; reject_reason: string | null; value: string | null }>)(request, {
    toolCallId: 'x',
    messages: [],
  });
}

describe('WR-02: the calculate tool locates its operands when the turn blocks are given', () => {
  it('rejects an operand value that is not written in its cited block', async () => {
    const r = await exec(INVENTED, true);
    expect(r.status).toBe('rejected');
    expect(r.reject_reason).toBe('unsourced_operand');
  });

  it('evaluates an operand set that is written in the block', async () => {
    const r = await exec(REQUEST, true);
    expect(r.status).toBe('ok');
    expect(r.value).toBe('150');
  });

  it('keeps evaluating without sources (the schema-only probe tool)', async () => {
    expect((await exec(INVENTED, false)).status).toBe('ok');
  });
});

describe('WR-03: block language reaches the check', () => {
  const PRICE = {
    operands: [
      { name: 'a', value: '1234.5', unit: 'EUR', source: { kind: 'chunk', alias: 'S1' } },
      { name: 'b', value: '100', unit: 'EUR', source: { kind: 'chunk', alias: 'S1' } },
    ],
    steps: [{ id: 't', op: 'add', args: ['a', 'b'] }],
    result: 't',
  } as unknown as Request;
  const trace: CalcTrace = { origin: 'tool', request: PRICE, result: evaluateCalc(PRICE, { aliases: new Set(['S1']) }), anchor_offset: null };
  const block = 'Price 1,234.5 EUR plus a fee of 100 EUR.';

  it('calcBlocksFromRetrieval carries each block language from its chunks', () => {
    const blocks = calcBlocksFromRetrieval({
      blocks: [
        { alias: 'S1', text: block, isImage: false, chunkIds: ['c1'] },
        { alias: null, text: 'img', isImage: true, chunkIds: ['c2'] },
        { alias: 'S2', text: 'x', isImage: false, chunkIds: ['c9'] },
      ],
      relevantChunks: [{ chunk_id: 'c1', language: 'en' }],
    } as never);
    expect(blocks).toEqual([
      { alias: 'S1', text: block, language: 'en' },
      { alias: 'S2', text: 'x', language: null },
    ]);
  });

  it('an Italian answer over an English block is verified when the block language is known', () => {
    const outcome = checkCalculation({
      trace,
      rawText: 'Il totale è 1.334,5 EUR [S1].',
      blockText: () => block,
      blockLanguage: () => 'en',
      question: 'Quanto in totale?',
      answerLanguage: 'it',
    });
    expect(outcome.check.status).toBe('verified');
  });

  it('with an unknown block language the enabled languages are tried after the answer language', () => {
    const outcome = checkCalculation({
      trace,
      rawText: 'Il totale è 1.334,5 EUR [S1].',
      blockText: () => block,
      blockLanguage: () => null,
      fallbackLanguages: ['en'],
      question: 'Quanto in totale?',
      answerLanguage: 'it',
    });
    expect(outcome.check.status).toBe('verified');
  });
});
