/** Plan 06.2-48: voice refusal diagnosis (RED stub). */
export type ItemClass = string;
export type ClassCounts = Record<string, number>;
export type SliceMap = Record<string, { n: number; correct_refusal_rate: number | null; false_refusal_rate: number | null; recall_at_5: number | null; mrr: number | null }>;
export interface TraceLite {
  item_id: string;
  refused: boolean;
  refusal_reason: string | null;
  refusal_origin?: 'server' | 'model_relevance';
  refusal: { decision: string; basis: string; reason: string; threshold: number | null; top_score: number | null } | null;
  candidates: Array<{ similarity: number }>;
  effective_config: { generator_model: string | null };
}
export class DiagnosisError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}
export function classifyItem(_voice: TraceLite, _text: TraceLite): ItemClass {
  return 'unimplemented';
}
export function verdictOf(_counts: ClassCounts): { verdict: string; tie: boolean } {
  return { verdict: 'unimplemented', tie: false };
}
export function leverReading(_v: SliceMap, _l: SliceMap, _band: number): { reading: string; slices: string[] } {
  return { reading: 'unimplemented', slices: [] };
}
export function floorCurve(_points: Array<{ top_score: number | null; answerable: boolean }>): Array<Record<string, number>> {
  return [];
}
export function diagnoseRuns(_input: { voice: string; text: string; lever?: string; golden: string; band: number }): {
  text_generator_model: string | null;
  excluded_model_refusal: number;
  counts: ClassCounts;
  verdict: string;
  items: Array<{ item_id: string; class: string }>;
} {
  return { text_generator_model: 'x', excluded_model_refusal: -1, counts: {}, verdict: 'unimplemented', items: [] };
}
