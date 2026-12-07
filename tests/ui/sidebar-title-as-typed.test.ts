import { describe, expect, it } from 'vitest';
import { sanitizeTitlePure } from '@/lib/utils/sanitize-title';

// The sidebar re-cased every chat title and dropped leading words such as "about", so a renamed chat showed a
// different title than the one the user typed ("iPhone setup" -> "IPhone Setup", "about pricing" -> "Pricing").
describe('sidebar chat title display', () => {
  it('keeps the title as typed', () => {
    expect(sanitizeTitlePure('iPhone setup notes')).toBe('iPhone setup notes');
    expect(sanitizeTitlePure('Error code ABC-12 in v2.1')).toBe('Error code ABC-12 in v2.1');
    expect(sanitizeTitlePure('rename check mxd4abc')).toBe('rename check mxd4abc');
    expect(sanitizeTitlePure('what is the refund window?')).toBe('what is the refund window?');
  });

  it('keeps leading words the user wrote', () => {
    expect(sanitizeTitlePure('about pricing tiers')).toBe('about pricing tiers');
    expect(sanitizeTitlePure('Summary of the March report')).toBe('Summary of the March report');
  });

  it('still strips markdown, caps the length and falls back for empty titles', () => {
    expect(sanitizeTitlePure('**Bold** title')).toBe('Bold title');
    expect(sanitizeTitlePure('# Heading text')).toBe('Heading text');
    expect(sanitizeTitlePure('')).toBe('New Chat');
    const long = sanitizeTitlePure('word '.repeat(30));
    expect(long.length).toBeLessThanOrEqual(70);
    expect(long.endsWith('…')).toBe(true);
  });
});
