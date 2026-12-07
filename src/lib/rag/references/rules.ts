/**
 * Tenant reference rules (CAP-06, D-12): the rule-set shape, the key-template grammar, the named-group scan and the normalization of
 * markers and document keys. Pure functions; nothing here compiles or runs a tenant pattern, and nothing writes a log line.
 */

export interface ReferencePatternEntry {
  name: string;
  pattern: string;
  flags?: 'u' | 'iu';
}

/** The stored rules object of plan 09-06, key for key. */
export interface ReferenceRuleSetInput {
  key_template: string;
  document_key_attribute: string;
  reference_patterns: ReferencePatternEntry[];
  unit_patterns: ReferencePatternEntry[];
}

export const REFERENCE_DOC_GROUP = 'doc';
export const MAX_TEMPLATE_LEVELS = 8;
export const MAX_PATTERNS_PER_LIST = 20;
export const MAX_PATTERN_NAME_CHARS = 80;
export const MAX_TEMPLATE_CHARS = 200;
export const MAX_MARKER_CHARS = 40;
export const MAX_DOCUMENT_KEY_CHARS = 200;

export const LEVEL_NAME_RE = /^[a-z][a-z0-9_]{0,23}$/;
export const UNIT_PATH_ELEMENT_RE = /^[a-z][a-z0-9_]{0,23}=[^=\p{Cc}]{1,40}$/u;

export type KeyTemplateCode =
  | 'template_too_long'
  | 'template_must_start_with_doc'
  | 'template_bad_placeholder'
  | 'template_duplicate_level'
  | 'template_level_count'
  | 'template_stray_brace';

export type KeyTemplateParse = { ok: true; levels: string[] } | { ok: false; code: KeyTemplateCode };

type TemplatePart = { kind: 'text'; text: string } | { kind: 'placeholder'; name: string };

function splitTemplate(template: string): TemplatePart[] | { code: KeyTemplateCode } {
  const parts: TemplatePart[] = [];
  let text = '';
  let index = 0;
  while (index < template.length) {
    const ch = template[index];
    if (ch === '}') return { code: 'template_stray_brace' };
    if (ch !== '{') {
      text += ch;
      index += 1;
      continue;
    }
    const close = template.indexOf('}', index + 1);
    if (close === -1) return { code: 'template_stray_brace' };
    const name = template.slice(index + 1, close);
    if (name.includes('{')) return { code: 'template_stray_brace' };
    if (text) parts.push({ kind: 'text', text });
    text = '';
    parts.push({ kind: 'placeholder', name });
    index = close + 1;
  }
  if (text) parts.push({ kind: 'text', text });
  return parts;
}

/** Grammar of D-12: 1 to 200 characters, `{doc}` first, then 1 to 8 distinct level placeholders, no brace outside a placeholder. */
export function parseKeyTemplate(template: string): KeyTemplateParse {
  const source = typeof template === 'string' ? template : '';
  if (source.length > MAX_TEMPLATE_CHARS) return { ok: false, code: 'template_too_long' };
  if (!source.startsWith(`{${REFERENCE_DOC_GROUP}}`)) return { ok: false, code: 'template_must_start_with_doc' };
  const parts = splitTemplate(source);
  if (!Array.isArray(parts)) return { ok: false, code: parts.code };
  const levels: string[] = [];
  let first = true;
  for (const part of parts) {
    if (part.kind !== 'placeholder') continue;
    if (first) {
      first = false;
      continue;
    }
    if (part.name === REFERENCE_DOC_GROUP || !LEVEL_NAME_RE.test(part.name)) return { ok: false, code: 'template_bad_placeholder' };
    if (levels.includes(part.name)) return { ok: false, code: 'template_duplicate_level' };
    levels.push(part.name);
  }
  if (levels.length < 1 || levels.length > MAX_TEMPLATE_LEVELS) return { ok: false, code: 'template_level_count' };
  return { ok: true, levels };
}

const GROUP_NAME_START = /[A-Za-z_$]/;

/**
 * Names of the named capture groups in source order (duplicates kept). A character walk: a backslash skips the next code point, a
 * class runs to its unescaped closing bracket, `(?<` followed by a name character opens a named group; `(?<=` and `(?<!` do not.
 */
export function groupNamesOf(source: string): string[] {
  const text = typeof source === 'string' ? source : '';
  const names: string[] = [];
  let inClass = false;
  let index = 0;
  while (index < text.length) {
    const cp = text.codePointAt(index) ?? 0;
    const ch = String.fromCodePoint(cp);
    if (ch === '\\') {
      const next = text.codePointAt(index + 1);
      index += 1 + (next === undefined ? 0 : String.fromCodePoint(next).length);
      continue;
    }
    if (inClass) {
      if (ch === ']') inClass = false;
    } else if (ch === '[') {
      inClass = true;
    } else if (ch === '(' && text.startsWith('?<', index + 1) && GROUP_NAME_START.test(text[index + 3] ?? '')) {
      const close = text.indexOf('>', index + 3);
      if (close === -1) break;
      names.push(text.slice(index + 3, close));
      index = close + 1;
      continue;
    }
    index += ch.length;
  }
  return names;
}

const DASH_RUN = /[-‐-―−]+/gu;
const DIGIT = /^\p{Nd}$/u;
const CONTROL = /\p{Cc}/u;

function codePointLength(value: string): number {
  let count = 0;
  for (const _ of value) count += 1;
  return count;
}

/**
 * Marker form of D-12: NFKC, lower case, whitespace and underscores removed, a dash removed unless it stands between two digits
 * (kept as `-`), outer dots removed and inner dots kept. 1 to 40 characters with no `=` and no control character, else null.
 */
export function normalizeMarker(value: string): string | null {
  if (typeof value !== 'string') return null;
  let text = value.normalize('NFKC').toLowerCase().replace(/[\s_]+/gu, '');
  text = text.replace(DASH_RUN, (run: string, offset: number, whole: string) => {
    const before = offset > 0 ? String.fromCodePoint(whole.codePointAt(offset - 1) ?? 0) : '';
    const after = whole[offset + run.length] ?? '';
    return DIGIT.test(before) && DIGIT.test(after) ? '-' : '';
  });
  text = text.replace(/^\.+|\.+$/g, '');
  const length = codePointLength(text);
  if (length < 1 || length > MAX_MARKER_CHARS || text.includes('=') || CONTROL.test(text)) return null;
  return text;
}

/** Document-key form: NFKC, lower case, whitespace runs folded to one space, trimmed; 1 to 200 characters with no control character. */
export function normalizeDocumentKey(value: string): string | null {
  if (typeof value !== 'string') return null;
  const text = value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
  const length = codePointLength(text);
  if (length < 1 || length > MAX_DOCUMENT_KEY_CHARS || CONTROL.test(text)) return null;
  return text;
}

/** One unit-path element, `level=marker`; null when the pair is not a valid element. */
export function unitPathElement(level: string, marker: string): string | null {
  const element = `${level}=${marker}`;
  return UNIT_PATH_ELEMENT_RE.test(element) ? element : null;
}

/** Display form of a key: the template with `{doc}` and each present level filled; an absent level and the text before it are left out. */
export function renderReferenceKey(template: string, docKey: string, unitPath: readonly string[]): string {
  const markers = new Map<string, string>();
  for (const element of unitPath) {
    const at = element.indexOf('=');
    if (at > 0) markers.set(element.slice(0, at), element.slice(at + 1));
  }
  const parsed = parseKeyTemplate(template);
  const parts = parsed.ok ? splitTemplate(template) : null;
  if (!Array.isArray(parts)) return [docKey, ...markers.values()].join('/');
  let out = '';
  let pending = '';
  let first = true;
  for (const part of parts) {
    if (part.kind === 'text') {
      pending += part.text;
      continue;
    }
    if (first) {
      first = false;
      out += pending + docKey;
    } else {
      const marker = markers.get(part.name);
      if (marker !== undefined) out += pending + marker;
    }
    pending = '';
  }
  return out + pending;
}
