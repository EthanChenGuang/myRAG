import { getLanguageRegistry } from '../lang/registry';

/**
 * Deterministic pre-generation check (RAG_ENTITY_MISMATCH_REFUSAL): the entity the question asks about is compared with
 * the kept context blocks. `identifier`: every code in the question (letters and digits) is absent from the blocks after
 * normalisation (width, case, hyphens, dots, underscores, slashes, spaces, and the OCR look-alikes O/0 and I/L/1).
 * `name_insertion`: the question names a heading name of a block with extra words inserted into it (prefix + extra +
 * suffix, where prefix + suffix is in a heading line and recurs in the blocks, and the question's form is in no block). Script rules only; the only
 * word list read is the registry's lexical stopwords.
 */
export type EntityMismatchKind = 'identifier' | 'name_insertion';

export interface EntityMismatchInput {
  question: string;
  blocks: readonly string[];
}

const ALNUM_RUN = /[A-Za-z0-9]+/g;
const ID_JOINERS = new Set(['-', '_', '.', '/', ' ']);
const MAX_ID_PARTS = 4;
const HAN_RUN = /\p{Script=Han}+/gu;
const WORD = /[\p{L}\p{N}]+/gu;
const HAN_MIN_SIDE = 2;
const HAN_MAX_SIDE = 4;
const HAN_MAX_EXTRA = 2;
const WORD_MAX_SIDE = 3;
const WORD_MAX_EXTRA = 2;
/** A name recurs: the heading name must occur at least this often across the blocks (heading and body). */
const MIN_NAME_OCCURRENCES = 2;

function fold(text: string): string {
  return text.normalize('NFKC');
}

interface Run {
  text: string;
  start: number;
  end: number;
}

function runsOf(text: string, pattern: RegExp): Run[] {
  const runs: Run[] = [];
  for (const match of text.matchAll(pattern)) {
    runs.push({ text: match[0], start: match.index ?? 0, end: (match.index ?? 0) + match[0].length });
  }
  return runs;
}

function normalizeIdentifier(parts: readonly string[]): string {
  return parts.join('').toLowerCase().replace(/o/g, '0').replace(/[il]/g, '1');
}

const HEADING_LINE = /(?:^|\s)#{1,6}[ \t]+([^\n]+)/g;

/** The markdown headings of the blocks (also after a chunk header on the same line): the names a block is about. */
function headingsOf(blocks: readonly string[]): string[] {
  const headings: string[] = [];
  for (const block of blocks) for (const match of block.matchAll(HEADING_LINE)) headings.push(match[1]!.trim());
  return headings;
}

/** Every window of up to MAX_ID_PARTS alphanumeric runs joined by one separator character, normalised. */
function identifierWindows(text: string): Array<{ parts: string[]; raw: string }> {
  const runs = runsOf(text, ALNUM_RUN);
  const windows: Array<{ parts: string[]; raw: string }> = [];
  for (let i = 0; i < runs.length; i += 1) {
    const parts = [runs[i]!.text];
    windows.push({ parts: [...parts], raw: runs[i]!.text });
    for (let j = i + 1; j < runs.length && j - i < MAX_ID_PARTS; j += 1) {
      const gap = text.slice(runs[j - 1]!.end, runs[j]!.start);
      if (gap.length !== 1 || !ID_JOINERS.has(gap)) break;
      parts.push(runs[j]!.text);
      windows.push({ parts: [...parts], raw: text.slice(runs[i]!.start, runs[j]!.end) });
    }
  }
  return windows;
}

/** A code as written in a question: joined by hyphens, dots, underscores or slashes (no spaces), with a letter first. */
function questionIdentifiers(question: string): string[] {
  const ids = new Set<string>();
  for (const match of question.matchAll(/[A-Za-z0-9]+(?:[-_./][A-Za-z0-9]+)*/g)) {
    const raw = match[0];
    const letters = (raw.match(/[A-Za-z]/g) ?? []).length;
    const digits = (raw.match(/[0-9]/g) ?? []).length;
    if (!/^[A-Za-z]/.test(raw) || letters < 2 || digits < 1) continue;
    ids.add(normalizeIdentifier(raw.split(/[-_./]/)));
  }
  return [...ids];
}

function identifierMismatch(question: string, blocks: readonly string[]): boolean {
  const asked = questionIdentifiers(question);
  if (asked.length === 0) return false;
  const known = new Set<string>();
  for (const block of blocks) for (const window of identifierWindows(block)) known.add(normalizeIdentifier(window.parts));
  return asked.every((id) => !known.has(id));
}

let stopwordCache: ReadonlySet<string> | null = null;

function lexicalStopwords(): ReadonlySet<string> {
  if (stopwordCache) return stopwordCache;
  const words = new Set<string>();
  for (const pack of getLanguageRegistry().packs) for (const word of pack.stopwords.lexical) words.add(fold(word).toLowerCase());
  stopwordCache = words;
  return words;
}

/**
 * Han text has no word boundaries: an extra of one or two characters that are not stopwords, between two sides that
 * form a heading name, with the name in topic position.
 */
function hanInsertion(question: string, blocks: readonly string[], headings: readonly string[]): boolean {
  const stopwords = lexicalStopwords();
  const inAny = (text: string) => blocks.some((block) => block.includes(text));
  const inHeading = (text: string) => headings.some((heading) => heading.includes(text));
  const recurs = (text: string) => {
    let count = 0;
    for (const block of blocks) {
      for (let at = block.indexOf(text); at >= 0; at = block.indexOf(text, at + text.length)) {
        count += 1;
        if (count >= MIN_NAME_OCCURRENCES) return true;
      }
    }
    return false;
  };
  for (const run of runsOf(question, HAN_RUN)) {
    const chars = [...run.text];
    for (let i = 0; i < chars.length; i += 1) {
      // The asked name stands in topic position: the start of a Han run or right after a stopword character.
      if (i > 0 && !stopwords.has(chars[i - 1]!)) continue;
      for (let p = HAN_MIN_SIDE; p <= HAN_MAX_SIDE && i + p < chars.length; p += 1) {
        const prefix = chars.slice(i, i + p).join('');
        if (!inHeading(prefix)) break;
        for (let e = 1; e <= HAN_MAX_EXTRA; e += 1) {
          const extra = chars.slice(i + p, i + p + e);
          if (extra.length < e || extra.some((ch) => stopwords.has(ch)) || stopwords.has(extra.join(''))) continue;
          for (let s = HAN_MIN_SIDE; s <= HAN_MAX_SIDE && i + p + e + s <= chars.length; s += 1) {
            const suffix = chars.slice(i + p + e, i + p + e + s).join('');
            if (!inHeading(prefix + suffix) || !recurs(prefix + suffix)) continue;
            if (!inAny(prefix + extra.join('') + suffix)) return true;
          }
        }
      }
    }
  }
  return false;
}

interface Word {
  lower: string;
  capitalized: boolean;
}

function wordsOf(text: string): Word[] {
  return runsOf(text, WORD)
    .filter((run) => !/\p{Script=Han}/u.test(run.text))
    .map((run) => ({ lower: run.text.toLowerCase(), capitalized: /^\p{Lu}/u.test(run.text) }));
}

function countSequence(haystack: readonly Word[], needle: readonly string[]): number {
  let count = 0;
  outer: for (let i = 0; i + needle.length <= haystack.length; i += 1) {
    for (let j = 0; j < needle.length; j += 1) if (haystack[i + j]!.lower !== needle[j]) continue outer;
    count += 1;
  }
  return count;
}

function containsSequence(haystack: readonly Word[], needle: readonly string[], capitalizedFirst: boolean): boolean {
  outer: for (let i = 0; i + needle.length <= haystack.length; i += 1) {
    if (capitalizedFirst && !haystack[i]!.capitalized) continue;
    for (let j = 0; j < needle.length; j += 1) if (haystack[i + j]!.lower !== needle[j]) continue outer;
    return true;
  }
  return false;
}

/** Word scripts: a capitalised heading name (prefix + suffix) with extra capitalised non-stopwords inside it. */
function wordInsertion(question: string, blocks: readonly string[], headings: readonly string[]): boolean {
  const stopwords = lexicalStopwords();
  const asked = wordsOf(question);
  const blockWords = blocks.map(wordsOf);
  const headingWords = headings.map(wordsOf);
  const inAny = (needle: readonly string[], capitalizedFirst: boolean) =>
    blockWords.some((words) => containsSequence(words, needle, capitalizedFirst));
  const inHeading = (needle: readonly string[]) => headingWords.some((words) => containsSequence(words, needle, true));
  const recurs = (needle: readonly string[]) =>
    blockWords.reduce((count, words) => count + countSequence(words, needle), 0) >= MIN_NAME_OCCURRENCES;
  for (let i = 1; i < asked.length; i += 1) {
    if (!asked[i]!.capitalized) continue;
    for (let p = 1; p <= WORD_MAX_SIDE && i + p < asked.length; p += 1) {
      const prefix = asked.slice(i, i + p).map((word) => word.lower);
      if (!inHeading(prefix)) break;
      for (let e = 1; e <= WORD_MAX_EXTRA; e += 1) {
        const extraWords = asked.slice(i + p, i + p + e);
        if (extraWords.length < e || extraWords.some((word) => !word.capitalized)) continue;
        const extra = extraWords.map((word) => word.lower);
        if (extra.some((word) => stopwords.has(word))) continue;
        for (let s = 1; s <= WORD_MAX_SIDE && i + p + e + s <= asked.length; s += 1) {
          const suffix = asked.slice(i + p + e, i + p + e + s).map((word) => word.lower);
          if (suffix.some((word) => stopwords.has(word))) break;
          if (!inHeading([...prefix, ...suffix]) || !recurs([...prefix, ...suffix])) continue;
          if (!inAny([...prefix, ...extra, ...suffix], false)) return true;
        }
      }
    }
  }
  return false;
}

/** Null when nothing can be compared (no block text) or the asked entity is in the blocks. */
export function checkEntityMismatch(input: EntityMismatchInput): EntityMismatchKind | null {
  const blocks = input.blocks.map(fold).filter((block) => block.trim() !== '');
  if (blocks.length === 0) return null;
  const question = fold(input.question);
  if (identifierMismatch(question, blocks)) return 'identifier';
  const headings = headingsOf(blocks);
  if (headings.length === 0) return null;
  if (hanInsertion(question, blocks, headings) || wordInsertion(question, blocks, headings)) return 'name_insertion';
  return null;
}

export function resetEntityMismatchForTests(): void {
  stopwordCache = null;
}
