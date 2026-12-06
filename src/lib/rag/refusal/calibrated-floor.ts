import { LEGACY_PROFILE, listEmbeddingProfiles } from '../embeddings/active-profile';
import type { QueryEmbedding } from '../embeddings/query-embedding';

/** D-34: the score_calibration keys plan 04-48 records; context_threshold and context_threshold_translated are never written by it. */
export const CALIBRATED_TEXT_KEY = 'context_threshold_calibrated';
export const CALIBRATED_TRANSLATED_KEY = 'context_threshold_translated_calibrated';

/** D-34: the refusal stage detail codes (` floor_cal=<code>`), fixed words only. */
export const FLOOR_CALIBRATED = 'floor_calibrated';
export const FLOOR_CALIBRATION_MISSING = 'floor_calibration_missing';
export const FLOOR_CALIBRATION_PROFILE_MISMATCH = 'floor_calibration_profile_mismatch';
export const FLOOR_CALIBRATION_UNAVAILABLE = 'floor_calibration_unavailable';
export const FLOOR_CALIBRATION_EVAL_FIXTURE = 'floor_calibration_eval_fixture';

export type FloorCalibrationCode =
  | typeof FLOOR_CALIBRATED
  | typeof FLOOR_CALIBRATION_MISSING
  | typeof FLOOR_CALIBRATION_PROFILE_MISMATCH
  | typeof FLOOR_CALIBRATION_UNAVAILABLE
  | typeof FLOOR_CALIBRATION_EVAL_FIXTURE;

export type CalibratedFloorState =
  | { kind: 'served'; profileId: string; text: number | null; translated: number | null }
  | { kind: 'missing'; profileId: string }
  | { kind: 'profile_mismatch'; profileId: string }
  | { kind: 'unavailable' };

function inUnitOpen(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 1;
}

function fromCalibration(profileId: string, calibration: Record<string, unknown> | null | undefined): CalibratedFloorState {
  const text = calibration?.[CALIBRATED_TEXT_KEY];
  const translated = calibration?.[CALIBRATED_TRANSLATED_KEY];
  if (!inUnitOpen(text) && !inUnitOpen(translated)) return { kind: 'missing', profileId };
  return { kind: 'served', profileId, text: inUnitOpen(text) ? text : null, translated: inUnitOpen(translated) ? translated : null };
}

/** The detail code of a state. */
export function calibratedFloorCode(state: CalibratedFloorState): FloorCalibrationCode {
  switch (state.kind) {
    case 'served':
      return FLOOR_CALIBRATED;
    case 'missing':
      return FLOOR_CALIBRATION_MISSING;
    case 'profile_mismatch':
      return FLOOR_CALIBRATION_PROFILE_MISMATCH;
    default:
      return FLOOR_CALIBRATION_UNAVAILABLE;
  }
}

/** D-34: the recorded floor of the profile that embedded the query. Never throws. */
export async function resolveCalibratedFloor(embedding: QueryEmbedding): Promise<CalibratedFloorState> {
  if (embedding.profile) return fromCalibration(embedding.profile.id, embedding.profile.scoreCalibration);
  try {
    const row = (await listEmbeddingProfiles()).find((profile) => profile.id === LEGACY_PROFILE.id);
    if (!row) return { kind: 'missing', profileId: LEGACY_PROFILE.id };
    return fromCalibration(row.id, row.scoreCalibration);
  } catch {
    return { kind: 'unavailable' };
  }
}

export function resetCalibratedFloorForTests(): void {}

export const CALIBRATED_FLOOR_READ_TIMEOUT_MS = 0;
