import { detectLanguageWithConfidence } from '../lang/detect';

export function normalizeForCompare(text: string): string {
  return text.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

/** 06-57 stub (RED). */
export function rewriteReferenceLanguage(_text: string, _protectedTokens: readonly string[], requestLanguage: string): string {
  return requestLanguage;
}

/** 06-57 stub (RED): the 06-49 test as it stands. */
export function isOtherLanguage(text: string, reference: string, threshold: number, input?: string): boolean {
  const detected = detectLanguageWithConfidence(text);
  if (!detected.confident || detected.language === null || detected.confidence < threshold) return false;
  if (detected.language === reference) return false;
  if (input !== undefined) {
    const own = detectLanguageWithConfidence(input);
    if (own.confident && own.language === detected.language) return false;
  }
  return true;
}
