export const SOURCE_LINKS_ENV = 'NEXT_PUBLIC_RAG_SOURCE_LINKS';

export interface SourceLinksLimits {
  signedUrlTtlSeconds: number;
  maxDocumentIds: number;
  maxPage: number;
}

export class SourceLinksConfigError extends Error {}

export function sourceLinksEnabled(): boolean {
  return false;
}

export function parseSourceLinksLimits(_raw: unknown): SourceLinksLimits {
  return { signedUrlTtlSeconds: 0, maxDocumentIds: 0, maxPage: 0 };
}

export function sourceLinksLimits(): SourceLinksLimits {
  return parseSourceLinksLimits(null);
}

export function parseSourcePage(_value: string | null | undefined, _maxPage: number): number | null {
  return null;
}
