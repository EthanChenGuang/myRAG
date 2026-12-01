import { afterEach, describe, expect, test, vi } from 'vitest';
import { sourceFileHref, SOURCE_LINKS_MAX_PAGE } from '@/lib/source-links/href';
import { sourceLinkStrings } from '@/translations/source-links';

const ID_UPPER = '3F2B8C1E-5D4A-4B6F-9A7C-1E2D3C4B5A69';
const ID = ID_UPPER.toLowerCase();
const SHAPE = /^\/api\/documents\/[0-9a-f-]{36}\/original(\?page=[1-9][0-9]{0,5})?$/;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function loadFlag(value: string | undefined): Promise<boolean> {
  vi.resetModules();
  if (value === undefined) vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', undefined as unknown as string);
  else vi.stubEnv('NEXT_PUBLIC_RAG_SOURCE_LINKS', value);
  const mod = await import('@/lib/source-links/flag');
  return mod.SOURCE_LINKS_ENABLED;
}

describe('SOURCE_LINKS_ENABLED', () => {
  test('is true for the literal true', async () => {
    expect(await loadFlag('true')).toBe(true);
  });
  test('is true for true with surrounding white space', async () => {
    expect(await loadFlag('  true \n')).toBe(true);
  });
  test('is false when unset', async () => {
    expect(await loadFlag(undefined)).toBe(false);
  });
  test.each(['false', 'TRUE', '1', 'yes', ''])('is false for %j', async (value) => {
    expect(await loadFlag(value)).toBe(false);
  });
});

describe('sourceFileHref', () => {
  test('builds the original link with a page, lower-casing the id', () => {
    expect(sourceFileHref(ID_UPPER, 12)).toBe(`/api/documents/${ID}/original?page=12`);
  });
  test('accepts the first and the last page', () => {
    expect(sourceFileHref(ID, 1)).toBe(`/api/documents/${ID}/original?page=1`);
    expect(sourceFileHref(ID, SOURCE_LINKS_MAX_PAGE)).toBe(`/api/documents/${ID}/original?page=100000`);
  });
  test.each([null, undefined, 0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 100001])('drops the page for %s', (page) => {
    expect(sourceFileHref(ID, page as number | null | undefined)).toBe(`/api/documents/${ID}/original`);
  });
  test.each(['', 'not-a-uuid', `${ID}x`, `../${ID}`, `${ID}/original`, '3f2b8c1e5d4a4b6f9a7c1e2d3c4b5a69'])('returns null for the id %j', (id) => {
    expect(sourceFileHref(id, 3)).toBeNull();
  });
  test('returns null for a non-string id', () => {
    expect(sourceFileHref(42 as unknown as string, 3)).toBeNull();
  });
  test('every result has the fixed shape', () => {
    for (const page of [null, 1, 7, 99999, 100000, 100001, 0, 2.5]) {
      const href = sourceFileHref(ID_UPPER, page);
      expect(href).not.toBeNull();
      expect(href).toMatch(SHAPE);
    }
  });
});

describe('sourceLinkStrings', () => {
  const keys = (language: string) => Object.keys(sourceLinkStrings(language)).sort();
  test('en, zh and it have the same keys', () => {
    expect(keys('en').length).toBeGreaterThan(0);
    expect(keys('zh')).toEqual(keys('en'));
    expect(keys('it')).toEqual(keys('en'));
  });
  test('every string is non-empty in every language', () => {
    for (const language of ['en', 'zh', 'it']) {
      const strings = sourceLinkStrings(language);
      for (const [key, value] of Object.entries(strings)) {
        const text = typeof value === 'function' ? (value as (a: string | number, b?: number) => string)('Doc alpha.pdf', 12) : value;
        expect(typeof text, `${language}.${key}`).toBe('string');
        expect((text as string).length, `${language}.${key}`).toBeGreaterThan(0);
      }
    }
  });
  test('another language gets the en strings', () => {
    expect(sourceLinkStrings('fr')).toBe(sourceLinkStrings('en'));
    expect(sourceLinkStrings('__proto__')).toBe(sourceLinkStrings('en'));
  });
  test('openAtPage names the page', () => {
    for (const language of ['en', 'zh', 'it']) expect(sourceLinkStrings(language).openAtPage(12)).toContain('12');
    expect(sourceLinkStrings('en').openAtPage(12)).toBe('Open at page 12');
  });
  test('openAtPageLabel keeps the title unchanged and names the page', () => {
    const title = 'Doc <alpha> & *beta*.pdf';
    for (const language of ['en', 'zh', 'it']) {
      const label = sourceLinkStrings(language).openAtPageLabel(title, 12);
      expect(label).toContain(title);
      expect(label).toContain('12');
    }
  });
  test('an empty title falls back to the action text alone', () => {
    const en = sourceLinkStrings('en');
    expect(en.openFileLabel('  ')).toBe(en.openFile);
    expect(en.downloadFileLabel('')).toBe(en.downloadFile);
    expect(en.openAtPageLabel('', 4)).toBe(en.openAtPage(4));
  });
});
