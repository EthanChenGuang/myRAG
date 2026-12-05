import { describe, expect, it } from 'vitest';
import {
  legacyRefusalLanguage,
  LEGACY_NO_INFORMATION_EN,
  LEGACY_NO_INFORMATION_ES,
  noKnowledgeBaseResponse,
  noKnowledgeBaseResponseLanguage,
} from '@/lib/rag/generation/messages';
import { fixedText } from '@/lib/rag/lang/texts';

// Neutral synthetic questions.
const EN = 'What is the value of the second item in the list?';
const ZH = '列表中第二项的数值是多少？';
const IT_ACCENT = 'Qual è il valore del secondo elemento della lista?';
const IT_PLAIN = 'Come posso trovare la data con una ricerca nel documento?';
const ES_MARK = '¿Cuántos pasos tiene el proceso descrito?';
const ES_PLAIN = 'Cuántos pasos tiene el proceso del documento con la lista?';
const ES_WORDS = 'Puedo hacer esto con la lista de hoy?';

describe('legacyRefusalLanguage (languages unset / registry texts off)', () => {
  it.each([
    { name: 'English question', question: EN, expected: 'en' },
    { name: 'Chinese question', question: ZH, expected: 'en' },
    { name: 'empty question', question: '', expected: 'en' },
    { name: 'Spanish question with an inverted mark', question: ES_MARK, expected: 'es' },
    { name: 'Spanish question without marks (tie with Italian stopwords)', question: ES_PLAIN, expected: 'es' },
    { name: 'Spanish question with shared words', question: ES_WORDS, expected: 'es' },
    { name: 'Italian question with an accent', question: IT_ACCENT, expected: 'it' },
    { name: 'Italian question sharing Spanish words', question: IT_PLAIN, expected: 'it' },
  ])('English UI, $name → $expected', ({ question, expected }) => {
    expect(legacyRefusalLanguage(question, 'en')).toBe(expected);
  });

  it('keeps a non-English UI language whatever the question', () => {
    expect(legacyRefusalLanguage(ES_MARK, 'zh')).toBe('zh');
    expect(legacyRefusalLanguage(IT_PLAIN, 'zh')).toBe('zh');
    expect(legacyRefusalLanguage(EN, 'it')).toBe('it');
  });
});

describe('noKnowledgeBaseResponse', () => {
  it('keeps the English and Spanish constants and English for zh and unknown codes', () => {
    expect(noKnowledgeBaseResponse('en')).toBe(LEGACY_NO_INFORMATION_EN);
    expect(noKnowledgeBaseResponse('es')).toBe(LEGACY_NO_INFORMATION_ES);
    expect(noKnowledgeBaseResponse('zh')).toBe(LEGACY_NO_INFORMATION_EN);
    expect(noKnowledgeBaseResponse('xx')).toBe(LEGACY_NO_INFORMATION_EN);
    expect(noKnowledgeBaseResponseLanguage('zh')).toBe('en');
  });

  it('renders Italian from the registry', () => {
    expect(noKnowledgeBaseResponseLanguage('it')).toBe('it');
    expect(noKnowledgeBaseResponse('it')).toBe(fixedText('notices.no_information', 'it'));
    expect(noKnowledgeBaseResponse('it')).not.toBe(LEGACY_NO_INFORMATION_EN);
  });
});
