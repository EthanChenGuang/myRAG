import { describe, expect, it } from 'vitest';
import { z } from 'zod/v3';
import { asSchema } from 'ai';
import { SubQuestionsWithFiltersSchema } from '@/lib/rag-eval/contracts.generated';
import { parseProposedFilter, SUB_QUESTION_SPEC_STRICT_OUTPUT_SCHEMA } from '@/lib/rag/query/subq-filters';
import { strictOutputSubQuestionsWithFiltersJson } from '@/lib/rag/query/langchain/strict-output';
import { RAW_STRUCTURED_SCHEMAS } from '@/lib/rag/query/langchain/chat-model';
import { nativeDecompose } from '@/lib/rag/query/llamaindex/decompose';
import type { QueryLlm } from '@/lib/rag/query/llm';
import { createFakeQueryLlm } from '../../../eval/harness/fake-query-llm.mts';

type Node = Record<string, unknown>;

/** OpenAI strict structured output: every object schema lists each of its properties in `required`. */
function strictViolations(schema: unknown, path = '$'): string[] {
  if (Array.isArray(schema)) return schema.flatMap((entry, index) => strictViolations(entry, `${path}[${index}]`));
  if (schema === null || typeof schema !== 'object') return [];
  const node = schema as Node;
  const out: string[] = [];
  if (node.properties && typeof node.properties === 'object') {
    const keys = Object.keys(node.properties as Node);
    const required = new Set((node.required as string[] | undefined) ?? []);
    for (const key of keys) if (!required.has(key)) out.push(`${path}.${key}`);
  }
  if ('propertyNames' in node) out.push(`${path} propertyNames`);
  for (const [key, value] of Object.entries(node)) out.push(...strictViolations(value, `${path}/${key}`));
  return out;
}

const BASE = { date_range: null, doc_types: null, languages: null, scopes: null };

describe('sub-question filters: strict structured output (06.2-33 live finding)', () => {
  it('the contract schema itself is not strict-compatible (the defect the wire form fixes)', () => {
    expect(strictViolations(RAW_STRUCTURED_SCHEMAS.SubQuestionsWithFilters).length).toBeGreaterThan(0);
  });

  it('the LlamaIndex wire spec sent through the AI SDK lists every property as required', async () => {
    const wire = z.object({ questions: SUB_QUESTION_SPEC_STRICT_OUTPUT_SCHEMA.array().max(16) }).strict();
    const json = await asSchema(wire).jsonSchema;
    expect(strictViolations(json)).toEqual([]);
  });

  it('the LangChain wire JSON lists every property as required and leaves the input untouched', () => {
    const raw = RAW_STRUCTURED_SCHEMAS.SubQuestionsWithFilters;
    const before = JSON.stringify(raw);
    expect(strictViolations(strictOutputSubQuestionsWithFiltersJson(raw))).toEqual([]);
    expect(JSON.stringify(raw)).toBe(before);
  });

  it('a strict-output filter with a null bound maps back to the contract', () => {
    expect(parseProposedFilter({ ...BASE, versions: { from: '2023-01-01', to: null } })).toEqual({
      ok: true,
      filter: { ...BASE, versions: { from: '2023-01-01' } },
    });
    expect(parseProposedFilter({ ...BASE, versions: { from: null, to: '2024-12-31' } })).toEqual({
      ok: true,
      filter: { ...BASE, versions: { to: '2024-12-31' } },
    });
    expect(parseProposedFilter({ ...BASE, versions: { from: null, to: null } })).toEqual({ ok: true, filter: { ...BASE, versions: null } });
  });

  it('every output the contract accepts parses exactly as before', () => {
    const cases: unknown[] = [
      null,
      { ...BASE },
      { ...BASE, versions: 'all' },
      { ...BASE, versions: null },
      { ...BASE, versions: { from: '2023-01-01', to: '2024-12-31' } },
      { ...BASE, versions: { from: '2023-01-01' } },
      { ...BASE, languages: ['en'], date_range: { from: '2023-01-01', to: '2023-12-31' } },
    ];
    const contract = SubQuestionsWithFiltersSchema.shape.questions.element.shape.filter;
    for (const value of cases) {
      const expected = contract.safeParse(value);
      expect(expected.success).toBe(true);
      expect(parseProposedFilter(value)).toEqual({ ok: true, filter: expected.success ? (expected.data ?? null) : undefined });
    }
  });

  it('invalid output is still dropped', () => {
    expect(parseProposedFilter({ ...BASE, versions: { from: 'not-a-date', to: null } })).toEqual({ ok: false });
    expect(parseProposedFilter({ ...BASE, tenant: 'x' })).toEqual({ ok: false });
  });

  it('the strict wire spec accepts the null-bound output a strict model returns', () => {
    const spec = { text: 'Which version applied in 2023?', filter: { ...BASE, versions: { from: '2023-01-01', to: null } } };
    expect(SUB_QUESTION_SPEC_STRICT_OUTPUT_SCHEMA.safeParse(spec).success).toBe(true);
  });

  it('a native proposal written with one range bound (valid under the contract) keeps its version scopes on the strict wire', async () => {
    const query = 'How did the sample policy read before 2025 compared with today?';
    const fake = createFakeQueryLlm({
      table: {
        version: 1,
        entries: [
          {
            transform: 'decompose',
            query,
            output: {
              questions: [
                { text: 'How did the sample policy read before 2025?', filter: { ...BASE, versions: { to: '2024-12-31' } } },
                { text: 'How does the sample policy read today?', filter: { ...BASE, versions: 'current' } },
              ],
            },
          },
        ],
      },
    });
    const llm: QueryLlm = { model: fake.model, generate: (request) => fake.generate(request) };
    const result = await nativeDecompose({
      query,
      language: 'en',
      protectedTokens: [],
      signal: new AbortController().signal,
      deps: { queryLlm: () => llm },
      subqFilters: {
        base: undefined,
        vocabulary: { scopes: [], docTypes: [], languages: ['en'] },
        vocabCap: 20,
        versionRules: { versionScopeEffective: true, versionQuestion: true },
      },
    });
    expect(result.skipped).not.toContainEqual({ transform: 'decompose', reason: 'error' });
    expect(result.subQuestionSpecs).toHaveLength(2);
    expect(result.subQuestionSpecs?.[0]?.filter?.versions).toEqual({ to: '2024-12-31' });
    expect(result.filterTrace?.map((entry) => entry.status)).not.toContain('dropped_invalid');
  });
});
