/**
 * The first browser language (navigator.languages, most preferred first) the UI has a translation for. A region tag matches
 * its language ("pt-BR" -> "pt"); null when none matches, so the caller falls back to the operator default.
 */
export function pickBrowserLanguage(candidates: readonly string[], supported: readonly string[]): string | null {
  const available = new Set(supported);
  for (const candidate of candidates) {
    const tag = candidate.trim().toLowerCase();
    if (!tag) continue;
    if (available.has(tag)) return tag;
    const primary = tag.split('-')[0];
    if (available.has(primary)) return primary;
  }
  return null;
}
