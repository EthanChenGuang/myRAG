import { detectLanguageWithConfidence, type DetectedLanguage } from './detect';
import { getLanguageRegistry, type LanguageRegistry } from './registry';

interface ScriptEvidence {
  code: string;
  otherScriptStopwords: ReadonlySet<string>;
}

const evidenceCache = new WeakMap<LanguageRegistry, ScriptEvidence | null>();

/**
 * The registry language the detector assigns to Han-script letters alone, and the detection stopwords of every registry
 * language of another script. Both come from config/rag/language-packs.json; no code, script name or stopword is held here.
 */
function scriptEvidence(hanLetters: string): ScriptEvidence | null {
  const registry = getLanguageRegistry();
  if (evidenceCache.has(registry)) return evidenceCache.get(registry)!;
  const code = detectLanguageWithConfidence(hanLetters).language;
  const hanPack = code === null ? undefined : registry.packs.find((pack) => pack.code === code);
  const evidence = hanPack
    ? {
        code: hanPack.code,
        otherScriptStopwords: new Set(registry.packs.filter((pack) => pack.script !== hanPack.script).flatMap((pack) => pack.stopwords.detection)),
      }
    : null;
  evidenceCache.set(registry, evidence);
  return evidence;
}

/**
 * Script evidence (06-57): the registry language of the Han script when the text holds at least one Han-script letter and
 * no word of it is a detection stopword of a language of another script; null otherwise. No share and no confidence.
 */
export function detectScriptLanguage(text: string): DetectedLanguage | null {
  const han = text.match(/\p{Script=Han}/gu);
  if (!han) return null;
  const evidence = scriptEvidence(han.join(''));
  if (!evidence) return null;
  for (const match of text.toLowerCase().matchAll(/\p{L}+/gu)) {
    if (evidence.otherScriptStopwords.has(match[0])) return null;
  }
  return evidence.code;
}
