import { codeRanges } from '@/lib/chat/citation-markers';
import { isDocumentId } from '@/lib/source-links/href';

export const SOURCE_FILE_HREF_PREFIX = '#source-file-';

export interface SourceLineTarget {
  documentId: string;
  names: readonly string[];
}

interface NameEntry {
  forms: string[];
  documentId: string;
}

interface Range {
  start: number;
  end: number;
}

const MIN_NAME_LENGTH = 3;
// Optional list marker, optional non-letter symbols, then a bold label of at most 40 characters ending in a colon.
const SOURCE_LABEL_RE =
  /^[ \t]*(?:[-*+][ \t]+|\d{1,9}[.)][ \t]+)?[^\p{L}\p{N}*\n]*\*\*(?:[^*\n]{0,39}[:：]\*\*|[^*\n]{1,40}\*\*[:：])/u;
const SEPARATORS = new Set([',', ';', '、', '，', '。', '(', ')', '[', ']', '"', "'", '“', '”', '*']);
const EXISTING_LINK_RE = /!?\[[^\]\n]*\]\([^)\n]*\)|<[^<>\n]*>/g;
const MARKDOWN_SPECIAL_RE = /[\\`*_[\]]/g;

function isSpace(ch: string): boolean {
  return /\s/u.test(ch);
}

function isRightBoundary(ch: string | undefined): boolean {
  return ch === undefined || ch === '\n' || ch === '\r' || isSpace(ch) || SEPARATORS.has(ch);
}

/** A name starts an item: only white space stands between it and the label, a separator or the line start. */
function isLeftBoundary(rest: string, pos: number): boolean {
  for (let i = pos - 1; i >= 0; i--) {
    const ch = rest[i];
    if (SEPARATORS.has(ch)) return true;
    if (!isSpace(ch)) return false;
  }
  return true;
}

function buildEntries(targets: readonly SourceLineTarget[]): NameEntry[] {
  const owners = new Map<string, Set<string>>();
  for (const target of targets) {
    if (!target || !isDocumentId(target.documentId) || !Array.isArray(target.names)) continue;
    const id = target.documentId.toLowerCase();
    for (const raw of target.names) {
      if (typeof raw !== 'string') continue;
      const name = raw.normalize('NFC');
      if ([...name].length < MIN_NAME_LENGTH || name.trim() !== name || name.includes('\n')) continue;
      const set = owners.get(name) ?? new Set<string>();
      set.add(id);
      owners.set(name, set);
    }
  }
  const entries: NameEntry[] = [];
  for (const [name, ids] of owners) {
    if (ids.size !== 1) continue;
    const forms = Array.from(new Set([name, name.normalize('NFD')]));
    entries.push({ forms, documentId: ids.values().next().value as string });
  }
  return entries.sort((a, b) => b.forms[0].length - a.forms[0].length);
}

function overlaps(ranges: readonly Range[], start: number, end: number): boolean {
  return ranges.some((r) => start < r.end && end > r.start);
}

function escapeLinkText(text: string): string {
  return text.replace(MARKDOWN_SPECIAL_RE, (ch) => `\\${ch}`);
}

function rewriteRest(rest: string, offset: number, code: readonly Range[], entries: readonly NameEntry[]): string {
  const protectedRanges: Range[] = code
    .filter((r) => r.end > offset && r.start < offset + rest.length)
    .map((r) => ({ start: r.start - offset, end: r.end - offset }));
  for (const match of rest.matchAll(EXISTING_LINK_RE)) {
    protectedRanges.push({ start: match.index, end: match.index + match[0].length });
  }
  let out = '';
  let cursor = 0;
  let pos = 0;
  while (pos < rest.length) {
    let replaced = false;
    if (isLeftBoundary(rest, pos)) {
      for (const entry of entries) {
        const form = entry.forms.find((f) => rest.startsWith(f, pos));
        if (!form) continue;
        const end = pos + form.length;
        if (!isRightBoundary(rest[end]) || overlaps(protectedRanges, pos, end)) continue;
        out += rest.slice(cursor, pos) + `[${escapeLinkText(form)}](${SOURCE_FILE_HREF_PREFIX}${entry.documentId})`;
        cursor = end;
        pos = end;
        replaced = true;
        break;
      }
    }
    if (!replaced) pos++;
  }
  return cursor === 0 ? rest : out + rest.slice(cursor);
}

/**
 * Renders document names on Source lines (a line that starts with a bold label ending in a colon) as links to
 * `#source-file-<id>`, when the name equals the name of exactly one target. Code, existing links and every other
 * character are left as written. The label word is never inspected.
 */
export function linkSourceLines(text: string, targets: readonly SourceLineTarget[]): string {
  if (typeof text !== 'string' || text.length === 0 || !Array.isArray(targets) || targets.length === 0) return text;
  const entries = buildEntries(targets);
  if (entries.length === 0) return text;
  const code = codeRanges(text);
  let out = '';
  let changed = false;
  let lineStart = 0;
  while (lineStart <= text.length) {
    const newline = text.indexOf('\n', lineStart);
    const lineEnd = newline < 0 ? text.length : newline;
    const line = text.slice(lineStart, lineEnd);
    let rendered = line;
    if (!overlaps(code, lineStart, lineStart + 1)) {
      const label = SOURCE_LABEL_RE.exec(line);
      if (label) {
        const restOffset = lineStart + label[0].length;
        const rest = line.slice(label[0].length);
        const next = rewriteRest(rest, restOffset, code, entries);
        if (next !== rest) {
          rendered = label[0] + next;
          changed = true;
        }
      }
    }
    out += rendered;
    if (newline < 0) break;
    out += '\n';
    lineStart = newline + 1;
  }
  return changed ? out : text;
}

/** The lower-case document id of a `#source-file-<id>` href, or null for any other href. */
export function sourceFileIdFromHref(href: unknown): string | null {
  if (typeof href !== 'string' || !href.startsWith(SOURCE_FILE_HREF_PREFIX)) return null;
  const id = href.slice(SOURCE_FILE_HREF_PREFIX.length);
  return isDocumentId(id) ? id.toLowerCase() : null;
}
