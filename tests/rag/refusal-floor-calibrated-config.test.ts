import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import { loadRagConfig, resetRagConfigForTests, type RagConfig, type RagEnvInput } from '@/lib/rag/config';

let warn: MockInstance<(...args: unknown[]) => void>;

beforeEach(() => {
  resetRagConfigForTests();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
  resetRagConfigForTests();
});

const NAME = 'RAG_REFUSAL_FLOOR_CALIBRATED';
const NEED_TEXT = 'RAG_REFUSAL_FLOOR_CALIBRATED needs RAG_PIPELINE=v2 and RAG_REFUSAL_FLOOR=similarity, using false';

function load(env: RagEnvInput): RagConfig {
  resetRagConfigForTests();
  return loadRagConfig(env);
}

function calibrated(config: RagConfig): unknown {
  return (config.v2 as unknown as Record<string, unknown>).refusalFloorCalibrated;
}

function floorWarnings(): string[] {
  return warn.mock.calls
    .map((call) => call.map((part) => (typeof part === 'string' ? part : JSON.stringify(part))).join(' '))
    .filter((line) => line.startsWith('[RAG Config]') && line.includes(NAME));
}

function env(extra: Record<string, string>): RagEnvInput {
  return extra as RagEnvInput;
}

describe('RAG_REFUSAL_FLOOR_CALIBRATED (D-34)', () => {
  test('unset: false and no warning', () => {
    expect(calibrated(load(env({ RAG_PIPELINE: 'v2' })))).toBe(false);
    expect(floorWarnings()).toHaveLength(0);
  });

  test('false: false and no warning', () => {
    expect(calibrated(load(env({ RAG_PIPELINE: 'v2', [NAME]: 'false' })))).toBe(false);
    expect(floorWarnings()).toHaveLength(0);
  });

  test.each([
    ['floor unset', {}],
    ['floor similarity', { RAG_REFUSAL_FLOOR: 'similarity' }],
  ])('true with v2 and %s: true and no warning', (_label, floor) => {
    expect(calibrated(load(env({ RAG_PIPELINE: 'v2', [NAME]: 'true', ...floor })))).toBe(true);
    expect(floorWarnings()).toHaveLength(0);
  });

  test.each([
    ['explicit legacy', { RAG_PIPELINE: 'legacy' }],
    ['pipeline unset', {}],
    ['legacy_rule floor', { RAG_PIPELINE: 'v2', RAG_REFUSAL_FLOOR: 'legacy_rule' }],
  ])('true with %s: false and exactly one warning naming the need', (_label, extra) => {
    expect(calibrated(load(env({ ...extra, [NAME]: 'true' })))).toBe(false);
    const lines = floorWarnings();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(NEED_TEXT);
  });

  test('invalid value: false and exactly one warning', () => {
    expect(calibrated(load(env({ RAG_PIPELINE: 'v2', [NAME]: 'maybe' })))).toBe(false);
    expect(floorWarnings()).toHaveLength(1);
  });

  test('the query layer and translate switches do not matter', () => {
    expect(calibrated(load(env({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'false', [NAME]: 'true' })))).toBe(true);
    expect(calibrated(load(env({ RAG_PIPELINE: 'v2', RAG_QUERY_LAYER: 'true', RAG_QUERY_TRANSLATE: 'false', [NAME]: 'true' })))).toBe(true);
  });

  test('two configs that differ only in this variable are not served from one memo entry', () => {
    resetRagConfigForTests();
    const on = loadRagConfig(env({ RAG_PIPELINE: 'v2', [NAME]: 'true' }));
    const off = loadRagConfig(env({ RAG_PIPELINE: 'v2', [NAME]: 'false' }));
    expect(calibrated(on)).toBe(true);
    expect(calibrated(off)).toBe(false);
  });
});
