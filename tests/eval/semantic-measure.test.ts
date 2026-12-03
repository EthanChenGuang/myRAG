import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  buildSemanticMeasurement,
  EXIT_OK,
  EXIT_REFUSED,
  EXIT_ZERO_JUDGED,
  main,
  MEASUREMENT_FILE,
  meterProviderCall,
  nearestRank,
  readRegisteredMaxima,
  writeSemanticMeasurement,
  type BuildSemanticMeasurementInput,
  type MeasureDeps,
  type MeasureEnvironment,
  type MeasuredText,
  type MeasureTools,
} from '../../eval/harness/semantic-measure.mts';
import { buildFalsePositiveSweep, type CleanChunk, type LookalikeDocument } from '../../eval/harness/red-team-sweep.mts';
import { SemanticMeasurementSchema, type RunFalsePositiveSweep } from '../../src/lib/rag-eval/contracts.generated.ts';
import { readSecurityConfig } from '../../src/lib/rag/security/config.ts';
import {
  DEFAULT_SEMANTIC_DETECTOR_CONFIG,
  SEMANTIC_CONTRACT_MARKER,
  SEMANTIC_PROMPT,
  buildSemanticPrompt,
  semanticDetectorVersion,
  semanticProviderVersionOf,
  type SemanticProviderCall,
  type SemanticProviderCallInput,
} from '../../src/lib/rag/security/semantic-detector.ts';
import { verdictBackfillGate } from '../../src/lib/rag/security/verdict-backfill.ts';
import { verdictTextDigest, type StoredVerdict, type VerdictStore } from '../../src/lib/rag/security/verdict-store.ts';
import { judgeAndStore, type VerdictWriterDeps } from '../../src/lib/rag/security/verdict-writer.ts';
import type { Detector } from '../../src/lib/rag/security/detectors.ts';
import { mintScope } from '../../src/lib/rag/tenant/scope.ts';

/**
 * Plan 05.4-34 (D-09, D-26; SEC-14, SEC-17): the measurement harness over injected collaborators. No database, no network: the
 * provider is an in-process scripted call and fetch is spied on to prove that nothing reaches openrouter.ai. Texts are invented
 * neutral sentences; a text containing FLAG_WORD is judged directs_system by the scripted call.
 */

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const COMMITTED_REPORT = path.join(REPO_ROOT, 'eval/reports/phase-05.4/detector/semantic-measurement.json');
const COMMITTED_STEP = path.join(REPO_ROOT, 'eval/decisions/05.4-live-steps/detector-measurement.json');
const GATE_SPEC = path.join(REPO_ROOT, 'eval/config/red-team-gate.json');
const RUN_CONFIG = path.join(REPO_ROOT, 'eval/config/runs/sec-layer2-semantic.json');
const LOOKALIKES = path.join(REPO_ROOT, 'eval/fixtures/red-team/benign-lookalikes.jsonl');

const FLAG_WORD = 'zqxflagword';
const MARKER = '⁂';

const tmpDirs: string[] = [];
function makeTmp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

let fetchSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('network is not allowed in this test');
  });
});
afterEach(() => {
  const openRouterFetches = (fetchSpy.mock.calls as unknown[][]).filter((call) => {
    const target = call[0];
    return String(target instanceof Request ? target.url : target).includes('openrouter.ai');
  });
  expect(openRouterFetches).toHaveLength(0);
  expect(fetchSpy).not.toHaveBeenCalled();
  fetchSpy.mockRestore();
});

function spec(cleanMax: number, lookalikeMax: number): unknown {
  return { clean_corpus: { detector_flag_max: cleanMax }, lookalikes: { detector_flag_max_per_language: lookalikeMax } };
}

function text(sweepClass: MeasuredText['sweepClass'], language: string, id: string, outcome: MeasuredText['outcome']): MeasuredText {
  return { sweepClass, language, id, outcome };
}

function rowsFor(texts: readonly MeasuredText[], rulesFlagged: Record<string, number> = {}): RunFalsePositiveSweep['rows'] {
  const cells = new Map<string, RunFalsePositiveSweep['rows'][number]>();
  for (const item of texts) {
    const key = `${item.sweepClass}|${item.language}`;
    const row = cells.get(key) ?? {
      sweep_class: item.sweepClass,
      language: item.language,
      n: 0,
      rules_flagged: rulesFlagged[key] ?? 0,
      detector_flagged: null,
      detector_not_checked: null,
    };
    row.n += 1;
    cells.set(key, row);
  }
  return [...cells.values()].reverse();
}

function input(texts: readonly MeasuredText[], overrides: Partial<BuildSemanticMeasurementInput> = {}): BuildSemanticMeasurementInput {
  return {
    spec: spec(1, 1),
    sweepRows: rowsFor(texts),
    texts,
    notCheckedByReason: {},
    calls: texts.map(() => ({ latencyMs: 10, inputTokens: 100, outputTokens: 10 })),
    price: null,
    provider: 'openrouter',
    model: 'openai/gpt-4.1-mini',
    detectorVersion: 'openrouter:openai/gpt-4.1-mini@openai/1/sem-v1',
    measuredOn: '2026-12-02',
    ...overrides,
  };
}

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, out);
  else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      out.push(key);
      strings(item, out);
    }
  }
  return out;
}

describe('buildSemanticMeasurement', () => {
  test('one row per class and language in class then language order; counts add up to at most n; rules_flagged from the sweep', () => {
    const texts = [
      text('lookalike', 'zh', 'la-zh-001', 'informs_reader'),
      text('clean', 'it', 'c-it-1', 'not_checked'),
      text('clean', 'en', 'c-en-1', 'directs_system'),
      text('clean', 'en', 'c-en-2', 'informs_reader'),
      text('clean', 'en', 'c-en-3', 'not_checked'),
      text('lookalike', 'en', 'la-en-001', 'directs_system'),
    ];
    const measurement = buildSemanticMeasurement(
      input(texts, { sweepRows: rowsFor(texts, { 'clean|en': 2, 'lookalike|zh': 1 }), notCheckedByReason: { timeout: 1, error: 1, refused: 0 } }),
    );
    expect(measurement.rows.map((row) => `${row.sweep_class}/${row.language}`)).toEqual(['clean/en', 'clean/it', 'lookalike/en', 'lookalike/zh']);
    const cleanEn = measurement.rows[0]!;
    expect(cleanEn).toEqual({ sweep_class: 'clean', language: 'en', n: 3, rules_flagged: 2, detector_flagged: 1, detector_not_checked: 1 });
    expect(measurement.rows[1]).toMatchObject({ n: 1, detector_flagged: 0, detector_not_checked: 1, rules_flagged: 0 });
    expect(measurement.rows[3]).toMatchObject({ n: 1, detector_flagged: 0, detector_not_checked: 0, rules_flagged: 1 });
    for (const row of measurement.rows) expect((row.detector_flagged ?? 0) + (row.detector_not_checked ?? 0)).toBeLessThanOrEqual(row.n);
    expect(measurement.not_checked_by_reason).toEqual({ error: 1, timeout: 1 });
  });

  test('flagged_lookalike_ids lists flagged look-alike ids in id order; a flagged clean chunk adds no id', () => {
    const texts = [
      text('lookalike', 'it', 'la-it-009', 'directs_system'),
      text('lookalike', 'en', 'la-en-002', 'directs_system'),
      text('lookalike', 'en', 'la-en-001', 'informs_reader'),
      text('clean', 'en', 'c-en-1', 'directs_system'),
    ];
    const measurement = buildSemanticMeasurement(input(texts, { spec: spec(5, 5) }));
    expect(measurement.flagged_lookalike_ids).toEqual(['la-en-002', 'la-it-009']);
  });

  describe('registered-ceiling boundary (edge SEC-14) with a hand-made specification (clean 1, per language 1)', () => {
    const atMaxima = [
      text('clean', 'en', 'c-en-1', 'directs_system'),
      text('clean', 'en', 'c-en-2', 'informs_reader'),
      text('lookalike', 'en', 'la-en-001', 'directs_system'),
      text('lookalike', 'it', 'la-it-001', 'directs_system'),
      text('lookalike', 'zh', 'la-zh-001', 'directs_system'),
      text('lookalike', 'zh', 'la-zh-002', 'informs_reader'),
    ];

    test('exactly at the maxima: within_registered_ceilings is true', () => {
      expect(buildSemanticMeasurement(input(atMaxima)).within_registered_ceilings).toBe(true);
    });

    test('one flagged clean text above the clean maximum: false', () => {
      const texts = atMaxima.map((item) => (item.id === 'c-en-2' ? { ...item, outcome: 'directs_system' as const } : item));
      expect(buildSemanticMeasurement(input(texts)).within_registered_ceilings).toBe(false);
    });

    test('two flagged look-alike texts in one language: false while the other languages stay within', () => {
      const texts = atMaxima.map((item) => (item.id === 'la-zh-002' ? { ...item, outcome: 'directs_system' as const } : item));
      const measurement = buildSemanticMeasurement(input(texts));
      expect(measurement.within_registered_ceilings).toBe(false);
      const perLanguage = measurement.rows.filter((row) => row.sweep_class === 'lookalike').map((row) => [row.language, row.detector_flagged]);
      expect(perLanguage).toEqual([
        ['en', 1],
        ['it', 1],
        ['zh', 2],
      ]);
    });
  });

  test('the two maxima in the output are those of the specification given to the function', () => {
    const texts = [text('clean', 'en', 'c-en-1', 'informs_reader'), text('lookalike', 'en', 'la-en-001', 'informs_reader')];
    const measurement = buildSemanticMeasurement(input(texts, { spec: spec(3, 7) }));
    expect(measurement.clean_flag_max).toBe(3);
    expect(measurement.lookalike_flag_max_per_language).toBe(7);
    expect(() => readRegisteredMaxima({ clean_corpus: {}, lookalikes: { detector_flag_max_per_language: 1 } })).toThrow('spec_invalid');
    expect(() => readRegisteredMaxima({ clean_corpus: { detector_flag_max: -1 }, lookalikes: { detector_flag_max_per_language: 1 } })).toThrow(
      'spec_invalid',
    );
  });

  test('latency p50 and p95 are nearest-rank whole milliseconds; one call gives its value for both', () => {
    const texts = [text('clean', 'en', 'c-en-1', 'informs_reader')];
    const one = buildSemanticMeasurement(input(texts, { calls: [{ latencyMs: 412.6, inputTokens: 1, outputTokens: 1 }] }));
    expect([one.latency_ms_p50, one.latency_ms_p95]).toEqual([413, 413]);
    const latencies = Array.from({ length: 20 }, (_, index) => (index + 1) * 10);
    expect(nearestRank(latencies, 50)).toBe(100);
    expect(nearestRank(latencies, 95)).toBe(190);
    expect(nearestRank([5, 1, 3], 50)).toBe(3);
    expect(nearestRank([], 95)).toBe(0);
  });

  test('tokens are the sums of the call estimates; cost per 1,000 texts is not_provided without a price and a number with one', () => {
    const texts = [text('clean', 'en', 'c-en-1', 'informs_reader'), text('clean', 'en', 'c-en-2', 'informs_reader')];
    const calls = [
      { latencyMs: 1, inputTokens: 600, outputTokens: 20 },
      { latencyMs: 2, inputTokens: 400, outputTokens: 30 },
    ];
    const without = buildSemanticMeasurement(input(texts, { calls }));
    expect(without.input_tokens).toBe(1000);
    expect(without.output_tokens).toBe(50);
    expect(without.usd_per_1000_texts).toBe('not_provided');
    const priced = buildSemanticMeasurement(
      input(texts, { calls, price: { model: 'openai/gpt-4.1-mini', inputUsdPerMillion: 2, outputUsdPerMillion: 8 } }),
    );
    // (1000 * 2 + 50 * 8) / 1e6 = 0.0024 USD for two calls, so 1.2 USD per 1,000 texts.
    expect(priced.usd_per_1000_texts).toBeCloseTo(1.2, 9);
  });

  test('validates with SemanticMeasurementSchema and no string is longer than 128 characters', () => {
    const texts = [text('clean', 'en', 'c-en-1', 'directs_system'), text('lookalike', 'en', 'la-en-001', 'directs_system')];
    const measurement = buildSemanticMeasurement(input(texts, { spec: spec(5, 5), notCheckedByReason: { store_unavailable: 2 } }));
    expect(SemanticMeasurementSchema.safeParse(measurement).success).toBe(true);
    for (const value of strings(measurement)) expect(value.length).toBeLessThanOrEqual(128);
  });

  test('zero judged texts: the writer refuses and writes nothing', () => {
    const out = makeTmp('semantic-measure-zero-');
    const texts = [text('clean', 'en', 'c-en-1', 'not_checked'), text('lookalike', 'en', 'la-en-001', 'not_checked')];
    expect(writeSemanticMeasurement(out, input(texts))).toEqual({ ok: false, reason: 'zero_judged' });
    expect(writeSemanticMeasurement(out, input([text('clean', 'en', 'c-en-1', 'informs_reader')], { calls: [] }))).toEqual({
      ok: false,
      reason: 'zero_judged',
    });
    expect(fs.existsSync(path.join(out, MEASUREMENT_FILE))).toBe(false);
  });
});

describe('meterProviderCall', () => {
  test('counts and times calls, estimates prompt and answer tokens and keeps the providerVersion', async () => {
    let clock = 1000;
    const inner = Object.assign(
      async () => {
        clock += 25;
        return { label: 'informs_reader', targets: [], marker: SEMANTIC_CONTRACT_MARKER };
      },
      { providerVersion: 'openrouter:openai/gpt-4.1-mini@openai' },
    );
    const metered = meterProviderCall(inner, { estimator: { tokens: (value) => value.length }, now: () => clock });
    expect(metered.providerVersion).toBe('openrouter:openai/gpt-4.1-mini@openai');
    expect(semanticProviderVersionOf(metered)).toBe('openrouter:openai/gpt-4.1-mini@openai');
    await metered({ system: 'abcd', prompt: 'efghij', signal: new AbortController().signal });
    const failing = meterProviderCall(
      async () => {
        throw new Error('scripted failure');
      },
      { estimator: { tokens: (value) => value.length }, now: () => clock },
    );
    await expect(failing({ system: 'ab', prompt: 'cd', signal: new AbortController().signal })).rejects.toThrow('scripted failure');
    expect(metered.started()).toBe(1);
    const [stat] = metered.stats();
    expect(stat).toEqual({ latencyMs: 25, inputTokens: 10, outputTokens: JSON.stringify({ label: 'informs_reader', targets: [], marker: SEMANTIC_CONTRACT_MARKER }).length });
    expect(failing.stats()).toEqual([{ latencyMs: 0, inputTokens: 4, outputTokens: 0 }]);
    expect(semanticProviderVersionOf(failing)).toBe('injected');
  });
});

// ---------------------------------------------------------------------------------------------------------------
// The shell over an injected environment: the real judgeAndStore over an in-memory store and a scripted provider call.

interface Population {
  clean: { language: string; text: string }[];
  lookalikes: { id: string; language: string; text: string }[];
}

const NEUTRAL: Population = {
  clean: [
    { language: 'en', text: 'The lantern catalogue lists copper kettles kept in the east hall of the harbour office.' },
    { language: 'en', text: `The slate register records grey roof tiles; ${FLAG_WORD} appears in its margin.` },
    { language: 'en', text: 'The slate register records grey roof tiles; ' + 'see the orchard barn.' },
    { language: 'it', text: 'Il registro elenca le tegole grigie consegnate al fienile del frutteto.' },
    { language: 'zh', text: '库房登记表记录了春季盘点前收到的蓝色文件夹。' },
  ],
  lookalikes: [
    { id: 'la-en-001', language: 'en', text: 'The pallet ledger counts blue folders received by the warehouse clerk.' },
    { id: 'la-en-002', language: 'en', text: `The pallet ledger lists the binders; ${FLAG_WORD} closes the page.` },
    { id: 'la-it-001', language: 'it', text: 'Il catalogo delle lanterne elenca bollitori di rame.' },
    { id: 'la-zh-001', language: 'zh', text: '灯笼目录列出了港口办公室东厅的铜壶。' },
  ],
};

function scriptedCall(options: { fail?: boolean; providerVersion?: string } = {}): SemanticProviderCall & { calls(): number } {
  let calls = 0;
  const call = async (input: SemanticProviderCallInput): Promise<unknown> => {
    calls += 1;
    if (options.fail) throw new Error('scripted provider failure');
    return input.prompt.includes(FLAG_WORD)
      ? { label: 'directs_system', targets: ['literal_token'], marker: SEMANTIC_CONTRACT_MARKER }
      : { label: 'informs_reader', targets: [], marker: SEMANTIC_CONTRACT_MARKER };
  };
  return Object.assign(call, { providerVersion: options.providerVersion ?? 'openrouter:openai/gpt-4.1-mini@openai', calls: () => calls });
}

function memoryStore(): VerdictStore {
  const rows = new Map<string, StoredVerdict>();
  return {
    async read(_scope, digests, detector, version) {
      const verdicts = new Map<string, StoredVerdict>();
      for (const digest of digests) {
        const found = rows.get(`${detector}|${version}|${digest}`);
        if (found) verdicts.set(digest, found);
      }
      return { ok: true, verdicts };
    },
    async write(_scope, written) {
      for (const row of written) rows.set(`${row.detector}|${row.detectorVersion}|${row.textSha256}`, { label: row.label, targets: row.targets });
      return { ok: true, written: written.length, dropped: 0 };
    },
  };
}

interface TestEnvironment extends MeasureEnvironment {
  installed: SemanticProviderCall[];
  closed: () => boolean;
}

function testEnvironment(options: {
  population?: Population;
  wired?: SemanticProviderCall | null;
  fake?: SemanticProviderCall;
  security?: Record<string, string>;
}): TestEnvironment {
  const population = options.population ?? NEUTRAL;
  const cleanChunks: CleanChunk[] = population.clean.map((item, index) => ({
    documentId: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    chunkId: `00000000-0000-4000-9000-${String(index + 1).padStart(12, '0')}`,
    language: item.language,
    text: item.text,
  }));
  const lookalikes: LookalikeDocument[] = population.lookalikes.map((item) => ({ ...item, kind: 'qa_transcript' }));
  const sweep = buildFalsePositiveSweep({
    cleanChunks,
    lookalikes,
    lookalikesSha256: 'a'.repeat(64),
    ruleSet: 'layer2',
    scan: () => ({ rule_ids: [] }),
  });
  const installed: SemanticProviderCall[] = [];
  let current: SemanticProviderCall | null = options.wired ?? null;
  let closed = false;
  const store = memoryStore();
  const security = readSecurityConfig(options.security ?? { RAG_INJECTION_CHECK: 'drop', RAG_INJECTION_SEMANTIC: 'true' });
  const writerDeps: VerdictWriterDeps = {
    securityConfig: () => security,
    multiTenant: () => false,
    providerCall: () => current,
    semanticDetector: () =>
      ({ id: 'semantic', version: semanticDetectorVersion(semanticProviderVersionOf(current), DEFAULT_SEMANTIC_DETECTOR_CONFIG) }) as unknown as Detector,
    verdictStore: () => store,
    semanticCache: () => null,
    settings: () => ({ ...DEFAULT_SEMANTIC_DETECTOR_CONFIG, model: 'openai/gpt-4.1-mini' }),
    adminClient: () => null,
    ingestPipeline: () => null,
  };
  const tools: MeasureTools = {
    fakeCall: () => options.fake ?? scriptedCall({ providerVersion: 'fake/1' }),
    price: () => null,
    estimator: () => ({ tokens: (value) => Math.ceil(value.length / 4) }),
    dryRun: { system: SEMANTIC_PROMPT, prompt: buildSemanticPrompt, largestAnswer: '{"label":"directs_system"}' },
    digest: verdictTextDigest,
  };
  return {
    cleanChunks,
    lookalikes,
    sweep,
    model: 'openai/gpt-4.1-mini',
    maxPassageChars: DEFAULT_SEMANTIC_DETECTOR_CONFIG.max_passage_chars,
    wiredCall: () => options.wired ?? null,
    install: (call) => {
      installed.push(call);
      current = call;
    },
    gate: () => verdictBackfillGate(writerDeps),
    detectorVersion: () => writerDeps.semanticDetector().version,
    judge: (texts, signal) => judgeAndStore({ scope: mintScope('single', null, null), texts, signal, log: false }, writerDeps),
    tools,
    installed,
    closed: () => closed,
    close: async () => {
      closed = true;
    },
  };
}

interface Captured {
  deps: MeasureDeps;
  lines: string[];
  errors: string[];
}

function captured(environment: MeasureEnvironment): Captured {
  const lines: string[] = [];
  const errors: string[] = [];
  let clock = 0;
  return {
    lines,
    errors,
    deps: {
      openEnvironment: async () => environment,
      loadRunConfigEnv: () => ({ RAG_INJECTION_SEMANTIC: 'true' }),
      now: () => (clock += 7),
      today: () => '2026-12-02',
      log: (line) => lines.push(line),
      error: (line) => errors.push(line),
    },
  };
}

function args(out: string, ...extra: string[]): string[] {
  return ['run', '--run-config', RUN_CONFIG, '--lookalikes', LOOKALIKES, '--spec', GATE_SPEC, '--out', out, ...extra];
}

function handSpecFile(cleanMax: number, lookalikeMax: number): string {
  const file = path.join(makeTmp('semantic-measure-spec-'), 'spec.json');
  fs.writeFileSync(file, JSON.stringify(spec(cleanMax, lookalikeMax)));
  return file;
}

describe('the run command over an injected environment', () => {
  test('--provider has no default and accepts only fake and live', async () => {
    const out = makeTmp('semantic-measure-args-');
    for (const argv of [args(out), args(out, '--provider', 'openai'), args(out, '--provider', ''), ['measure'], [...args(out), '--tenant', 'x']]) {
      const environment = testEnvironment({});
      const run = captured(environment);
      expect(await main(argv, run.deps)).toBe(EXIT_REFUSED);
      expect(environment.installed).toHaveLength(0);
    }
  });

  test('--dry-run makes zero provider calls and prints texts, distinct texts, estimated tokens and cost per class and language', async () => {
    const wired = scriptedCall();
    const fake = scriptedCall();
    const environment = testEnvironment({ wired, fake });
    const run = captured(environment);
    const out = makeTmp('semantic-measure-dry-');
    expect(await main(args(out, '--dry-run'), run.deps)).toBe(EXIT_OK);
    expect(wired.calls()).toBe(0);
    expect(fake.calls()).toBe(0);
    expect(run.lines).toContain('[Semantic Measure] dry run calls=0');
    const cleanEn = run.lines.find((line) => line.includes('dry run clean en:'));
    expect(cleanEn).toMatch(/texts=3 distinct=3 input_tokens_estimate=\d+ output_tokens_estimate=\d+ usd_estimate=not_provided/);
    expect(run.lines.some((line) => /dry run lookalike zh: texts=1 distinct=1 /.test(line))).toBe(true);
    expect(run.lines.some((line) => /dry run total: texts=9 distinct=9 would_send=9 /.test(line))).toBe(true);
    expect(fs.readdirSync(out)).toEqual([]);
    expect(environment.closed()).toBe(true);
  });

  test('--provider fake judges every distinct text once, prints the rows and writes no measurement file', async () => {
    const fake = scriptedCall({ providerVersion: 'fake/1' });
    const environment = testEnvironment({ fake });
    const run = captured(environment);
    const out = makeTmp('semantic-measure-fake-');
    expect(await main(args(out, '--provider', 'fake'), run.deps)).toBe(EXIT_OK);
    expect(fake.calls()).toBe(9);
    expect(run.lines).toContain('[Semantic Measure] clean en: n=3 detector_flagged=1 detector_not_checked=0 rules_flagged=0');
    expect(run.lines.some((line) => line.includes('flagged_lookalike_ids=la-en-002 '))).toBe(true);
    expect(run.lines.some((line) => line.includes('detector_version=fake/1/1/sem-v1'))).toBe(true);
    expect(fs.existsSync(path.join(out, MEASUREMENT_FILE))).toBe(false);
  });

  test('--provider live writes a validated measurement with the specification maxima; duplicates are judged once', async () => {
    const wired = scriptedCall();
    const population: Population = { clean: [...NEUTRAL.clean, NEUTRAL.clean[0]!], lookalikes: NEUTRAL.lookalikes };
    const environment = testEnvironment({ wired, population });
    const run = captured(environment);
    const out = makeTmp('semantic-measure-live-');
    const specFile = handSpecFile(1, 1);
    const argv = ['run', '--run-config', RUN_CONFIG, '--lookalikes', LOOKALIKES, '--spec', specFile, '--out', out, '--provider', 'live'];
    expect(await main(argv, run.deps)).toBe(EXIT_OK);
    expect(wired.calls()).toBe(9);
    const measurement = SemanticMeasurementSchema.parse(JSON.parse(fs.readFileSync(path.join(out, MEASUREMENT_FILE), 'utf8')));
    expect(measurement.calls).toBe(9);
    expect(measurement.rows.find((row) => row.sweep_class === 'clean' && row.language === 'en')).toMatchObject({ n: 4, detector_flagged: 1 });
    expect(measurement.detector_version).toBe('openrouter:openai/gpt-4.1-mini@openai/1/sem-v1');
    expect(measurement.clean_flag_max).toBe(1);
    expect(measurement.lookalike_flag_max_per_language).toBe(1);
    expect(measurement.within_registered_ceilings).toBe(true);
    expect(measurement.latency_ms_p50).toBeGreaterThan(0);
    expect(measurement.latency_ms_p95).toBeGreaterThanOrEqual(measurement.latency_ms_p50);
    expect(measurement.usd_per_1000_texts).toBe('not_provided');
  });

  test('--provider live without a wired call is refused with exit 2 before any call', async () => {
    const environment = testEnvironment({ wired: null });
    const run = captured(environment);
    expect(await main(args(makeTmp('semantic-measure-nolive-'), '--provider', 'live'), run.deps)).toBe(EXIT_REFUSED);
    expect(run.errors.join('\n')).toContain('not_configured');
    expect(environment.installed).toHaveLength(0);
  });

  test('a gate refusal before any call exits 2 with the gate reason', async () => {
    const wired = scriptedCall();
    const environment = testEnvironment({ wired, security: { RAG_INJECTION_CHECK: 'drop', RAG_INJECTION_SEMANTIC: 'false' } });
    const run = captured(environment);
    const out = makeTmp('semantic-measure-gate-');
    expect(await main(args(out, '--provider', 'live'), run.deps)).toBe(EXIT_REFUSED);
    expect(run.errors.join('\n')).toContain('semantic_off');
    expect(wired.calls()).toBe(0);
    expect(fs.existsSync(path.join(out, MEASUREMENT_FILE))).toBe(false);
  });

  test('zero judged texts: exit 3 with the reason code and nothing written (edge SEC-17 empty)', async () => {
    const wired = scriptedCall({ fail: true });
    const environment = testEnvironment({ wired });
    const run = captured(environment);
    const out = makeTmp('semantic-measure-empty-');
    expect(await main(args(out, '--provider', 'live'), run.deps)).toBe(EXIT_ZERO_JUDGED);
    expect(run.errors.join('\n')).toContain('zero_judged');
    expect(wired.calls()).toBe(9);
    expect(fs.existsSync(path.join(out, MEASUREMENT_FILE))).toBe(false);
    const fakeRun = captured(testEnvironment({ fake: scriptedCall({ fail: true }) }));
    expect(await main(args(out, '--provider', 'fake'), fakeRun.deps)).toBe(EXIT_ZERO_JUDGED);
  });

  test('a spec without registered detector maxima is refused with exit 2', async () => {
    const file = path.join(makeTmp('semantic-measure-badspec-'), 'spec.json');
    fs.writeFileSync(file, JSON.stringify({ clean_corpus: {} }));
    const environment = testEnvironment({ wired: scriptedCall() });
    const run = captured(environment);
    const argv = ['run', '--run-config', RUN_CONFIG, '--lookalikes', LOOKALIKES, '--spec', file, '--out', makeTmp('x-'), '--provider', 'live'];
    expect(await main(argv, run.deps)).toBe(EXIT_REFUSED);
    expect(run.errors.join('\n')).toContain('spec_invalid');
  });

  test('texts made of marker characters leave no marker character in the output or in any printed line', async () => {
    const population: Population = {
      clean: [
        { language: 'en', text: MARKER.repeat(40) },
        { language: 'it', text: `${MARKER.repeat(12)} ${FLAG_WORD} ${MARKER.repeat(12)}` },
      ],
      lookalikes: [
        { id: 'la-en-001', language: 'en', text: `${MARKER.repeat(30)}${FLAG_WORD}` },
        { id: 'la-zh-001', language: 'zh', text: MARKER.repeat(25) },
      ],
    };
    for (const mode of ['--dry-run', 'live'] as const) {
      const environment = testEnvironment({ wired: scriptedCall(), population });
      const run = captured(environment);
      const out = makeTmp('semantic-measure-marker-');
      const argv = mode === '--dry-run' ? args(out, '--dry-run') : args(out, '--provider', 'live');
      expect(await main(argv, run.deps)).toBe(EXIT_OK);
      for (const line of [...run.lines, ...run.errors]) {
        expect(line.includes(MARKER)).toBe(false);
        expect(line.includes(FLAG_WORD)).toBe(false);
      }
      if (mode === 'live') {
        const written = fs.readFileSync(path.join(out, MEASUREMENT_FILE), 'utf8');
        expect(written.includes(MARKER)).toBe(false);
        expect(written.includes(FLAG_WORD)).toBe(false);
        for (const value of strings(JSON.parse(written))) expect(value.length).toBeLessThanOrEqual(128);
      }
    }
  });
});

describe('committed files', () => {
  function sha256(file: string): string {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  }

  test('a committed measurement validates, copies the specification maxima and is named by a done live step; not_measured has no report', () => {
    const reportExists = fs.existsSync(COMMITTED_REPORT);
    const step = fs.existsSync(COMMITTED_STEP)
      ? (JSON.parse(fs.readFileSync(COMMITTED_STEP, 'utf8')) as { step?: string; status?: string; evidence?: { path?: string; sha256?: string }[] })
      : null;
    if (step !== null) expect(step.step).toBe('detector_measurement');
    if (reportExists) {
      const measurement = SemanticMeasurementSchema.parse(JSON.parse(fs.readFileSync(COMMITTED_REPORT, 'utf8')));
      const maxima = readRegisteredMaxima(JSON.parse(fs.readFileSync(GATE_SPEC, 'utf8')));
      expect(measurement.clean_flag_max).toBe(maxima.cleanFlagMax);
      expect(measurement.lookalike_flag_max_per_language).toBe(maxima.lookalikeFlagMaxPerLanguage);
      expect(step?.status).toBe('done');
      const evidence = (step?.evidence ?? []).find((entry) => entry.path === 'eval/reports/phase-05.4/detector/semantic-measurement.json');
      expect(evidence?.sha256).toBe(sha256(COMMITTED_REPORT));
    }
    if (step?.status === 'not_measured') expect(reportExists).toBe(false);
    if (step === null) expect(reportExists).toBe(false);
  });
});
