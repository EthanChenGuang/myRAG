import { describe, expect, it } from 'vitest';
import { fixedText } from '@/lib/rag/lang/texts';
import { NO_ANSWER_SENTINEL } from '@/lib/rag/generation/sentinel';

const LANGUAGES = ['en', 'zh', 'it'] as const;

function params(language: string) {
  return {
    sentinel: NO_ANSWER_SENTINEL,
    not_covered: fixedText('labels.not_covered', language),
    general_knowledge: fixedText('labels.general_knowledge', language),
    from_documents: fixedText('labels.from_documents', language),
  };
}

// Debug unanswerable-false-answers (F1): a single-fact question whose subject is in the context but whose asked fact is
// not must end in the sentinel, never in the not-covered label next to facts nobody asked for.
const PARTIAL_UNASKED: Record<(typeof LANGUAGES)[number], string> = {
  en: 'facts in the context that the question does not ask for are never a covered part',
  zh: '上下文中有但问题没有问到的事实，永远不算已涵盖的部分',
  it: 'i fatti del contesto che la domanda non chiede non sono mai una parte coperta',
};

describe('answer rule wording (debug unanswerable-false-answers)', () => {
  for (const language of LANGUAGES) {
    it(`${language}: partial_answer excludes unasked facts and shows a single-fact example answered with the sentinel`, () => {
      const text = fixedText('instructions.partial_answer', language, params(language));
      expect(text).toContain(PARTIAL_UNASKED[language]);
      expect(text.endsWith(`\n${NO_ANSWER_SENTINEL}`)).toBe(true);
      expect(text.split(fixedText('labels.not_covered', language)).length).toBeGreaterThan(1);
    });
  }
});
