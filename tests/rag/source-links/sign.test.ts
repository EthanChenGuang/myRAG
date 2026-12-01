import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetObjectStoreForTests, setObjectStoreForTests } from '@/lib/rag/ingest/object-store';
import { sourceLinksLimits } from '@/lib/rag/source-links/config';
import { originalKindOf, signOriginal, type OpenableOriginal } from '@/lib/rag/source-links/resolve';
import { createFakeObjectStore, type FakeObjectStore } from '../../helpers/fake-object-store';
import { STORAGE_URL } from '../../helpers/source-links-fixture';

const KEY_PDF = 's:default/00000000-0000-4000-8000-00000000d001/1/original.pdf';
const KEY_DOCX = 's:default/00000000-0000-4000-8000-00000000d002/1/original.docx';

const pdf: OpenableOriginal = { documentId: '00000000-0000-4000-8000-00000000d001', key: KEY_PDF, kind: 'pdf' };
const docx: OpenableOriginal = { documentId: '00000000-0000-4000-8000-00000000d002', key: KEY_DOCX, kind: 'file' };

let store: FakeObjectStore;

function stored(...keys: string[]): void {
  for (const key of keys) store.objects.set(key, { bytes: new Uint8Array([1]), contentType: 'application/octet-stream' });
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', STORAGE_URL);
  store = createFakeObjectStore();
  setObjectStoreForTests(store);
});

afterEach(() => {
  resetObjectStoreForTests();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('originalKindOf', () => {
  it('is pdf only for a key ending in .pdf', () => {
    expect(originalKindOf(KEY_PDF)).toBe('pdf');
    expect(originalKindOf('s:default/x/1/original.PDF')).toBe('pdf');
    expect(originalKindOf(KEY_DOCX)).toBe('file');
    expect(originalKindOf('s:default/x/1/original.html')).toBe('file');
    expect(originalKindOf('s:default/x/1/original.pdf.bin')).toBe('file');
  });
});

describe('signOriginal', () => {
  it('returns null and makes no sign call when the object does not exist', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await signOriginal(pdf, { page: 7 })).toBeNull();
    expect(store.signCalls).toEqual([]);
  });

  it('returns null when the signed URL is on another origin than NEXT_PUBLIC_SUPABASE_URL', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    stored(KEY_PDF);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://other-ref.storage.test');
    const signing = vi.spyOn(store, 'signedUrl').mockResolvedValue(`${STORAGE_URL}/storage/v1/object/sign/x?token=t`);
    expect(await signOriginal(pdf)).toBeNull();
    expect(signing).toHaveBeenCalledTimes(1);

    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', STORAGE_URL);
    signing.mockResolvedValue('https://attacker.test/redirect');
    expect(await signOriginal(pdf)).toBeNull();
  });

  it('adds #page=N to a pdf with a page, nothing to a pdf without one', async () => {
    stored(KEY_PDF);
    const withPage = await signOriginal(pdf, { page: 7 });
    expect(withPage?.startsWith(`${STORAGE_URL}/`)).toBe(true);
    expect(withPage?.endsWith('#page=7')).toBe(true);
    const withoutPage = await signOriginal(pdf, { page: null });
    expect(withoutPage).not.toBeNull();
    expect(withoutPage).not.toContain('#');
    expect(store.signCalls.map((call) => call.download)).toEqual([false, false]);
  });

  it('a file that is not a pdf gets no fragment and is signed for download', async () => {
    stored(KEY_DOCX);
    const target = await signOriginal(docx, { page: 7 });
    expect(target).not.toBeNull();
    expect(target).not.toContain('#');
    expect(store.signCalls).toEqual([{ key: KEY_DOCX, expiresIn: sourceLinksLimits().signedUrlTtlSeconds, download: true }]);
  });

  it('passes the configured lifetime, and the URL stops opening after it', async () => {
    stored(KEY_PDF);
    let now = 1_000_000;
    store.now = () => now;
    const target = await signOriginal(pdf);
    expect(store.signCalls[0]?.expiresIn).toBe(sourceLinksLimits().signedUrlTtlSeconds);
    expect(sourceLinksLimits().signedUrlTtlSeconds).toBe(120);
    expect(store.redeem(target as string)).toBe('ok');
    now += 120 * 1000;
    expect(store.redeem(target as string)).toBe('expired');
  });

  it('ignores a page outside 1..max_page', async () => {
    stored(KEY_PDF);
    for (const page of [0, -1, 1.5, sourceLinksLimits().maxPage + 1]) {
      expect(await signOriginal(pdf, { page })).not.toContain('#');
    }
  });

  it('a store that throws gives null and one [Source Links] warning without the key or the URL', async () => {
    stored(KEY_PDF);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    store.failOn('sign');
    expect(await signOriginal(pdf, { page: 2 })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('[Source Links]');
    const text = JSON.stringify(warn.mock.calls);
    expect(text).not.toContain(KEY_PDF);
    expect(text).not.toContain(STORAGE_URL);
    expect(text).not.toContain(pdf.documentId);
  });
});
