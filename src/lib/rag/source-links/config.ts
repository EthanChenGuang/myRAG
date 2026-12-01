/**
 * Source links (Phase 5.5): the call-time switch and the committed limits (config/rag/source-links.json).
 * The switch is read on every call so tests can change it; a production build inlines NEXT_PUBLIC_ values.
 */
import rawLimits from '../../../../config/rag/source-links.json';

export const SOURCE_LINKS_ENV = 'NEXT_PUBLIC_RAG_SOURCE_LINKS';

export interface SourceLinksLimits {
  signedUrlTtlSeconds: number;
  maxDocumentIds: number;
  maxPage: number;
}

export class SourceLinksConfigError extends Error {
  constructor(message: string) {
    super(`[Source Links] config/rag/source-links.json is invalid: ${message}`);
    this.name = 'SourceLinksConfigError';
  }
}

export function sourceLinksEnabled(): boolean {
  return (process.env.NEXT_PUBLIC_RAG_SOURCE_LINKS ?? '').trim() === 'true';
}

const BOUNDS = {
  signed_url_ttl_seconds: [30, 600],
  max_document_ids: [1, 100],
  max_page: [1, 100000],
} as const;

const KEYS = ['version', ...Object.keys(BOUNDS)];

function boundedInt(raw: Record<string, unknown>, key: keyof typeof BOUNDS): number {
  const value = raw[key];
  const [min, max] = BOUNDS[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new SourceLinksConfigError(`${key} must be an integer from ${min} to ${max}`);
  }
  return value;
}

export function parseSourceLinksLimits(raw: unknown): SourceLinksLimits {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new SourceLinksConfigError('expected an object');
  }
  const record = raw as Record<string, unknown>;
  const extra = Object.keys(record).filter((key) => !KEYS.includes(key));
  if (extra.length > 0) throw new SourceLinksConfigError(`unknown key ${extra.join(', ')}`);
  if (record.version !== 1) throw new SourceLinksConfigError('version must be 1');
  return Object.freeze({
    signedUrlTtlSeconds: boundedInt(record, 'signed_url_ttl_seconds'),
    maxDocumentIds: boundedInt(record, 'max_document_ids'),
    maxPage: boundedInt(record, 'max_page'),
  });
}

let cached: SourceLinksLimits | null = null;

export function sourceLinksLimits(): SourceLinksLimits {
  if (cached === null) cached = parseSourceLinksLimits(rawLimits);
  return cached;
}

const PAGE_PATTERN = /^[1-9][0-9]*$/;

export function parseSourcePage(value: string | null | undefined, maxPage: number): number | null {
  if (typeof value !== 'string' || !PAGE_PATTERN.test(value) || value.length > 15) return null;
  const page = Number(value);
  return page <= maxPage ? page : null;
}
