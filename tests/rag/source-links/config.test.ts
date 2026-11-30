import { afterEach, describe, expect, test } from 'vitest';
import {
  SOURCE_LINKS_ENV,
  SourceLinksConfigError,
  parseSourceLinksLimits,
  parseSourcePage,
  sourceLinksEnabled,
  sourceLinksLimits,
} from '@/lib/rag/source-links/config';
import * as rag from '@/lib/rag';

const original = process.env[SOURCE_LINKS_ENV];

afterEach(() => {
  if (original === undefined) delete process.env[SOURCE_LINKS_ENV];
  else process.env[SOURCE_LINKS_ENV] = original;
});

const valid = { version: 1, signed_url_ttl_seconds: 120, max_document_ids: 100, max_page: 100000 };

describe('sourceLinksEnabled', () => {
  test('names the switch', () => {
    expect(SOURCE_LINKS_ENV).toBe('NEXT_PUBLIC_RAG_SOURCE_LINKS');
  });

  test('is false when the variable is unset', () => {
    delete process.env[SOURCE_LINKS_ENV];
    expect(sourceLinksEnabled()).toBe(false);
  });

  test.each(['', 'false', 'TRUE', '1', 'on', 'yes'])('is false for %j', (value) => {
    process.env[SOURCE_LINKS_ENV] = value;
    expect(sourceLinksEnabled()).toBe(false);
  });

  test.each(['true', ' true '])('is true for %j', (value) => {
    process.env[SOURCE_LINKS_ENV] = value;
    expect(sourceLinksEnabled()).toBe(true);
  });

  test('reads the variable on every call', () => {
    process.env[SOURCE_LINKS_ENV] = 'true';
    const first = sourceLinksEnabled();
    process.env[SOURCE_LINKS_ENV] = 'false';
    const second = sourceLinksEnabled();
    expect([first, second]).toEqual([true, false]);
  });
});

describe('sourceLinksLimits', () => {
  test('returns the committed limits', () => {
    expect(sourceLinksLimits()).toEqual({ signedUrlTtlSeconds: 120, maxDocumentIds: 100, maxPage: 100000 });
  });

  test('is exported from @/lib/rag with the page parser', () => {
    expect(rag.sourceLinksEnabled).toBe(sourceLinksEnabled);
    expect(rag.sourceLinksLimits).toBe(sourceLinksLimits);
    expect(rag.parseSourcePage).toBe(parseSourcePage);
  });
});

describe('parseSourceLinksLimits', () => {
  test.each([30, 600])('accepts a lifetime of %d seconds', (ttl) => {
    expect(parseSourceLinksLimits({ ...valid, signed_url_ttl_seconds: ttl }).signedUrlTtlSeconds).toBe(ttl);
  });

  test.each([29, 601, 120.5, '120'])('rejects a lifetime of %j', (ttl) => {
    expect(() => parseSourceLinksLimits({ ...valid, signed_url_ttl_seconds: ttl })).toThrow(SourceLinksConfigError);
  });

  test('rejects a missing key', () => {
    const rest: Record<string, unknown> = { ...valid };
    delete rest.max_page;
    expect(() => parseSourceLinksLimits(rest)).toThrow(SourceLinksConfigError);
  });

  test('rejects an unknown extra key', () => {
    expect(() => parseSourceLinksLimits({ ...valid, extra: 1 })).toThrow(SourceLinksConfigError);
  });

  test.each([0, 101])('rejects max_document_ids %d', (n) => {
    expect(() => parseSourceLinksLimits({ ...valid, max_document_ids: n })).toThrow(SourceLinksConfigError);
  });

  test.each([0, 100001])('rejects max_page %d', (n) => {
    expect(() => parseSourceLinksLimits({ ...valid, max_page: n })).toThrow(SourceLinksConfigError);
  });
});

describe('parseSourcePage', () => {
  test.each([
    ['12', 12],
    ['1', 1],
    ['100000', 100000],
  ])('parses %j as %d', (value, expected) => {
    expect(parseSourcePage(value, 100000)).toBe(expected);
  });

  test.each([null, '', '0', '-1', '1.5', '012', 'abc', '12abc', ' 12', '100001'])('returns null for %j', (value) => {
    expect(parseSourcePage(value, 100000)).toBeNull();
  });
});
