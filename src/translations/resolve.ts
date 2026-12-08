import { type Language, translations } from './index';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(translations, value);
}

/** The first browser language (`it-IT` -> `it`) the UI has a translation for. */
export function browserLanguage(languages: readonly string[] | null | undefined): Language | null {
  for (const tag of languages ?? []) {
    if (typeof tag !== 'string') continue;
    const primary = tag.trim().toLowerCase().split(/[-_]/)[0];
    if (isLanguage(primary)) return primary;
  }
  return null;
}

/**
 * A stored choice wins; otherwise the browser's first supported language; otherwise the deployment default
 * (NEXT_PUBLIC_DEFAULT_LANGUAGE); otherwise en.
 */
export function resolveInitialLanguage(
  stored: string | null | undefined,
  deploymentDefault: string | undefined,
  browserLanguages?: readonly string[] | null,
): Language {
  if (isLanguage(stored)) return stored;
  const fromBrowser = browserLanguage(browserLanguages);
  if (fromBrowser) return fromBrowser;
  if (isLanguage(deploymentDefault)) return deploymentDefault;
  return 'en';
}
