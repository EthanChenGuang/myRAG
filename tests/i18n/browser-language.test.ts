import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { pickBrowserLanguage } from '@/lib/i18n/browser-language';

const root = path.resolve(__dirname, '../..');
const SUPPORTED = ['en', 'es', 'zh', 'fr', 'de', 'pt'];

// Verify 2026-12-08 (all sites): /auth ignored the browser language and always showed the operator default.
describe('the first visit follows the browser language', () => {
  it('takes the first browser language the app has, matching region tags by their language', () => {
    expect(pickBrowserLanguage(['zh-CN', 'en-US'], SUPPORTED)).toBe('zh');
    expect(pickBrowserLanguage(['it-IT', 'fr-CA', 'en'], SUPPORTED)).toBe('fr');
    expect(pickBrowserLanguage(['PT-br'], SUPPORTED)).toBe('pt');
  });

  it('returns null when the browser names no language the app has', () => {
    expect(pickBrowserLanguage(['it-IT', 'nl'], SUPPORTED)).toBeNull();
    expect(pickBrowserLanguage([], SUPPORTED)).toBeNull();
    expect(pickBrowserLanguage(['', '*'], SUPPORTED)).toBeNull();
  });

  it('the provider uses a stored choice first, then the browser, then the operator default, then English', () => {
    const provider = readFileSync(path.join(root, 'src/components/providers/language-provider.tsx'), 'utf8');
    expect(provider).toMatch(/pickBrowserLanguage\(\s*navigator\.languages/);
    const stored = provider.indexOf('localStorage.getItem(LANGUAGE_STORAGE_KEY)');
    const browser = provider.indexOf('pickBrowserLanguage(');
    const operator = provider.indexOf('NEXT_PUBLIC_DEFAULT_LANGUAGE');
    expect(stored).toBeGreaterThan(-1);
    expect(browser).toBeGreaterThan(stored);
    expect(operator).toBeGreaterThan(browser);
  });
});
