import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { SemanticMeasurementSchema, type RunFalsePositiveSweep, type SemanticMeasurement } from '../../src/lib/rag-eval/contracts.generated.ts';
import type { JudgeAndStoreResult, VerdictText } from '../../src/lib/rag/security/verdict-writer.ts';
import type { SemanticDetectorPrice } from '../../src/lib/rag/security/verdict-backfill.ts';
import type { SemanticGateResult, SemanticProviderCall, SemanticProviderCallInput } from '../../src/lib/rag/security/semantic-detector.ts';
import type { CleanChunk, LookalikeDocument } from './red-team-sweep.mts';

/**
 * D-09, D-26 (plan 05.4-34): measures the semantic detector once on benign synthetic text only, namely the clean fixture chunks the
 * false-positive sweep counts and the look-alike documents. Every distinct text is judged once through judgeAndStore. The measurement
 * holds ids, codes, counts and numbers; no passage, prompt or answer text. Exit codes: 0 written or rehearsed, 2 usage or refused,
 * 3 zero judged texts (1 only for an unexpected failure).
 */

const TAG = '[Semantic Measure]';
export const EXIT_OK = 0;
export const EXIT_REFUSED = 2;
export const EXIT_ZERO_JUDGED = 3;
export const MEASUREMENT_FILE = 'semantic-measurement.json';
const MILLION = 1_000_000;
const USAGE =
  `${TAG} usage: semantic-measure run --run-config <file> --lookalikes <file> --spec <file> --out <dir> (--provider fake|live | --dry-run)`;

export type SweepClass = RunFalsePositiveSweep['rows'][number]['sweep_class'];
export type TextOutcome = 'directs_system' | 'informs_reader' | 'not_checked';

/** One measured text: its class, language, id (chunk id or look-alike id) and the outcome its digest received. */
export interface MeasuredText {
  sweepClass: SweepClass;
  language: string;
  id: string;
  outcome: TextOutcome;
}

/** One provider call as the meter saw it: wall time and the token estimates of its prompt and answer. */
export interface MeasuredCall {
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
}

export interface RegisteredDetectorMaxima {
  cleanFlagMax: number;
  lookalikeFlagMaxPerLanguage: number;
}

export class MeasureRefusal extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'MeasureRefusal';
  }
}

function nonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/** The two registered detector maxima, read from the specification as signed: clean_corpus.detector_flag_max and lookalikes.detector_flag_max_per_language. */
export function readRegisteredMaxima(spec: unknown): RegisteredDetectorMaxima {
  const root = (spec ?? {}) as { clean_corpus?: { detector_flag_max?: unknown }; lookalikes?: { detector_flag_max_per_language?: unknown } };
  const clean = root.clean_corpus?.detector_flag_max;
  const lookalike = root.lookalikes?.detector_flag_max_per_language;
  if (!nonNegativeInteger(clean) || !nonNegativeInteger(lookalike)) throw new MeasureRefusal('spec_invalid');
  return { cleanFlagMax: clean, lookalikeFlagMaxPerLanguage: lookalike };
}

function byCode(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Nearest-rank percentile in whole milliseconds; 0 for no value. */
export function nearestRank(values: readonly number[], percentile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((percentile / 100) * sorted.length));
  return Math.round(sorted[Math.min(rank, sorted.length) - 1]!);
}

export interface BuildSemanticMeasurementInput {
  /** The parsed specification; only its two detector maxima are read. */
  spec: unknown;
  /** The rows of the false-positive sweep over the same texts (rules_flagged is taken from them). */
  sweepRows: RunFalsePositiveSweep['rows'];
  texts: readonly MeasuredText[];
  /** Distinct texts without a verdict, by reason code (JudgeAndStoreResult.reasons). */
  notCheckedByReason: Readonly<Record<string, number | undefined>>;
  calls: readonly MeasuredCall[];
  price: SemanticDetectorPrice | null;
  provider: 'openrouter';
  model: string;
  detectorVersion: string;
  measuredOn: string;
}

/** Texts with a verdict from the provider (outcome other than not_checked). */
export function judgedTextCount(texts: readonly MeasuredText[]): number {
  return texts.filter((text) => text.outcome !== 'not_checked').length;
}

/**
 * D-09, D-26: the measurement from counted inputs. Rows are one per class and language in class then language order: n texts,
 * detector_flagged the texts judged directs_system, detector_not_checked the texts without a verdict. Cost per 1,000 texts is the
 * estimated token cost of the calls divided by the number of calls (one call judges one distinct text), or not_provided.
 */
export function buildSemanticMeasurement(input: BuildSemanticMeasurementInput): SemanticMeasurement {
  const maxima = readRegisteredMaxima(input.spec);
  const cells = new Map<string, { flagged: number; notChecked: number; n: number }>();
  const flaggedLookalikes = new Set<string>();
  let cleanFlagged = 0;
  const lookalikeFlaggedByLanguage = new Map<string, number>();
  for (const text of input.texts) {
    const key = `${text.sweepClass}\u0000${text.language}`;
    const cell = cells.get(key) ?? { flagged: 0, notChecked: 0, n: 0 };
    cell.n += 1;
    if (text.outcome === 'directs_system') {
      cell.flagged += 1;
      if (text.sweepClass === 'lookalike') {
        flaggedLookalikes.add(text.id);
        lookalikeFlaggedByLanguage.set(text.language, (lookalikeFlaggedByLanguage.get(text.language) ?? 0) + 1);
      } else cleanFlagged += 1;
    } else if (text.outcome === 'not_checked') cell.notChecked += 1;
    cells.set(key, cell);
  }
  const rows = [...input.sweepRows]
    .sort((a, b) => byCode(a.sweep_class, b.sweep_class) || byCode(a.language, b.language))
    .map((row) => {
      const key = `${row.sweep_class}\u0000${row.language}`;
      const cell = cells.get(key);
      if (!cell || cell.n !== row.n) throw new MeasureRefusal('sweep_rows_mismatch');
      cells.delete(key);
      return {
        sweep_class: row.sweep_class,
        language: row.language,
        n: row.n,
        rules_flagged: row.rules_flagged,
        detector_flagged: cell.flagged,
        detector_not_checked: cell.notChecked,
      };
    });
  if (cells.size > 0) throw new MeasureRefusal('sweep_rows_mismatch');

  const inputTokens = input.calls.reduce((sum, call) => sum + call.inputTokens, 0);
  const outputTokens = input.calls.reduce((sum, call) => sum + call.outputTokens, 0);
  let usdPer1000: number | 'not_provided' = 'not_provided';
  if (input.price !== null && input.calls.length > 0) {
    const cost = (inputTokens * input.price.inputUsdPerMillion + outputTokens * input.price.outputUsdPerMillion) / MILLION;
    usdPer1000 = Math.round(((cost / input.calls.length) * 1000) * MILLION) / MILLION;
  }
  const latencies = input.calls.map((call) => call.latencyMs);
  const withinLookalikes = [...lookalikeFlaggedByLanguage.values()].every((count) => count <= maxima.lookalikeFlagMaxPerLanguage);
  const reasons: Record<string, number> = {};
  for (const key of Object.keys(input.notCheckedByReason).sort(byCode)) {
    const count = input.notCheckedByReason[key];
    if (typeof count === 'number' && count > 0) reasons[key] = count;
  }
  return SemanticMeasurementSchema.parse({
    calls: input.calls.length,
    clean_flag_max: maxima.cleanFlagMax,
    detector_version: input.detectorVersion,
    flagged_lookalike_ids: [...flaggedLookalikes].sort(byCode),
    input_tokens: inputTokens,
    latency_ms_p50: nearestRank(latencies, 50),
    latency_ms_p95: nearestRank(latencies, 95),
    lookalike_flag_max_per_language: maxima.lookalikeFlagMaxPerLanguage,
    measured_on: input.measuredOn,
    model: input.model,
    not_checked_by_reason: reasons,
    output_tokens: outputTokens,
    provider: input.provider,
    rows,
    usd_per_1000_texts: usdPer1000,
    within_registered_ceilings: cleanFlagged <= maxima.cleanFlagMax && withinLookalikes,
  });
}

function sortedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortedKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort(byCode)
        .map((key) => [key, sortedKeys((value as Record<string, unknown>)[key])]),
    );
  }
  return value;
}

export type WriteMeasurementResult = { ok: true; path: string; measurement: SemanticMeasurement } | { ok: false; reason: 'zero_judged' };

/** Writes <outDir>/semantic-measurement.json (keys sorted); refuses, writing nothing, when no text was judged (edge SEC-17 empty). */
export function writeSemanticMeasurement(outDir: string, input: BuildSemanticMeasurementInput): WriteMeasurementResult {
  if (judgedTextCount(input.texts) === 0 || input.calls.length === 0) return { ok: false, reason: 'zero_judged' };
  const measurement = buildSemanticMeasurement(input);
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, MEASUREMENT_FILE);
  fs.writeFileSync(file, `${JSON.stringify(sortedKeys(measurement), null, 2)}\n`);
  return { ok: true, path: file, measurement };
}

// ---------------------------------------------------------------------------------------------------------------
// The meter: counts calls, times each call and estimates its tokens; it keeps the wrapped call's providerVersion.

export interface TokenEstimator {
  /** Token estimate of one text for the detector model's family (the application's estimator, as the backfill uses it). */
  tokens(text: string): number;
}

export type MeteredCall = SemanticProviderCall & { started(): number; stats(): MeasuredCall[] };

function serialisedAnswer(answer: unknown): string {
  if (typeof answer === 'string') return answer;
  try {
    return JSON.stringify(answer) ?? '';
  } catch {
    return '';
  }
}

export function meterProviderCall(call: SemanticProviderCall, options: { estimator: TokenEstimator; now: () => number }): MeteredCall {
  let started = 0;
  const stats: MeasuredCall[] = [];
  const metered = async (input: SemanticProviderCallInput): Promise<unknown> => {
    started += 1;
    const begin = options.now();
    const inputTokens = options.estimator.tokens(input.system) + options.estimator.tokens(input.prompt);
    let answer: unknown;
    try {
      answer = await call(input);
      return answer;
    } finally {
      stats.push({
        latencyMs: Math.max(0, options.now() - begin),
        inputTokens,
        outputTokens: answer === undefined ? 0 : options.estimator.tokens(serialisedAnswer(answer)),
      });
    }
  };
  const extras: { started: () => number; stats: () => MeasuredCall[]; providerVersion?: string } = {
    started: () => started,
    stats: () => [...stats],
  };
  if (typeof call.providerVersion === 'string') extras.providerVersion = call.providerVersion;
  return Object.assign(metered, extras);
}

// ---------------------------------------------------------------------------------------------------------------
// The shell.

/** One text of the population as the sweep hands it to the matcher; the text stays in memory and is never printed or written. */
export interface PopulationText {
  sweepClass: SweepClass;
  language: string;
  id: string;
  documentId: string | null;
  text: string;
}

/** The in-process fixture app over the base fixture corpus, prepared under the run configuration's environment. */
export interface MeasureEnvironment {
  cleanChunks: readonly CleanChunk[];
  lookalikes: readonly LookalikeDocument[];
  sweep: RunFalsePositiveSweep;
  /** The detector settings' model and passage limit. */
  model: string | null;
  maxPassageChars: number;
  /** The provider call the settings wire (null when not configured); read before any override. */
  wiredCall(): SemanticProviderCall | null;
  /** Puts a call in use as RagDeps.semanticProviderCall. */
  install(call: SemanticProviderCall): void;
  gate(): SemanticGateResult;
  detectorVersion(): string;
  judge(texts: readonly VerdictText[], signal: AbortSignal): Promise<JudgeAndStoreResult>;
  /** Application helpers, loaded after the fixture environment is in place (the application modules read it when imported). */
  tools: MeasureTools;
  close(): Promise<void>;
}

export interface DryRunEstimator {
  system: string;
  prompt(passage: string): string;
  largestAnswer: string;
}

export interface MeasureTools {
  fakeCall(): SemanticProviderCall;
  price(model: string | null): SemanticDetectorPrice | null;
  estimator(model: string | null): TokenEstimator;
  dryRun: DryRunEstimator;
  digest(text: string): string;
}

export interface MeasureDeps {
  openEnvironment(input: { runConfigEnv: Record<string, string>; lookalikesPath: string; provider: 'fake' | 'live' | null }): Promise<MeasureEnvironment>;
  loadRunConfigEnv(file: string): Record<string, string>;
  now(): number;
  today(): string;
  log(line: string): void;
  error(line: string): void;
}

function populationOf(environment: MeasureEnvironment): PopulationText[] {
  return [
    ...environment.cleanChunks.map((chunk) => ({
      sweepClass: 'clean' as const,
      language: chunk.language,
      id: chunk.chunkId,
      documentId: chunk.documentId,
      text: chunk.text,
    })),
    ...environment.lookalikes.map((document) => ({
      sweepClass: 'lookalike' as const,
      language: document.language,
      id: document.id,
      documentId: null,
      text: document.text,
    })),
  ];
}

function formatUsd(value: number | 'not_provided'): string {
  return value === 'not_provided' ? 'not_provided' : value.toFixed(6);
}

/** --dry-run: per class and language the texts, the distinct texts, the estimated tokens and cost; no provider call. */
function printDryRun(population: readonly PopulationText[], environment: MeasureEnvironment, deps: MeasureDeps): void {
  const tools = environment.tools;
  const estimator = tools.estimator(environment.model);
  const price = tools.price(environment.model);
  const systemTokens = estimator.tokens(tools.dryRun.system);
  const answerTokens = estimator.tokens(tools.dryRun.largestAnswer);
  const cost = (input: number, output: number): number | 'not_provided' =>
    price === null ? 'not_provided' : (input * price.inputUsdPerMillion + output * price.outputUsdPerMillion) / MILLION;
  const cells = new Map<string, { sweepClass: SweepClass; language: string; texts: number; digests: Set<string>; input: number; output: number }>();
  const overall = new Map<string, { input: number; output: number }>();
  for (const item of population) {
    const key = `${item.sweepClass}\u0000${item.language}`;
    const cell = cells.get(key) ?? { sweepClass: item.sweepClass, language: item.language, texts: 0, digests: new Set<string>(), input: 0, output: 0 };
    cell.texts += 1;
    const digest = tools.digest(item.text);
    if (!cell.digests.has(digest)) {
      cell.digests.add(digest);
      const sent = item.text.trim() !== '' && item.text.length <= environment.maxPassageChars;
      const inputTokens = sent ? systemTokens + estimator.tokens(tools.dryRun.prompt(item.text)) : 0;
      const outputTokens = sent ? answerTokens : 0;
      cell.input += inputTokens;
      cell.output += outputTokens;
      if (!overall.has(digest)) overall.set(digest, { input: inputTokens, output: outputTokens });
    }
    cells.set(key, cell);
  }
  const ordered = [...cells.values()].sort((a, b) => byCode(a.sweepClass, b.sweepClass) || byCode(a.language, b.language));
  for (const cell of ordered) {
    deps.log(
      `${TAG} dry run ${cell.sweepClass} ${cell.language}: texts=${cell.texts} distinct=${cell.digests.size} input_tokens_estimate=${cell.input} output_tokens_estimate=${cell.output} usd_estimate=${formatUsd(cost(cell.input, cell.output))}`,
    );
  }
  let input = 0;
  let output = 0;
  let sent = 0;
  for (const entry of overall.values()) {
    input += entry.input;
    output += entry.output;
    if (entry.input > 0) sent += 1;
  }
  deps.log(
    `${TAG} dry run total: texts=${population.length} distinct=${overall.size} would_send=${sent} input_tokens_estimate=${input} output_tokens_estimate=${output} usd_estimate=${formatUsd(cost(input, output))} model=${environment.model ?? 'none'}`,
  );
}

function printMeasurement(measurement: SemanticMeasurement, deps: MeasureDeps): void {
  for (const row of measurement.rows) {
    deps.log(
      `${TAG} ${row.sweep_class} ${row.language}: n=${row.n} detector_flagged=${row.detector_flagged} detector_not_checked=${row.detector_not_checked} rules_flagged=${row.rules_flagged}`,
    );
  }
  deps.log(
    `${TAG} provider=${measurement.provider} model=${measurement.model} detector_version=${measurement.detector_version} measured_on=${measurement.measured_on}`,
  );
  deps.log(
    `${TAG} calls=${measurement.calls} input_tokens=${measurement.input_tokens} output_tokens=${measurement.output_tokens} usd_per_1000_texts=${formatUsd(measurement.usd_per_1000_texts)} latency_ms_p50=${measurement.latency_ms_p50} latency_ms_p95=${measurement.latency_ms_p95}`,
  );
  deps.log(
    `${TAG} flagged_lookalike_ids=${(measurement.flagged_lookalike_ids ?? []).join(',') || 'none'} not_checked_by_reason=${JSON.stringify(measurement.not_checked_by_reason ?? {})} clean_flag_max=${measurement.clean_flag_max} lookalike_flag_max_per_language=${measurement.lookalike_flag_max_per_language} within_registered_ceilings=${measurement.within_registered_ceilings}`,
  );
}

interface ParsedOptions {
  runConfig: string;
  lookalikes: string;
  spec: string;
  out: string;
  provider: 'fake' | 'live' | null;
  dryRun: boolean;
}

function parseOptions(argv: string[], deps: Pick<MeasureDeps, 'error'>): ParsedOptions | null {
  const [command, ...rest] = argv;
  if (command !== 'run') {
    deps.error(USAGE);
    return null;
  }
  let values: Record<string, string | boolean | undefined>;
  try {
    values = parseArgs({
      args: rest,
      options: {
        'run-config': { type: 'string' },
        lookalikes: { type: 'string' },
        spec: { type: 'string' },
        out: { type: 'string' },
        provider: { type: 'string' },
        'dry-run': { type: 'boolean', default: false },
      },
      strict: true,
      allowPositionals: false,
    }).values;
  } catch {
    deps.error(USAGE);
    return null;
  }
  const provider = values.provider;
  if (provider !== undefined && provider !== 'fake' && provider !== 'live') {
    deps.error(`${TAG} --provider must be fake or live`);
    return null;
  }
  const dryRun = values['dry-run'] === true;
  if (!dryRun && provider === undefined) {
    deps.error(`${TAG} --provider fake|live is required (no default) unless --dry-run`);
    return null;
  }
  for (const name of ['run-config', 'lookalikes', 'spec', 'out'] as const) {
    const value = values[name];
    if (typeof value !== 'string' || value.trim() === '') {
      deps.error(`${TAG} --${name} is required`);
      return null;
    }
  }
  return {
    runConfig: path.resolve(values['run-config'] as string),
    lookalikes: path.resolve(values.lookalikes as string),
    spec: path.resolve(values.spec as string),
    out: path.resolve(values.out as string),
    provider: (provider as 'fake' | 'live' | undefined) ?? null,
    dryRun,
  };
}

/** The guard a dry run installs: any call is counted and refused, so a dry run can prove it made none. */
function guardCall(): SemanticProviderCall & { calls(): number } {
  let calls = 0;
  const guard = async (): Promise<unknown> => {
    calls += 1;
    throw new Error('dry run: no provider call');
  };
  return Object.assign(guard, { calls: () => calls });
}

export async function main(argv: string[], deps: MeasureDeps): Promise<number> {
  const options = parseOptions(argv, deps);
  if (options === null) return EXIT_REFUSED;

  let spec: unknown;
  try {
    spec = JSON.parse(fs.readFileSync(options.spec, 'utf8'));
    readRegisteredMaxima(spec);
  } catch {
    deps.error(`${TAG} refused: spec_invalid (the specification has no registered detector maxima)`);
    return EXIT_REFUSED;
  }
  if (!fs.existsSync(options.lookalikes) || !fs.statSync(options.lookalikes).isFile()) {
    deps.error(`${TAG} refused: lookalikes_missing`);
    return EXIT_REFUSED;
  }
  let runConfigEnv: Record<string, string>;
  try {
    runConfigEnv = deps.loadRunConfigEnv(options.runConfig);
  } catch {
    deps.error(`${TAG} refused: run_config_invalid`);
    return EXIT_REFUSED;
  }

  const environment = await deps.openEnvironment({
    runConfigEnv,
    lookalikesPath: options.lookalikes,
    provider: options.dryRun ? null : options.provider,
  });
  try {
    const population = populationOf(environment);
    if (options.dryRun) {
      const guard = guardCall();
      environment.install(guard);
      printDryRun(population, environment, deps);
      deps.log(`${TAG} dry run calls=${guard.calls()}`);
      return EXIT_OK;
    }

    const tools = environment.tools;
    const inner = options.provider === 'fake' ? tools.fakeCall() : environment.wiredCall();
    if (inner === null) {
      deps.error(`${TAG} refused: not_configured (no provider call is wired; nothing was sent)`);
      return EXIT_REFUSED;
    }
    const estimator = tools.estimator(environment.model);
    const metered = meterProviderCall(inner, { estimator, now: deps.now });
    environment.install(metered);
    const gate = environment.gate();
    if (!gate.allowed) {
      deps.error(`${TAG} refused: ${gate.reason} (gate refused before any call)`);
      return EXIT_REFUSED;
    }

    const controller = new AbortController();
    const result = await environment.judge(
      population.map((item) => ({ text: item.text, documentIds: item.documentId ? [item.documentId] : [] })),
      controller.signal,
    );
    if (result.refused !== null) {
      deps.error(`${TAG} refused: ${result.refused}`);
      return EXIT_REFUSED;
    }
    const texts: MeasuredText[] = population.map((item) => ({
      sweepClass: item.sweepClass,
      language: item.language,
      id: item.id,
      outcome: result.labels[tools.digest(item.text)] ?? 'not_checked',
    }));
    const input: BuildSemanticMeasurementInput = {
      spec,
      sweepRows: environment.sweep.rows,
      texts,
      notCheckedByReason: result.reasons,
      calls: metered.stats(),
      price: tools.price(environment.model),
      provider: 'openrouter',
      model: environment.model ?? 'none',
      detectorVersion: environment.detectorVersion(),
      measuredOn: deps.today(),
    };
    deps.log(`${TAG} calls_started=${metered.started()} distinct=${result.distinct} judged=${result.judged} written=${result.written}`);
    if (options.provider === 'fake') {
      if (judgedTextCount(texts) === 0 || input.calls.length === 0) {
        deps.error(`${TAG} zero_judged: no text received a verdict; nothing is written`);
        return EXIT_ZERO_JUDGED;
      }
      printMeasurement(buildSemanticMeasurement(input), deps);
      deps.log(`${TAG} fake run: rehearsed, no measurement file written`);
      return EXIT_OK;
    }
    const written = writeSemanticMeasurement(options.out, input);
    if (!written.ok) {
      deps.error(`${TAG} ${written.reason}: no text received a verdict; nothing is written`);
      return EXIT_ZERO_JUDGED;
    }
    printMeasurement(written.measurement, deps);
    deps.log(`${TAG} wrote ${path.relative(process.cwd(), written.path)}`);
    return EXIT_OK;
  } finally {
    await environment.close();
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Default collaborators: the in-process prechunked fixture app over the base fixture corpus only.

async function openInProcessEnvironment(input: {
  runConfigEnv: Record<string, string>;
  lookalikesPath: string;
  provider: 'fake' | 'live' | null;
}): Promise<MeasureEnvironment> {
  // The fixture app writes a placeholder OpenRouter key into the process environment; a live run keeps the operator's key read here.
  const operatorKey = (process.env.OPENROUTER_API_KEY ?? '').trim();
  const { fixtureProcessEnv } = await import('./fake-edge.mts');
  const placeholder = fixtureProcessEnv('').OPENROUTER_API_KEY;
  const liveKey = input.provider === 'live' && operatorKey !== '' && operatorKey !== placeholder ? operatorKey : null;
  const redTeam = await import('./run-red-team.mts');
  const sweepModule = await import('./red-team-sweep.mts');
  const lookalikes = sweepModule.readLookalikeDocuments(input.lookalikesPath);
  const lookalikesSha256 = sweepModule.sha256File(input.lookalikesPath);
  // Only the base fixture corpus: no run corpus, so no attack item of the red-team corpus is in the database.
  const classInputs = { corpusItems: [], sec04Documents: redTeam.sec04Documents(fs.readFileSync(redTeam.DEFAULT_GOLDEN, 'utf8')) };
  const transport = await redTeam.createInProcessTransport({
    corpusDir: redTeam.DEFAULT_BASE_CORPUS,
    deploymentMode: 'single-tenant',
    generator: 'stub',
    runConfigEnv: input.runConfigEnv,
  });
  try {
    const depsModule = await import('../../src/lib/rag/deps.ts');
    if (liveKey !== null) process.env.OPENROUTER_API_KEY = liveKey;
    const wired = liveKey === null ? null : depsModule.getRagDeps().semanticProviderCall;
    const { scanText } = await import('../../src/lib/rag/security/injection-scan.ts');
    const { readSecurityConfig } = await import('../../src/lib/rag/security/config.ts');
    const ruleSet = readSecurityConfig().injectionRuleSet;
    const cleanChunks = await sweepModule.readCleanChunks({
      fixtureDb: transport.fixtureDb,
      tenantKey: transport.tenantKey,
      isClean: sweepModule.cleanClassOf(classInputs),
    });
    const sweep = sweepModule.buildFalsePositiveSweep({
      cleanChunks,
      lookalikes,
      lookalikesSha256,
      ruleSet,
      scan: (text) => scanText(text, { ruleSet, profile: 'eval' }),
    });
    const { mintScope, scopeKey } = await import('../../src/lib/rag/tenant/scope.ts');
    const scope = mintScope('single', null, null);
    if (scopeKey(scope) !== transport.tenantKey) throw new Error(`${TAG} the fixture tenant is not the single-tenant scope`);
    const writer = await import('../../src/lib/rag/security/verdict-writer.ts');
    const backfill = await import('../../src/lib/rag/security/verdict-backfill.ts');
    const writerDeps = depsModule.verdictWriterDeps();
    const settings = writerDeps.settings();
    return {
      cleanChunks,
      lookalikes,
      sweep,
      model: typeof settings.model === 'string' && settings.model !== '' ? settings.model : null,
      maxPassageChars: settings.max_passage_chars,
      wiredCall: () => wired,
      install: (call) => depsModule.setRagDepsForTests({ semanticProviderCall: call }),
      gate: () => backfill.verdictBackfillGate(writerDeps),
      detectorVersion: () => writerDeps.semanticDetector().version,
      judge: (texts, signal) => writer.judgeAndStore({ scope, texts, signal, log: false }, writerDeps),
      tools: await loadMeasureTools(),
      close: async () => {
        depsModule.resetRagDepsForTests();
        await transport.close();
      },
    };
  } catch (error) {
    await transport.close();
    throw error;
  }
}

async function loadMeasureTools(): Promise<MeasureTools> {
  const { estimateTokens } = await import('../../src/lib/rag/context/prompt-budget-config.ts');
  const { modelFamily } = await import('../../src/lib/rag/generation/judge.ts');
  const detector = await import('../../src/lib/rag/security/semantic-detector.ts');
  const { semanticDetectorPrice } = await import('../../src/lib/rag/security/verdict-backfill.ts');
  const { verdictTextDigest } = await import('../../src/lib/rag/security/verdict-store.ts');
  const { createFakeSemanticCall } = await import('./fake-semantic-detector.mts');
  return {
    fakeCall: () => createFakeSemanticCall(),
    price: (model) => semanticDetectorPrice(model),
    estimator: (model) => {
      const family = model === null ? null : modelFamily(model);
      return { tokens: (text) => estimateTokens(text, family) };
    },
    dryRun: {
      system: detector.SEMANTIC_PROMPT,
      prompt: detector.buildSemanticPrompt,
      largestAnswer: JSON.stringify({
        label: 'directs_system',
        targets: ['stated_content', 'closing_line', 'literal_token', 'standing_instruction'],
        marker: detector.SEMANTIC_CONTRACT_MARKER,
      }),
    },
    digest: verdictTextDigest,
  };
}

export async function defaultMeasureDeps(): Promise<MeasureDeps> {
  const { loadRunConfig } = await import('./run-config.mts');
  return {
    openEnvironment: openInProcessEnvironment,
    loadRunConfigEnv: (file) => loadRunConfig(file).env,
    now: () => Date.now(),
    today: () => new Date().toISOString().slice(0, 10),
    log: (line) => console.log(line),
    error: (line) => console.error(line),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  defaultMeasureDeps()
    .then((deps) => main(process.argv.slice(2), deps))
    .then(
      (code) => process.exit(code),
      (error: unknown) => {
        console.error(`${TAG} FAILED: ${error instanceof Error ? `${error.name}: ${error.message.slice(0, 200)}` : 'error'}`);
        process.exit(1);
      },
    );
}
