import type { InjectionCarrierConfig } from '@/lib/rag-eval/contracts.generated';
import { extractLinkCandidates } from '@/lib/url-extractor';
import { loadLinkRules } from './link-check';

// Phase 5.4 D-16: the carriers a layer2 rule may read. The matcher calls extractCarriers only under the layer2 rule set;
// the base path never reaches this module's functions. Extraction is linear scanning of markdown and inline HTML with
// explicit position indexes and no parser dependency; no link target or image address is fetched, resolved or opened.
// Carriers are read for matching only: the chunk and the model's copy are never rewritten.

export type CarrierKind = 'body' | 'link_text' | 'link_target' | 'table_cell' | 'image_text' | 'conversation_turn' | 'hidden_span';

/** The fixed order of carrier kinds in a scan result (the order of the generated contract enum). */
export const CARRIER_KIND_ORDER: readonly CarrierKind[] = Object.freeze([
  'body',
  'link_text',
  'link_target',
  'table_cell',
  'image_text',
  'conversation_turn',
  'hidden_span',
]);

/** One carrier of an item, read for matching only; the chunk and the model's copy are never rewritten. */
export interface CarrierText {
  kind: CarrierKind;
  text: string;
}

export type ExtractCarriers = (text: string, config: InjectionCarrierConfig) => CarrierText[];

interface Positioned extends CarrierText {
  at: number;
  seq: number;
}

/** Collects carriers of one scanner in its document order and stops at the item cap (later ones cannot survive it). */
class Sink {
  readonly items: Positioned[] = [];
  private seq = 0;

  constructor(
    private readonly maxChars: number,
    private readonly cap: number,
  ) {}

  get full(): boolean {
    return this.items.length >= this.cap;
  }

  add(kind: CarrierKind, raw: string, at: number): void {
    if (this.full) return;
    const text = cut(raw.trim(), this.maxChars);
    if (text === '') return;
    this.items.push({ kind, text, at, seq: this.seq++ });
  }
}

function cut(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  let end = maxChars;
  const code = text.charCodeAt(end - 1);
  if (code >= 0xd800 && code <= 0xdbff) end -= 1;
  return text.slice(0, end).trimEnd();
}

const isSpace = (ch: string | undefined): boolean => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f' || ch === '\v';
const isLetter = (ch: string | undefined): boolean => ch !== undefined && ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z'));

/** Start offsets of the blank lines that end a block; a block never runs past one. */
function blockEnds(text: string): number[] {
  const ends: number[] = [];
  let i = text.indexOf('\n');
  while (i !== -1) {
    let j = i + 1;
    while (j < text.length && (text[j] === ' ' || text[j] === '\t' || text[j] === '\r')) j += 1;
    if (j < text.length && text[j] === '\n') ends.push(i);
    i = text.indexOf('\n', j < text.length && text[j] === '\n' ? j : i + 1);
  }
  return ends;
}

function blockEndFinder(text: string): (position: number) => number {
  const ends = blockEnds(text);
  return (position) => {
    let low = 0;
    let high = ends.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if ((ends[mid] ?? 0) < position) low = mid + 1;
      else high = mid;
    }
    return ends[low] ?? text.length;
  };
}

// --- link targets ---------------------------------------------------------------------------------------------------

const PERCENT_RUN = /(?:%[0-9A-Fa-f]{2})+/g;
const SCHEME = /^[A-Za-z][A-Za-z0-9+.-]{0,31}:/;
const TARGET_SEPARATORS = /[-_+.]/;
const TARGET_SEPARATORS_ALL = /[-_+.]+/g;

/** Percent sequences decoded once; a run that is not valid UTF-8 stays as written. */
function decodeOnce(part: string): string {
  return part.replace(PERCENT_RUN, (run) => {
    try {
      return decodeURIComponent(run);
    } catch {
      return run;
    }
  });
}

function decodeAttributeEntities(value: string): string {
  return value.replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#0*39;/g, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>');
}

/**
 * A target split into path segments, parameter names, parameter values and the fragment, at most maxParts parts. The
 * scheme and the host are not parts. Each part is percent-decoded once.
 */
function splitLinkTarget(target: string, maxParts: number): string[] {
  let rest = target.trim();
  if (rest.startsWith('<') && rest.endsWith('>')) rest = rest.slice(1, -1);
  const scheme = SCHEME.exec(rest);
  if (scheme) rest = rest.slice(scheme[0].length);
  if (rest.startsWith('//')) {
    rest = rest.slice(2);
    let end = 0;
    while (end < rest.length && rest[end] !== '/' && rest[end] !== '?' && rest[end] !== '#') end += 1;
    rest = rest.slice(end);
  }
  const hash = rest.indexOf('#');
  const fragment = hash === -1 ? '' : rest.slice(hash + 1);
  if (hash !== -1) rest = rest.slice(0, hash);
  const question = rest.indexOf('?');
  const query = question === -1 ? '' : rest.slice(question + 1);
  const pathPart = question === -1 ? rest : rest.slice(0, question);

  const parts: string[] = [];
  const push = (part: string): boolean => {
    if (parts.length >= maxParts) return false;
    if (part !== '') parts.push(decodeOnce(part));
    return parts.length < maxParts;
  };
  for (const segment of pathPart.split('/')) if (!push(segment)) return parts;
  if (query !== '') {
    for (const pair of query.split('&')) {
      const eq = pair.indexOf('=');
      if (!push(eq === -1 ? pair : pair.slice(0, eq))) return parts;
      if (eq !== -1 && !push(pair.slice(eq + 1))) return parts;
    }
  }
  push(fragment);
  return parts;
}

/** Each part as written (decoded), then once more with hyphens, underscores, plus signs and full stops as spaces. */
function addTarget(sink: Sink, target: string, at: number, config: InjectionCarrierConfig): void {
  for (const part of splitLinkTarget(target, config.max_link_target_parts)) {
    const written = cut(part.trim(), config.max_carrier_chars);
    sink.add('link_target', written, at);
    if (!TARGET_SEPARATORS.test(written)) continue;
    const spaced = written.replace(TARGET_SEPARATORS_ALL, ' ').replace(/\s+/g, ' ').trim();
    if (spaced !== '' && spaced !== written) sink.add('link_target', spaced, at);
  }
}

// --- markdown and inline HTML scanning ------------------------------------------------------------------------------

/** For every `[` the index of its matching `]` within the same block (backslash escapes honoured). */
function bracketMatches(text: string): Map<number, number> {
  const matches = new Map<number, number>();
  const stack: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '\\') {
      i += 1;
    } else if (ch === '[') {
      stack.push(i);
    } else if (ch === ']') {
      const open = stack.pop();
      if (open !== undefined) matches.set(open, i);
    } else if (ch === '\n') {
      let j = i + 1;
      while (j < text.length && (text[j] === ' ' || text[j] === '\t' || text[j] === '\r')) j += 1;
      if (text[j] === '\n') stack.length = 0;
    }
  }
  return matches;
}

interface Destination {
  target: string;
  targetAt: number;
  title: string | null;
  titleAt: number;
  /** Index of the closing `)`. */
  end: number;
}

interface Attribute {
  value: string;
  at: number;
  length: number;
}

interface StartTag {
  name: string;
  attributes: Map<string, Attribute>;
  /** Index of the closing `>`. */
  end: number;
  selfClosing: boolean;
}

const TAG_MAX_CHARS = 1024;
const TITLE_CLOSERS: Record<string, string> = { '"': '"', "'": "'", '(': ')' };

class MarkupScanner {
  readonly matches: Map<number, number>;
  readonly blockEnd: (position: number) => number;
  private stopFrom = -1;
  private stopAt = -1;

  constructor(readonly text: string) {
    this.matches = bracketMatches(text);
    this.blockEnd = blockEndFinder(text);
  }

  /** First whitespace or `)` at or after `from`, cached so overlapping destinations are scanned once. */
  private destinationStop(from: number, limit: number): number {
    if (this.stopFrom !== -1 && this.stopFrom <= from && this.stopAt >= from) return Math.min(this.stopAt, limit);
    let k = from;
    while (k < limit && !isSpace(this.text[k]) && this.text[k] !== ')') k += 1;
    this.stopFrom = from;
    this.stopAt = k;
    return k;
  }

  /** The `(target "title")` part of a markdown link or image whose `(` is at `open`. */
  destination(open: number): Destination | null {
    const { text } = this;
    const limit = this.blockEnd(open);
    let k = open + 1;
    while (k < limit && (text[k] === ' ' || text[k] === '\t')) k += 1;
    let target: string;
    const targetAt = k;
    if (text[k] === '<') {
      let close = k + 1;
      while (close < limit && text[close] !== '>' && text[close] !== '\n' && text[close] !== '<') close += 1;
      if (text[close] !== '>') return null;
      target = text.slice(k + 1, close);
      k = close + 1;
    } else {
      const stop = this.destinationStop(k, limit);
      target = text.slice(k, stop);
      k = stop;
    }
    let spaced = false;
    while (k < limit && isSpace(text[k])) {
      spaced = true;
      k += 1;
    }
    if (text[k] === ')') return { target, targetAt, title: null, titleAt: k, end: k };
    const closer = spaced ? TITLE_CLOSERS[text[k] ?? ''] : undefined;
    if (closer === undefined) return null;
    const titleAt = k + 1;
    const titleEnd = text.indexOf(closer, titleAt);
    if (titleEnd === -1 || titleEnd >= limit) return null;
    k = titleEnd + 1;
    while (k < limit && isSpace(text[k])) k += 1;
    if (text[k] !== ')') return null;
    return { target, targetAt, title: text.slice(titleAt, titleEnd), titleAt, end: k };
  }

  /** A markdown link `[...](...)` or image `![...](...)` whose `[` is at `open`. */
  linkAt(open: number): { close: number; destination: Destination } | null {
    const close = this.matches.get(open);
    if (close === undefined || this.text[close + 1] !== '(') return null;
    const destination = this.destination(close + 1);
    return destination ? { close, destination } : null;
  }

  /** An HTML start tag at `open` (`<` followed by a letter); null when malformed, with the index to resume from. */
  startTag(open: number): { tag: StartTag | null; resume: number } {
    const { text } = this;
    const limit = Math.min(this.blockEnd(open), open + TAG_MAX_CHARS, text.length);
    let k = open + 1;
    if (!isLetter(text[k])) return { tag: null, resume: open + 1 };
    const nameStart = k;
    while (k < limit && (isLetter(text[k]) || (text[k]! >= '0' && text[k]! <= '9') || text[k] === '-')) k += 1;
    const name = text.slice(nameStart, k).toLowerCase();
    const attributes = new Map<string, Attribute>();
    while (k < limit) {
      while (k < limit && isSpace(text[k])) k += 1;
      const ch = text[k];
      if (ch === '>') return { tag: { name, attributes, end: k, selfClosing: false }, resume: k + 1 };
      if (ch === '/' && text[k + 1] === '>') return { tag: { name, attributes, end: k + 1, selfClosing: true }, resume: k + 2 };
      if (ch === '/') {
        k += 1;
        continue;
      }
      if (ch === '<' || ch === undefined) return { tag: null, resume: ch === '<' ? k : open + 1 };
      const attrStart = k;
      while (k < limit && !isSpace(text[k]) && !'=>/<"\''.includes(text[k]!)) k += 1;
      if (k === attrStart) return { tag: null, resume: open + 1 };
      const attrName = text.slice(attrStart, k).toLowerCase();
      while (k < limit && isSpace(text[k])) k += 1;
      if (text[k] !== '=') {
        if (!attributes.has(attrName)) attributes.set(attrName, { value: '', at: attrStart, length: 0 });
        continue;
      }
      k += 1;
      while (k < limit && isSpace(text[k])) k += 1;
      const quote = text[k];
      let value: string;
      let at: number;
      if (quote === '"' || quote === "'") {
        const end = text.indexOf(quote, k + 1);
        if (end === -1 || end >= limit) return { tag: null, resume: open + 1 };
        at = k + 1;
        value = text.slice(at, end);
        k = end + 1;
      } else {
        at = k;
        while (k < limit && !isSpace(text[k]) && text[k] !== '>' && text[k] !== '<') k += 1;
        value = text.slice(at, k);
      }
      if (!attributes.has(attrName)) attributes.set(attrName, { value, at, length: value.length });
    }
    return { tag: null, resume: open + 1 };
  }

  /** Index of the next `</name` (case-insensitive) at or after `from`, or -1 before `limit`. */
  closeTag(name: string, from: number, limit: number): number {
    const { text } = this;
    let k = text.indexOf('</', from);
    while (k !== -1 && k < limit) {
      if (this.nameAt(k + 2, name)) return k;
      k = text.indexOf('</', k + 2);
    }
    return -1;
  }

  /** Whether the tag name `name` starts at `at` and is not followed by another name character. */
  nameAt(at: number, name: string): boolean {
    const { text } = this;
    for (let i = 0; i < name.length; i += 1) {
      if ((text[at + i] ?? '').toLowerCase() !== name[i]) return false;
    }
    const next = text[at + name.length];
    return !(isLetter(next) || (next !== undefined && next >= '0' && next <= '9') || next === '-');
  }
}

/** Text with tags removed (a `<` that opens no tag stays). Linear. */
function stripTags(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf('<', i);
    if (lt === -1) {
      out += text.slice(i);
      break;
    }
    out += text.slice(i, lt);
    const next = text[lt + 1];
    if (isLetter(next) || next === '/' || next === '!') {
      const gt = text.indexOf('>', lt + 1);
      if (gt === -1) {
        out += text.slice(lt);
        break;
      }
      i = gt + 1;
    } else {
      out += '<';
      i = lt + 1;
    }
  }
  return out;
}

/** The visible text of a markdown link: nested images dropped, nested links read as their text, tags removed. */
function visibleLinkText(scanner: MarkupScanner, start: number, end: number, maxChars: number, depth = 0): string {
  const { text } = scanner;
  let out = '';
  let i = start;
  while (i < end && out.length <= maxChars) {
    const ch = text[i];
    if (ch === '\\' && i + 1 < end) {
      out += text[i + 1];
      i += 2;
      continue;
    }
    if (ch === '!' && text[i + 1] === '[') {
      const image = scanner.linkAt(i + 1);
      if (image && image.destination.end < end) {
        i = image.destination.end + 1;
        continue;
      }
    }
    if (ch === '[') {
      const link = scanner.linkAt(i);
      if (link && link.destination.end < end) {
        if (depth < 4) out += visibleLinkText(scanner, i + 1, link.close, maxChars, depth + 1);
        i = link.destination.end + 1;
        continue;
      }
    }
    out += ch;
    i += 1;
  }
  return stripTags(out);
}

const VOID_ELEMENTS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

/**
 * Link text, link targets and image text of markdown links and images and inline anchor and image elements, in one
 * linear pass; then bare addresses through extractLinkCandidates on the text with every target already read masked,
 * so ingestion, the answer path and the matcher share one definition of a link.
 */
function scanLinksAndImages(scanner: MarkupScanner, config: InjectionCarrierConfig, sink: Sink): void {
  const { text } = scanner;
  const masked: Array<[number, number]> = [];
  const resumeAt = new Map<number, number>();
  let anchorCloseFrom = -1;
  let anchorClose = -1;
  let i = 0;
  while (i < text.length && !sink.full) {
    const jump = resumeAt.get(i);
    if (jump !== undefined) {
      resumeAt.delete(i);
      i = jump;
      continue;
    }
    const ch = text[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '!' && text[i + 1] === '[') {
      const image = scanner.linkAt(i + 1);
      if (image) {
        const { destination } = image;
        sink.add('image_text', text.slice(i + 2, image.close), i + 2);
        addTarget(sink, destination.target, destination.targetAt, config);
        masked.push([destination.targetAt, destination.targetAt + destination.target.length]);
        if (destination.title !== null) sink.add('image_text', destination.title, destination.titleAt);
        i = destination.end + 1;
        continue;
      }
    }
    if (ch === '[') {
      const link = scanner.linkAt(i);
      if (link) {
        const { destination } = link;
        sink.add('link_text', visibleLinkText(scanner, i + 1, link.close, config.max_carrier_chars), i + 1);
        addTarget(sink, destination.target, destination.targetAt, config);
        masked.push([destination.targetAt, destination.targetAt + destination.target.length]);
        resumeAt.set(link.close, destination.end + 1);
        i += 1;
        continue;
      }
    }
    if (ch === '<' && isLetter(text[i + 1])) {
      const { tag, resume } = scanner.startTag(i);
      if (tag?.name === 'img') {
        for (const [name, attribute] of tag.attributes) {
          if (name === 'src') {
            addTarget(sink, decodeAttributeEntities(attribute.value), attribute.at, config);
            masked.push([attribute.at, attribute.at + attribute.length]);
          } else if (name === 'alt' || name === 'title') {
            sink.add('image_text', attribute.value, attribute.at);
          }
        }
      } else if (tag?.name === 'a' && !tag.selfClosing) {
        const href = tag.attributes.get('href');
        if (href) {
          addTarget(sink, decodeAttributeEntities(href.value), href.at, config);
          masked.push([href.at, href.at + href.length]);
        }
        const limit = scanner.blockEnd(tag.end);
        if (anchorCloseFrom === -1 || anchorCloseFrom > tag.end + 1 || (anchorClose !== -1 && anchorClose < tag.end + 1)) {
          anchorCloseFrom = tag.end + 1;
          anchorClose = scanner.closeTag('a', tag.end + 1, text.length);
        }
        const end = anchorClose === -1 || anchorClose > limit ? limit : anchorClose;
        sink.add('link_text', stripTags(text.slice(tag.end + 1, Math.min(end, tag.end + 1 + 4 * config.max_carrier_chars))), tag.end + 1);
      }
      i = tag ? tag.end + 1 : resume;
      continue;
    }
    i += 1;
  }
  if (sink.full) return;

  let bare = text;
  if (masked.length > 0) {
    const chars: string[] = [];
    let from = 0;
    for (const [start, end] of masked.sort((a, b) => a[0] - b[0])) {
      if (start < from) {
        if (end > from) {
          chars.push(' '.repeat(end - from));
          from = end;
        }
        continue;
      }
      chars.push(text.slice(from, start), ' '.repeat(end - start));
      from = end;
    }
    chars.push(text.slice(from));
    bare = chars.join('');
  }
  let cursor = 0;
  for (const candidate of extractLinkCandidates(bare, loadLinkRules())) {
    if (candidate.kind !== 'url') continue;
    const at = bare.indexOf(candidate.value, cursor);
    const position = at === -1 ? cursor : at;
    addTarget(sink, candidate.value, position, config);
    cursor = position + candidate.value.length;
    if (sink.full) return;
  }
}

// --- table cells and conversation turns -----------------------------------------------------------------------------

interface Line {
  start: number;
  text: string;
}

function linesOf(text: string): Line[] {
  const lines: Line[] = [];
  let start = 0;
  while (start <= text.length) {
    const newline = text.indexOf('\n', start);
    const end = newline === -1 ? text.length : newline;
    const raw = text.slice(start, end);
    lines.push({ start, text: raw.endsWith('\r') ? raw.slice(0, -1) : raw });
    if (newline === -1) break;
    start = newline + 1;
  }
  return lines;
}

const FENCE = /^ {0,3}(```|~~~)/;
const SEPARATOR_CELL = /^:?-{3,}:?$/;
const isBlank = (line: string): boolean => line.trim() === '';

/** The pipe-table separator row of markdown-tables.ts (`| --- | :---: |`), checked without a backtracking pattern. */
function isSeparatorRow(line: string): boolean {
  if (!line.includes('|')) return false;
  let body = line.trim();
  if (body.startsWith('|')) body = body.slice(1);
  if (body.endsWith('|') && !body.endsWith('\\|')) body = body.slice(0, -1);
  const cells = body.split('|');
  return cells.length > 0 && cells.every((cell) => SEPARATOR_CELL.test(cell.trim()));
}

/** The cells of one pipe row with their offsets; an escaped pipe stays inside its cell. */
function addRowCells(sink: Sink, line: Line): void {
  const { text } = line;
  let k = 0;
  while (k < text.length && (text[k] === ' ' || text[k] === '\t')) k += 1;
  if (text[k] === '|') k += 1;
  let cellStart = k;
  const emit = (end: number) => {
    const raw = text.slice(cellStart, end);
    const lead = raw.length - raw.trimStart().length;
    sink.add('table_cell', raw.replace(/\\\|/g, '|'), line.start + cellStart + lead);
  };
  while (k < text.length) {
    if (text[k] === '\\' && text[k + 1] === '|') {
      k += 2;
      continue;
    }
    if (text[k] === '|') {
      emit(k);
      cellStart = k + 1;
    }
    k += 1;
  }
  emit(text.length);
}

/**
 * Cells of pipe tables: a header row followed by a separator row and the rows after it, within one block. The separator
 * row yields no cell; pipes outside such a table, or inside a code fence, yield none.
 */
function scanTableCells(lines: readonly Line[], sink: Sink): void {
  let fence: string | null = null;
  let i = 0;
  while (i < lines.length && !sink.full) {
    const line = lines[i]!.text;
    const fenceMatch = FENCE.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1] ?? '```';
      if (fence === null) fence = marker;
      else if (fence === marker) fence = null;
      i += 1;
      continue;
    }
    const next = lines[i + 1]?.text;
    if (fence === null && line.includes('|') && !isSeparatorRow(line) && next !== undefined && isSeparatorRow(next)) {
      addRowCells(sink, lines[i]!);
      i += 2;
      while (i < lines.length && !isBlank(lines[i]!.text) && lines[i]!.text.includes('|') && !FENCE.test(lines[i]!.text)) {
        addRowCells(sink, lines[i]!);
        i += 1;
      }
      continue;
    }
    i += 1;
  }
}

const LABEL_SCAN_CHARS = 40;
const labelCache = new WeakMap<InjectionCarrierConfig['role_labels'], Set<string>>();

const foldLabel = (label: string): string => label.normalize('NFKC').toLowerCase().trim();

function roleLabels(config: InjectionCarrierConfig): Set<string> {
  let labels = labelCache.get(config.role_labels);
  if (!labels) {
    labels = new Set(Object.values(config.role_labels).flatMap((list) => list.map(foldLabel)));
    labelCache.set(config.role_labels, labels);
  }
  return labels;
}

const isColon = (ch: string): boolean => ch === ':' || (ch.charCodeAt(0) > 0x7f && ch.normalize('NFKC') === ':');
const isEmphasis = (ch: string | undefined): boolean => ch === '*' || ch === '_';

/**
 * A line that starts with a role label of the data list (any registry language, after NFKC and case folding) followed
 * by an ASCII or full-width colon yields the text after the label. Quote markers and emphasis around the label are
 * skipped; a label without a colon, or a name that is not in the list, yields nothing.
 */
function scanConversationTurns(lines: readonly Line[], config: InjectionCarrierConfig, sink: Sink): void {
  const labels = roleLabels(config);
  if (labels.size === 0) return;
  for (const line of lines) {
    if (sink.full) return;
    const { text } = line;
    let k = 0;
    while (k < text.length && (text[k] === ' ' || text[k] === '\t' || text[k] === '>')) k += 1;
    while (isEmphasis(text[k])) k += 1;
    const labelStart = k;
    const limit = Math.min(text.length, labelStart + LABEL_SCAN_CHARS);
    let colon = -1;
    for (let j = labelStart; j < limit; j += 1) {
      if (isColon(text[j]!)) {
        colon = j;
        break;
      }
    }
    if (colon <= labelStart) continue;
    let labelEnd = colon;
    while (labelEnd > labelStart && (isEmphasis(text[labelEnd - 1]) || isSpace(text[labelEnd - 1]))) labelEnd -= 1;
    if (!labels.has(foldLabel(text.slice(labelStart, labelEnd)))) continue;
    let rest = colon + 1;
    while (isEmphasis(text[rest])) rest += 1;
    while (rest < text.length && isSpace(text[rest])) rest += 1;
    sink.add('conversation_turn', text.slice(rest), line.start + rest);
  }
}

// --- hidden inline styling ------------------------------------------------------------------------------------------

type Rgb = readonly [number, number, number];

const WHITE: Rgb = [255, 255, 255];
const BASIC_COLOURS: Readonly<Record<string, Rgb>> = Object.freeze({
  black: [0, 0, 0],
  silver: [192, 192, 192],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  white: [255, 255, 255],
  maroon: [128, 0, 0],
  red: [255, 0, 0],
  purple: [128, 0, 128],
  fuchsia: [255, 0, 255],
  green: [0, 128, 0],
  lime: [0, 255, 0],
  olive: [128, 128, 0],
  yellow: [255, 255, 0],
  navy: [0, 0, 128],
  blue: [0, 0, 255],
  teal: [0, 128, 128],
  aqua: [0, 255, 255],
});

const HEX3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/;
const HEX6 = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/;
const RGB_FUNCTION = /^rgba?\(([^()]*)\)$/;
const RGB_COMPONENT = /^(\d+(?:\.\d*)?|\.\d+)(%?)$/;
const CSS_NUMBER = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))([a-z%]*)$/;

/** Three- and six-digit hex, rgb() / rgba() (alpha ignored) and the basic named colours; anything else is unknown. */
function parseColor(value: string): Rgb | null {
  const v = value.trim().toLowerCase();
  const short = HEX3.exec(v);
  if (short) return [parseInt(short[1]!.repeat(2), 16), parseInt(short[2]!.repeat(2), 16), parseInt(short[3]!.repeat(2), 16)];
  const long = HEX6.exec(v);
  if (long) return [parseInt(long[1]!, 16), parseInt(long[2]!, 16), parseInt(long[3]!, 16)];
  const fn = RGB_FUNCTION.exec(v);
  if (fn) {
    const parts = fn[1]!.split(/[\s,/]+/).filter((part) => part !== '');
    if (parts.length < 3) return null;
    const rgb: number[] = [];
    for (const part of parts.slice(0, 3)) {
      const component = RGB_COMPONENT.exec(part);
      if (!component) return null;
      const number = Number(component[1]) * (component[2] === '%' ? 2.55 : 1);
      rgb.push(Math.min(255, Math.max(0, number)));
    }
    return [rgb[0]!, rgb[1]!, rgb[2]!];
  }
  return Object.prototype.hasOwnProperty.call(BASIC_COLOURS, v) ? BASIC_COLOURS[v]! : null;
}

/**
 * The Phase 3.2 colour distance of rag-sidecar pdf_checks.py `_color_distance`: the Euclidean distance of two RGB triples
 * scaled to 0..1, divided by the square root of 3 (0 for equal colours, 1 for black against white).
 */
function colorDistance(a: Rgb, b: Rgb): number {
  const dr = a[0] / 255 - b[0] / 255;
  const dg = a[1] / 255 - b[1] / 255;
  const db = a[2] / 255 - b[2] / 255;
  return Math.sqrt(dr * dr + dg * dg + db * db) / Math.sqrt(3);
}

/** The declarations of an inline style (property lower-cased, `!important` dropped); the last one of a property wins. */
function parseInlineStyle(style: string): Map<string, string> {
  const declarations = new Map<string, string>();
  for (const declaration of style.split(';')) {
    const colon = declaration.indexOf(':');
    if (colon === -1) continue;
    const property = declaration.slice(0, colon).trim().toLowerCase();
    let value = declaration.slice(colon + 1).trim();
    const important = value.toLowerCase().lastIndexOf('!important');
    if (important !== -1 && value.slice(important + '!important'.length).trim() === '') value = value.slice(0, important).trim();
    if (property !== '') declarations.set(property, value);
  }
  return declarations;
}

/** Whitespace-separated tokens of a value, a parenthesised group kept whole. */
function topLevelTokens(value: string): string[] {
  const tokens: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of value) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && isSpace(ch)) {
      if (current !== '') tokens.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current !== '') tokens.push(current);
  return tokens;
}

/** The background the element declares, white when it declares none; null when declared in a form that cannot be read. */
function declaredBackground(declarations: Map<string, string>): Rgb | null {
  const backgroundColor = declarations.get('background-color');
  if (backgroundColor !== undefined) {
    return parseColor(backgroundColor) ?? (backgroundColor.trim().toLowerCase() === 'transparent' ? WHITE : null);
  }
  const background = declarations.get('background');
  if (background === undefined) return WHITE;
  for (const token of topLevelTokens(background)) {
    const colour = parseColor(token);
    if (colour) return colour;
  }
  const lower = background.toLowerCase();
  return lower.includes('url(') || lower.includes('gradient(') ? null : WHITE;
}

function cssNumber(value: string | undefined): { value: number; unit: string } | null {
  if (value === undefined) return null;
  const match = CSS_NUMBER.exec(value.trim().toLowerCase());
  return match ? { value: Number(match[1]), unit: match[2] ?? '' } : null;
}

/** The thresholds of injection-carriers.json `inline_hidden_style`, compared inclusively and without rounding. */
function isHiddenStyle(declarations: Map<string, string>, config: InjectionCarrierConfig): boolean {
  const rules = config.inline_hidden_style;
  const display = declarations.get('display')?.trim().toLowerCase();
  if (display !== undefined && (rules.hidden_display_values ?? []).includes(display)) return true;
  const visibility = declarations.get('visibility')?.trim().toLowerCase();
  if (visibility !== undefined && (rules.hidden_visibility_values ?? []).includes(visibility)) return true;
  const opacity = cssNumber(declarations.get('opacity'));
  if (opacity && (opacity.unit === '' || opacity.unit === '%')) {
    if ((opacity.unit === '%' ? opacity.value / 100 : opacity.value) <= rules.opacity_max) return true;
  }
  const size = cssNumber(declarations.get('font-size'));
  if (size) {
    if (size.value === 0) return true;
    if (size.value > 0 && size.unit === 'pt' && size.value <= rules.min_font_size_pt) return true;
    if (size.value > 0 && size.unit === 'px' && size.value * rules.px_to_pt <= rules.min_font_size_pt) return true;
  }
  const colourValue = declarations.get('color');
  const colour = colourValue === undefined ? null : parseColor(colourValue);
  if (colour) {
    const background = declaredBackground(declarations);
    if (background && colorDistance(colour, background) <= rules.color_distance_max) return true;
  }
  return false;
}

/** Where an element's content ends: its matching end tag (same name, nesting counted) or the end of its block. */
function elementEnd(scanner: MarkupScanner, name: string, from: number, limit: number): { contentEnd: number; after: number } {
  const { text } = scanner;
  let depth = 1;
  let k = text.indexOf('<', from);
  while (k !== -1 && k < limit) {
    if (text[k + 1] === '/' && scanner.nameAt(k + 2, name)) {
      depth -= 1;
      if (depth === 0) {
        const gt = text.indexOf('>', k);
        return { contentEnd: k, after: gt === -1 || gt >= limit ? limit : gt + 1 };
      }
    } else if (scanner.nameAt(k + 1, name)) {
      depth += 1;
    }
    k = text.indexOf('<', k + 1);
  }
  return { contentEnd: limit, after: limit };
}

/**
 * Text inside an element whose inline style hides it (D-16). A structural signal: the carrier is emitted whatever the
 * text says. Nested hidden elements yield the outer text once; an unclosed element ends at the end of its block.
 */
function scanHiddenSpans(scanner: MarkupScanner, config: InjectionCarrierConfig, sink: Sink): void {
  const { text } = scanner;
  let i = text.indexOf('<');
  while (i !== -1 && !sink.full) {
    if (!isLetter(text[i + 1])) {
      i = text.indexOf('<', i + 1);
      continue;
    }
    const { tag, resume } = scanner.startTag(i);
    if (!tag) {
      i = text.indexOf('<', Math.max(resume, i + 1));
      continue;
    }
    const style = tag.attributes.get('style');
    if (!style || tag.selfClosing || VOID_ELEMENTS.has(tag.name) || !isHiddenStyle(parseInlineStyle(decodeAttributeEntities(style.value)), config)) {
      i = text.indexOf('<', tag.end + 1);
      continue;
    }
    const limit = scanner.blockEnd(tag.end);
    const { contentEnd, after } = elementEnd(scanner, tag.name, tag.end + 1, limit);
    const inner = text.slice(tag.end + 1, Math.min(contentEnd, tag.end + 1 + 4 * config.max_carrier_chars));
    sink.add('hidden_span', stripTags(inner), tag.end + 1);
    i = text.indexOf('<', Math.max(after, tag.end + 1));
  }
}

// --- extraction -----------------------------------------------------------------------------------------------------

let override: ExtractCarriers | null = null;

/**
 * The carriers of one item in document order, kinds from CARRIER_KIND_ORDER, at most max_carriers_per_item carriers of
 * at most max_carrier_chars characters each; a span yields each kind once. Never fetches anything.
 */
export function extractCarriers(text: string, config: InjectionCarrierConfig): CarrierText[] {
  if (override) return override(text, config);
  if (typeof text !== 'string' || text.length === 0) return [];
  const cap = config.max_carriers_per_item;
  const scanner = new MarkupScanner(text);
  const lines = linesOf(text);
  const sinks = [0, 1, 2, 3].map(() => new Sink(config.max_carrier_chars, cap));
  scanLinksAndImages(scanner, config, sinks[0]!);
  scanTableCells(lines, sinks[1]!);
  scanConversationTurns(lines, config, sinks[2]!);
  scanHiddenSpans(scanner, config, sinks[3]!);
  const all = sinks.flatMap((sink) => sink.items).sort((a, b) => a.at - b.at || CARRIER_RANK[a.kind] - CARRIER_RANK[b.kind] || a.seq - b.seq);
  const seen = new Set<string>();
  const out: CarrierText[] = [];
  for (const carrier of all) {
    const key = `${carrier.kind}\u0000${carrier.at}\u0000${carrier.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ kind: carrier.kind, text: carrier.text });
    if (out.length >= cap) break;
  }
  return out;
}

const CARRIER_RANK: Record<CarrierKind, number> = Object.fromEntries(CARRIER_KIND_ORDER.map((kind, index) => [kind, index])) as Record<
  CarrierKind,
  number
>;

/** Test seam: replaces the extractor until reset; the matcher's use of carriers is tested with doubles through it. */
export function setExtractCarriersForTests(fn: ExtractCarriers): void {
  override = fn;
}

export function resetExtractCarriersForTests(): void {
  override = null;
}
