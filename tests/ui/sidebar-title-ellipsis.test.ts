import { describe, expect, it } from 'vitest';
import { sanitizeTitlePure } from '@/lib/utils/sanitize-title';

describe('sidebar chat title truncation', () => {
  it('ends a long title with one ellipsis character, not three dots', () => {
    const long = sanitizeTitlePure('word '.repeat(30));
    expect(long.length).toBeLessThanOrEqual(70);
    expect(long.endsWith('…')).toBe(true);
    expect(long.endsWith('...')).toBe(false);
  });
});
