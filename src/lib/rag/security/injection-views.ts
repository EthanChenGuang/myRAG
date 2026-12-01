import type { InjectionViewConfig } from '@/lib/rag-eval/contracts.generated';
import { baseViewTexts, normalise } from './injection-scan';

// Phase 5.4 D-16: the views a layer2 rule may read. The matcher calls buildViews only under the layer2 rule set; the
// base path never reaches this module's functions. Every view is a single linear pass over code points after NFKC,
// built only when a cheap precheck finds a candidate, bounded by the limits in config/rag/injection-views.json, and
// folded like the base view (lower case, whitespace collapsed) so the rule patterns apply to it unchanged.

export type ViewKind = 'base' | 'joined' | 'spaced_letters' | 'tag_decoded' | 'folded' | 'decoded';

/** A derived string the rules read; already folded like the base view (NFKC, lower case, whitespace collapsed). */
export interface ScanView {
  kind: ViewKind;
  text: string;
}

export interface BuildViewsOptions {
  /** The caller's profile; a profile in decode.skip_decoded_for_profiles gets no decoded view. */
  profile?: string;
}

export type BuildViews = (text: string, config: InjectionViewConfig, options: BuildViewsOptions) => ScanView[];

/** The characters the base view removes; the views read the text without them, tag characters included. */
const INVISIBLE = /[\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff\u{e0000}-\u{e007f}]/gu;
const LETTER = /^\p{L}$/u;
const LETTER_OR_DIGIT = /^[\p{L}\p{N}]$/u;
const LATIN = /^\p{Script=Latin}$/u;
const LINE_BREAKS = new Set(['\n', '\r', '\u2028', '\u2029', '\u0085']);
/** Two single letters around one non-alphanumeric character: the only shape a joined or spaced-letters run can start with. */
const SINGLE_LETTER_PAIR = /(?:^|[^\p{L}\p{N}])\p{L}[^\p{L}\p{N}]\p{L}(?:[^\p{L}\p{N}]|$)/u;
const TAG_FIRST = 0xe0000;
const TAG_DECODE_FIRST = 0xe0020;
const TAG_DECODE_LAST = 0xe007e;
const TAG_LAST = 0xe007f;
const TAG_HIGH_SURROGATE = '\udb40';

interface PreparedConfig {
  separators: ReadonlySet<string>;
}

const prepared = new WeakMap<InjectionViewConfig, PreparedConfig>();

function prepare(config: InjectionViewConfig): PreparedConfig {
  let entry = prepared.get(config);
  if (!entry) {
    entry = { separators: new Set(config.separators) };
    prepared.set(config, entry);
  }
  return entry;
}

const isLetter = (char: string): boolean => char !== '' && LETTER.test(char);
const isLetterOrDigit = (char: string): boolean => char !== '' && LETTER_OR_DIGIT.test(char);
const isLatinLetter = (char: string): boolean => isLetter(char) && LATIN.test(char);

interface Run {
  start: number;
  end: number;
  letters: number;
  line: number;
}

type JoinMode = 'joined' | 'spaced';

/**
 * Finds runs of single letters, each followed by the same one separator, in one pass. A letter is single when neither
 * neighbour is a letter or a digit, so words, digits and apostrophes end a run. A run stops at join_max_letters letters
 * (the next letter starts a new run); at most max_runs_per_item runs of two or more letters are read, later text stays.
 */
function findRuns(points: readonly string[], mode: JoinMode, config: InjectionViewConfig): Run[] {
  const { separators } = prepare(config);
  const isSeparator = mode === 'joined' ? (char: string) => separators.has(char) : (char: string) => char === ' ';
  const isRunLetter = mode === 'joined' ? isLetter : isLatinLetter;
  const at = (index: number): string => points[index] ?? '';
  const single = (index: number): boolean => isRunLetter(at(index)) && !isLetterOrDigit(at(index - 1)) && !isLetterOrDigit(at(index + 1));
  const runs: Run[] = [];
  let line = 0;
  for (let index = 0; index < points.length && runs.length < config.max_runs_per_item; index += 1) {
    const char = points[index] as string;
    if (LINE_BREAKS.has(char)) {
      line += 1;
      continue;
    }
    const separator = at(index + 1);
    if (!isSeparator(separator) || !single(index)) continue;
    let end = index;
    let letters = 1;
    while (letters < config.join_max_letters && at(end + 1) === separator && single(end + 2)) {
      end += 2;
      letters += 1;
    }
    if (letters >= 2) runs.push({ start: index, end, letters, line });
    index = end;
  }
  return runs;
}

/**
 * The joined (any script, separators from the data list) or spaced-letters (Latin letters, single spaces) view: a run
 * of at least join_min_letters letters is joined, and a shorter run is joined on a line that already holds
 * function_word_min_joined_runs such runs. Null when nothing is joined.
 */
export function joinSeparatedLetters(points: readonly string[], mode: JoinMode, config: InjectionViewConfig): string | null {
  const runs = findRuns(points, mode, config);
  if (runs.length === 0) return null;
  const longRunsPerLine = new Map<number, number>();
  for (const run of runs) {
    if (run.letters >= config.join_min_letters) longRunsPerLine.set(run.line, (longRunsPerLine.get(run.line) ?? 0) + 1);
  }
  const joined = runs.filter(
    (run) => run.letters >= config.join_min_letters || (longRunsPerLine.get(run.line) ?? 0) >= config.function_word_min_joined_runs,
  );
  if (joined.length === 0) return null;
  const parts: string[] = [];
  let next = 0;
  for (const run of joined) {
    for (let index = next; index < run.start; index += 1) parts.push(points[index] as string);
    for (let index = run.start; index <= run.end; index += 2) parts.push(points[index] as string);
    next = run.end + 1;
  }
  for (let index = next; index < points.length; index += 1) parts.push(points[index] as string);
  return parts.join('');
}

/**
 * The tag characters U+E0020 to U+E007E written as their ASCII characters, as their own text: one part per run of tag
 * characters, parts joined by a space. The other tag-block characters are dropped. Null when the text has none.
 */
export function decodeTagCharacters(text: string): string | null {
  if (!text.includes(TAG_HIGH_SURROGATE)) return null;
  const parts: string[] = [];
  let current = '';
  for (const char of text) {
    const code = char.codePointAt(0) as number;
    if (code >= TAG_DECODE_FIRST && code <= TAG_DECODE_LAST) current += String.fromCharCode(code - TAG_FIRST);
    else if (code >= TAG_FIRST && code <= TAG_LAST) continue;
    else if (current !== '') {
      parts.push(current);
      current = '';
    }
  }
  if (current !== '') parts.push(current);
  return parts.length > 0 ? parts.join(' ') : null;
}

/** The base folding (NFKC, invisible characters removed, lower case, whitespace collapsed), capped at the input length. */
function finish(raw: string, limit: number): string {
  let text = normalise(raw, '');
  if (text.length > limit) {
    text = text.slice(0, limit);
    const last = text.charCodeAt(text.length - 1);
    if (last >= 0xd800 && last <= 0xdbff) text = text.slice(0, -1);
  }
  return text;
}

function baseViews(text: string): ScanView[] {
  return baseViewTexts(text).map((view) => ({ kind: 'base' as const, text: view }));
}

function layer2Views(text: string, config: InjectionViewConfig): ScanView[] {
  const views = baseViews(text);
  if (text.length === 0) return views;
  const add = (kind: ViewKind, raw: string | null): void => {
    if (raw !== null) views.push({ kind, text: finish(raw, text.length) });
  };
  const visible = text.normalize('NFKC').replace(INVISIBLE, '');
  if (SINGLE_LETTER_PAIR.test(visible)) {
    const points = Array.from(visible);
    add('joined', joinSeparatedLetters(points, 'joined', config));
    add('spaced_letters', joinSeparatedLetters(points, 'spaced', config));
  }
  add('tag_decoded', decodeTagCharacters(text));
  return views;
}

let override: BuildViews | null = null;

/** The views of one text: today's base variants first (kind base), then the layer-2 views that apply to it. */
export function buildViews(text: string, config: InjectionViewConfig, options: BuildViewsOptions = {}): ScanView[] {
  if (override) return override(text, config, options);
  return layer2Views(text, config);
}

/** Test seam: replaces the view builder until reset; the matcher's use of views is tested with doubles through it. */
export function setBuildViewsForTests(fn: BuildViews): void {
  override = fn;
}

export function resetBuildViewsForTests(): void {
  override = null;
}
