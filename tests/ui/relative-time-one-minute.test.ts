import { describe, expect, it } from 'vitest';
import { translations } from '@/translations';
import { getRelativeTimeCached } from '@/lib/utils/date-grouping';

// The phone sidebar shows a relative time under each chat. One minute after a chat was saved it read the raw key
// "oneMinuteAgo": date-grouping asks for t('oneMinuteAgo') and no language file defined it (live verification,
// Pixel 7 and iPhone 15 profiles).
describe('relative time, one minute ago', () => {
  const at = (minutes: number) => new Date(Date.now() - minutes * 60000 - 5000).toISOString();

  for (const [lang, table] of Object.entries(translations)) {
    // Same fallback as the language provider: the language's text, then English, then the key itself.
    const t = (key: string) => ((table as Record<string, unknown>)[key] as string | undefined) ?? ((translations.en as Record<string, unknown>)[key] as string | undefined) ?? key;
    it(`${lang} has a text for one minute ago`, () => {
      const text = getRelativeTimeCached(at(1), t);
      expect(text).not.toBe('oneMinuteAgo');
      expect(text.length).toBeGreaterThan(0);
    });
  }
});
