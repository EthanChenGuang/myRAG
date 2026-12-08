import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveInitialLanguage } from '@/translations/resolve';

const ROOT = path.resolve(__dirname, '..', '..');

// /auth ignored an Italian browser locale; the UI language now falls back to the browser's languages.
describe('initial UI language from the browser', () => {
  it('uses the first supported browser language when nothing is stored', () => {
    expect(resolveInitialLanguage(null, undefined, ['it-IT', 'en-US'])).toBe('it');
    expect(resolveInitialLanguage(null, 'en', ['xx-YY', 'fr-CA'])).toBe('fr');
  });

  it('a stored choice still wins over the browser', () => {
    expect(resolveInitialLanguage('en', undefined, ['it-IT'])).toBe('en');
  });

  it('unchanged without browser languages: deployment default, then en', () => {
    expect(resolveInitialLanguage(null, 'it')).toBe('it');
    expect(resolveInitialLanguage(null, undefined)).toBe('en');
    expect(resolveInitialLanguage(null, 'it', ['xx'])).toBe('it');
  });
});

// N6: <html lang> follows the UI language.
describe('document language', () => {
  it('the language provider writes the UI language to <html lang>', () => {
    const provider = fs.readFileSync(path.join(ROOT, 'src/components/providers/language-provider.tsx'), 'utf8');
    expect(provider).toMatch(/document\.documentElement\.lang\s*=\s*language/);
  });
});
