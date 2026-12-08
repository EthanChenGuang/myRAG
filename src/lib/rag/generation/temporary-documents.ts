import { wrapDocuments } from '../context/wrap';
import { readSecurityConfig } from '../security/config';

/** A document the user attached to this turn only; its text arrives in the request and is never stored or indexed. */
export interface TemporaryDocument {
  id: string;
  name: string;
  text: string;
}

export interface TemporaryContextOptions {
  /** Wrap the text in a `<documents>` element under the data-not-instructions notice; defaults to RAG_CONTEXT_TAGGING. */
  tagging?: boolean;
  /** Upper bound on the characters of attachment text added to the context, shared by every attachment of the turn. */
  maxChars?: number;
}

/** About 6000 tokens of Latin text, the default RAG_CONTEXT_TOKEN_BUDGET. */
export const TEMPORARY_DOCUMENT_MAX_CHARS = 24000;
const TRUNCATED = '\n[...]';
const NO_CONTEXT = /^\s*no relevant context found\.?\s*$/i;

interface DocumentPartLike {
  type?: unknown;
  document?: { id?: unknown; name?: unknown; text?: unknown } | null;
}

/**
 * The document parts of a user message that carry their own text. Knowledge-base mentions are sent with empty text and
 * resolved by id on the server, so they are not temporary documents.
 */
export function extractTemporaryDocuments(content: unknown): TemporaryDocument[] {
  if (!Array.isArray(content)) return [];
  const docs: TemporaryDocument[] = [];
  for (const part of content as DocumentPartLike[]) {
    if (!part || part.type !== 'document' || !part.document) continue;
    const { id, name, text } = part.document;
    if (typeof text !== 'string' || text.trim() === '') continue;
    docs.push({
      id: typeof id === 'string' ? id : '',
      name: typeof name === 'string' && name.trim() ? name.trim() : 'attachment',
      text,
    });
  }
  return docs;
}

function clip(docs: readonly TemporaryDocument[], maxChars: number): TemporaryDocument[] {
  let left = Math.max(0, maxChars);
  const kept: TemporaryDocument[] = [];
  for (const doc of docs) {
    if (left <= 0) break;
    const text = doc.text.length > left ? `${doc.text.slice(0, left)}${TRUNCATED}` : doc.text;
    left -= Math.min(doc.text.length, left);
    kept.push({ ...doc, text });
  }
  return kept;
}

function renderPlain(docs: readonly TemporaryDocument[]): string {
  return docs
    .map((doc) => `=== DOCUMENT ATTACHED BY THE USER: ${doc.name} ===\n\n${doc.text}\n\n=== END OF ATTACHED DOCUMENT ===`)
    .join('\n\n');
}

/**
 * The context with this turn's attached documents in front of it. A knowledge-base context is kept after them; the
 * no-context sentinel is replaced, so a turn whose only evidence is an attachment is not refused as empty.
 */
export function withTemporaryDocuments(
  context: string,
  docs: readonly TemporaryDocument[],
  options: TemporaryContextOptions = {},
): string {
  const kept = clip(docs, options.maxChars ?? TEMPORARY_DOCUMENT_MAX_CHARS);
  if (kept.length === 0) return context;
  const tagging = options.tagging ?? readSecurityConfig().contextTagging;
  const block = tagging
    ? (wrapDocuments(kept.map((doc, index) => ({ id: `a${index + 1}`, source: doc.name, text: doc.text }))) ?? '')
    : renderPlain(kept);
  if (!block) return context;
  return context.trim() === '' || NO_CONTEXT.test(context) ? block : `${block}\n\n${context}`;
}
