import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import * as floor from '../eval/harness/fixture-floor.mts';

const GOLDEN = 'a'.repeat(64);
const OTHER = 'b'.repeat(64);
const dirs: string[] = [];

function scratch(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'floor-translated-'));
  dirs.push(dir);
  return dir;
}

function write(dir: string, name: string, payload: unknown): string {
  const file = path.join(dir, name);
  fs.writeFileSync(file, JSON.stringify(payload));
  return file;
}

function floorFile(mode: 'prechunked' | 'ingest', score: Record<string, number>, status = 'calibrated', golden = GOLDEN) {
  return { schema_version: 2, source: 'fixture', modes: { [mode]: { status, score_calibration: score, golden_sha256: golden } } };
}

type Loader = (
  mode: 'prechunked' | 'ingest',
  options?: { goldenSha256?: string | null; file?: string; translated?: boolean; translatedFile?: string },
) => Record<string, number> | null;

const load = floor.loadFixtureScoreCalibration as unknown as Loader;

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('translated fixture floor loader (06.2-47, Phase 6 D-06 revision 1)', () => {
  test('the translated floor paths sit beside each mode file', () => {
    const paths = (floor as Record<string, unknown>).FIXTURE_TRANSLATED_SCORE_CALIBRATION_PATHS as Record<string, string> | undefined;
    expect(`${paths?.prechunked ?? 'missing'} ${paths?.ingest ?? 'missing'}`).toBe(
      `${floor.FIXTURE_SCORE_CALIBRATION_PATHS.prechunked.replace(/\.json$/, '.translated.json')} ${floor.FIXTURE_SCORE_CALIBRATION_PATHS.ingest.replace(/\.json$/, '.translated.json')}`,
    );
  });

  test('switch on with a calibrated translated file: today plus context_threshold_translated', () => {
    const dir = scratch();
    const file = write(dir, 'floor.json', floorFile('prechunked', { context_threshold: 0.15 }));
    const translatedFile = write(dir, 'floor.translated.json', floorFile('prechunked', { context_threshold_translated: 0.4 }));
    const out = load('prechunked', { goldenSha256: GOLDEN, file, translated: true, translatedFile });
    expect(JSON.stringify(out)).toBe('{"context_threshold":0.15,"context_threshold_translated":0.4}');
  });

  test('switch off: deep-equals today whatever the translated file holds', () => {
    const dir = scratch();
    const file = write(dir, 'floor.json', floorFile('ingest', { context_threshold: 0.17 }));
    const translatedFile = write(dir, 'floor.translated.json', floorFile('ingest', { context_threshold_translated: 0.4 }));
    const today = load('ingest', { goldenSha256: GOLDEN, file });
    expect(load('ingest', { goldenSha256: GOLDEN, file, translated: false, translatedFile })).toEqual(today);
    expect(today).toEqual({ context_threshold: 0.17 });
  });

  test.each([
    ['absent', null],
    ['insufficient_data', floorFile('prechunked', {}, 'insufficient_data')],
    ['uncalibrated', floorFile('prechunked', {}, 'uncalibrated')],
    ['out of range', floorFile('prechunked', { context_threshold_translated: 1.2 })],
    ['a second key', floorFile('prechunked', { context_threshold_translated: 0.4, context_threshold: 0.1 })],
    ['another mode only', floorFile('ingest', { context_threshold_translated: 0.4 })],
  ])('switch on, translated file %s: deep-equals today', (_label, payload) => {
    const dir = scratch();
    const file = write(dir, 'floor.json', floorFile('prechunked', { context_threshold: 0.15 }));
    const translatedFile = payload === null ? path.join(dir, 'missing.json') : write(dir, 'floor.translated.json', payload);
    const out = load('prechunked', { goldenSha256: GOLDEN, file, translated: true, translatedFile });
    expect(JSON.stringify(out)).toBe('{"context_threshold":0.15}');
  });

  test('the main file is validated unchanged: a main file carrying the translated key is not accepted', () => {
    const dir = scratch();
    const file = write(dir, 'floor.json', floorFile('prechunked', { context_threshold: 0.15, context_threshold_translated: 0.4 }));
    expect(load('prechunked', { goldenSha256: GOLDEN, file, translated: true, translatedFile: path.join(dir, 'missing.json') })).toBeNull();
  });

  test('switch on, translated file fitted on another golden set: the run stops', () => {
    const dir = scratch();
    const file = write(dir, 'floor.json', floorFile('prechunked', { context_threshold: 0.15 }));
    const translatedFile = write(dir, 'floor.translated.json', floorFile('prechunked', { context_threshold_translated: 0.4 }, 'calibrated', OTHER));
    let thrown = 'no error';
    try {
      load('prechunked', { goldenSha256: GOLDEN, file, translated: true, translatedFile });
    } catch (error) {
      thrown = (error as Error).name;
    }
    expect(thrown).toBe('FixtureFloorMismatchError');
  });

  test('the run switch is read from the run env only as the string true', () => {
    const read = (floor as Record<string, unknown>).translatedFloorRequested as ((env?: Record<string, string>) => boolean) | undefined;
    expect(typeof read).toBe('function');
    expect([read?.({ RAG_REFUSAL_FLOOR_TRANSLATED: 'true' }), read?.({ RAG_REFUSAL_FLOOR_TRANSLATED: 'false' }), read?.({}), read?.(undefined)]).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });
});
