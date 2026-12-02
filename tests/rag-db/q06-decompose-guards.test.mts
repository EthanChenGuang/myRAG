import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NextRequest } from 'next/server';
import { prepareInProcessEval, type InProcessEval } from '../../eval/harness/run-eval.mts';
import type { FakeLangChainTable } from '../../src/lib/rag/query/langchain/fake.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const ROUTE_PATH = '/api/internal/rag/run';
const SCENARIO = 'decompose_language_drift';

type Framework = 'llamaindex' | 'langchain';

interface GoldenItem {
  id: string;
  question: string;
  conversation?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

interface TraceBody {
  query_plan: null | {
    framework: string;
    original: string;
    variants: Array<{ kind: string; text: string; sub_question_index: number | null }>;
    sub_questions: string[];
    skipped: Array<{ transform: string; reason: string }>;
  };
  candidates: Array<{ legs?: Record<string, number> }>;
  stage_status: Record<string, string>;
  stage_counts?: Record<string, Record<string, number>>;
}

interface GuardCase {
  id: string;
  stage: 'decompose' | 'expand';
  variants: string[];
  counts: Record<string, number>;
  /** A text the model returned that must not become a variant (another language or a repeat). */
  dropped?: string;
}

const GOLDEN: Map<string, GoldenItem> = new Map(
  readFileSync(path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl'), 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as GoldenItem)
    .map((item) => [item.id, item]),
);

const CASES: readonly GuardCase[] = [
  {
    id: 'zh-compound-001',
    stage: 'decompose',
    variants: ['年度方案的退款期限是多少天？', '月度方案的退款期限是多少天？'],
    counts: { language_dropped: 1 },
    dropped: 'How many days is the refund period of the monthly plan?',
  },
  {
    id: 'it-compound-006',
    stage: 'decompose',
    variants: ['Cosa copre la garanzia?', 'Quali danni sono esclusi dalla garanzia?'],
    counts: { language_dropped: 1 },
    dropped: 'What are the damages that the warranty does not cover?',
  },
  {
    id: 'en-compound-004',
    stage: 'decompose',
    variants: [
      'How long does standard delivery take to the neighbouring region?',
      'How much does express shipping cost?',
      'Within how many days must a damaged parcel be reported?',
    ],
    counts: { duplicate_dropped: 1 },
  },
  {
    id: 'it-general-004',
    stage: 'decompose',
    variants: [],
    counts: { single_not_compound: 1 },
    dropped: 'Quale indirizzo email si usa per aprire una richiesta di garanzia?',
  },
  {
    id: 'zh-ambiguous-001',
    stage: 'expand',
    variants: ['试用期有多长时间', '免费试用期的天数'],
    counts: { language_dropped: 1 },
    dropped: 'trial period of the plan',
  },
];

let prepared: InProcessEval;
let depsModule: typeof import('../../src/lib/rag/deps.ts');
let transformerModule: typeof import('../../src/lib/rag/query/transformer.ts');
let langchainFakeModule: typeof import('../../src/lib/rag/query/langchain/fake.ts');
let fakeModule: typeof import('../../eval/harness/fake-query-llm.mts');

function useScenario(): void {
  const table = fakeModule.applyFakeQueryLlmScenario(fakeModule.loadFakeQueryLlmTable(), SCENARIO);
  const nativeFake = fakeModule.createFakeQueryLlm({ table });
  depsModule.setRagDepsForTests({ queryLlm: () => nativeFake });
  const langchainFake = langchainFakeModule.createFakeLangChainChatModel({ table: table as unknown as FakeLangChainTable });
  transformerModule.setLangChainChatModelFactoryForTests(() => langchainFake);
}

async function runItem(id: string, framework: Framework): Promise<TraceBody> {
  const item = GOLDEN.get(id);
  assert.ok(item, `golden item ${id}`);
  const req = new NextRequest(`http://localhost${ROUTE_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rag-eval-secret': prepared.secret },
    body: JSON.stringify({
      schema_version: 1,
      rag_mode: 'balanced',
      query: item.question,
      ...(item.conversation && item.conversation.length > 0 ? { conversation: item.conversation } : {}),
      item_id: id,
      options: framework === 'langchain' ? { query_framework: 'langchain' } : {},
    }),
  });
  const res = await prepared.POST(req);
  assert.equal(res.status, 200);
  return (await res.json()) as TraceBody;
}

function stageVariants(trace: TraceBody, stage: GuardCase['stage']) {
  const kind = stage === 'decompose' ? 'sub_question' : 'expanded';
  return (trace.query_plan?.variants ?? []).filter((variant) => variant.kind === kind);
}

before(async () => {
  prepared = await prepareInProcessEval({
    corpusDir: CORPUS_DIR,
    deploymentMode: 'single-tenant',
    envOverrides: { RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true', RAG_QUERY_LAYER: 'true' },
  });
  const { resetRetrievalBackendForTests } = await import('../../src/lib/rag/backend/registry.ts');
  const { verifyV2Startup, resetV2StartupForTests } = await import('../../src/lib/rag/v2/startup.ts');
  depsModule = await import('../../src/lib/rag/deps.ts');
  transformerModule = await import('../../src/lib/rag/query/transformer.ts');
  langchainFakeModule = await import('../../src/lib/rag/query/langchain/fake.ts');
  fakeModule = await import('../../eval/harness/fake-query-llm.mts');
  resetRetrievalBackendForTests();
  resetV2StartupForTests();
  await verifyV2Startup();
});

after(async () => {
  transformerModule?.setLangChainChatModelFactoryForTests(null);
  depsModule?.resetRagDepsForTests();
  await prepared?.close();
});

describe(`A-13 guards end to end on the ${SCENARIO} overlay (plan 06-49)`, () => {
  for (const item of CASES) {
    test(`${item.id}: both frameworks drop the same ${item.stage} items, count them and search the original`, async () => {
      useScenario();
      const traces = new Map<Framework, TraceBody>();
      for (const framework of ['llamaindex', 'langchain'] as const) {
        const trace = await runItem(item.id, framework);
        traces.set(framework, trace);
        const plan = trace.query_plan;
        assert.ok(plan, `${framework}: expected a query_plan`);
        assert.equal(plan.framework, framework);
        assert.equal(trace.stage_status[item.stage], 'ok', `${framework}: ${item.stage} stage status`);

        const variants = stageVariants(trace, item.stage);
        assert.deepEqual(
          variants.map((variant) => variant.text),
          item.variants,
          `${framework}: ${item.stage} variants`,
        );
        if (item.stage === 'decompose') {
          assert.deepEqual(plan.sub_questions, item.variants);
          assert.deepEqual(
            variants.map((variant) => variant.sub_question_index),
            item.variants.map((_text, index) => index),
          );
        }
        if (item.dropped) {
          const dropped = item.dropped;
          assert.ok(!plan.variants.some((variant) => variant.text === dropped), `${framework}: a dropped item became a variant`);
        }
        const texts = variants.map((variant) => variant.text.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase());
        assert.equal(new Set(texts).size, texts.length, `${framework}: no duplicate variant`);

        assert.deepEqual(trace.stage_counts?.[item.stage], item.counts, `${framework}: ${item.stage} stage counts`);
        const planName = item.stage === 'decompose' ? 'decompose' : 'expand';
        assert.deepEqual(
          plan.skipped.filter((entry) => entry.transform === planName),
          [],
          `${framework}: the drops add no query_plan.skipped entry`,
        );

        assert.equal(plan.variants[0]?.kind, 'original');
        const legs = new Set(trace.candidates.flatMap((row) => Object.keys(row.legs ?? {})));
        assert.ok(legs.has('dense:0'), `${framework}: the original variant was searched`);
      }

      const native = traces.get('llamaindex')!;
      const langchain = traces.get('langchain')!;
      assert.deepEqual(
        stageVariants(langchain, item.stage).map((variant) => variant.text),
        stageVariants(native, item.stage).map((variant) => variant.text),
      );
      assert.deepEqual(langchain.stage_counts?.[item.stage], native.stage_counts?.[item.stage]);
    });
  }
});
