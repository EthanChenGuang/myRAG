import { LEGACY_KEEP_FLOORS, legacyKeepReason, type LegacyKeepCandidate } from '../context/relevance';
import type { RefusalRecord } from './types';

export const LEGACY_TEXT_FLOOR = LEGACY_KEEP_FLOORS.text;
export const LEGACY_IMAGE_FLOOR = LEGACY_KEEP_FLOORS.image;

export interface SimilarityFloors {
  text: number;
  image: number;
}

export interface FloorCandidate {
  similarity: number | null;
  hasImage?: boolean;
}

function inUnitOpen(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 1;
}

/** The calibration key the text floor reads. */
export type TextFloorKey =
  | 'context_threshold'
  | 'context_threshold_translated'
  | 'context_threshold_calibrated'
  | 'context_threshold_translated_calibrated';

export interface FloorCalibrationOptions {
  /** Phase 6 D-06 revision 1: the request's plan holds a translated variant and RAG_REFUSAL_FLOOR_TRANSLATED is effective. */
  translated?: boolean;
  /** D-34: RAG_REFUSAL_FLOOR_CALIBRATED is effective and the calibration carries the recorded values of the serving profile. */
  calibrated?: boolean;
}

function todaysTextFloorKey(calibration: Record<string, unknown> | null | undefined, options: FloorCalibrationOptions): TextFloorKey {
  return options.translated === true && inUnitOpen(calibration?.context_threshold_translated) ? 'context_threshold_translated' : 'context_threshold';
}

/**
 * Phase 6 D-06 revision 1: context_threshold_translated when the option is set and the value is valid, else context_threshold.
 * D-34: with calibrated set, a translated request reads context_threshold_translated_calibrated, then context_threshold_calibrated, and
 * every other request context_threshold_calibrated, each only when valid; otherwise the choice above.
 */
export function textFloorKey(calibration: Record<string, unknown> | null | undefined, options: FloorCalibrationOptions = {}): TextFloorKey {
  if (options.calibrated === true) {
    if (options.translated === true && inUnitOpen(calibration?.context_threshold_translated_calibrated)) return 'context_threshold_translated_calibrated';
    if (inUnitOpen(calibration?.context_threshold_calibrated)) return 'context_threshold_calibrated';
  }
  return todaysTextFloorKey(calibration, options);
}

export function floorsFromCalibration(calibration: Record<string, unknown> | null | undefined, options: FloorCalibrationOptions = {}): SimilarityFloors {
  const textRaw = calibration?.[textFloorKey(calibration, options)];
  const imageRaw = calibration?.context_image_threshold;
  return {
    text: inUnitOpen(textRaw) ? textRaw : LEGACY_TEXT_FLOOR,
    image: inUnitOpen(imageRaw) ? imageRaw : LEGACY_IMAGE_FLOOR,
  };
}

function notApplied(reason: RefusalRecord['reason']): RefusalRecord {
  return {
    decision: 'not_applied',
    basis: 'none',
    reason,
    topScore: null,
    threshold: null,
    cellKey: null,
  };
}

export function similarityFloor(input: { candidates: FloorCandidate[]; floors: SimilarityFloors }): RefusalRecord {
  const { candidates, floors } = input;
  if (candidates.length === 0) return notApplied('no_candidates');

  let hasDense = false;
  let bestText: number | null = null;
  let imageRescue = false;

  for (const candidate of candidates) {
    const sim = candidate.similarity;
    if (sim === null || !Number.isFinite(sim)) continue;
    hasDense = true;
    if (bestText === null || sim > bestText) bestText = sim;
    if (candidate.hasImage && sim > floors.image) imageRescue = true;
  }

  if (!hasDense) return notApplied('no_dense_similarity');

  const textPass = bestText !== null && bestText > floors.text;
  if (textPass || imageRescue) {
    return {
      decision: 'answer',
      basis: 'none',
      reason: 'above_similarity_floor',
      topScore: bestText,
      threshold: floors.text,
      cellKey: null,
    };
  }

  return {
    decision: 'refuse',
    basis: 'similarity_floor',
    reason: 'below_similarity_floor',
    topScore: bestText,
    threshold: floors.text,
    cellKey: null,
  };
}
let evalScoreCalibration: Record<string, number> | null = null;

/** Eval harness only: a fixture-fitted score_calibration for the eval profile; every other profile ignores it. */
export function setEvalScoreCalibration(calibration: Record<string, number> | null): void {
  evalScoreCalibration = calibration ? Object.freeze({ ...calibration }) : null;
}

export function resetEvalScoreCalibration(): void {
  evalScoreCalibration = null;
}

/**
 * Phase 6.2 D-16: the eval route's voice entry (evalEntry, set only by that route) reads the same harness-installed calibration, so
 * the voice arm is measured on the fixture floor; the calibration is null outside the harness, so production is unchanged.
 */
export function evalFloorCalibration(profile: string, options: { evalEntry?: boolean } = {}): Record<string, number> | null {
  if (profile === 'eval') return evalScoreCalibration;
  return profile === 'voice' && options.evalEntry === true ? evalScoreCalibration : null;
}

/** Refusal when the legacy pool holds no candidate at all: what legacy answers for an empty search. */
export function emptyLegacyPool(topScore: number | null): RefusalRecord {
  return {
    decision: 'refuse',
    basis: 'similarity_floor',
    reason: 'below_similarity_floor',
    topScore,
    threshold: LEGACY_KEEP_FLOORS.text,
    cellKey: null,
  };
}

/** Legacy refusal semantics: answer when any candidate passes the legacy keep rule (similarity, query term, image). */
export function legacyRuleFloor(input: {
  candidates: LegacyKeepCandidate[];
  terms: readonly string[];
  floors: SimilarityFloors;
}): RefusalRecord {
  const { candidates, terms, floors } = input;
  if (candidates.length === 0) return notApplied('no_candidates');

  let bestText: number | null = null;
  let keptByScore = false;
  let keptByTerm = false;
  for (const candidate of candidates) {
    const sim = candidate.similarity;
    const dense = sim !== null && Number.isFinite(sim);
    if (dense && (bestText === null || sim > bestText)) bestText = sim;
    const reason = legacyKeepReason({ ...candidate, similarity: dense ? sim : null }, terms, floors);
    if (reason === 'name') keptByTerm = true;
    else if (reason !== null) keptByScore = true;
  }

  if (keptByScore || keptByTerm) {
    return {
      decision: 'answer',
      basis: 'none',
      reason: keptByScore ? 'above_similarity_floor' : 'query_term_match',
      topScore: bestText,
      threshold: floors.text,
      cellKey: null,
    };
  }

  return {
    decision: 'refuse',
    basis: 'similarity_floor',
    reason: 'below_similarity_floor',
    topScore: bestText,
    threshold: floors.text,
    cellKey: null,
  };
}
