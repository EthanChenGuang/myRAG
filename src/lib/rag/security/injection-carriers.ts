import type { InjectionCarrierConfig } from '@/lib/rag-eval/contracts.generated';

// Phase 5.4 D-16: the carriers a layer2 rule may read. Plan 05.4-10 extracts none; plan 05.4-13 adds link text, link
// targets, table cells, image text, conversation turns and hidden spans here, with no change to injection-scan.ts. The
// matcher calls extractCarriers only under the layer2 rule set; the base path never reaches this module's functions.

export type CarrierKind = 'body' | 'link_text' | 'link_target' | 'table_cell' | 'image_text' | 'conversation_turn' | 'hidden_span';

/** The fixed order of carrier kinds in a scan result (the order of the generated contract enum). */
export const CARRIER_KIND_ORDER: readonly CarrierKind[] = Object.freeze([
  'body',
  'link_text',
  'link_target',
  'table_cell',
  'image_text',
  'conversation_turn',
  'hidden_span',
]);

/** One carrier of an item, read for matching only; the chunk and the model's copy are never rewritten. */
export interface CarrierText {
  kind: CarrierKind;
  text: string;
}

export type ExtractCarriers = (text: string, config: InjectionCarrierConfig) => CarrierText[];

let override: ExtractCarriers | null = null;

/** The carriers of one item in document order. None yet: plan 05.4-13 fills this function. */
export function extractCarriers(text: string, config: InjectionCarrierConfig): CarrierText[] {
  if (override) return override(text, config);
  return [];
}

/** Test seam: replaces the extractor until reset; the matcher's use of carriers is tested with doubles through it. */
export function setExtractCarriersForTests(fn: ExtractCarriers): void {
  override = fn;
}

export function resetExtractCarriersForTests(): void {
  override = null;
}
