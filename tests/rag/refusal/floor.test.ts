import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LEGACY_PROFILE } from '@/lib/rag/embeddings/active-profile';
import {
  LEGACY_IMAGE_FLOOR,
  LEGACY_TEXT_FLOOR,
  evalFloorCalibration,
  floorsFromCalibration,
  resetEvalScoreCalibration,
  setEvalScoreCalibration,
  similarityFloor,
} from '@/lib/rag/refusal/floor';

const legacyCalibration = {
  retrieval_threshold: 0.7,
  context_threshold: 0.65,
  fallback_threshold: 0.28,
  context_image_threshold: 0.25,
};

describe('floorsFromCalibration', () => {
  it('maps legacy row score_calibration to 0.65 and 0.25', () => {
    expect(floorsFromCalibration(legacyCalibration)).toEqual({ text: 0.65, image: 0.25 });
  });

  it('falls back to LEGACY constants for null or out-of-range values', () => {
    expect(floorsFromCalibration(null)).toEqual({ text: LEGACY_TEXT_FLOOR, image: LEGACY_IMAGE_FLOOR });
    expect(floorsFromCalibration({ context_threshold: 1.5, context_image_threshold: -0.1 })).toEqual({
      text: LEGACY_TEXT_FLOOR,
      image: LEGACY_IMAGE_FLOOR,
    });
  });
});

describe('floorsFromCalibration with the translated floor option (Phase 6 D-06 revision 1)', () => {
  const calibration = { ...legacyCalibration, context_threshold_translated: 0.5 };

  it('selects a valid context_threshold_translated for a request with a translated variant', () => {
    expect(floorsFromCalibration(calibration, { translated: true }).text).toBe(0.5);
    expect(floorsFromCalibration(calibration, { translated: true }).image).toBe(0.25);
  });

  it('falls back to context_threshold when the translated key is invalid or absent', () => {
    for (const value of [1.5, 0, 1, -0.2, Number.NaN, '0.5', null]) {
      expect(floorsFromCalibration({ ...legacyCalibration, context_threshold_translated: value }, { translated: true }).text).toBe(0.65);
    }
    expect(floorsFromCalibration(legacyCalibration, { translated: true }).text).toBe(0.65);
  });

  it('reads context_threshold without the option or with translated false, whatever the translated key holds', () => {
    expect(floorsFromCalibration(calibration)).toEqual({ text: 0.65, image: 0.25 });
    expect(floorsFromCalibration(calibration, { translated: false })).toEqual({ text: 0.65, image: 0.25 });
  });

  it('falls back to the legacy text floor when context_threshold is invalid and no translated key applies', () => {
    expect(floorsFromCalibration({ context_threshold: 2, context_threshold_translated: 0.5 }, { translated: false }).text).toBe(LEGACY_TEXT_FLOOR);
  });
});

describe('similarityFloor', () => {
  const floors = floorsFromCalibration(legacyCalibration);

  it('answers when best dense similarity is strictly above the text floor', () => {
    const r = similarityFloor({
      floors,
      candidates: [{ similarity: 0.66 }],
    });
    expect(r).toMatchObject({ decision: 'answer', basis: 'none' });
  });

  it('refuses when text similarities are at or below floor and no image rescue', () => {
    const r = similarityFloor({
      floors,
      candidates: [{ similarity: 0.65 }, { similarity: 0.4 }],
    });
    expect(r).toMatchObject({
      decision: 'refuse',
      basis: 'similarity_floor',
      topScore: 0.65,
      threshold: 0.65,
    });
  });

  it('answers when an image chunk exceeds the image floor even if text is weak', () => {
    const r = similarityFloor({
      floors,
      candidates: [
        { similarity: 0.4 },
        { similarity: 0.3, hasImage: true },
      ],
    });
    expect(r.decision).toBe('answer');
  });

  it('returns no_dense_similarity when every similarity is null', () => {
    const r = similarityFloor({
      floors,
      candidates: [{ similarity: null }, { similarity: null }],
    });
    expect(r).toMatchObject({ decision: 'not_applied', reason: 'no_dense_similarity' });
  });

  it('returns no_candidates for an empty list', () => {
    const r = similarityFloor({ floors, candidates: [] });
    expect(r).toMatchObject({ decision: 'not_applied', reason: 'no_candidates' });
  });
});
describe('eval-only fixture score calibration', () => {
  const root = path.resolve(__dirname, '../../..');

  afterEach(() => resetEvalScoreCalibration());

  it('applies the installed calibration to the eval profile only', () => {
    setEvalScoreCalibration({ context_threshold: 0.12 });
    expect(evalFloorCalibration('eval')).toEqual({ context_threshold: 0.12 });
    for (const profile of ['chat', 'embed', 'voice', 'media']) {
      expect(evalFloorCalibration(profile)).toBeNull();
    }
    expect(floorsFromCalibration(evalFloorCalibration('eval'))).toEqual({ text: 0.12, image: LEGACY_IMAGE_FLOOR });
  });

  it('applies it to the voice profile only for the eval route voice entry (Phase 6.2 D-16)', () => {
    setEvalScoreCalibration({ context_threshold: 0.12 });
    expect(evalFloorCalibration('voice', { evalEntry: true })).toEqual({ context_threshold: 0.12 });
    expect(evalFloorCalibration('voice', { evalEntry: false })).toBeNull();
    expect(evalFloorCalibration('voice')).toBeNull();
    for (const profile of ['chat', 'embed', 'media']) {
      expect(evalFloorCalibration(profile, { evalEntry: true })).toBeNull();
    }
    resetEvalScoreCalibration();
    expect(evalFloorCalibration('voice', { evalEntry: true })).toBeNull();
  });

  it('is absent until installed and after a reset', () => {
    expect(evalFloorCalibration('eval')).toBeNull();
    setEvalScoreCalibration({ context_threshold: 0.12 });
    resetEvalScoreCalibration();
    expect(evalFloorCalibration('eval')).toBeNull();
  });

  it('leaves the production legacy profile at 0.65', () => {
    setEvalScoreCalibration({ context_threshold: 0.12 });
    expect(LEGACY_PROFILE.scoreCalibration.context_threshold).toBe(0.65);
    expect(LEGACY_TEXT_FLOOR).toBe(0.65);
    for (const file of [
      'supabase/migrations/0307_embedding_profiles.sql',
      'supabase/single-tenant-setup.sql',
      'supabase/multi-tenant-setup.sql',
    ]) {
      const sql = fs.readFileSync(path.join(root, file), 'utf8');
      expect(sql).toContain('"context_threshold": 0.65');
    }
  });
});
