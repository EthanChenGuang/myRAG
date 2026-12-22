/**
 * Trailing source-attribution lines of an answer, whose numbers (chunk positions, pages) never state a result.
 *
 * A line is an attribution when a label ending in a colon is followed by the name of one of the turn's documents with no
 * number in between, so a bold total that mentions a document after its value is still an answer. The label word is never
 * inspected. Only lines at the end of the answer, or directly above a thematic break (the follow-up list), count.
 */
import type { NumberFormat } from '../lang/registry-fields';
import { findNumbers } from './numbers';

export interface TextSpan {
  start: number;
  end: number;
}

interface Line extends TextSpan {
  text: string;
}

const MIN_NAME_LENGTH = 3;
const MAX_LABEL_LENGTH = 120;
const EXTENSION_RE = /\.[\p{L}\p{N}]{1,8}$/u;
const WORD_RE = /[\p{L}\p{N}]/u;
const THEMATIC_BREAK_RE = /^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const BOLD_LABEL_RE = /\*\*(?:[^*\n]{0,39}[:：]\*\*|[^*\n]{1,40}\*\*[ \t]*[:：])/gu;
const LABEL_RE = /[:：][^\p{L}\p{N}]*$/u;

function fold(text: string): string {
  return text.normalize('NFC').toLowerCase();
}

/** The names as written and without their file extension, folded for comparison. */
function nameForms(documentNames: readonly string[]): string[] {
  const forms = new Set<string>();
  for (const raw of documentNames) {
    const name = fold(raw).trim();
    for (const form of [name, name.replace(EXTENSION_RE, '')]) if ([...form].length >= MIN_NAME_LENGTH) forms.add(form);
  }
  return [...forms];
}

/** Whether `ch` continues the word of a name's edge; scripts without word spaces have no such boundary. */
function joins(edge: string, ch: string | undefined): boolean {
  return ch !== undefined && /[\p{Lu}\p{Ll}\p{N}]/u.test(edge) && /[\p{Lu}\p{Ll}\p{N}]/u.test(ch);
}

/** The folded text before the first document name in `text`, or null when it names none. */
function beforeName(text: string, names: readonly string[]): string | null {
  const folded = fold(text);
  let first = -1;
  for (const name of names) {
    for (let at = folded.indexOf(name); at >= 0; at = folded.indexOf(name, at + 1)) {
      if (joins(name[0], folded[at - 1]) || joins(name[name.length - 1], folded[at + name.length])) continue;
      if (first < 0 || at < first) first = at;
      break;
    }
  }
  return first < 0 ? null : folded.slice(0, first);
}

function linesOf(text: string): Line[] {
  const lines: Line[] = [];
  let start = 0;
  for (const part of text.split('\n')) {
    lines.push({ start, end: start + part.length, text: part });
    start += part.length + 1;
  }
  return lines;
}

/** The offset in the line where its attribution starts (after a sentence for an inline bold label), or -1. */
function attributionStart(line: string, names: readonly string[], format: NumberFormat): number {
  const starts = [0, ...[...line.matchAll(BOLD_LABEL_RE)].map((m) => m.index ?? 0)];
  for (const start of starts) {
    const before = beforeName(line.slice(start), names);
    if (before === null || before.length > MAX_LABEL_LENGTH) continue;
    if (LABEL_RE.test(before) && findNumbers(before, format).length === 0) return start;
  }
  return -1;
}

/** A list item that starts with a document name; an attribution only under a line that is just a label. */
function isNamedItem(line: string, names: readonly string[]): boolean {
  const before = beforeName(line, names);
  return before !== null && !WORD_RE.test(before);
}

function isLabelOnly(line: string, format: NumberFormat): boolean {
  return line.length <= MAX_LABEL_LENGTH && WORD_RE.test(line) && LABEL_RE.test(line) && findNumbers(line, format).length === 0;
}

/** The spans of the trailing source-attribution lines of `text`; empty when no document name is known. */
export function sourceLineSpans(text: string, documentNames: readonly string[], format: NumberFormat): TextSpan[] {
  const names = nameForms(documentNames);
  if (names.length === 0) return [];
  const spans: TextSpan[] = [];
  let items: TextSpan[] = [];
  let trailing = true;
  for (const line of linesOf(text).reverse()) {
    if (THEMATIC_BREAK_RE.test(line.text)) {
      trailing = true;
      items = [];
      continue;
    }
    if (!trailing || line.text.trim() === '') continue;
    const start = attributionStart(line.text, names, format);
    if (start >= 0) {
      spans.push({ start: line.start + start, end: line.end }, ...items);
      items = [];
      trailing = line.text.slice(0, start).trim() === '';
    } else if (isNamedItem(line.text, names)) {
      items.push({ start: line.start, end: line.end });
    } else {
      if (items.length > 0 && isLabelOnly(line.text, format)) spans.push(...items);
      trailing = false;
    }
  }
  return spans;
}
