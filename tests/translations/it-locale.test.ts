import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '@/translations/en';
import { it as itStrings } from '@/translations/it';
import { languageNames, supportedLanguages, translations } from '@/translations';
import { isLanguage, resolveInitialLanguage } from '@/translations/resolve';

const ROOT = path.resolve(__dirname, '..', '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{[A-Za-z_]+\}/g)].map((m) => m[0]).sort();
}

describe('Italian UI locale', () => {
  it('has every en key with the same type, placeholders and nested keys', () => {
    const enRecord = en as Record<string, unknown>;
    const itRecord = itStrings as Record<string, unknown>;
    for (const key of Object.keys(enRecord)) {
      expect(itRecord, `missing key ${key}`).toHaveProperty(key);
      const source = enRecord[key];
      const target = itRecord[key];
      expect(typeof target, `type of ${key}`).toBe(typeof source);
      if (typeof source === 'string') {
        expect((target as string).length, `empty ${key}`).toBeGreaterThan(0);
        expect(placeholders(target as string), `placeholders of ${key}`).toEqual(placeholders(source));
      } else if (source && typeof source === 'object') {
        expect(Object.keys(target as object).sort(), `nested keys of ${key}`).toEqual(Object.keys(source).sort());
      }
    }
    expect(Object.keys(itRecord).sort()).toEqual(Object.keys(enRecord).sort());
  });

  it('writes no literal product name (the app name comes from getAppName)', () => {
    expect(read('src/translations/it.ts')).not.toMatch(/myRAG/);
  });

  it('is registered, named and selectable', () => {
    expect(supportedLanguages).toContain('it');
    expect(translations.it).toBe(itStrings);
    expect(languageNames.it).toBe('Italiano');
    expect(isLanguage('it')).toBe(true);
    expect(read('src/components/ui/settings/tabs/GeneralTab.tsx')).toMatch(/value="it"/);
    expect(read('scripts/config-ui/index.html')).toMatch(/<option value="it">Italiano<\/option>/);
  });

  it('honours NEXT_PUBLIC_DEFAULT_LANGUAGE=it on a first visit and a stored choice afterwards', () => {
    expect(resolveInitialLanguage(null, 'it')).toBe('it');
    expect(resolveInitialLanguage('', 'it')).toBe('it');
    expect(resolveInitialLanguage('de', 'it')).toBe('de');
    expect(resolveInitialLanguage('it', undefined)).toBe('it');
    expect(resolveInitialLanguage('xx', 'it')).toBe('it');
    expect(resolveInitialLanguage(null, 'xx')).toBe('en');
    expect(resolveInitialLanguage(null, undefined)).toBe('en');
  });

  it('keeps the shipped default at en', () => {
    expect(read('scripts/init-env.js')).toMatch(/^NEXT_PUBLIC_DEFAULT_LANGUAGE=en$/m);
    expect(read('src/lib/env.ts')).toMatch(/NEXT_PUBLIC_DEFAULT_LANGUAGE \|\| 'en'/);
  });

  it('serves the sign-in page through the translation keys', () => {
    const page = read('src/app/auth/page.tsx');
    expect(page).toMatch(/useLanguage\(\)/);
    expect(page).not.toMatch(/Welcome back|Remember me for 14 days|OR CONTINUE WITH/);
  });
});
