import { describe, expect, it } from 'vitest';
import { detectLanguage } from '@/lib/title-generator';

// Legal re-verification: a short Italian question with a proper noun got an English title (score 1 < 2 fell back to en).
describe('title language for short Italian questions', () => {
  it.each([
    "Qual è la capitale dell'Australia?",
    "Chi è il presidente della Repubblica?",
    "Cos'è l'IVA?",
    'Quanto costa la marca da bollo?',
  ])('Italian -> it: %s', (q) => {
    expect(detectLanguage(q)).toBe('it');
  });

  it('keeps short English, Spanish and French questions', () => {
    expect(detectLanguage('What is the capital of Australia?')).toBe('en');
    expect(detectLanguage('¿Cuál es la capital de Australia?')).toBe('es');
    expect(detectLanguage("Quelle est la capitale de l'Australie ?")).toBe('fr');
  });
});
