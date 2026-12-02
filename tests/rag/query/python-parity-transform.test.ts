import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyFakeQueryLlmScenario,
  createFakeQueryLlm,
  loadFakeQueryLlmTable,
  type FakeQueryLlmEntry,
  type FakeQueryLlmTable,
} from '../../../eval/harness/fake-query-llm.mts';
import { setRagDepsForTests } from '@/lib/rag/deps';
import { QueryLlmError, type QueryLlm, type QueryLlmRequest } from '@/lib/rag/query/llm';
import { renderTerminologyAddendum, type TerminologyGlossaryEntry } from '@/lib/rag/query/prompts/render';
import type { Lang } from '@/lib/rag/query/rewrite-gate';
import { getQueryTransformer, type CondenseResult } from '@/lib/rag/query/transformer';
import type { HistoryTurn } from '@/lib/rag/types';
import { uninstallDeps } from '../helpers/pipeline-fakes';

// PYR-03, D-19: shared vectors for rag_sidecar.retrieval.transform.condense. Inputs are hand-written; `ts_computed` and `expected`
// are written only here, with UPDATE_PARITY_VECTORS=1, from the TS native condense run with the shared fake query LLM.

const ROOT = path.resolve(__dirname, '..', '..', '..');
const VECTOR_FILE = path.join(ROOT, 'tests', 'fixtures', 'python-parity', 'transform-condense.json');
const RECORD = process.env.UPDATE_PARITY_VECTORS === '1';
const OVERLAY = '__parity_case_overlay__';
const REQUIRED_CASES = [
  'en-follow-up-with-history',
  'en-standalone-question-pass-through',
  'en-empty-history-pass-through',
  'en-protected-token-lost',
  'llm-empty-string-answer',
  'zh-follow-up',
  'it-follow-up',
];

interface CondenseCaseInput {
  query: string;
  language: Lang;
  history: HistoryTurn[];
  protected_tokens: string[];
  glossary_protected?: string[];
  terminology?: TerminologyGlossaryEntry[];
  limits?: { variant_max_chars: number; variant_max_ratio: number; max_sub_questions: number };
  budget_ms?: number;
  fake?: { scenario?: string; overlay?: FakeQueryLlmEntry[] };
}

interface WireSkip {
  kind: string;
  reason: string;
  index?: number;
  count?: number;
}

type WireOutcome =
  | { outcome: 'result'; result: { standalone: string; pass_through: boolean; skip: WireSkip | null; reported_language: string | null } }
  | { outcome: 'error'; error: { transform: string; kind: string } };

interface CondenseExpected {
  llm_calls: number;
  system: string | null;
  prompt: string | null;
  value: WireOutcome;
}

interface CondenseCase {
  name: string;
  input: CondenseCaseInput;
  ts_computed: { terminology_addendum: string } | null;
  expected: CondenseExpected | null;
}

interface VectorFile {
  description: string;
  cases: CondenseCase[];
}

const vectors = JSON.parse(fs.readFileSync(VECTOR_FILE, 'utf8')) as VectorFile;
const recorded: CondenseCase[] = [];

function tableFor(input: CondenseCaseInput): FakeQueryLlmTable {
  let table = loadFakeQueryLlmTable();
  if (input.fake?.scenario) table = applyFakeQueryLlmScenario(table, input.fake.scenario);
  if (input.fake?.overlay) {
    table = applyFakeQueryLlmScenario({ ...table, scenarios: { ...table.scenarios, [OVERLAY]: { entries: input.fake.overlay } } }, OVERLAY);
  }
  return table;
}

function wireSkip(skip: CondenseResult['skip']): WireSkip | null {
  if (!skip) return null;
  return {
    kind: skip.kind,
    reason: skip.reason,
    ...(skip.index !== undefined ? { index: skip.index } : {}),
    ...(skip.count !== undefined ? { count: skip.count } : {}),
  };
}

async function runTs(input: CondenseCaseInput): Promise<{ ts_computed: { terminology_addendum: string }; expected: CondenseExpected }> {
  const fake = createFakeQueryLlm({ table: tableFor(input) });
  const requests: Array<Pick<QueryLlmRequest<unknown>, 'system' | 'prompt'>> = [];
  const llm: QueryLlm = {
    model: fake.model,
    generate<T>(request: QueryLlmRequest<T>) {
      requests.push({ system: request.system, prompt: request.prompt });
      return fake.generate(request);
    },
  };
  setRagDepsForTests({ queryLlm: () => llm });
  const signal = input.budget_ms ? AbortSignal.timeout(input.budget_ms) : new AbortController().signal;
  let value: WireOutcome;
  try {
    const result = await getQueryTransformer('llamaindex').condense({
      query: input.query,
      history: input.history,
      language: input.language,
      protectedTokens: input.protected_tokens,
      ...(input.glossary_protected ? { glossaryProtected: input.glossary_protected } : {}),
      ...(input.terminology ? { terminology: input.terminology } : {}),
      ...(input.limits
        ? {
            limits: {
              variantMaxChars: input.limits.variant_max_chars,
              variantMaxRatio: input.limits.variant_max_ratio,
              maxSubQuestions: input.limits.max_sub_questions,
            },
          }
        : {}),
      signal,
    });
    value = {
      outcome: 'result',
      result: {
        standalone: result.standalone,
        pass_through: result.passThrough,
        skip: wireSkip(result.skip),
        reported_language: result.reportedLanguage ?? null,
      },
    };
  } catch (error) {
    if (!(error instanceof QueryLlmError)) throw error;
    value = { outcome: 'error', error: { transform: error.transform, kind: error.kind } };
  }
  return {
    ts_computed: { terminology_addendum: input.terminology ? renderTerminologyAddendum(input.terminology) : '' },
    expected: {
      llm_calls: fake.calls.length,
      system: requests[0]?.system ?? null,
      prompt: requests[0]?.prompt ?? null,
      value,
    },
  };
}

describe('python parity: condense (PYR-03, D-19)', () => {
  beforeEach(() => {
    uninstallDeps();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    vi.restoreAllMocks();
  });

  afterAll(() => {
    if (!RECORD) return;
    fs.writeFileSync(VECTOR_FILE, `${JSON.stringify({ ...vectors, cases: recorded }, null, 2)}\n`);
  });

  it('holds the named edge cases with unique names', () => {
    const names = vectors.cases.map((testCase) => testCase.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of REQUIRED_CASES) expect(names, name).toContain(name);
    expect(vectors.cases.some((testCase) => testCase.input.history.length === 0)).toBe(true);
    expect(vectors.cases.some((testCase) => testCase.input.protected_tokens.length === 0)).toBe(true);
  });

  it.each(vectors.cases.map((testCase) => [testCase.name, testCase] as const))('%s', async (_name, testCase) => {
    const actual = await runTs(testCase.input);
    if (RECORD) {
      recorded.push({ name: testCase.name, input: testCase.input, ts_computed: actual.ts_computed, expected: actual.expected });
      return;
    }
    expect(testCase.expected, `${testCase.name} has no expected value; rerun with UPDATE_PARITY_VECTORS=1`).not.toBeNull();
    expect(actual.ts_computed).toStrictEqual(testCase.ts_computed);
    expect(actual.expected).toStrictEqual(testCase.expected);
  });
});
