import { describe, expect, test } from 'vitest';
import type { CalcTrace } from '@/lib/rag-eval/contracts.generated';
import { checkCalculation, locateStatedNumber } from '@/lib/rag/calc/check';
import { observeCalc } from '@/lib/rag/calc/observe';

const stated = (raw: string, language = 'en'): string | null =>
  locateStatedNumber(raw, { aliases: new Set(['S1', 'S2']), excluded: [], anchor: raw.length, language })?.raw ?? null;

const observed = (rawText: string, language: string): string | null =>
  observeCalc({ rawText, traces: [], aliases: new Set(), language }).stated;

const SUM_110 = {
  origin: 'tool',
  request: {
    operands: [
      { name: 'a', value: '60', source: { kind: 'chunk', alias: 'S1' } },
      { name: 'b', value: '50', source: { kind: 'chunk', alias: 'S1' } },
    ],
    steps: [{ id: 's', op: 'add', args: ['a', 'b'] }],
    result: 's',
  },
  result: null,
  anchor_offset: null,
} as unknown as CalcTrace;

describe('05.2.1-25 live shapes: a chunk position is never the stated number', () => {
  test.each([
    ['en', 'The counted total is 105 pell.\n\n**Source:** calc-rules.en.md, Chunk 1 of 4', '105'],
    ['en', 'The counted total is 105 pell.\n\n**Source:** Document: calc-rules.en.md. Chunk 2 of 4.', '105'],
    ['en', 'The counted total is 105 pell. **Source:** calc-rules.en.md (Chunk 3/4)', '105'],
    ['zh', '共计入 165 璆分。\n\n**来源：** calc-rules.zh.md，Chunk 1 of 4', '165'],
  ])('%s: %j', (language, raw, expected) => {
    expect(observed(raw, language)).toBe(expected);
  });

  test('a correct 110 followed by "Chunk 1 of 1 (S1)" is verified, not corrected from a stated 1', () => {
    const { check, noticeValue } = checkCalculation({
      trace: SUM_110,
      rawText: 'Il totale è 110.\n\n**Fonte:** calc-rules.it.md, Chunk 1 of 1 (S1)',
      blockText: () => 'Voce A 60 e voce B 50.',
      blockLanguage: () => 'it',
      question: 'Qual è il totale?',
      answerLanguage: 'it',
    });
    expect(check).toMatchObject({ status: 'verified', stated: '110' });
    expect(noticeValue).toBeNull();
  });
});

describe('a citation alias is never the stated number', () => {
  test.each([
    '[S1]', '[S1][S2]', '[S1, S2]', '【S1】', '［S1，S2］', '(S1)', '（S1）', '(S1, S2)', 'S1', '**S1**',
    '(S 1)', '[S 1]', '[S\u200B1]', '[S1, 2]', '[S1-2]', '[S1–S2]', '[S-1]', '[S_1]', '[S#1]',
  ])('%s', (alias) => {
    expect(stated(`The total is 110 ${alias}.`)).toBe('110');
  });

  test('an answer with nothing but aliases and chunk positions states no number', () => {
    expect(stated('See (S 1), Chunk 2 of 4.')).toBeNull();
  });
});

describe('a source line in any language', () => {
  test.each([
    ['en', 'The total is 110.\n**Source:** calc-rules-2024.en.md', '110'],
    ['it', 'Il totale è 110.\nFonte: calc-rules.it.md (blocco 1 di 4)', '110'],
    ['zh', '共计入 165 璆分。\n**来源：** calc-rules.zh.md（第 1 块，共 4 块）', '165'],
  ])('%s: %j', (language, raw, expected) => {
    expect(stated(raw, language)).toBe(expected);
  });
});

describe('numbers that stay candidates', () => {
  test.each([
    ['**Total:** 105 pell', '105'],
    ['Total: 105 (calc-rules.en.md)', '105'],
    ['Total: 105 pell, from calc-rules.en.md', '105'],
    ['Answer: calc-rules.en.md gives a total of 105', '105'],
    ['**Source:** calc-rules.en.md, Chunk 1 of 4\n\nThe total is 105.', '105'],
    ['The total is (105).', '105'],
    ['Each chunk holds 40.', '40'],
    ['The total [S1] is 105.', '105'],
    ['There are 3 rules to apply.\nBased on the source: calc-rules.en.md, the total is 110 pell.', '110'],
    ['There are 3 rules.\nSource: calc-rules.en.md (Chunk 1 of 4). The total is 110 pell.', '110'],
    ['Based on the source: calc-rules.en.md, the total is 110 pell.', '110'],
    ['Source: calc-rules.en.md (Chunk 1 of 4). The total is 110 pell.', '110'],
    ['**Source:** calc-rules.en.md - total 105', '105'],
    ['| Source: calc.md | 105 |', '105'],
    ['The change (S1; 105) is final', '105'],
    ['The change (S1, 40) is final', '40'],
    ['The change [S1; 105] is final', '105'],
    ['Split into chunk 40 pieces', '40'],
    ['Chunk 2: 40 pell', '40'],
  ])('%j', (raw, expected) => {
    expect(stated(raw)).toBe(expected);
  });

  test.each([
    ['zh', '根据来源：calc-rules.zh.md，共计入165璆分。', '165'],
    ['it', 'Secondo la fonte: calc-rules.it.md, il totale è 110.', '110'],
  ])('%s: %j', (language, raw, expected) => {
    expect(stated(raw, language)).toBe(expected);
  });

  test.each([
    'There are 3 rules to apply.\nBased on the source: calc-rules.en.md, the total is 110 pell.',
    'There are 3 rules.\nSource: calc-rules.en.md (Chunk 1 of 4). The total is 110 pell.',
    'Based on the source: calc-rules.en.md, the total is 110 pell.',
  ])('the check verifies %j', (rawText) => {
    const { check } = checkCalculation({
      trace: SUM_110,
      rawText,
      blockText: () => 'Item A is 60 and item B is 50.',
      blockLanguage: () => 'en',
      question: 'What is the total?',
      answerLanguage: 'en',
    });
    expect(check).toMatchObject({ status: 'verified', stated: '110' });
  });
});
