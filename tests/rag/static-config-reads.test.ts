import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadFeedbackMiningConfig } from '@/lib/rag/feedback-loop/config';
import {
  loadLanguageConfidenceCalibration,
  resetLanguageConfidenceCalibrationForTests,
} from '@/lib/rag/lang/confidence';
import {
  dupClusterParamsHaveProfileEntries,
  dupClusterThreshold,
  resetDupClusterParamsForTests,
  setDupClusterParamsForTests,
} from '@/lib/rag/v2/tuning-params';

const DUP = path.join(process.cwd(), 'eval', 'config', 'dup-cluster-params.json');
const MINING = path.join(process.cwd(), 'config', 'rag', 'feedback-mining.json');
const CONFIDENCE = path.join(process.cwd(), 'eval', 'config', 'language-confidence-calibration.json');

afterEach(() => {
  resetDupClusterParamsForTests();
  resetLanguageConfidenceCalibrationForTests();
});

describe('committed config reads use fixed paths (no whole-project trace)', () => {
  it('reads eval/config/dup-cluster-params.json by default, equal to the explicit-path read', () => {
    resetDupClusterParamsForTests();
    const byDefault = { threshold: dupClusterThreshold(null), entries: dupClusterParamsHaveProfileEntries() };
    const committed = JSON.parse(fs.readFileSync(DUP, 'utf8')) as { threshold: number };
    expect(byDefault.threshold).toBe(committed.threshold);
    setDupClusterParamsForTests(DUP);
    expect({ threshold: dupClusterThreshold(null), entries: dupClusterParamsHaveProfileEntries() }).toEqual(byDefault);
  });

  it('reads config/rag/feedback-mining.json by default, same bytes hash as the explicit-path read', () => {
    const byDefault = loadFeedbackMiningConfig();
    expect(byDefault).toEqual(loadFeedbackMiningConfig(MINING));
  });

  it('reads eval/config/language-confidence-calibration.json by default and caches it under the resolved path', () => {
    const byDefault = loadLanguageConfidenceCalibration();
    expect(byDefault).not.toBeNull();
    resetLanguageConfidenceCalibrationForTests();
    expect(loadLanguageConfidenceCalibration(CONFIDENCE)).toEqual(byDefault);
  });

  it('src reads carry no dynamic or spread path into readFileSync', () => {
    for (const file of ['src/lib/rag/v2/tuning-params.ts', 'src/lib/rag/feedback-loop/config.ts', 'src/lib/rag/lang/confidence.ts']) {
      const text = fs.readFileSync(path.join(process.cwd(), file), 'utf8');
      const calls = text.split('\n').filter((line) => line.includes('readFileSync('));
      expect(calls.length).toBeGreaterThan(0);
      for (const call of calls) expect(call).toMatch(/^import |turbopackIgnore: true|readFileSync\(path\.join\(process\.cwd\(\), '[a-z]+', '/);
    }
  });
});
