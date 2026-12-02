import { detectLanguageWithConfidence } from '../lang/detect';
import { detectScriptLanguage } from '../lang/script-language';

/** NFC, trim, whitespace collapse and case folding: the comparison form of a query text. */
export function normalizeForCompare(text: string): string {
  return text.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

/**
 * 06-57 (CR-01, option c): the one language decompose and expand are written in and checked against. Every protected token
 * is removed from the request's own text (NFC, longest token first); script evidence in what is left decides, otherwise the
 * language the request's resolver settled on. Never a model output, never a share or confidence threshold on the request.
 */
export function rewriteReferenceLanguage(text: string, protectedTokens: readonly string[], requestLanguage: string): string {
  const tokens = [...new Set(protectedTokens.map((token) => token.normalize('NFC')).filter((token) => token !== ''))].sort(
    (a, b) => b.length - a.length,
  );
  let rest = text.normalize('NFC');
  for (const token of tokens) rest = rest.split(token).join(' ');
  return detectScriptLanguage(rest) ?? requestLanguage;
}

/**
 * A-13 as corrected by 06-57: true when the registry detector assigns the text, confidently and at or above the threshold,
 * to another language than the reference. The only item never judged is one equal to the checked input: the query the
 * transform rewrote, which on a follow-up turn is the condensed standalone query, not the user's own wording.
 */
export function isOtherLanguage(text: string, reference: string, threshold: number, input?: string): boolean {
  if (input !== undefined && normalizeForCompare(text) === normalizeForCompare(input)) return false;
  const detected = detectLanguageWithConfidence(text);
  return detected.confident && detected.language !== null && detected.confidence >= threshold && detected.language !== reference;
}
