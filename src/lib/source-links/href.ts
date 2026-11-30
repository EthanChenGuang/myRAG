export const SOURCE_LINKS_MAX_PAGE = 100000;

export function isDocumentId(_value: unknown): _value is string {
  return false;
}

export function sourceFileHref(_documentId: string, _page?: number | null): string | null {
  return null;
}
