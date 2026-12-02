import { isDocumentId, SOURCE_LINKS_MAX_PAGE } from '@/lib/source-links/href';
import type { SourceLineTarget } from '@/lib/source-links/source-line';

export interface MessageSourceTarget extends SourceLineTarget {
  page: number | null;
}

interface Collected {
  names: string[];
  page: number | null;
  citationPages: Array<number | null>;
}

type Entry = Record<string, unknown>;

function isRecord(value: unknown): value is Entry {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function entries(value: unknown): Entry[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function validPage(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= SOURCE_LINKS_MAX_PAGE ? value : null;
}

function nameOf(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  return name.length > 0 ? name : null;
}

function payloadDocuments(part: Entry): Entry[] {
  if (part.type === 'metadata') return entries(part.usedDocuments);
  if (part.type === 'document_reference') return entries(part.documents);
  if ((part.type === 'tool_result' || part.type === 'tool-result') && part.toolName === 'query_documents') {
    return [part.result, part.output].flatMap((holder) => (isRecord(holder) ? entries(holder.documents) : []));
  }
  return [];
}

/**
 * The documents a message refers to (payload parts and citations), each with the names that only it carries and a page:
 * the payload entry's own page, else the page all its citations share. Display only; the open route checks every click.
 */
export function sourceLineTargets(content: unknown, citations: unknown): MessageSourceTarget[] {
  const byId = new Map<string, Collected>();
  const add = (rawId: unknown, names: unknown[], page: number | null, citationPage?: number | null) => {
    if (!isDocumentId(rawId)) return;
    const id = rawId.toLowerCase();
    const entry = byId.get(id) ?? { names: [], page: null, citationPages: [] };
    for (const raw of names) {
      const name = nameOf(raw);
      if (name !== null && !entry.names.includes(name)) entry.names.push(name);
    }
    if (entry.page === null && page !== null) entry.page = page;
    if (citationPage !== undefined) entry.citationPages.push(citationPage);
    byId.set(id, entry);
  };

  for (const part of entries(content)) {
    for (const doc of payloadDocuments(part)) {
      add(doc.documentId ?? doc.id, [doc.title, doc.name, doc.filename], validPage(doc.page));
    }
  }
  for (const citation of entries(citations)) {
    add(citation.documentId, [citation.documentName], null, validPage(citation.page));
  }

  const owners = new Map<string, Set<string>>();
  for (const [id, entry] of byId) {
    for (const name of entry.names) {
      const key = name.normalize('NFC');
      const set = owners.get(key) ?? new Set<string>();
      set.add(id);
      owners.set(key, set);
    }
  }

  const out: MessageSourceTarget[] = [];
  for (const [id, entry] of byId) {
    const names = entry.names.filter((name) => owners.get(name.normalize('NFC'))!.size === 1);
    if (names.length === 0) continue;
    const pages = entry.citationPages;
    const shared = pages.length > 0 && pages.every((p) => p !== null && p === pages[0]) ? pages[0] : null;
    out.push({ documentId: id, names, page: entry.page ?? shared });
  }
  return out;
}
