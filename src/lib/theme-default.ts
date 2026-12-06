export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export function normalizeThemePreference(value: unknown): ThemePreference | null {
  return value === 'light' || value === 'dark' || value === 'system' ? value : null;
}

/** A stored explicit choice wins; otherwise the deployment default (NEXT_PUBLIC_DEFAULT_THEME); otherwise system. */
export function initialThemePreference(stored: string | null, configured: string | undefined): ThemePreference {
  return normalizeThemePreference(stored) ?? normalizeThemePreference(configured) ?? 'system';
}

export function resolveTheme(preference: ThemePreference, prefersDark: boolean): ResolvedTheme {
  if (preference === 'system') return prefersDark ? 'dark' : 'light';
  return preference;
}

/**
 * Runs in <head> before React so the first paint already has the right class. It reads the stored choice, never writes
 * one: only an explicit toggle stores a preference, so a later change of the deployment default reaches new visitors.
 */
export function themeBootScript(configured: string | undefined): string {
  const fallback = JSON.stringify(normalizeThemePreference(configured) ?? 'system');
  return `try {
  var stored = null;
  try { stored = localStorage.getItem('ui-theme'); } catch (e) {}
  var pref = (stored === 'light' || stored === 'dark' || stored === 'system') ? stored : ${fallback};
  var resolved = pref === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : pref;
  document.documentElement.classList.remove('light', 'dark');
  document.documentElement.classList.add(resolved);
  document.documentElement.style.setProperty('--bg-color', resolved === 'light' ? '#FFF1E5' : '#1A1A1A');
} catch (e) {}`;
}
