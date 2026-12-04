import { describe, expect, it } from 'vitest';
import { answerQualityStrings } from '@/translations/answer-quality';

// D-06.3-22 (owner decision 2026-12-04): the answer-quality block stays en, zh and it by contract; other locales use en.
describe('answer-quality locale contract (D-06.3-22)', () => {
  it('en, zh and it have their own strings', () => {
    const en = answerQualityStrings('en');
    expect(answerQualityStrings('zh').sourceWithdrawn).not.toBe(en.sourceWithdrawn);
    expect(answerQualityStrings('it').sourceWithdrawn).not.toBe(en.sourceWithdrawn);
  });

  it('every other app locale falls back to the whole en block', () => {
    for (const locale of ['am', 'ar', 'de', 'es', 'fr', 'hi', 'hr', 'ja', 'ko', 'lt', 'pt', 'ru', 'sl', 'sr', 'sw', 'yo']) {
      expect(answerQualityStrings(locale)).toBe(answerQualityStrings('en'));
    }
  });
});
