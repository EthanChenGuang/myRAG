export const SOURCE_LINKS_MAX_PAGE = 100000;

const DOCUMENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isDocumentId(value: unknown): value is string {
  return typeof value === 'string' && DOCUMENT_ID.test(value);
}

/** The app link that opens a document's original file; it holds the id and, when valid, the page and nothing else. */
export function sourceFileHref(documentId: string, page?: number | null): string | null {
  if (!isDocumentId(documentId)) return null;
  const base = `/api/documents/${documentId.toLowerCase()}/original`;
  const validPage = typeof page === 'number' && Number.isInteger(page) && page >= 1 && page <= SOURCE_LINKS_MAX_PAGE;
  return validPage ? `${base}?page=${page}` : base;
}
