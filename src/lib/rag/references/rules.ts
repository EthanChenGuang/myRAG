export interface ReferencePatternEntry {
  name: string;
  pattern: string;
  flags?: 'u' | 'iu';
}

export interface ReferenceRuleSetInput {
  key_template: string;
  document_key_attribute: string;
  reference_patterns: ReferencePatternEntry[];
  unit_patterns: ReferencePatternEntry[];
}

export function parseKeyTemplate(_template: string): { ok: true; levels: string[] } | { ok: false; code: string } {
  return undefined as never;
}
export function groupNamesOf(_source: string): string[] {
  return undefined as never;
}
export function normalizeMarker(_value: string): string | null {
  return undefined as never;
}
export function normalizeDocumentKey(_value: string): string | null {
  return undefined as never;
}
export function unitPathElement(_level: string, _marker: string): string | null {
  return undefined as never;
}
