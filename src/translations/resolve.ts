import { type Language, translations } from './index';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(translations, value);
}

/** A stored choice wins; otherwise the deployment default (NEXT_PUBLIC_DEFAULT_LANGUAGE); otherwise en. */
export function resolveInitialLanguage(stored: string | null | undefined, deploymentDefault: string | undefined): Language {
  if (isLanguage(stored)) return stored;
  if (isLanguage(deploymentDefault)) return deploymentDefault;
  return 'en';
}
