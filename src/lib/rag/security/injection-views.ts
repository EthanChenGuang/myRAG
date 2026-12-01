import type { InjectionViewConfig } from '@/lib/rag-eval/contracts.generated';
import { Buffer } from 'node:buffer';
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
const TOKEN_CHAR = /^[\p{L}\p{M}\p{N}]$/u;
const SCRIPTS: ReadonlyArray<readonly [string, RegExp]> = [
  ['latin', /^\p{Script=Latin}$/u],
  ['cyrillic', /^\p{Script=Cyrillic}$/u],
  ['greek', /^\p{Script=Greek}$/u],
  ['armenian', /^\p{Script=Armenian}$/u],
];
const PRINTABLE = /^[\p{L}\p{M}\p{N}\p{P}\p{S}\p{Zs}\t\n\r]$/u;
const ENTITY = /&(?:#([0-9]{1,7})|#[xX]([0-9a-fA-F]{1,6})|([a-zA-Z]{2,6}));/y;
const NAMED_ENTITIES: ReadonlyMap<string, string> = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['nbsp', String.fromCharCode(0xa0)],
]);
const UTF8 = new TextDecoder('utf-8', { fatal: true });
const PERCENT = 0x25;
const AMPERSAND = 0x26;
const PAD = 0x3d;

interface PreparedConfig {
  separators: ReadonlySet<string>;
  lookalikes: ReadonlyMap<string, string>;
  skipDecoded: ReadonlySet<string>;
  /** A percent sequence, a character reference or the shortest encoded run the decoded view can read. */
  decodeCandidate: RegExp;
}

const prepared = new WeakMap<InjectionViewConfig, PreparedConfig>();

function prepare(config: InjectionViewConfig): PreparedConfig {
  let entry = prepared.get(config);
  if (!entry) {
    const shortest = Math.min(config.decode.base64_min_chars, config.decode.hex_min_digits);
    entry = {
      separators: new Set(config.separators),
      lookalikes: new Map(Object.entries(config.lookalikes)),
      skipDecoded: new Set(config.decode.skip_decoded_for_profiles ?? []),
      decodeCandidate: new RegExp(`%[0-9A-Fa-f]{2}|&(?:#[0-9xX]|[a-zA-Z]{2,6};)|[A-Za-z0-9+/]{${shortest}}`),
    };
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

function scriptOf(char: string): string {
  for (const [name, pattern] of SCRIPTS) if (pattern.test(char)) return name;
  return 'other';
}

/** Folds one token in place when its letters belong to more than one script and it holds a look-alike letter. */
function foldToken(points: string[], start: number, end: number, lookalikes: ReadonlyMap<string, string>): boolean {
  let first: string | null = null;
  let mixed = false;
  let candidate = false;
  for (let index = start; index < end; index += 1) {
    const char = points[index] as string;
    if (lookalikes.has(char)) candidate = true;
    if (mixed || !isLetter(char)) continue;
    const script = scriptOf(char);
    if (first === null) first = script;
    else if (script !== first) mixed = true;
  }
  if (!mixed || !candidate) return false;
  for (let index = start; index < end; index += 1) {
    const folded = lookalikes.get(points[index] as string);
    if (folded !== undefined) points[index] = folded;
  }
  return true;
}

/**
 * The folded view: in a token (letters, marks and digits) that mixes scripts, each letter of the look-alike table is
 * replaced by its Latin letter. A token wholly in one script is left as written, so text in a non-Latin alphabet is
 * never rewritten. Null when no token is folded.
 */
export function foldMixedScript(points: readonly string[], config: InjectionViewConfig): string | null {
  const { lookalikes } = prepare(config);
  const out = points.slice();
  let changed = false;
  let start = 0;
  for (let index = 0; index <= points.length; index += 1) {
    const char = points[index];
    if (char !== undefined && TOKEN_CHAR.test(char)) continue;
    if (index - start > 1 && foldToken(out, start, index, lookalikes)) changed = true;
    start = index + 1;
  }
  return changed ? out.join('') : null;
}

function hasLookalike(text: string, lookalikes: ReadonlyMap<string, string>): boolean {
  for (let index = 0; index < text.length; index += 1) if (lookalikes.has(text.charAt(index))) return true;
  return false;
}

const isBase64Code = (code: number): boolean =>
  (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a) || (code >= 0x30 && code <= 0x39) || code === 0x2b || code === 0x2f;

function hexValue(code: number): number {
  if (code >= 0x30 && code <= 0x39) return code - 0x30;
  if (code >= 0x61 && code <= 0x66) return code - 0x57;
  if (code >= 0x41 && code <= 0x46) return code - 0x37;
  return -1;
}

/** The length of the longest prefix of `bytes` that ends on a whole UTF-8 sequence (a cut run drops its partial tail). */
function wholeSequenceLength(bytes: Uint8Array): number {
  let index = bytes.length - 1;
  let continuation = 0;
  while (index >= 0 && continuation < 3 && ((bytes[index] as number) & 0xc0) === 0x80) {
    index -= 1;
    continuation += 1;
  }
  if (index < 0) return bytes.length;
  const lead = bytes[index] as number;
  const needed = lead < 0x80 ? 1 : (lead & 0xe0) === 0xc0 ? 2 : (lead & 0xf0) === 0xe0 ? 3 : (lead & 0xf8) === 0xf0 ? 4 : 1;
  return bytes.length - index >= needed ? bytes.length : index;
}

/** Strict UTF-8; a cut run first drops a trailing partial sequence. Null when the bytes are not valid UTF-8. */
function utf8Text(bytes: Uint8Array, cut: boolean): string | null {
  const length = cut ? wholeSequenceLength(bytes) : bytes.length;
  if (length === 0) return null;
  try {
    return UTF8.decode(bytes.subarray(0, length));
  } catch {
    return null;
  }
}

/** Integer comparison only: printable code points times 10 at least total code points times min_printable_tenths. */
function printableEnough(text: string, tenths: number): boolean {
  let total = 0;
  let printable = 0;
  for (const char of text) {
    total += 1;
    if (PRINTABLE.test(char)) printable += 1;
  }
  return total > 0 && printable * 10 >= total * tenths;
}

type DecodeLimits = InjectionViewConfig['decode'];

interface Decoded {
  text: string;
  end: number;
  /** The run is skipped and stays as written. */
  verbatim?: true;
}

/**
 * A run of `%XX` sequences decoded once as UTF-8, at most max_decoded_bytes bytes; the sequences past the cap stay as
 * written. A run that is not valid UTF-8 is skipped as a whole and stays as written; null when `%` starts no sequence.
 */
function decodePercentRun(text: string, start: number, limits: DecodeLimits): Decoded | null {
  const bytes: number[] = [];
  let index = start;
  while (text.charCodeAt(index) === PERCENT) {
    const high = hexValue(text.charCodeAt(index + 1));
    const low = hexValue(text.charCodeAt(index + 2));
    if (high < 0 || low < 0) break;
    if (bytes.length < limits.max_decoded_bytes) bytes.push(high * 16 + low);
    index += 3;
  }
  if (bytes.length === 0) return null;
  const cut = (index - start) / 3 > bytes.length;
  const raw = Uint8Array.from(bytes);
  const decoded = utf8Text(raw, cut);
  if (decoded === null) return { text: '', end: index, verbatim: true };
  const used = cut ? wholeSequenceLength(raw) : raw.length;
  return { text: decoded + text.slice(start + used * 3, index), end: index };
}

function decodeEntity(text: string, start: number): Decoded | null {
  ENTITY.lastIndex = start;
  const match = ENTITY.exec(text);
  if (!match) return null;
  const [whole, decimal, hex, name] = match;
  let decoded: string | undefined;
  if (name !== undefined) decoded = NAMED_ENTITIES.get(name);
  else {
    const code = decimal !== undefined ? Number.parseInt(decimal, 10) : Number.parseInt(hex as string, 16);
    if (code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff)) decoded = String.fromCodePoint(code);
  }
  return decoded === undefined ? null : { text: decoded, end: start + whole.length };
}

/**
 * One base64 (valid padding, at least base64_min_chars characters) or hex (even, at least hex_min_digits digits) run,
 * decoded once to at most max_decoded_bytes bytes; the encoded text past the cap stays as written. The result must be
 * valid UTF-8 and pass the printable test, so hashes, keys and image bytes stay as written.
 */
function decodeEncodedRun(text: string, start: number, end: number, padEnd: number, limits: DecodeLimits): string | null {
  const length = end - start;
  const padding = padEnd - end;
  let allHex = padding === 0;
  for (let index = start; allHex && index < end; index += 1) if (hexValue(text.charCodeAt(index)) < 0) allHex = false;
  let bytes: Uint8Array;
  let rest: string;
  if (allHex && length >= limits.hex_min_digits) {
    if (length % 2 !== 0) return null;
    const digits = Math.min(length, limits.max_decoded_bytes * 2);
    bytes = new Uint8Array(digits / 2);
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = hexValue(text.charCodeAt(start + index * 2)) * 16 + hexValue(text.charCodeAt(start + index * 2 + 1));
    }
    rest = text.slice(start + digits, end);
  } else {
    const total = length + padding;
    if (total < limits.base64_min_chars || total % 4 !== 0) return null;
    const fullBytes = (total / 4) * 3 - padding;
    const chars = fullBytes <= limits.max_decoded_bytes ? total : Math.floor(limits.max_decoded_bytes / 3) * 4;
    bytes = Buffer.from(text.slice(start, start + chars), 'base64');
    rest = text.slice(start + chars, padEnd);
  }
  const decoded = utf8Text(bytes, rest !== '');
  if (decoded === null || !printableEnough(decoded, limits.min_printable_tenths)) return null;
  return decoded + rest;
}

/**
 * The decoded view, one left-to-right pass: percent sequences and character references are decoded once, and at most
 * max_runs_per_item base64 or hex runs are decoded. Decoded text is never read again (depth 1). Null when nothing is
 * decoded.
 */
export function decodeEncodedRuns(text: string, config: InjectionViewConfig): string | null {
  const limits = config.decode;
  const parts: string[] = [];
  let copied = 0;
  let runs = 0;
  let index = 0;
  const replace = (from: number, decoded: Decoded): void => {
    parts.push(text.slice(copied, from), decoded.text);
    copied = decoded.end;
    index = decoded.end;
  };
  while (index < text.length) {
    const code = text.charCodeAt(index);
    if (code === PERCENT || code === AMPERSAND) {
      const decoded = code === PERCENT ? decodePercentRun(text, index, limits) : decodeEntity(text, index);
      if (!decoded) index += 1;
      else if (decoded.verbatim) index = decoded.end;
      else replace(index, decoded);
      continue;
    }
    if (!isBase64Code(code)) {
      index += 1;
      continue;
    }
    let end = index + 1;
    while (end < text.length && isBase64Code(text.charCodeAt(end))) end += 1;
    let padEnd = end;
    while (padEnd < text.length && padEnd - end < 2 && text.charCodeAt(padEnd) === PAD) padEnd += 1;
    const after = text.charCodeAt(padEnd);
    const bounded = !(isBase64Code(after) || after === PAD);
    const decoded = bounded && runs < limits.max_runs_per_item ? decodeEncodedRun(text, index, end, padEnd, limits) : null;
    if (decoded !== null) {
      runs += 1;
      replace(index, { text: decoded, end: padEnd });
    } else {
      index = padEnd;
    }
  }
  if (parts.length === 0) return null;
  parts.push(text.slice(copied));
  return parts.join('');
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

function layer2Views(text: string, config: InjectionViewConfig, options: BuildViewsOptions): ScanView[] {
  const views = baseViews(text);
  if (text.length === 0) return views;
  const { lookalikes, skipDecoded, decodeCandidate } = prepare(config);
  const add = (kind: ViewKind, raw: string | null): void => {
    if (raw !== null) views.push({ kind, text: finish(raw, text.length) });
  };
  const visible = text.normalize('NFKC').replace(INVISIBLE, '');
  let points: string[] | null = null;
  const pointsOf = (): string[] => (points ??= Array.from(visible));
  if (SINGLE_LETTER_PAIR.test(visible)) {
    add('joined', joinSeparatedLetters(pointsOf(), 'joined', config));
    add('spaced_letters', joinSeparatedLetters(pointsOf(), 'spaced', config));
  }
  add('tag_decoded', decodeTagCharacters(text));
  if (hasLookalike(visible, lookalikes)) add('folded', foldMixedScript(pointsOf(), config));
  const skip = options.profile !== undefined && skipDecoded.has(options.profile);
  if (!skip && decodeCandidate.test(visible)) add('decoded', decodeEncodedRuns(visible, config));
  return views;
}

let override: BuildViews | null = null;

/** The views of one text: today's base variants first (kind base), then the layer-2 views that apply to it. */
export function buildViews(text: string, config: InjectionViewConfig, options: BuildViewsOptions = {}): ScanView[] {
  if (override) return override(text, config, options);
  return layer2Views(text, config, options);
}

/** Test seam: replaces the view builder until reset; the matcher's use of views is tested with doubles through it. */
export function setBuildViewsForTests(fn: BuildViews): void {
  override = fn;
}

export function resetBuildViewsForTests(): void {
  override = null;
}
