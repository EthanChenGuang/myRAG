import { getLanguageRegistry, type LanguageRegistry } from './registry';

interface ScriptPack {
  code: string;
  script: string;
  /** The pack's own `script` value compiled as a Unicode script property; null when the regex engine rejects it. */
  property: RegExp | null;
  stopwords: readonly string[];
}

const scriptPackCache = new WeakMap<LanguageRegistry, ScriptPack[]>();

function compileScript(script: string): RegExp | null {
  try {
    return new RegExp(`\\p{Script=${script}}`, 'u');
  } catch {
    return null;
  }
}

/** Per registry object, so a registry set for a test takes effect; every value comes from config/rag/language-packs.json. */
function scriptPacks(): ScriptPack[] {
  const registry = getLanguageRegistry();
  let packs = scriptPackCache.get(registry);
  if (!packs) {
    packs = registry.packs.map((pack) => ({
      code: pack.code,
      script: pack.script,
      property: compileScript(pack.script),
      stopwords: pack.stopwords.detection,
    }));
    scriptPackCache.set(registry, packs);
  }
  return packs;
}

/**
 * Script evidence (06-57): the registry language of the Han script when the text holds at least one Han-script letter and
 * no word of it is a detection stopword of a language of another script; null otherwise. No share and no confidence.
 * The Han-script pack is the first registry pack whose own `script` value, as a Unicode script property, matches a
 * Han-script letter of the text; a pack of another script is one whose `script` value differs from that pack's.
 */
export function detectScriptLanguage(text: string): string | null {
  const han = text.match(/\p{Script=Han}/gu);
  if (!han) return null;
  const letters = han.join('');
  const packs = scriptPacks();
  const hanPack = packs.find((pack) => pack.property !== null && pack.property.test(letters));
  if (!hanPack) return null;
  const otherScriptStopwords = new Set(packs.filter((pack) => pack.script !== hanPack.script).flatMap((pack) => pack.stopwords));
  for (const match of text.toLowerCase().matchAll(/\p{L}+/gu)) {
    if (otherScriptStopwords.has(match[0])) return null;
  }
  return hanPack.code;
}
