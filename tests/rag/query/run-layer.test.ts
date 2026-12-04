import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeQueryLlm, type FakeQueryLlmEntry } from '../../../eval/harness/fake-query-llm.mts';
import { summarizeDecompose, traceRewriteLanguage, type StatsTrace } from '../../../eval/harness/query-llm-stats.mts';
import { effectiveQueryParams } from '@/lib/rag/query/query-params';
import { isOtherLanguage, rewriteReferenceLanguage } from '@/lib/rag/query/rewrite-language';
import type { QueryClassification } from '@/lib/query-classifier';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import { setRagDepsForTests } from '@/lib/rag/deps';
import type { QueryLlm, QueryLlmRequest } from '@/lib/rag/query/llm';
import { runQueryLayer } from '@/lib/rag/query/run-layer';
import { createFakeLangChainChatModel, type FakeLangChainTable } from '@/lib/rag/query/langchain/fake';
import { LANGUAGE_NAMES } from '@/lib/rag/query/prompts/render';
import { setLangChainChatModelFactoryForTests } from '@/lib/rag/query/transformer';
import { getLanguageRegistry } from '@/lib/rag/lang/registry';
import { resetLanguageSettingsForTests } from '@/lib/rag/lang/settings';
import { QueryPlanSchema, QueryTranslationSchema } from '@/lib/rag-eval/contracts.generated';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { HistoryTurn, Profile, StageOverrides } from '@/lib/rag/types';
import { uninstallDeps } from '../helpers/pipeline-fakes';

const thresholdOverride: { value: number | null } = { value: null };

vi.mock('@/lib/rag/query/query-params', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/query/query-params')>();
  return {
    ...actual,
    effectiveQueryParams: (...args: Parameters<typeof actual.effectiveQueryParams>) => {
      const params = actual.effectiveQueryParams(...args);
      return thresholdOverride.value === null ? params : { ...params, language_confidence_threshold: thresholdOverride.value };
    },
  };
});

const scope = mintScope('single', null, null);
const NOW = Date.parse('2026-06-15T12:00:00Z');

const HISTORY: HistoryTurn[] = [
  { role: 'user', content: 'Tell me about the sample gateway service.' },
  { role: 'assistant', content: 'The sample gateway service routes synthetic requests between modules.' },
];

const COMPARISON_ZH = 'A 和 B 有什么区别？';
const SHORT_ZH = '日志';
const SHORT_EN = 'gateway logs';
const FOLLOW_UP_DATES = 'What changed in it last year?';
const FOLLOW_UP_KEYWORDS = 'its logs';
const FOLLOW_UP_COMPARE = 'Compare it with the alpha module';

function install(entries: FakeQueryLlmEntry[]) {
  const fake = createFakeQueryLlm({ table: { version: 1, entries } });
  const prompts: Array<{ transform: string; prompt: string }> = [];
  const llm: QueryLlm = {
    model: fake.model,
    generate<T>(request: QueryLlmRequest<T>) {
      prompts.push({ transform: request.transform, prompt: request.prompt });
      return fake.generate(request);
    },
  };
  setRagDepsForTests({ queryLlm: () => llm, now: () => NOW });
  return { fake, prompts };
}

function config(over: Record<string, string> = {}) {
  resetRagConfigForTests();
  return loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', RAG_QUERY_LAYER: 'true', ...over });
}

interface RunOptions {
  history?: HistoryTurn[];
  profile?: Profile;
  env?: Record<string, string>;
  classification?: QueryClassification;
  stageOverrides?: StageOverrides;
  previousTurnLanguage?: string;
}

async function run(query: string, options: RunOptions = {}) {
  const profile = options.profile ?? 'chat';
  const collector = createTraceCollector({ profile, tenantKey: 's:default' });
  const signal = new AbortController().signal;
  const out = await runQueryLayer({
    input: {
      scope,
      query,
      profile,
      signal,
      ...(options.history ? { history: options.history } : {}),
      ...(options.classification ? { classification: options.classification } : {}),
      ...(options.stageOverrides ? { stageOverrides: options.stageOverrides } : {}),
      ...(options.previousTurnLanguage ? { previousTurnLanguage: options.previousTurnLanguage } : {}),
    },
    config: config(options.env),
    profile,
    signal,
    collector,
    stageOverrides: options.stageOverrides,
  });
  const stages = collector.stages();
  const stage = (name: string) => stages.find((row) => row.name === name);
  return { out, stages, stage };
}

function classified(category: QueryClassification['category'], needsMcp: boolean): QueryClassification {
  return { category, needsMcp, confidence: 0.9, reasoningText: 'synthetic' };
}

describe('runQueryLayer: router, parallel group and native transforms', () => {
  beforeEach(() => {
    uninstallDeps();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRagConfigForTests();
    vi.restoreAllMocks();
  });

  it('a comparison runs decompose only and searches the sub-questions after the original', async () => {
    const { fake } = install([{ transform: 'decompose', query: COMPARISON_ZH, output: { questions: ['A 是什么？', 'B 是什么？'] } }]);
    const { out, stage } = await run(COMPARISON_ZH);

    expect(fake.calls).toEqual([{ transform: 'decompose', input: COMPARISON_ZH }]);
    expect(stage('decompose')?.status).toBe('ok');
    expect(stage('expand')).toBeUndefined();
    expect(stage('condense')).toBeUndefined();
    expect(out.plan?.sub_questions).toEqual(['A 是什么？', 'B 是什么？']);
    expect(out.variants.map((variant) => [variant.kind, variant.text, variant.subQuestionIndex])).toEqual([
      ['original', COMPARISON_ZH, undefined],
      ['sub_question', 'A 是什么？', 0],
      ['sub_question', 'B 是什么？', 1],
    ]);
  });

  it('a short keyword query runs expand only, asked for the full LLM-variant budget of 2', async () => {
    const { fake, prompts } = install([{ transform: 'expand', query: SHORT_ZH, output: { queries: ['系统日志', '日志配置'] } }]);
    const { out, stage } = await run(SHORT_ZH);

    expect(fake.calls).toEqual([{ transform: 'expand', input: SHORT_ZH }]);
    expect(prompts[0]?.prompt).toContain('Generate 2 search queries');
    expect(stage('expand')?.status).toBe('ok');
    expect(stage('hyde')?.status).toBe('disabled');
    expect(out.variants.map((variant) => variant.kind)).toEqual(['original', 'expanded', 'expanded']);
    expect(out.variants[0]?.text).toBe(SHORT_ZH);
  });

  it('a follow-up with a relative date runs condense, then normalize_dates, and narrows the dates', async () => {
    const condensed = 'What changed in the sample gateway service last year?';
    const { fake } = install([{ transform: 'condense', query: FOLLOW_UP_DATES, output: { standalone: condensed, unchanged: false, language: null } }]);
    const { out, stages } = await run(FOLLOW_UP_DATES, { history: HISTORY });

    expect(fake.calls).toEqual([{ transform: 'condense', input: FOLLOW_UP_DATES }]);
    const names = stages.map((row) => row.name);
    expect(names.indexOf('query_gate')).toBeLessThan(names.indexOf('condense'));
    expect(names.indexOf('condense')).toBeLessThan(names.indexOf('normalize_dates'));
    expect(stages.find((row) => row.name === 'normalize_dates')?.status).toBe('ok');
    expect(out.dateRange).toMatchObject({ from: '2025-01-01', to: '2025-12-31', includeUndated: true });
    expect(out.plan?.date_range).toEqual({ from_date: '2025-01-01', to_date: '2025-12-31', include_undated: true, time_zone: 'UTC' });
    expect(out.plan?.standalone).toBe(condensed);
    expect(out.variants.map((variant) => variant.kind)).toEqual(['original', 'condensed']);
  });

  it('with a condensed query and HyDE on, expand gets no budget and makes no call', async () => {
    const condensed = 'gateway service logs';
    const { fake } = install([
      { transform: 'condense', query: FOLLOW_UP_KEYWORDS, output: { standalone: condensed, unchanged: false, language: null } },
      { transform: 'hyde', query: condensed, output: { passage: 'The gateway service writes logs.' } },
      { transform: 'expand', query: condensed, output: { queries: ['synthetic expansion one', 'synthetic expansion two'] } },
    ]);
    const { out } = await run(FOLLOW_UP_KEYWORDS, { history: HISTORY, env: { RAG_QUERY_HYDE: 'true' } });

    expect(fake.calls.map((call) => call.transform)).toEqual(['condense', 'hyde']);
    expect(out.variants.map((variant) => variant.kind)).toEqual(['original', 'condensed', 'hyde']);
    expect(out.plan?.skipped).toContainEqual({ transform: 'expand', reason: 'cap' });
  });

  it('a tool-required classification runs no transform; multi_step adds decompose', async () => {
    const tool = install([]);
    const toolRun = await run(SHORT_EN, { classification: classified('tool_required', true) });
    expect(tool.fake.calls).toEqual([]);
    expect(toolRun.stage('expand')?.status).toBe('disabled');
    expect(toolRun.out.variants.map((variant) => variant.kind)).toEqual(['original']);

    const multi = install([
      { transform: 'expand', query: SHORT_EN, output: { queries: ['synthetic expansion one'] } },
      { transform: 'decompose', query: SHORT_EN, output: { questions: ['synthetic part one', 'synthetic part two'] } },
    ]);
    const multiRun = await run(SHORT_EN, { classification: classified('multi_step', false) });
    expect(multi.fake.calls.map((call) => call.transform).sort()).toEqual(['decompose', 'expand']);
    expect(multiRun.stage('decompose')?.status).toBe('ok');
  });

  it('voice runs only condense and normalize_dates, natively, even with the LangChain framework', async () => {
    const condensed = 'Compare the sample gateway service with the alpha module';
    const { fake } = install([
      { transform: 'condense', query: FOLLOW_UP_COMPARE, output: { standalone: condensed, unchanged: false, language: null } },
      { transform: 'expand', query: condensed, output: { queries: ['synthetic expansion one'] } },
      { transform: 'decompose', query: condensed, output: { questions: ['synthetic part one', 'synthetic part two'] } },
    ]);
    const { out, stage } = await run(FOLLOW_UP_COMPARE, {
      profile: 'voice',
      history: HISTORY,
      env: { RAG_QUERY_FRAMEWORK: 'langchain', RAG_QUERY_HYDE: 'true' },
    });

    expect(fake.calls.map((call) => call.transform)).toEqual(['condense']);
    expect(out.plan?.framework).toBe('llamaindex');
    expect(stage('condense')?.status).toBe('ok');
    for (const name of ['expand', 'hyde', 'decompose']) expect(stage(name)?.status).toBe('disabled');
    expect(out.variants.map((variant) => variant.kind)).toEqual(['original', 'condensed']);
  });

  it('the plan validates against QueryPlanSchema and lists skipped transforms with reasons', async () => {
    install([
      { transform: 'condense', query: FOLLOW_UP_COMPARE, fail: 'error' },
      { transform: 'expand', query: FOLLOW_UP_COMPARE, fail: 'invalid' },
      { transform: 'decompose', query: FOLLOW_UP_COMPARE, output: { questions: ['synthetic part one', 'synthetic part two'] } },
    ]);
    const { out, stage } = await run(FOLLOW_UP_COMPARE, { history: HISTORY });

    expect(QueryPlanSchema.safeParse(out.plan).success).toBe(true);
    expect(out.plan?.variants?.[0]).toMatchObject({ kind: 'original', text: FOLLOW_UP_COMPARE });
    expect(out.plan?.skipped).toEqual(
      expect.arrayContaining([
        { transform: 'condense_history', reason: 'error' },
        { transform: 'expand', reason: 'error' },
      ]),
    );
    expect(stage('condense')?.status).toBe('skipped');
    expect(stage('expand')?.status).toBe('skipped');
    expect(stage('decompose')?.status).toBe('ok');
  });

  it('an eval override switches expand off for the eval profile and is ignored for chat', async () => {
    const entries: FakeQueryLlmEntry[] = [{ transform: 'expand', query: SHORT_EN, output: { queries: ['synthetic expansion one'] } }];
    const overrides: StageOverrides = { queryLayer: { transforms: { expand: false } } };

    const evalFake = install(entries);
    const evalRun = await run(SHORT_EN, { profile: 'eval', stageOverrides: overrides });
    expect(evalFake.fake.calls).toEqual([]);
    expect(evalRun.stage('expand')?.status).toBe('disabled');
    expect(evalRun.out.variants.map((variant) => variant.kind)).toEqual(['original']);

    const chatFake = install(entries);
    const chatRun = await run(SHORT_EN, { profile: 'chat', stageOverrides: overrides });
    expect(chatFake.fake.calls).toEqual([{ transform: 'expand', input: SHORT_EN }]);
    expect(chatRun.stage('expand')?.status).toBe('ok');
  });

  it('an eval override can switch HyDE on although the environment leaves it off', async () => {
    const { fake } = install([{ transform: 'expand', query: SHORT_EN, output: { queries: [] } }]);
    const { stage } = await run(SHORT_EN, { profile: 'eval', stageOverrides: { queryLayer: { transforms: { hyde: true } } } });
    expect(fake.calls.map((call) => call.transform).sort()).toEqual(['expand', 'hyde']);
    expect(stage('hyde')?.status).toBe('ok');
  });

  it('A-13: language and duplicate drops are stage counts on decompose, never query_plan.skipped entries', async () => {
    install([
      {
        transform: 'decompose',
        query: COMPARISON_ZH,
        output: { questions: ['A 是什么？', 'What is the first item?', 'What is the second item?', 'A 是什么？', 'B 是什么？'] },
      },
    ]);
    const { out, stage } = await run(COMPARISON_ZH);
    expect(stage('decompose')?.status).toBe('ok');
    expect(stage('decompose')?.counts).toEqual({ language_dropped: 2, duplicate_dropped: 1 });
    expect(out.plan?.sub_questions).toEqual(['A 是什么？', 'B 是什么？']);
    expect((out.plan?.skipped ?? []).filter((entry) => entry.transform === 'decompose' || entry.transform === 'expand')).toEqual([]);
    expect(QueryPlanSchema.safeParse(out.plan).success).toBe(true);
    expect(out.variants.map((variant) => [variant.kind, variant.subQuestionIndex])).toEqual([
      ['original', undefined],
      ['sub_question', 0],
      ['sub_question', 1],
    ]);
  });

  it('A-13: a lone rewritten question is counted as single_not_compound and searches the original only', async () => {
    install([{ transform: 'decompose', query: COMPARISON_ZH, output: { questions: ['A 和 B 分别是什么？'] } }]);
    const { out, stage } = await run(COMPARISON_ZH);
    expect(stage('decompose')?.status).toBe('ok');
    expect(stage('decompose')?.detail).toBe('not_compound');
    expect(stage('decompose')?.counts).toEqual({ single_not_compound: 1 });
    expect((out.plan?.skipped ?? []).filter((entry) => entry.transform === 'decompose' || entry.transform === 'expand')).toEqual([]);
    expect(out.variants.map((variant) => variant.kind)).toEqual(['original']);
  });

  it('A-13: an expansion in another language is counted as language_dropped on the expand stage', async () => {
    install([{ transform: 'expand', query: SHORT_EN, output: { queries: ['la configurazione dei log del gateway', 'gateway log files', 'gateway error logs'] } }]);
    const { out, stage } = await run(SHORT_EN);
    expect(stage('expand')?.status).toBe('ok');
    expect(stage('expand')?.counts).toEqual({ language_dropped: 1 });
    expect((out.plan?.skipped ?? []).filter((entry) => entry.transform === 'decompose' || entry.transform === 'expand')).toEqual([]);
    expect(out.variants.map((variant) => [variant.kind, variant.text])).toEqual([
      ['original', SHORT_EN],
      ['expanded', 'gateway log files'],
      ['expanded', 'gateway error logs'],
    ]);
  });

  it('A-13: a result with no drop records no counts key on the stage', async () => {
    install([{ transform: 'decompose', query: COMPARISON_ZH, output: { questions: ['A 是什么？', 'B 是什么？'] } }]);
    const { stage } = await run(COMPARISON_ZH);
    const record = stage('decompose');
    expect(record?.status).toBe('ok');
    expect(record && 'counts' in record).toBe(false);
    expect(Object.keys(record ?? {}).sort()).toEqual(['candidates_in', 'candidates_out', 'endedAt', 'latency_ms', 'name', 'rules', 'startedAt', 'status']);
  });

  it('A-13: the language threshold comes from effectiveQueryParams', async () => {
    const questions = ['A 是什么？', 'What is the first item?', 'B 是什么？'];
    install([{ transform: 'decompose', query: COMPARISON_ZH, output: { questions } }]);
    thresholdOverride.value = 0.9;
    try {
      const { out, stage } = await run(COMPARISON_ZH);
      expect(out.plan?.sub_questions).toEqual(questions);
      expect(stage('decompose')?.counts).toBeUndefined();
    } finally {
      thresholdOverride.value = null;
    }
    install([{ transform: 'decompose', query: COMPARISON_ZH, output: { questions } }]);
    const { out } = await run(COMPARISON_ZH);
    expect(out.plan?.sub_questions).toEqual(['A 是什么？', 'B 是什么？']);
  });

  // 06-57 (CR-01, option c): Han letters with no other-script stopword outside the protected tokens; the resolver falls back to en.
  const MIXED_FOLLOW_UP = '它在 Zone Arden 的 Unit Heron 和 Unit Ibex 里的电池';
  // Two question marks route decompose; one English stopword: confident, below the threshold; the resolver takes the previous turn.
  const CR01_COMPOUND = 'prezzo alfa for modulo? prezzo beta modulo?';
  const CR01_ENGLISH = ['What is the price of the alfa module?', 'What is the price of the beta module?'];
  const outputLine = (language: keyof typeof LANGUAGE_NAMES) => `Write the output in ${LANGUAGE_NAMES[language]}, the same language as the query.`;

  it('06-57: decompose and expand are asked for the reference language; condense and HyDE keep the request language', async () => {
    const { prompts } = install([
      { transform: 'decompose', query: MIXED_FOLLOW_UP, output: { questions: ['Zone Arden 的 Unit Heron 的电池', 'Zone Arden 的 Unit Ibex 的电池'] } },
      { transform: 'expand', query: MIXED_FOLLOW_UP, output: { queries: ['Zone Arden 的 Unit Heron 和 Unit Ibex 的电池型号'] } },
    ]);
    const { out, stage } = await run(MIXED_FOLLOW_UP, { history: HISTORY, previousTurnLanguage: 'en', env: { RAG_QUERY_HYDE: 'true' } });

    expect(out.plan?.gate.lang).toBe('en');
    const prompt = (transform: string) => prompts.find((entry) => entry.transform === transform)?.prompt ?? '';
    expect(prompt('condense')).toContain(outputLine('en'));
    expect(prompt('hyde')).toContain(outputLine('en'));
    expect(prompt('decompose')).toContain(outputLine('zh'));
    expect(prompt('decompose')).toContain(`Write every sub-question in ${LANGUAGE_NAMES.zh}, the language of the request.`);
    expect(prompt('decompose')).not.toContain(outputLine('en'));
    expect(prompt('expand')).toContain(outputLine('zh'));
    expect(prompt('expand')).not.toContain(outputLine('en'));
    expect(stage('decompose')?.status).toBe('ok');
    expect(out.plan?.sub_questions).toEqual(['Zone Arden 的 Unit Heron 的电池', 'Zone Arden 的 Unit Ibex 的电池']);
    expect(out.plan?.language).toBe('en');
    expect(new Set((out.plan?.variants ?? []).filter((variant) => variant.kind !== 'translated').map((variant) => variant.language))).toEqual(new Set(['en']));
  });

  it('06-57 WR-02: on a condensed turn decompose rewrites the condensed query in gate.lang, prompt and guard alike', async () => {
    const standalone = 'What is the battery of Unit Heron and Unit Ibex in Zone Arden?';
    const questions = ['What is the battery of Unit Heron in Zone Arden?', 'What is the battery of Unit Ibex in Zone Arden?'];
    const { prompts } = install([
      { transform: 'condense', query: MIXED_FOLLOW_UP, output: { standalone, unchanged: false, language: null } },
      { transform: 'decompose', query: standalone, output: { questions } },
    ]);
    const { out, stage } = await run(MIXED_FOLLOW_UP, { history: HISTORY, previousTurnLanguage: 'en' });

    expect(out.plan?.gate.lang).toBe('en');
    expect(out.plan?.standalone).toBe(standalone);
    const prompt = (transform: string) => prompts.find((entry) => entry.transform === transform)?.prompt ?? '';
    expect(prompts.find((entry) => entry.transform === 'condense')?.prompt).toContain(outputLine('en'));
    expect(prompt('decompose')).toContain(outputLine('en'));
    expect(prompt('decompose')).not.toContain(outputLine('zh'));
    expect(stage('decompose')?.status).toBe('ok');
    expect(stage('decompose')?.counts).toBeUndefined();
    expect(out.plan?.sub_questions).toEqual(questions);
  });

  it('06-57 WR-02: on the same follow-up with condense passing through, decompose keeps the reference of the request text', async () => {
    const { prompts } = install([
      { transform: 'condense', query: MIXED_FOLLOW_UP, output: { standalone: MIXED_FOLLOW_UP, unchanged: true, language: null } },
      { transform: 'decompose', query: MIXED_FOLLOW_UP, output: { questions: ['What is the battery of Unit Heron in Zone Arden?', 'What is the battery of Unit Ibex in Zone Arden?'] } },
    ]);
    const { out, stage } = await run(MIXED_FOLLOW_UP, { history: HISTORY, previousTurnLanguage: 'en' });

    expect(out.plan?.standalone).toBe(MIXED_FOLLOW_UP);
    expect(prompts.find((entry) => entry.transform === 'decompose')?.prompt).toContain(outputLine('zh'));
    expect(stage('decompose')?.counts).toEqual({ language_dropped: 2 });
    expect(out.plan?.sub_questions ?? []).toEqual([]);
  });

  for (const framework of ['llamaindex', 'langchain'] as const) {
    it(`06-57 CR-01 at the layer (${framework}): a confident English pair under an Italian reference is dropped and counted`, async () => {
      const entries: FakeQueryLlmEntry[] = [{ transform: 'decompose', query: CR01_COMPOUND, output: { questions: CR01_ENGLISH } }];
      install(entries);
      setLangChainChatModelFactoryForTests(() => createFakeLangChainChatModel({ table: { version: 1, entries } as unknown as FakeLangChainTable }));
      try {
        const { out, stage } = await run(CR01_COMPOUND, { previousTurnLanguage: 'it', env: { RAG_QUERY_FRAMEWORK: framework } });
        expect(out.plan?.framework).toBe(framework);
        expect(out.plan?.gate.lang).toBe('it');
        expect(stage('decompose')?.status).toBe('ok');
        expect(stage('decompose')?.counts).toEqual({ language_dropped: 2 });
        expect(out.plan?.sub_questions ?? []).toEqual([]);
        expect((out.plan?.skipped ?? []).filter((entry) => entry.transform === 'decompose')).toEqual([]);
        expect(out.variants.map((variant) => variant.kind)).toEqual(['original']);
      } finally {
        setLangChainChatModelFactoryForTests(null);
      }
    });
  }

  // WR-01 of the 06-57 review: the Han-script reference only for an enabled language; the deployment settings decide.
  const SETTINGS_CASES = [
    { supported: 'en', primary: 'en', reference: 'en' },
    { supported: 'en,it', primary: 'en', reference: 'en' },
    { supported: 'zh,en,it', primary: 'en', reference: 'zh' },
  ] as const;
  for (const settings of SETTINGS_CASES) {
    it(`06-57 WR-01: with ${settings.supported} enabled the reference of a Han-script request is ${settings.reference}, prompt and guard alike`, async () => {
      const saved = { supported: process.env.RAG_SUPPORTED_LANGUAGES, primary: process.env.RAG_PRIMARY_LANGUAGE };
      process.env.RAG_SUPPORTED_LANGUAGES = settings.supported;
      process.env.RAG_PRIMARY_LANGUAGE = settings.primary;
      resetLanguageSettingsForTests();
      try {
        const questions = ['What is the battery of Unit Heron in Zone Arden?', 'What is the battery of Unit Ibex in Zone Arden?'];
        const { prompts } = install([{ transform: 'decompose', query: MIXED_FOLLOW_UP, output: { questions } }]);
        const { out, stage } = await run(MIXED_FOLLOW_UP, { previousTurnLanguage: 'en' });
        expect(out.plan?.gate.lang).toBe('en');
        const decompose = prompts.find((entry) => entry.transform === 'decompose')?.prompt ?? '';
        expect(decompose).toContain(outputLine(settings.reference));
        expect(stage('decompose')?.status).toBe('ok');
        if (settings.reference === 'zh') {
          expect(out.plan?.sub_questions ?? []).toEqual([]);
          expect(stage('decompose')?.counts).toEqual({ language_dropped: 2 });
        } else {
          expect(decompose).not.toContain(outputLine('zh'));
          expect(out.plan?.sub_questions).toEqual(questions);
          expect(stage('decompose')?.counts).toBeUndefined();
        }
      } finally {
        for (const [name, value] of [['RAG_SUPPORTED_LANGUAGES', saved.supported], ['RAG_PRIMARY_LANGUAGE', saved.primary]] as const) {
          if (value === undefined) delete process.env[name];
          else process.env[name] = value;
        }
        resetLanguageSettingsForTests();
      }
    });
  }

  // Amendment 3 of the 06-50 registration: on the layer's own plan, settings and stage counts, the stats tool reaches the
  // language decompose was asked for and checked against, and counts no kept sub-question the guard would have dropped.
  const AGREEMENT_CASES = [
    { name: 'en enabled', supported: 'en', primary: 'en', condense: null, legacyDisagrees: true },
    { name: 'en,it enabled', supported: 'en,it', primary: 'en', condense: null, legacyDisagrees: true },
    { name: 'zh,en,it enabled', supported: 'zh,en,it', primary: 'en', condense: null, legacyDisagrees: false },
    { name: 'languages unset', supported: null, primary: null, condense: null, legacyDisagrees: false },
    { name: 'a condensed turn', supported: 'zh,en,it', primary: 'en', condense: 'rewrite', legacyDisagrees: true },
    { name: 'condense passing through', supported: 'zh,en,it', primary: 'en', condense: 'pass', legacyDisagrees: false },
  ] as const;
  for (const entry of AGREEMENT_CASES) {
    it(`Amendment 3: the stats reference equals the guard's language on the layer's own trace (${entry.name})`, async () => {
      const saved = { supported: process.env.RAG_SUPPORTED_LANGUAGES, primary: process.env.RAG_PRIMARY_LANGUAGE };
      const restore = () => {
        for (const [name, value] of [['RAG_SUPPORTED_LANGUAGES', saved.supported], ['RAG_PRIMARY_LANGUAGE', saved.primary]] as const) {
          if (value === undefined) delete process.env[name];
          else process.env[name] = value;
        }
        resetLanguageSettingsForTests();
      };
      if (entry.supported === null) delete process.env.RAG_SUPPORTED_LANGUAGES;
      else process.env.RAG_SUPPORTED_LANGUAGES = entry.supported;
      if (entry.primary === null) delete process.env.RAG_PRIMARY_LANGUAGE;
      else process.env.RAG_PRIMARY_LANGUAGE = entry.primary;
      resetLanguageSettingsForTests();
      try {
        const standalone = 'What is the battery of Unit Heron and Unit Ibex in Zone Arden?';
        const questions = ['What is the battery of Unit Heron in Zone Arden?', 'What is the battery of Unit Ibex in Zone Arden?'];
        const entries: FakeQueryLlmEntry[] =
          entry.condense === 'rewrite'
            ? [
                { transform: 'condense', query: MIXED_FOLLOW_UP, output: { standalone, unchanged: false, language: null } },
                { transform: 'decompose', query: standalone, output: { questions } },
              ]
            : entry.condense === 'pass'
              ? [
                  { transform: 'condense', query: MIXED_FOLLOW_UP, output: { standalone: MIXED_FOLLOW_UP, unchanged: true, language: null } },
                  { transform: 'decompose', query: MIXED_FOLLOW_UP, output: { questions } },
                ]
              : [{ transform: 'decompose', query: MIXED_FOLLOW_UP, output: { questions } }];
        const { prompts } = install(entries);
        const { out, stage } = await run(MIXED_FOLLOW_UP, { previousTurnLanguage: 'en', ...(entry.condense ? { history: HISTORY } : {}) });
        const plan = out.plan!;
        const kept = plan.sub_questions ?? [];
        expect(stage('decompose')?.status).toBe('ok');

        const ragEnv: Record<string, string> = {};
        if (entry.supported !== null) ragEnv.RAG_SUPPORTED_LANGUAGES = entry.supported;
        if (entry.primary !== null) ragEnv.RAG_PRIMARY_LANGUAGE = entry.primary;
        const trace: StatsTrace = {
          item_id: 'agreement-1',
          effective_config: { rag_env: ragEnv },
          query_plan: plan as unknown as StatsTrace['query_plan'],
          stage_status: { decompose: 'ok' },
          stage_counts: { decompose: stage('decompose')?.counts ?? {} },
        };
        const reference = traceRewriteLanguage(trace);
        expect(reference).not.toBeNull();
        const decompose = prompts.find((row) => row.transform === 'decompose')?.prompt ?? '';
        expect(decompose).toContain(outputLine(reference as keyof typeof LANGUAGE_NAMES));
        for (const other of Object.keys(LANGUAGE_NAMES).filter((code) => code !== reference)) {
          expect(decompose).not.toContain(outputLine(other as keyof typeof LANGUAGE_NAMES));
        }

        const threshold = effectiveQueryParams('chat').language_confidence_threshold;
        const options = { compound: ['cat_a'], excluded: [], maxSubQuestions: 4, confidenceThreshold: threshold };
        const summary = summarizeDecompose([trace], [{ id: 'agreement-1', category: 'cat_a', language: plan.gate.lang }], options);
        expect(summary.decompose.kept_language_mismatch).toBe(0);
        const guardDropped = (stage('decompose')?.counts?.language_dropped ?? 0) as number;
        expect(guardDropped + kept.length).toBe(questions.length);
        expect(kept.filter((text) => isOtherLanguage(text, reference!, threshold, plan.standalone))).toEqual([]);

        const legacy = rewriteReferenceLanguage(plan.original, plan.gate.protected_tokens, plan.gate.lang);
        expect(legacy !== reference).toBe(entry.legacyDisagrees);
        if (entry.legacyDisagrees) {
          expect(kept.filter((text) => isOtherLanguage(text, legacy, threshold, plan.standalone))).toEqual(questions);
        }
      } finally {
        restore();
      }
    });
  }

  it('06-57: every registry language, the Han-script one included, is a plan language', () => {
    const planLanguages: readonly string[] = QueryTranslationSchema.shape.target_language.options;
    const packs = getLanguageRegistry().packs;
    expect(packs.some((pack) => pack.script === 'Hani')).toBe(true);
    for (const pack of packs) expect(planLanguages).toContain(pack.code);
  });

  it('small talk short-circuits under the layer with no transform call', async () => {
    const { fake } = install([]);
    const { out } = await run('hello');
    expect(fake.calls).toEqual([]);
    expect(out.shortCircuit).toEqual({ kind: 'small_talk' });
    expect(out.plan?.gate.skip_retrieval).toBe(true);
  });
});
