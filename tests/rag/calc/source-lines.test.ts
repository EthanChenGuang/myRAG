import { describe, expect, test } from 'vitest';
import type { CalcTrace } from '@/lib/rag-eval/contracts.generated';
import { locateStatedNumber } from '@/lib/rag/calc/check';
import { runCalcChecks } from '@/lib/rag/calc/check-step';
import { calcBlocksFromRetrieval } from '@/lib/rag/calc/blocks';
import { observeCalc } from '@/lib/rag/calc/observe';

interface Case {
  language: string;
  doc: string;
  /** An answer sentence stating 110; `mark` is put next to the result. */
  answer: (mark: string) => string;
  label: string;
  total: string;
}

const CASES: Case[] = [
  { language: 'en', doc: 'calc-rules.en.md', answer: (m) => `The total is 110 EUR${m}.`, label: '**Source:**', total: '**Total:** 105 EUR' },
  { language: 'it', doc: 'calc-rules.it.md', answer: (m) => `Il totale è 110 EUR${m}.`, label: '**Fonte:**', total: '**Totale:** 105 EUR' },
  { language: 'zh', doc: 'calc-rules.zh.md', answer: (m) => `总计为110欧元${m}。`, label: '**来源：**', total: '**总计：** 105 欧元' },
];

function stated(rawText: string, language: string, documentNames: string[], aliases = ['S1']): string | undefined {
  return locateStatedNumber(rawText, { aliases: new Set(aliases), excluded: [], anchor: rawText.length, language, documentNames })?.raw;
}

describe.each(CASES)('stated number and source lines ($language)', ({ language, doc, answer, label, total }) => {
  const names = ['other-notes.pdf', doc];

  test('a trailing chunk position is not the stated number', () => {
    expect(stated(`${answer('')}\n\n${label} ${doc}, Chunk 1 of 5`, language, names)).toBe('110');
    expect(stated(`${answer('')}\n\n📚 ${label} \`${doc}\` (Chunk 5 of 5)\n`, language, names)).toBe('110');
    expect(stated(`${answer('')}\n\n${label} Document: ${doc}. Chunk 1 of 5`, language, names)).toBe('110');
  });

  test('a plain label, an inline label and a name without its extension are recognised', () => {
    expect(stated(`${answer('')}\n\n${label.replaceAll('*', '')} ${doc}, Chunk 1 of 5`, language, names)).toBe('110');
    expect(stated(`${answer('')} ${label} ${doc}, Chunk 1 of 5`, language, names)).toBe('110');
    expect(stated(`${answer('')}\n\n${label} ${doc.replace(/\.md$/, '')}, Chunk 1 of 5`, language, names)).toBe('110');
  });

  test('several source lines, a source list and the follow-up list below a break', () => {
    expect(stated(`${answer('')}\n\n${label} ${doc}, Chunk 1 of 5\n${label} other-notes.pdf, Chunk 2 of 3`, language, names)).toBe('110');
    expect(stated(`${answer('')}\n\n${label}\n- ${doc}, Chunk 1 of 5\n- other-notes.pdf, Chunk 2 of 3`, language, names)).toBe('110');
    expect(stated(`${answer('')}\n\n${label} ${doc}, Chunk 1 of 5\n\n---\n↳ ?`, language, names)).toBe('110');
  });

  test('a marker beside the result or on the source line is never read', () => {
    for (const mark of [' (S1)', ' [S1]', '（S1）', '【S1】', ' [S1, S2]', ' (S1, S2)']) {
      expect(stated(answer(mark), language, names)).toBe('110');
      expect(stated(`${answer(mark)}\n\n${label} ${doc}, Chunk 1 of 5${mark}`, language, names)).toBe('110');
      expect(stated(`${answer(mark)}\n\n${label} ${doc}${mark}, Chunk 1`, language, names)).toBe('110');
    }
  });

  test('a final bold total is still read, also when it names a document', () => {
    expect(stated(`${answer('')}\n\n${total}`, language, names)).toBe('105');
    expect(stated(`${answer('')}\n\n${total} (${doc})`, language, names)).toBe('105');
    expect(stated(`${answer('')}\n\n${total}\n\n${label} ${doc}, Chunk 1 of 5`, language, names)).toBe('105');
  });

  test('a line naming no document of the turn, or a prose line naming one, still counts', () => {
    expect(stated(`${answer('')}\n\n${label} unknown.md, 7`, language, names)).toBe('7');
    expect(stated(`${doc} 110`, language, names)).toBe('110');
    expect(stated(`${answer('')}\n\n${label} ${doc}, Chunk 1 of 5`, language, [])).toBe('5');
  });

  test('observeCalc without a calculation reads the answer, not the source line', () => {
    const rawText = `${answer(' (S1)')}\n\n${label} ${doc}, Chunk 1 of 5`;
    expect(observeCalc({ rawText, traces: [], aliases: new Set(['S1']), language, documentNames: names }).stated).toBe('110');
  });

  test.each(['', ' (S1)', ' [S1]'])('the production check verifies a right answer above a source line (marker "%s")', (mark) => {
    const trace = {
      origin: 'tool',
      request: {
        operands: [{ name: 'items', values: ['60', '50'], source: { kind: 'chunk', alias: 'S1' } }],
        steps: [{ id: 'sum', op: 'sum', args: ['items'] }],
        result: 'sum',
      },
      result: { status: 'ok', value: '110', unit: null, steps: [], reject_reason: null },
      anchor_offset: null,
    } as unknown as CalcTrace;
    const blocks = calcBlocksFromRetrieval({
      blocks: [{ alias: 'S1', text: `Document: ${doc}. Chunk 1 of 5. Content: 60 EUR, 50 EUR`, isImage: false, chunkIds: ['c1'], documentName: doc }],
      candidates: [{ chunk_id: 'c1', language }],
    });
    const rawText = `${answer(mark)}\n\n${label} ${doc}, Chunk 1 of 5${mark}`;
    const outcome = runCalcChecks({ traces: [trace], offered: true, rawText, blocks, question: '?', answerLanguage: language });
    expect(outcome.primary).toMatchObject({ status: 'verified', stated: '110' });
    expect(outcome.notices).toEqual([]);
  });
});
