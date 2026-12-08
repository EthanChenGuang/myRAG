import { describe, expect, it } from 'vitest';
import { getRelativeTimeCached } from '@/lib/utils/date-grouping';
import { translations } from '@/translations';

// verify-prod D4: the phone chat list showed the raw key "oneMinuteAgo" because no translation file defined it.
const RELATIVE_KEYS = ['justNow', 'oneMinuteAgo', 'minutesAgo', 'oneHourAgo', 'hoursAgo', 'oneDayAgo', 'daysAgo'] as const;

describe('relative time labels (verify-prod D4)', () => {
  it.each(Object.keys(translations))('%s defines every key getRelativeTimeCached reads', (lang) => {
    const table = translations[lang as keyof typeof translations] as Record<string, unknown>;
    for (const key of RELATIVE_KEYS) expect(typeof table[key], `${lang}.${key}`).toBe('string');
  });

  it('a chat updated one minute ago is labelled with text, not the key', () => {
    const t = (key: string) => ((translations.en as Record<string, unknown>)[key] as string | undefined) ?? key;
    const label = getRelativeTimeCached(new Date(Date.now() - 61_000).toISOString(), t);
    expect(label).not.toBe('oneMinuteAgo');
    expect(label).toMatch(/minute/i);
  });
});
