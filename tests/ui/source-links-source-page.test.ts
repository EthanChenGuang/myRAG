import { describe, expect, test } from 'vitest';
import { documentSourceFields } from '@/components/providers/sources-provider';

/** Phase 5.5 D-20: documentSourceFields copies a valid page of a document payload entry onto its Source. Synthetic values only. */
describe('documentSourceFields page (Phase 5.5 D-20)', () => {
  test('copies an integer page of at least 1', () => {
    expect(documentSourceFields({ id: 'doc-a', page: 12 })).toEqual({ page: 12 });
  });

  test.each([0, -3, 2.5, '12', null])('copies nothing for page %s', (page) => {
    expect(documentSourceFields({ id: 'doc-a', page })).toEqual({});
  });

  test('copies nothing when the key is missing', () => {
    expect(documentSourceFields({ id: 'doc-a' })).toEqual({});
  });

  test('leaves the version and also-in fields as before', () => {
    const alsoIn = [{ documentId: 'doc-b', filename: 'Doc beta.md', chunkId: 'chunk-b1' }];
    const base = { version: 2, isCurrent: false, effectiveFrom: '2025-01-01', effectiveTo: null, alsoIn };
    expect(documentSourceFields({ ...base, other: 1 })).toEqual(base);
    expect(documentSourceFields({ ...base, page: 4 })).toEqual({ ...base, page: 4 });
    expect(documentSourceFields({ ...base, page: 0 })).toEqual(base);
  });
});
