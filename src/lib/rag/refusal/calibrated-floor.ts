import type { QueryEmbedding } from '../embeddings/query-embedding';

/** D-34: the score_calibration keys plan 04-48 records; context_threshold and context_threshold_translated are never written by it. */
export const CALIBRATED_TEXT_KEY = 'context_threshold_calibrated';
export const CALIBRATED_TRANSLATED_KEY = 'context_threshold_translated_calibrated';

export type CalibratedFloorState =
  | { kind: 'served'; profileId: string; text: number | null; translated: number | null }
  | { kind: 'missing'; profileId: string }
  | { kind: 'profile_mismatch'; profileId: string }
  | { kind: 'unavailable' };

export async function resolveCalibratedFloor(_embedding: QueryEmbedding): Promise<CalibratedFloorState> {
  return { kind: 'unavailable' };
}

export function resetCalibratedFloorForTests(): void {}
