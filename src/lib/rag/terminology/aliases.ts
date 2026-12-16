import { normalizeLexical } from '../lexical/tokenize';
import { normalizeDocumentKey } from '../references/rules';
import { scopeKey, type TenantScope } from '../tenant/scope';
import { TerminologyUnavailableError } from './lexicon';
import { loadEffectiveDictionary, type EffectiveDictionary, type LoadOptions } from './load';
import type { TermEntry } from './matcher';

/**
 * D-39: the terminology aliases read live for reference resolution. From the cached effective dictionary, the variants of `alias` and
 * `abbreviation` entries map (by normalizeDocumentKey) to their normalized canonical, and each canonical to itself. The lexicon's
 * workspace-wins rule is applied first. Reads no switch and copies nothing into the reference tables; the map only proposes names, the
 * caller resolves them inside its own tenant.
 */

export interface TerminologyAliasMap {
  version: string;
  /** Normalized name to the normalized canonicals it names; two or more means ambiguous. */
  map: ReadonlyMap<string, readonly string[]>;
}

const ALIAS_KINDS = new Set<TermEntry['kind']>(['alias', 'abbreviation']);

function normalizedVariants(entry: TermEntry): string[] {
  const source = entry.normalizedVariants.length === entry.variants.length ? entry.normalizedVariants : entry.variants.map(normalizeLexical);
  return source.map((value) => value.trim()).filter((value) => value.length > 0);
}

function languagesCollide(a: string, b: string): boolean {
  return a === b || a === 'any' || b === 'any';
}

/** The non-translation half of the lexicon's effectiveEntries rule: a workspace entry hides a colliding shared one. */
function keptEntries(entries: readonly TermEntry[]): TermEntry[] {
  const workspace = entries
    .filter((entry) => entry.layer === 'workspace' && entry.kind !== 'translation')
    .map((entry) => ({ language: entry.language, variants: new Set(normalizedVariants(entry)) }));
  return entries.filter((entry) => {
    if (entry.layer === 'workspace' || entry.kind === 'translation') return true;
    const variants = normalizedVariants(entry);
    return !workspace.some((other) => languagesCollide(other.language, entry.language) && variants.some((value) => other.variants.has(value)));
  });
}

export async function getTerminologyAliasMap(
  scope: TenantScope,
  load: Pick<LoadOptions, 'signal' | 'client' | 'now'> = {},
): Promise<TerminologyAliasMap> {
  const tenantKey = scopeKey(scope);
  let dictionary: EffectiveDictionary;
  try {
    dictionary = await loadEffectiveDictionary(scope, load);
  } catch (error) {
    if (load.signal?.aborted) throw error;
    throw new TerminologyUnavailableError('the effective dictionary could not be loaded', { cause: error });
  }
  if (dictionary.tenantKey !== tenantKey) throw new TerminologyUnavailableError('the loaded dictionary belongs to another tenant');

  const map = new Map<string, string[]>();
  const add = (name: string | null, canonical: string) => {
    if (name === null) return;
    const canonicals = map.get(name) ?? [];
    if (!canonicals.includes(canonical)) canonicals.push(canonical);
    map.set(name, canonicals);
  };
  for (const entry of keptEntries(dictionary.entries)) {
    if (!ALIAS_KINDS.has(entry.kind)) continue;
    const canonical = normalizeDocumentKey(entry.canonical);
    if (canonical === null) continue;
    add(canonical, canonical);
    for (const variant of entry.variants) add(normalizeDocumentKey(variant), canonical);
  }
  for (const canonicals of map.values()) canonicals.sort();
  return { version: dictionary.version, map };
}
