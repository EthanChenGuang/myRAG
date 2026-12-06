export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export function normalizeThemePreference(_value: unknown): ThemePreference | null {
  return null;
}

export function initialThemePreference(_stored: string | null, _configured: string | undefined): ThemePreference {
  return 'dark';
}

export function resolveTheme(_preference: ThemePreference, _prefersDark: boolean): ResolvedTheme {
  return 'dark';
}

export function themeBootScript(_configured: string | undefined): string {
  return '';
}
