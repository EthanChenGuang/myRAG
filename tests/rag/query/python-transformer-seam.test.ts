import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeQueryLlm, type FakeQueryLlmEntry } from '../../../eval/harness/fake-query-llm.mts';
import type { QueryClassification } from '@/lib/query-classifier';
import { loadRagConfig, resetRagConfigForTests, type QueryFramework } from '@/lib/rag/config';
import { getRagDeps, resetRagDepsForTests, setRagDepsForTests } from '@/lib/rag/deps';
import type { QueryLlm, QueryLlmRequest } from '@/lib/rag/query/llm';
import {
  createPythonEvalTransformer,
  PYTHON_TRANSFORM_STAGE,
  PythonTransformReplyError,
  PythonTransformUnsupported,
  type PythonGroupBody,
  type PythonTransformCall,
} from '@/lib/rag/query/python-transformer';
import { runQueryLayer } from '@/lib/rag/query/run-layer';
import { getQueryTransformer, type QueryTransformerOverride } from '@/lib/rag/query/transformer';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { Profile, StageOverrides } from '@/lib/rag/types';
import { uninstallDeps } from '../helpers/pipeline-fakes';

// Phase 8 stage 3 (PYR-03, T-08-34, T-08-35): the eval-only transformer seam is inert by default, reachable only for profile
// eval, makes one worker call per transform (stage-3 WR-03) and never falls back to the native transformer.

const scope = mintScope('single', null, null);
const NOW = Date.parse('2026-06-15T12:00:00Z');
const SHORT_EN = 'gateway logs';
const PROFILES: readonly Profile[] = ['chat', 'embed', 'voice', 'media', 'eval'];
const PRODUCTION_PROFILES: readonly Profile[] = ['chat', 'embed', 'voice'];
const FRAMEWORKS: readonly QueryFramework[] = ['llamaindex', 'langchain'];
const PARALLEL = ['expand', 'hyde', 'decompose'] as const;
// The three parallel transforms runQueryLayer routes for a multi-step short query with HyDE on (translate needs KB shares).
const MULTI_STEP: QueryClassification = { category: 'multi_step', needsMcp: false, confidence: 0.9, reasoningText: 'synthetic' };
const HYDE_ON: StageOverrides = { queryLayer: { transforms: { hyde: true } } };
const NATIVE_ENTRIES: FakeQueryLlmEntry[] = [
  { transform: 'expand', query: SHORT_EN, output: { queries: ['synthetic expansion one'] } },
  { transform: 'hyde', query: SHORT_EN, output: { passage: 'The gateway writes synthetic logs.' } },
  { transform: 'decompose', query: SHORT_EN, output: { questions: ['synthetic part one', 'synthetic part two'] } },
];

const OK_GROUP_REPLY = {
  expand: { outcome: 'result', result: { variants: [variant('synthetic expansion one', 'expanded', 'both')], skipped: [] } },
  hyde: { outcome: 'result', result: { variant: { ...variant('A synthetic passage.', 'hyde', 'dense'), protected_ok: true }, truncated: false, skipped: [] } },
  decompose: {
    outcome: 'result',
    result: {
      variants: [{ ...variant('synthetic part one', 'sub_question', 'both'), sub_question_index: 0 }],
      not_compound: false,
      skipped: [],
      completeness: null,
      filter_trace: null,
    },
  },
  translate: { outcome: 'result', result: { variants: [{ kind: 'translated', language: 'it', text: 'registri del gateway' }], skipped: [], source_language: null } },
};

function variant(text: string, kind: string, legs: string) {
  return { text, language: 'en', kind, legs, protected_ok: true };
}

function nativeLlm(entries: FakeQueryLlmEntry[]) {
  const fake = createFakeQueryLlm({ table: { version: 1, entries } });
  const llm: QueryLlm = {
    model: fake.model,
    generate<T>(request: QueryLlmRequest<T>) {
      return fake.generate(request);
    },
  };
  setRagDepsForTests({ queryLlm: () => llm, now: () => NOW });
  return fake;
}

function fakeCall(group: (body: PythonGroupBody) => Promise<unknown>): PythonTransformCall & { groups: PythonGroupBody[]; condenses: number } {
  const groups: PythonGroupBody[] = [];
  const out = {
    groups,
    condenses: 0,
    condense: async () => {
      out.condenses += 1;
      throw new Error('condense is not routed in these tests');
    },
    group: async (body: PythonGroupBody) => {
      groups.push(body);
      return group(body);
    },
  };
  return out;
}

function installOverride(call: PythonTransformCall) {
  const factory = vi.fn<QueryTransformerOverride>((request) => createPythonEvalTransformer(call, request.collector ? { collector: request.collector } : {}));
  setRagDepsForTests({ queryTransformerOverride: factory });
  return factory;
}

async function runLayer(profile: Profile) {
  resetRagConfigForTests();
  const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', RAG_QUERY_LAYER: 'true', RAG_QUERY_HYDE: 'true' });
  const collector = createTraceCollector({ profile, tenantKey: 's:default' });
  const signal = new AbortController().signal;
  const out = await runQueryLayer({
    input: { scope, query: SHORT_EN, profile, signal, classification: MULTI_STEP, ...(profile === 'eval' ? { stageOverrides: HYDE_ON } : {}) },
    config,
    profile,
    signal,
    collector,
    stageOverrides: profile === 'eval' ? HYDE_ON : undefined,
  });
  const stages = collector.stages();
  return { out, stages, stage: (name: string) => stages.find((row) => row.name === name) };
}

function directInputs(signal: AbortSignal = new AbortController().signal) {
  const base = { query: SHORT_EN, language: 'en' as const, protectedTokens: [] as string[], signal };
  return {
    expand: { ...base, maxItems: 1 },
    hyde: base,
    decompose: base,
    translate: { ...base, targets: ['it' as const] },
  };
}

function callAllFour(transformer: ReturnType<typeof createPythonEvalTransformer>) {
  const inputs = directInputs();
  return [
    transformer.expand(inputs.expand),
    transformer.hyde(inputs.hyde),
    transformer.decompose(inputs.decompose),
    transformer.translate(inputs.translate),
  ] as const;
}

describe('the eval-only Python transformer seam', () => {
  beforeEach(() => {
    uninstallDeps();
    resetRagDepsForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetRagDepsForTests();
    resetRagConfigForTests();
    vi.restoreAllMocks();
  });

  it('with no override, getQueryTransformer returns exactly today\'s transformer for every profile and framework', async () => {
    expect(getRagDeps().queryTransformerOverride).toBeUndefined();
    for (const framework of FRAMEWORKS) {
      const today = getQueryTransformer(framework);
      for (const profile of PROFILES) expect(getQueryTransformer(framework, { profile })).toBe(today);
    }
    // The eval profile without an override runs the native transformer: the native model is called, no marker is recorded.
    const fake = nativeLlm(NATIVE_ENTRIES);
    const { stage } = await runLayer('eval');
    expect(fake.calls.map((call) => call.transform).sort()).toEqual(['decompose', 'expand', 'hyde']);
    expect(stage(PYTHON_TRANSFORM_STAGE)).toBeUndefined();
  });

  it.each(PRODUCTION_PROFILES)('with an override set, profile %s never uses it', async (profile) => {
    const call = fakeCall(async () => OK_GROUP_REPLY);
    const factory = installOverride(call);
    for (const framework of FRAMEWORKS) expect(getQueryTransformer(framework, { profile })).toBe(getQueryTransformer(framework));
    expect(factory).not.toHaveBeenCalled();

    const fake = nativeLlm(NATIVE_ENTRIES);
    const { stage } = await runLayer(profile);
    expect(factory).not.toHaveBeenCalled();
    expect(call.groups).toEqual([]);
    expect(stage(PYTHON_TRANSFORM_STAGE)).toBeUndefined();
    if (profile !== 'voice') expect(fake.calls.length).toBeGreaterThan(0);
  });

  it('a worker error on the group call skips each parallel transform with reason error and never calls the native transformer', async () => {
    const call = fakeCall(async () => {
      throw new Error('worker answered 500');
    });
    const factory = installOverride(call);
    const fake = nativeLlm(NATIVE_ENTRIES);
    const { out, stage } = await runLayer('eval');

    expect(factory).toHaveBeenCalledTimes(1);
    // One call per transform, each carrying only its own transform.
    expect(call.groups.map((body) => Object.keys(body)).sort()).toEqual(PARALLEL.map((name) => [name]).sort());
    expect(fake.calls).toEqual([]);
    for (const name of PARALLEL) {
      expect(stage(name)?.status).toBe('skipped');
      expect(out.plan?.skipped).toContainEqual({ transform: name, reason: 'error' });
    }
    expect(out.variants.map((row) => row.kind)).toEqual(['original']);
    expect(stage(PYTHON_TRANSFORM_STAGE)).toBeUndefined();

    // Each of the four transforms fails on its own call; none answers natively.
    const direct = fakeCall(async () => {
      throw new Error('worker answered 500');
    });
    const settled = await Promise.allSettled(callAllFour(createPythonEvalTransformer(direct)));
    expect(direct.groups).toHaveLength(4);
    expect(settled.map((row) => row.status)).toEqual(['rejected', 'rejected', 'rejected', 'rejected']);
    expect(fake.calls).toEqual([]);
  });

  it('a malformed worker reply is refused by the schema and counted as error', async () => {
    const malformed = { expand: { outcome: 'result', result: { variants: 'not a list', skipped: [] } } };
    const call = fakeCall(async () => malformed);
    installOverride(call);
    const fake = nativeLlm(NATIVE_ENTRIES);
    const { out, stage } = await runLayer('eval');
    expect(fake.calls).toEqual([]);
    for (const name of PARALLEL) {
      expect(stage(name)?.status).toBe('skipped');
      expect(out.plan?.skipped).toContainEqual({ transform: name, reason: 'error' });
    }
    expect(stage(PYTHON_TRANSFORM_STAGE)).toBeUndefined();

    const replies: unknown[] = [
      malformed,
      // an unknown field
      { ...OK_GROUP_REPLY, extra: 1 },
      // a transform the call did not carry is missing
      { expand: OK_GROUP_REPLY.expand, hyde: OK_GROUP_REPLY.hyde, decompose: OK_GROUP_REPLY.decompose },
      // an unknown error kind
      { ...OK_GROUP_REPLY, hyde: { outcome: 'error', error: { transform: 'hyde', kind: 'surprise' } } },
      null,
    ];
    for (const reply of replies) {
      const settled = await Promise.allSettled(callAllFour(createPythonEvalTransformer(fakeCall(async () => reply))));
      for (const row of settled) {
        expect(row.status).toBe('rejected');
        expect((row as PromiseRejectedResult).reason).toBeInstanceOf(PythonTransformReplyError);
      }
    }
    // A reply that answers a transform the call did not carry is refused too.
    const extra = createPythonEvalTransformer(fakeCall(async () => ({ hyde: OK_GROUP_REPLY.hyde, expand: OK_GROUP_REPLY.expand })));
    await expect(extra.hyde(directInputs().hyde)).rejects.toBeInstanceOf(PythonTransformReplyError);
    // A malformed condense reply is refused the same way.
    const condense = createPythonEvalTransformer({ condense: async () => ({ condense: { outcome: 'result' } }), group: async () => ({}) });
    await expect(
      condense.condense({ query: SHORT_EN, history: [], language: 'en', protectedTokens: [], signal: new AbortController().signal }),
    ).rejects.toBeInstanceOf(PythonTransformReplyError);
  });

  it('stage-3 WR-03: each parallel transform is its own worker call, so a slow sibling never holds its result', async () => {
    const pending: Array<() => void> = [];
    // HyDE's call settles only when released; the others answer at once.
    const call = fakeCall(async (body) => {
      const name = Object.keys(body)[0] as keyof typeof OK_GROUP_REPLY;
      const reply = { [name]: OK_GROUP_REPLY[name] };
      if (name !== 'hyde') return reply;
      return new Promise((resolve) => pending.push(() => resolve(reply)));
    });
    const collector = createTraceCollector({ profile: 'eval', tenantKey: 's:default' });
    const transformer = createPythonEvalTransformer(call, { collector });
    const [expandP, hydeP, decomposeP, translateP] = callAllFour(transformer);
    let hydeSettled = false;
    void hydeP.then(() => {
      hydeSettled = true;
    });

    const [expand, decompose, translate] = await Promise.all([expandP, decomposeP, translateP]);
    expect(hydeSettled).toBe(false);
    expect(expand.variants.map((row) => row.text)).toEqual(['synthetic expansion one']);
    expect(decompose.variants.map((row) => row.subQuestionIndex)).toEqual([0]);
    expect(translate.variants).toEqual([{ kind: 'translated', language: 'it', text: 'registri del gateway' }]);
    expect(call.groups.map((body) => Object.keys(body)).sort()).toEqual([['decompose'], ['expand'], ['hyde'], ['translate']]);
    expect(call.groups.find((body) => body.translate)).toEqual({ translate: { query: SHORT_EN, language: 'en', protected_tokens: [], targets: ['it'] } });

    expect(pending).toHaveLength(1);
    pending[0]!();
    expect((await hydeP).variant?.text).toBe('A synthetic passage.');
    const markers = collector.stages().filter((row) => row.name === PYTHON_TRANSFORM_STAGE);
    expect(markers).toHaveLength(4);
    for (const marker of markers) expect(marker).toMatchObject({ status: 'ok', counts: { group_transforms: 1 } });
  });

  it('stage-3 WR-03: a transform\'s own abort cancels only its own call', async () => {
    const signals: AbortSignal[] = [];
    const call: PythonTransformCall = {
      condense: async () => ({}),
      group: (body, signal) => {
        signals.push(signal);
        const name = Object.keys(body)[0] as keyof typeof OK_GROUP_REPLY;
        if (name !== 'hyde') return Promise.resolve({ [name]: OK_GROUP_REPLY[name] });
        return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
      },
    };
    const transformer = createPythonEvalTransformer(call);
    const hydeAbort = new AbortController();
    const inputs = directInputs();
    const hyde = transformer.hyde({ ...inputs.hyde, signal: hydeAbort.signal });
    const expand = transformer.expand(inputs.expand);
    await expect(expand).resolves.toMatchObject({ variants: [{ text: 'synthetic expansion one' }] });
    hydeAbort.abort(new DOMException('stage timeout', 'TimeoutError'));
    await expect(hyde).rejects.toMatchObject({ name: 'TimeoutError' });
    expect(signals.filter((signal) => signal.aborted)).toHaveLength(1);
  }, 5_000);

  it('an input this port does not serve is refused before any worker call', async () => {
    const call = fakeCall(async () => OK_GROUP_REPLY);
    const transformer = createPythonEvalTransformer(call);
    const inputs = directInputs();
    await expect(transformer.decompose({ ...inputs.decompose, subqFilters: {} as never })).rejects.toBeInstanceOf(PythonTransformUnsupported);
    await expect(transformer.translate({ ...inputs.translate, glossary: {} as never })).rejects.toBeInstanceOf(PythonTransformUnsupported);
    expect(call.groups).toEqual([]);
  });

  it('WR-01: refused replies, refused inputs and fake-LLM error outcomes are reported apart, and an error reply records no marker', async () => {
    const reported = (group: () => Promise<unknown>, condense: () => Promise<unknown> = async () => ({})) => {
      const events: string[] = [];
      const call: PythonTransformCall = { condense, group, report: (event) => events.push(event) };
      const collector = createTraceCollector({ profile: 'eval', tenantKey: 's:default' });
      return { events, collector, transformer: createPythonEvalTransformer(call, { collector }), markers: () => collector.stages().filter((row) => row.name === PYTHON_TRANSFORM_STAGE) };
    };
    const condenseInput = { query: SHORT_EN, history: [], language: 'en' as const, protectedTokens: [], signal: new AbortController().signal };

    // A group reply the schema refuses.
    const refused = reported(async () => ({ expand: { outcome: 'result', result: { variants: 'x', skipped: [] } } }));
    await expect(refused.transformer.expand(directInputs().expand)).rejects.toBeInstanceOf(PythonTransformReplyError);
    expect(refused.events).toEqual(['reply_refused']);
    expect(refused.markers()).toEqual([]);

    // A condense reply the schema refuses.
    const refusedCondense = reported(async () => ({}), async () => ({ condense: { outcome: 'result' } }));
    await expect(refusedCondense.transformer.condense(condenseInput)).rejects.toBeInstanceOf(PythonTransformReplyError);
    expect(refusedCondense.events).toEqual(['reply_refused']);

    // Inputs this port does not serve, refused in TS before any call, and the worker's own unsupported outcome.
    const unsupported = reported(async () => ({ hyde: { outcome: 'error', error: { transform: 'hyde', kind: 'unsupported' } } }));
    const inputs = directInputs();
    await expect(unsupported.transformer.decompose({ ...inputs.decompose, subqFilters: {} as never })).rejects.toBeInstanceOf(PythonTransformUnsupported);
    await expect(unsupported.transformer.translate({ ...inputs.translate, glossary: {} as never })).rejects.toBeInstanceOf(PythonTransformUnsupported);
    await expect(unsupported.transformer.hyde(inputs.hyde)).rejects.toBeInstanceOf(PythonTransformUnsupported);
    expect(unsupported.events).toEqual(['unsupported', 'unsupported', 'unsupported']);
    expect(unsupported.markers()).toEqual([]);

    // A fake-LLM error is an ordinary transform error: reported as such, and the error-only reply records no marker.
    const llmError = reported(
      async () => ({ hyde: { outcome: 'error', error: { transform: 'hyde', kind: 'error' } } }),
      async () => ({ condense: { outcome: 'error', error: { transform: 'condense', kind: 'invalid_output' } } }),
    );
    await expect(llmError.transformer.hyde(inputs.hyde)).rejects.toMatchObject({ name: 'QueryLlmError', kind: 'error' });
    await expect(llmError.transformer.condense(condenseInput)).rejects.toMatchObject({ name: 'QueryLlmError', kind: 'invalid_output' });
    expect(llmError.events).toEqual(['transform_error', 'transform_error']);
    expect(llmError.markers()).toEqual([]);

    // A served reply is not reported, and records its marker.
    const served = reported(async () => ({ hyde: OK_GROUP_REPLY.hyde }));
    await served.transformer.hyde(inputs.hyde);
    expect(served.events).toEqual([]);
    expect(served.markers()).toHaveLength(1);
  });

  it('a worker error kind is thrown as the TS QueryLlmError of the same kind', async () => {
    const reply = { hyde: { outcome: 'error', error: { transform: 'hyde', kind: 'aborted' } } };
    const transformer = createPythonEvalTransformer(fakeCall(async () => reply));
    await expect(transformer.hyde(directInputs().hyde)).rejects.toMatchObject({ name: 'QueryLlmError', kind: 'aborted', transform: 'hyde' });
  });
});
