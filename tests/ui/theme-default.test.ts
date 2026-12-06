import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { initialThemePreference, normalizeThemePreference, resolveTheme, themeBootScript } from '@/lib/theme-default';

const root = path.resolve(__dirname, '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

function runBoot(configured: string | undefined, stored: string | null, prefersDark: boolean) {
  const classes = new Set<string>(['h-full']);
  const storage = new Map<string, string>(stored === null ? [] : [['ui-theme', stored]]);
  const context = {
    localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) },
    matchMedia: (q: string) => ({ matches: q.includes('dark') ? prefersDark : !prefersDark }),
    document: { documentElement: { classList: { add: (c: string) => classes.add(c), remove: (...c: string[]) => c.forEach((x) => classes.delete(x)) }, style: { setProperty() {} } } },
  };
  vm.runInNewContext(themeBootScript(configured), context);
  return { classes, storage };
}

describe('first-visit theme', () => {
  it('a stored explicit choice wins over the configured default and the OS', () => {
    expect(initialThemePreference('light', 'dark')).toBe('light');
    expect(initialThemePreference('dark', 'system')).toBe('dark');
  });

  it('uses the configured default when nothing valid is stored', () => {
    expect(initialThemePreference(null, 'light')).toBe('light');
    expect(initialThemePreference('bogus', 'dark')).toBe('dark');
    expect(initialThemePreference(null, undefined)).toBe('system');
    expect(initialThemePreference(null, 'nonsense')).toBe('system');
  });

  it('system follows prefers-color-scheme', () => {
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
    expect(normalizeThemePreference('system')).toBe('system');
    expect(normalizeThemePreference(42)).toBeNull();
  });

  it('the boot script paints the resolved theme before React and stores nothing', () => {
    expect([...runBoot('system', null, false).classes]).toContain('light');
    expect([...runBoot('system', null, true).classes]).toContain('dark');
    expect([...runBoot('light', null, true).classes]).toContain('light');
    expect([...runBoot('system', 'dark', false).classes]).toContain('dark');
    const first = runBoot('system', null, false);
    expect(first.storage.has('ui-theme')).toBe(false);
    expect([...runBoot('system', 'system', true).classes]).not.toContain('system');
  });

  it('the layout uses the shared boot script instead of forcing dark', () => {
    const layout = read('src/app/client-layout.tsx');
    expect(layout).toMatch(/themeBootScript\(process\.env\.NEXT_PUBLIC_DEFAULT_THEME\)/);
    expect(layout).not.toMatch(/theme = 'dark';\s*localStorage\.setItem\('ui-theme', theme\)/);
  });

  it('the provider persists only an explicit choice and paints from the live resolution', () => {
    const provider = read('src/components/theme-provider.tsx');
    const classEffect = provider.slice(provider.indexOf('// When theme changes'), provider.indexOf('const value = {'));
    expect(classEffect).not.toMatch(/localStorage\.setItem/);
    expect(classEffect).toMatch(/resolveTheme\(theme, /);
    expect(provider).toMatch(/setTheme: \(next: Theme\) => \{[\s\S]*?localStorage\.setItem\(storageKey, next\)/);
  });

  it('consumers that style on theme === dark get the theme on screen, never the raw system preference', () => {
    const provider = read('src/components/theme-provider.tsx');
    expect(provider).toMatch(/const value = \{\s*theme: resolvedTheme as Theme,/);
  });

  it('both theme toggles flip the theme on screen, not the stored preference', () => {
    for (const file of ['src/components/ui/theme-toggle.tsx', 'src/components/ui/mobile-toolbar-fixed.tsx']) {
      expect(read(file)).toMatch(/setTheme\(resolvedTheme === 'light' \? 'dark' : 'light'\)/);
    }
  });
});
