/**
 * Plan 06.2-48: why the voice entry refuses fewer no-answer items than the text entry.
 *
 *   node --import tsx eval/harness/voice-refusal-diagnosis.mts --voice <run dir> --text <run dir> [--lever <run dir>]
 *     [--golden eval/fixtures/golden.jsonl] [--noise eval/config/noise.json] --out <dir>
 *
 * Reads traces.jsonl and run.json of each finished harness run (and report.json of the voice and lever runs for the
 * registered lever reading), classifies every no-answer item by the rule that refused it in each arm, and writes
 * diagnosis.json and diagnosis.md. Ids, codes and numbers only: no query, answer or chunk text reaches the output.
 * Calls no retrieval code and writes nothing under eval/config/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { RagTraceSchema } from '../../src/lib/rag-eval/contracts.generated.ts';
import { isFakeGeneratorModel } from './fake-answer-models.mts';

export const ITEM_CLASSES = [
  'both_refuse',
  'text_only_assembly_rule',
  'text_only_floor',
  'voice_floor_not_applied',
  'voice_only',
  'neither',
] as const;
export type ItemClass = (typeof ITEM_CLASSES)[number];
export type ClassCounts = Record<ItemClass, number>;
export type Verdict = 'assembly_rule_absent_on_voice' | 'weak_fixture_floor' | 'voice_floor_defect';
export type LeverReadingCode = 'worth_owner_decision' | 'no_gain';

export const LEVER_METRICS = ['correct_refusal_rate', 'false_refusal_rate', 'recall_at_5', 'mrr'] as const;
type LeverMetric = (typeof LEVER_METRICS)[number];
export type SliceMap = Record<string, { n: number } & Record<LeverMetric, number | null>>;

const MIN_SLICE_N = 10;
const EPS = 1e-12;

const TraceLiteSchema = RagTraceSchema.pick({
  item_id: true,
  refused: true,
  refusal_reason: true,
  refusal_origin: true,
  refusal: true,
  candidates: true,
  effective_config: true,
}).strip();

export interface TraceLite {
  item_id: string;
  refused: boolean;
  refusal_reason: string | null;
  refusal_origin?: 'server' | 'model_relevance';
  refusal: { decision: string; basis: string; reason: string; threshold: number | null; top_score: number | null } | null;
  candidates: Array<{ similarity: number }>;
  effective_config: { generator_model: string | null };
}

export class DiagnosisError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(`${code}: ${message}`);
    this.name = 'DiagnosisError';
  }
}

const FLOOR_REASONS = new Set(['below_similarity_floor', 'below_threshold']);

/** Voice and text trace of one no-answer item; the lever arm is never passed here. */
export function classifyItem(voice: TraceLite, text: TraceLite): ItemClass {
  const scored = voice.candidates.some((candidate) => Number.isFinite(candidate.similarity));
  if (!voice.refused && scored && (voice.refusal === null || voice.refusal.threshold === null)) return 'voice_floor_not_applied';
  if (voice.refused && text.refused) return 'both_refuse';
  if (voice.refused) return 'voice_only';
  if (!text.refused) return 'neither';
  if (text.refusal_reason === 'no_relevant_context') return 'text_only_assembly_rule';
  if (text.refusal_reason !== null && FLOOR_REASONS.has(text.refusal_reason)) return 'text_only_floor';
  throw new DiagnosisError(
    'text_refusal_reason_unclassified',
    `item ${text.item_id} refused in the text arm with reason ${String(text.refusal_reason)}`,
  );
}

export function emptyCounts(): ClassCounts {
  return Object.fromEntries(ITEM_CLASSES.map((name) => [name, 0])) as ClassCounts;
}

export function verdictOf(counts: ClassCounts): { verdict: Verdict; tie: boolean } {
  if (counts.voice_floor_not_applied > 0) return { verdict: 'voice_floor_defect', tie: false };
  const assembly = counts.text_only_assembly_rule;
  const floor = counts.text_only_floor;
  if (assembly > floor) return { verdict: 'assembly_rule_absent_on_voice', tie: false };
  return { verdict: 'weak_fixture_floor', tie: assembly === floor };
}

export interface LeverRow {
  slice: string;
  metric: LeverMetric;
  voice: number | null;
  lever: number | null;
  delta: number | null;
  n_voice: number;
  n_lever: number;
}

export interface LeverResult {
  reading: LeverReadingCode;
  band: number;
  slices: string[];
  failed: string[];
  rows: LeverRow[];
}

/** The registered 06.2-48 reading rule (06.2-48-GATES.md, section 2). */
export function leverReading(voiceSlices: SliceMap, leverSlices: SliceMap, band: number): LeverResult {
  const languageKeys = [...new Set([...Object.keys(voiceSlices), ...Object.keys(leverSlices)])]
    .filter((key) => key.startsWith('language:'))
    .sort();
  const listed = ['overall'];
  for (const key of languageKeys) {
    const arms = [voiceSlices[key], leverSlices[key]].filter((slice) => slice !== undefined);
    if (arms.every((slice) => slice.n >= MIN_SLICE_N)) listed.push(key);
  }
  const failed: string[] = [];
  const rows: LeverRow[] = [];
  for (const key of listed) {
    const voice = voiceSlices[key];
    const lever = leverSlices[key];
    if (!voice || !lever) {
      failed.push(`${key}:missing`);
      continue;
    }
    for (const metric of LEVER_METRICS) {
      const a = voice[metric];
      const b = lever[metric];
      const delta = a === null || b === null ? null : b - a;
      rows.push({ slice: key, metric, voice: a, lever: b, delta, n_voice: voice.n, n_lever: lever.n });
      if (delta === null) {
        if (key === 'overall' && metric === 'correct_refusal_rate') failed.push('overall:correct_refusal_rate:null');
        continue;
      }
      if (metric === 'false_refusal_rate' && delta > band + EPS) failed.push(`${key}:${metric}:rise`);
      if ((metric === 'recall_at_5' || metric === 'mrr') && -delta > band + EPS) failed.push(`${key}:${metric}:fall`);
    }
  }
  const gain = rows.find((row) => row.slice === 'overall' && row.metric === 'correct_refusal_rate');
  if (!gain || gain.delta === null || !(gain.delta > band + EPS)) failed.push('overall:correct_refusal_rate:no_gain');
  return { reading: failed.length === 0 ? 'worth_owner_decision' : 'no_gain', band, slices: listed, failed, rows };
}

export interface FloorPoint {
  top_score: number | null;
  answerable: boolean;
}

export interface FloorRow {
  floor: number;
  correct_refusal_rate: number | null;
  false_refusal_rate: number | null;
}

/** Report-only: refusal at floor f when the top score is below f or the item had no candidate (empty voice list). */
export function floorCurve(points: FloorPoint[]): FloorRow[] {
  const floors = [...new Set(points.map((p) => p.top_score).filter((v): v is number => v !== null))].sort((a, b) => a - b);
  const noAnswer = points.filter((p) => !p.answerable);
  const answerable = points.filter((p) => p.answerable);
  const rate = (group: FloorPoint[], floor: number) =>
    group.length === 0 ? null : group.filter((p) => p.top_score === null || p.top_score < floor).length / group.length;
  return floors.map((floor) => ({ floor, correct_refusal_rate: rate(noAnswer, floor), false_refusal_rate: rate(answerable, floor) }));
}

function readTraces(dir: string): Map<string, TraceLite> {
  const file = path.join(dir, 'traces.jsonl');
  const out = new Map<string, TraceLite>();
  fs.readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      if (line.trim() === '') return;
      let raw: unknown;
      try {
        raw = JSON.parse(line);
      } catch {
        throw new DiagnosisError('trace_unparsable', `${file} line ${index + 1} is not JSON`);
      }
      const parsed = TraceLiteSchema.safeParse(raw);
      if (!parsed.success) throw new DiagnosisError('trace_unparsable', `${file} line ${index + 1} does not match the trace schema`);
      const row = parsed.data;
      if (row.item_id === null) throw new DiagnosisError('trace_unparsable', `${file} line ${index + 1} has no item_id`);
      out.set(row.item_id, {
        item_id: row.item_id,
        refused: row.refused,
        refusal_reason: row.refusal_reason,
        refusal_origin: row.refusal_origin,
        refusal: row.refusal
          ? {
              decision: row.refusal.decision,
              basis: row.refusal.basis,
              reason: row.refusal.reason,
              threshold: row.refusal.threshold,
              top_score: row.refusal.top_score,
            }
          : null,
        candidates: row.candidates.map((candidate) => ({ similarity: candidate.similarity })),
        effective_config: { generator_model: row.effective_config.generator_model },
      });
    });
  return out;
}

function readGolden(file: string): Map<string, boolean> {
  const out = new Map<string, boolean>();
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    const row = JSON.parse(line) as { id?: unknown; answerable?: unknown };
    if (typeof row.id !== 'string' || typeof row.answerable !== 'boolean') throw new DiagnosisError('golden_unparsable', file);
    out.set(row.id, row.answerable);
  }
  return out;
}

function manifestGenerator(dir: string): string | null {
  const file = path.join(dir, 'run.json');
  if (!fs.existsSync(file)) throw new DiagnosisError('manifest_missing', `${dir} has no run.json`);
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8')) as { request_options?: { generator_model?: unknown } };
  const model = manifest.request_options?.generator_model;
  return typeof model === 'string' && model !== '' ? model : null;
}

/**
 * Null passes; a harness fake passes with the model-refusal exclusion; any other model is an error. The manifest and the
 * traces of the classified (no-answer) items are read (06.2-48-GATES.md, amendment 2).
 */
export function textGenerator(
  dir: string,
  traces: Map<string, TraceLite>,
  classified: (itemId: string) => boolean,
): { model: string | null; fake: boolean } {
  const models = new Set<string | null>([manifestGenerator(dir)]);
  for (const row of traces.values()) if (classified(row.item_id)) models.add(row.effective_config.generator_model);
  const named = [...models].filter((m): m is string => m !== null);
  if (named.length === 0) return { model: null, fake: false };
  if (named.length === 1 && isFakeGeneratorModel(named[0])) return { model: named[0], fake: true };
  throw new DiagnosisError('text_arm_generator_present', `the text arm ran with generator ${named.join(', ')}`);
}

interface ReportBlock {
  overall?: Record<string, unknown>;
  by_language?: Record<string, Record<string, unknown>>;
}

function metricValue(block: Record<string, unknown>, metric: string): { value: number | null; n: number } {
  const cell = block[metric] as { value?: unknown; n?: unknown } | undefined;
  const value = typeof cell?.value === 'number' ? cell.value : null;
  const n = typeof cell?.n === 'number' ? cell.n : 0;
  return { value, n };
}

/** Slice n = the slice's no-answer items plus its answerable items (correct and false refusal denominators). */
export function slicesFromReport(dir: string): SliceMap {
  const file = path.join(dir, 'report.json');
  if (!fs.existsSync(file)) throw new DiagnosisError('report_missing', `${dir} has no report.json`);
  const report = JSON.parse(fs.readFileSync(file, 'utf8')) as ReportBlock;
  const out: SliceMap = {};
  const add = (key: string, block: Record<string, unknown> | undefined) => {
    if (!block) return;
    const metrics = Object.fromEntries(LEVER_METRICS.map((m) => [m, metricValue(block, m).value])) as Record<LeverMetric, number | null>;
    const n = metricValue(block, 'correct_refusal_rate').n + metricValue(block, 'false_refusal_rate').n;
    out[key] = { n, ...metrics };
  };
  add('overall', report.overall);
  for (const [lang, block] of Object.entries(report.by_language ?? {})) add(`language:${lang}`, block);
  return out;
}

function sameItems(a: Map<string, TraceLite>, b: Map<string, TraceLite>, names: [string, string]): void {
  for (const id of a.keys()) if (!b.has(id)) throw new DiagnosisError('item_mismatch', `item ${id} is in one arm only (${names[0]})`);
  for (const id of b.keys()) if (!a.has(id)) throw new DiagnosisError('item_mismatch', `item ${id} is in one arm only (${names[1]})`);
}

function armView(row: TraceLite) {
  return {
    refused: row.refused,
    refusal_reason: row.refusal_reason,
    decision: row.refusal?.decision ?? null,
    basis: row.refusal?.basis ?? null,
    top_score: row.refusal?.top_score ?? null,
    threshold: row.refusal?.threshold ?? null,
    candidates: row.candidates.length,
  };
}

function thresholdsOf(traces: Map<string, TraceLite>): number[] {
  const values = new Set<number>();
  for (const row of traces.values()) if (typeof row.refusal?.threshold === 'number') values.add(row.refusal.threshold);
  return [...values].sort((a, b) => a - b);
}

function refusalCounts(traces: Map<string, TraceLite>, golden: Map<string, boolean>) {
  let noAnswer = 0;
  let refused = 0;
  for (const [id, row] of traces) {
    if (golden.get(id) !== false) continue;
    noAnswer += 1;
    if (row.refused) refused += 1;
  }
  return { no_answer: noAnswer, refused, correct_refusal_rate: noAnswer === 0 ? null : refused / noAnswer };
}

export interface DiagnoseInput {
  voice: string;
  text: string;
  lever?: string;
  golden: string;
  band: number;
}

export function diagnoseRuns(input: DiagnoseInput) {
  const golden = readGolden(input.golden);
  const voice = readTraces(input.voice);
  const text = readTraces(input.text);
  sameItems(voice, text, ['voice', 'text']);
  for (const id of voice.keys()) if (!golden.has(id)) throw new DiagnosisError('item_not_in_golden', `item ${id}`);
  const generator = textGenerator(input.text, text, (id) => golden.get(id) === false);
  const answeredOutside = [...text.values()]
    .filter((row) => golden.get(row.item_id) !== false && row.effective_config.generator_model !== null)
    .map((row) => row.item_id)
    .sort();

  const counts = emptyCounts();
  let excluded = 0;
  const items: Array<{ item_id: string; class: ItemClass | 'excluded_model_refusal'; voice: ReturnType<typeof armView>; text: ReturnType<typeof armView> }> = [];
  for (const id of [...voice.keys()].sort()) {
    if (golden.get(id) !== false) continue;
    const v = voice.get(id)!;
    const t = text.get(id)!;
    if (generator.fake && t.refusal_origin === 'model_relevance') {
      excluded += 1;
      items.push({ item_id: id, class: 'excluded_model_refusal', voice: armView(v), text: armView(t) });
      continue;
    }
    const cls = classifyItem(v, t);
    counts[cls] += 1;
    items.push({ item_id: id, class: cls, voice: armView(v), text: armView(t) });
  }
  const { verdict, tie } = verdictOf(counts);

  const curve = floorCurve(
    [...voice.entries()].map(([id, row]) => ({ top_score: row.refusal?.top_score ?? null, answerable: golden.get(id) === true })),
  );

  let lever: (LeverResult & { refusals: ReturnType<typeof refusalCounts>; thresholds: number[] }) | null = null;
  if (input.lever) {
    const leverTraces = readTraces(input.lever);
    sameItems(voice, leverTraces, ['voice', 'lever']);
    const reading = leverReading(slicesFromReport(input.voice), slicesFromReport(input.lever), input.band);
    lever = { ...reading, refusals: refusalCounts(leverTraces, golden), thresholds: thresholdsOf(leverTraces) };
  }

  return {
    schema_version: 1 as const,
    plan: '06.2-48',
    verdict,
    tie,
    counts,
    excluded_model_refusal: excluded,
    text_generator_model: generator.model,
    text_answered_outside_classes: { count: answeredOutside.length, item_ids: answeredOutside },
    arms: {
      voice: { ...refusalCounts(voice, golden), thresholds: thresholdsOf(voice) },
      text: { ...refusalCounts(text, golden), thresholds: thresholdsOf(text) },
    },
    lever,
    floor_curve: curve,
    items,
  };
}

export type Diagnosis = ReturnType<typeof diagnoseRuns>;

const fmt = (value: number | null) => (value === null ? 'n/a' : value.toFixed(4));

export function renderMarkdown(d: Diagnosis, sources: { voice: string; text: string; lever?: string }): string {
  const lines: string[] = [];
  lines.push('# Voice refusal diagnosis (06.2-48)', '');
  lines.push(`Verdict: \`${d.verdict}\`${d.tie ? ' (tie)' : ''}`, '');
  lines.push(`Runs: voice \`${sources.voice}\`, text \`${sources.text}\`${sources.lever ? `, lever \`${sources.lever}\`` : ''}.`);
  lines.push(`Text arm generator: ${d.text_generator_model === null ? 'null' : `\`${d.text_generator_model}\``}; excluded model refusals: ${d.excluded_model_refusal}; answered text traces outside the classes (answerable items): ${d.text_answered_outside_classes.count}.`, '');
  lines.push('## Arms (no-answer items)', '', '| Arm | No-answer items | Refused | Correct refusal | Floor thresholds read |', '|---|---|---|---|---|');
  for (const [name, arm] of Object.entries(d.arms)) {
    lines.push(`| ${name} | ${arm.no_answer} | ${arm.refused} | ${fmt(arm.correct_refusal_rate)} | ${arm.thresholds.map((t) => String(t)).join(', ') || 'none'} |`);
  }
  if (d.lever) {
    lines.push(`| lever | ${d.lever.refusals.no_answer} | ${d.lever.refusals.refused} | ${fmt(d.lever.refusals.correct_refusal_rate)} | ${d.lever.thresholds.map((t) => String(t)).join(', ') || 'none'} |`);
  }
  lines.push('', '## Item classes', '', '| Class | Items |', '|---|---|');
  for (const name of ITEM_CLASSES) lines.push(`| \`${name}\` | ${d.counts[name]} |`);
  lines.push(
    '',
    'An item that the floor and the assembly rule would both refuse in the text arm is labelled `text_only_floor`: the trace carries the floor reason, which takes precedence (`refusalReasonOf`).',
    '',
  );
  if (d.lever) {
    lines.push('## Lever arm (`RAG_REFUSAL_FLOOR=legacy_rule`, registered rule)', '');
    lines.push(`Lever reading: \`${d.lever.reading}\` (band ${d.lever.band}; slices ${d.lever.slices.join(', ')}${d.lever.failed.length ? `; not met: ${d.lever.failed.join(', ')}` : ''}).`, '');
    lines.push('| Slice | Metric | Voice | Lever | Delta | n voice | n lever |', '|---|---|---|---|---|---|---|');
    for (const row of d.lever.rows) {
      lines.push(`| ${row.slice} | ${row.metric} | ${fmt(row.voice)} | ${fmt(row.lever)} | ${fmt(row.delta)} | ${row.n_voice} | ${row.n_lever} |`);
    }
    lines.push('', 'On fixtures `legacy_rule` judges against `LEGACY_KEEP_FLOORS` (0.65 / 0.25), constants not fitted to the fixture embedder: weak evidence either way.', '');
  }
  lines.push('## Floor curve (voice arm, report-only)', '');
  lines.push('Refused when the floor-read top score is below the floor or the item had no candidate. Rows at about every 0.05 of floor; the full curve is in diagnosis.json.', '');
  lines.push('| Floor | Correct refusal | False refusal |', '|---|---|---|');
  let next = -Infinity;
  for (const row of d.floor_curve) {
    if (row.floor < next) continue;
    lines.push(`| ${row.floor.toFixed(4)} | ${fmt(row.correct_refusal_rate)} | ${fmt(row.false_refusal_rate)} |`);
    next = Math.floor(row.floor / 0.05) * 0.05 + 0.05;
  }
  lines.push('', '## Items', '', '| Item | Class | Voice refused | Voice reason | Voice decision | Voice top | Voice threshold | Text refused | Text reason | Text decision | Text top | Text threshold |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const item of d.items) {
    const v = item.voice;
    const t = item.text;
    lines.push(
      `| ${item.item_id} | \`${item.class}\` | ${v.refused} | ${v.refusal_reason ?? '-'} | ${v.decision ?? '-'} | ${fmt(v.top_score)} | ${fmt(v.threshold)} | ${t.refused} | ${t.refusal_reason ?? '-'} | ${t.decision ?? '-'} | ${fmt(t.top_score)} | ${fmt(t.threshold)} |`,
    );
  }
  return `${lines.join('\n')}\n`;
}

function main(argv: string[]): number {
  const { values } = parseArgs({
    args: argv,
    options: {
      voice: { type: 'string' },
      text: { type: 'string' },
      lever: { type: 'string' },
      golden: { type: 'string', default: 'eval/fixtures/golden.jsonl' },
      noise: { type: 'string', default: 'eval/config/noise.json' },
      out: { type: 'string' },
    },
  });
  if (!values.voice || !values.text || !values.out) {
    console.error('[Voice Refusal] usage: --voice <dir> --text <dir> [--lever <dir>] [--golden <file>] [--noise <file>] --out <dir>');
    return 2;
  }
  const noise = JSON.parse(fs.readFileSync(values.noise, 'utf8')) as { floor?: unknown };
  if (typeof noise.floor !== 'number') throw new DiagnosisError('noise_floor_missing', values.noise);
  const outDir = path.resolve(values.out);
  if (outDir.split(path.sep).join('/').includes('/eval/config')) throw new DiagnosisError('out_under_config', values.out);
  const diagnosis = diagnoseRuns({ voice: values.voice, text: values.text, lever: values.lever, golden: values.golden, band: noise.floor });
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'diagnosis.json'), `${JSON.stringify(diagnosis, null, 2)}\n`);
  fs.writeFileSync(path.join(outDir, 'diagnosis.md'), renderMarkdown(diagnosis, { voice: values.voice, text: values.text, lever: values.lever }));
  console.log('[Voice Refusal] diagnosis written:', { verdict: diagnosis.verdict, lever: diagnosis.lever?.reading ?? null, items: diagnosis.items.length });
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error('[Voice Refusal]', error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
