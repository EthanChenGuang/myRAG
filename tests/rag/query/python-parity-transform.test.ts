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
import { collectRequiredTerms, type RequiredTerm } from '@/lib/rag/query/completeness';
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

// PYR-03, D-19: shared vectors for rag_sidecar.retrieval.transform expand, hyde, decompose and translate (08-14). Inputs are
// hand-written; `ts_computed` (required terms, terminology addendum) and `expected` are written only here, with
// UPDATE_PARITY_VECTORS=1, from the TS native transforms run with the shared fake query LLM.

const REWRITE_FILE = path.join(ROOT, 'tests', 'fixtures', 'python-parity', 'transform-rewrites.json');
const COMPLETENESS_FILE = path.join(ROOT, 'rag-sidecar', 'src', 'rag_sidecar', 'retrieval', 'transform', 'completeness.py');
const REWRITE_TRANSFORMS = ['expand', 'hyde', 'decompose', 'translate'] as const;
type RewriteTransform = (typeof REWRITE_TRANSFORMS)[number];

interface WireLimits {
  variant_max_chars: number;
  variant_max_ratio: number;
  max_sub_questions: number;
}

interface RewriteCaseInput {
  transform: RewriteTransform;
  query: string;
  language: Lang;
  protected_tokens: string[];
  glossary_protected?: string[];
  limits?: WireLimits;
  budget_ms?: number;
  max_items?: number;
  targets?: Lang[];
  completeness?: boolean;
  terminology?: TerminologyGlossaryEntry[];
  fake?: { scenario?: string; overlay?: FakeQueryLlmEntry[] };
}

interface RewriteTsComputed {
  required_terms: Array<{ cls: string; surface: string; forms: string[]; verbatim: boolean }> | null;
  terminology_addendum: string;
}

interface RewriteExpected {
  llm_calls: number;
  requests: Array<{ system: string; prompt: string; target_language: string | null }>;
  value: { outcome: 'result'; result: Record<string, unknown> } | { outcome: 'error'; error: { transform: string; kind: string } };
}

interface RewriteCase {
  name: string;
  input: RewriteCaseInput;
  ts_computed: RewriteTsComputed | null;
  expected: RewriteExpected | null;
}

const rewriteVectors = JSON.parse(fs.readFileSync(REWRITE_FILE, 'utf8')) as { description: string; cases: RewriteCase[] };
const rewriteRecorded: RewriteCase[] = [];

function limitsOf(limits: WireLimits | undefined) {
  return limits
    ? { limits: { variantMaxChars: limits.variant_max_chars, variantMaxRatio: limits.variant_max_ratio, maxSubQuestions: limits.max_sub_questions } }
    : {};
}

function wireSkips(skipped: ReadonlyArray<Record<string, unknown>>): Array<Record<string, unknown>> {
  return skipped.map((entry) => Object.fromEntries(Object.entries(entry).filter(([, value]) => value !== undefined)));
}

function wireVariant(variant: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { text: variant.text, language: variant.language, kind: variant.kind };
  if ('legs' in variant) out.legs = variant.legs;
  if ('protectedOk' in variant) out.protected_ok = variant.protectedOk;
  if ('subQuestionIndex' in variant) out.sub_question_index = variant.subQuestionIndex;
  return out;
}

async function runRewrite(input: RewriteCaseInput): Promise<{ ts_computed: RewriteTsComputed; expected: RewriteExpected }> {
  const fake = createFakeQueryLlm({ table: tableFor(input as unknown as CondenseCaseInput) });
  const requests: RewriteExpected['requests'] = [];
  const llm: QueryLlm = {
    model: fake.model,
    generate<T>(request: QueryLlmRequest<T>) {
      requests.push({ system: request.system, prompt: request.prompt, target_language: request.targetLanguage ?? null });
      return fake.generate(request);
    },
  };
  setRagDepsForTests({ queryLlm: () => llm });
  const signal = input.budget_ms ? AbortSignal.timeout(input.budget_ms) : new AbortController().signal;
  const requiredTerms: RequiredTerm[] | null = input.completeness ? collectRequiredTerms(input.query, { protectedTokens: input.protected_tokens }) : null;
  const base = {
    query: input.query,
    language: input.language,
    protectedTokens: input.protected_tokens,
    ...limitsOf(input.limits),
    signal,
  };
  const glossary = input.glossary_protected ? { glossaryProtected: input.glossary_protected } : {};
  const transformer = getQueryTransformer('llamaindex');
  let value: RewriteExpected['value'];
  try {
    let result: Record<string, unknown>;
    if (input.transform === 'expand') {
      const out = await transformer.expand({ ...base, ...glossary, maxItems: input.max_items ?? 0 });
      result = { variants: out.variants.map(wireVariant), skipped: wireSkips(out.skipped) };
    } else if (input.transform === 'hyde') {
      const out = await transformer.hyde({ ...base, ...(input.terminology ? { terminology: input.terminology } : {}) });
      result = { variant: out.variant ? wireVariant(out.variant) : null, truncated: out.truncated, skipped: wireSkips(out.skipped) };
    } else if (input.transform === 'decompose') {
      const out = await transformer.decompose({ ...base, ...glossary, ...(requiredTerms ? { requiredTerms } : {}) });
      result = {
        variants: out.variants.map(wireVariant),
        not_compound: out.notCompound,
        skipped: wireSkips(out.skipped),
        completeness: out.completeness ?? null,
        filter_trace: out.filterTrace ?? null,
      };
    } else {
      const out = await transformer.translate({
        ...base,
        targets: input.targets ?? [],
        ...(input.max_items !== undefined ? { maxItems: input.max_items } : {}),
      });
      result = { variants: out.variants.map(wireVariant), skipped: wireSkips(out.skipped), source_language: out.sourceLanguage ?? null };
    }
    value = { outcome: 'result', result };
  } catch (error) {
    if (!(error instanceof QueryLlmError)) throw error;
    value = { outcome: 'error', error: { transform: error.transform, kind: error.kind } };
  }
  return {
    ts_computed: {
      required_terms: requiredTerms ? requiredTerms.map((term) => ({ cls: term.cls, surface: term.surface, forms: [...term.forms], verbatim: term.verbatim })) : null,
      terminology_addendum: input.terminology ? renderTerminologyAddendum(input.terminology) : '',
    },
    expected: { llm_calls: fake.calls.length, requests, value },
  };
}

function hanRangesOfNode(): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  let start = -1;
  for (let code = 0; code <= 0x110000; code += 1) {
    const han = code < 0x110000 && /\p{Script=Han}/u.test(String.fromCodePoint(code));
    if (han && start < 0) start = code;
    if (!han && start >= 0) {
      ranges.push([start, code - 1]);
      start = -1;
    }
  }
  return ranges;
}

describe('python parity: expand, hyde, decompose and translate (PYR-03, D-19)', () => {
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
    fs.writeFileSync(REWRITE_FILE, `${JSON.stringify({ ...rewriteVectors, cases: rewriteRecorded }, null, 2)}\n`);
  });

  it('covers every transform with unique case names, a zh and an it input each', () => {
    const names = rewriteVectors.cases.map((testCase) => testCase.name);
    expect(new Set(names).size).toBe(names.length);
    for (const transform of REWRITE_TRANSFORMS) {
      const cases = rewriteVectors.cases.filter((testCase) => testCase.input.transform === transform);
      expect(cases.length, transform).toBeGreaterThanOrEqual(8);
      for (const language of ['zh', 'it'] as const) expect(cases.some((testCase) => testCase.input.language === language), `${transform} ${language}`).toBe(true);
    }
  });

  it('the Python Han ranges equal the \\p{Script=Han} set of this runtime', () => {
    const text = fs.readFileSync(COMPLETENESS_FILE, 'utf8');
    const block = text.slice(text.indexOf('HAN_RANGES'), text.indexOf(')\n\n', text.indexOf('HAN_RANGES')));
    const python = Array.from(block.matchAll(/\(0x([0-9A-F]+), 0x([0-9A-F]+)\)/gu), (match) => [parseInt(match[1], 16), parseInt(match[2], 16)]);
    expect(python).toEqual(hanRangesOfNode());
  });

  it.each(rewriteVectors.cases.map((testCase) => [testCase.name, testCase] as const))('%s', async (_name, testCase) => {
    const actual = await runRewrite(testCase.input);
    if (RECORD) {
      rewriteRecorded.push({ name: testCase.name, input: testCase.input, ts_computed: actual.ts_computed, expected: actual.expected });
      return;
    }
    expect(testCase.expected, `${testCase.name} has no expected value; rerun with UPDATE_PARITY_VECTORS=1`).not.toBeNull();
    expect(actual.ts_computed).toStrictEqual(testCase.ts_computed);
    expect(actual.expected).toStrictEqual(testCase.expected);
  });
});
