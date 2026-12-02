import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type FixtureMode = 'prechunked' | 'ingest';

export const FIXTURE_SCORE_CALIBRATION_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../config/fixture-score-calibration.json',
);

/** Each fixture mode has its own committed fit; the two embed different chunk texts, so one floor never fits both. */
export const FIXTURE_SCORE_CALIBRATION_PATHS: Readonly<Record<FixtureMode, string>> = Object.freeze({
  prechunked: FIXTURE_SCORE_CALIBRATION_PATH,
  ingest: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../config/fixture-score-calibration.ingest.json'),
});

/** Phase 6 D-06 revision 1 (06.2-47): the floor for requests with a translated variant, fitted by calibrate refusal --floor-basis translated. */
export const FIXTURE_TRANSLATED_SCORE_CALIBRATION_PATHS: Readonly<Record<FixtureMode, string>> = Object.freeze({
  prechunked: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../config/fixture-score-calibration.translated.json'),
  ingest: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../config/fixture-score-calibration.ingest.translated.json'),
});

const TRANSLATED_KEY = 'context_threshold_translated';

/** The run's own switch value (its run-config env overlay): only the string true asks for the translated floor. */
export function translatedFloorRequested(env?: Readonly<Record<string, string>>): boolean {
  return env?.RAG_REFUSAL_FLOOR_TRANSLATED === 'true';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The floor entry was fitted on another golden file than the run's: the run stops before its first item (never a silent 0.65). */
export class FixtureFloorMismatchError extends Error {
  constructor(file: string, mode: FixtureMode, entryGolden: string, runGolden: string) {
    super(
      `[Eval Harness] fixture floor ${file} (mode ${mode}) was fitted on golden_sha256 ${entryGolden || '(none)'}, ` +
        `the run's golden file is ${runGolden}; refit it with python -m rag_eval.calibrate refusal --fixture-mode ${mode} --write-floor`,
    );
    this.name = 'FixtureFloorMismatchError';
  }
}

/** The entry of one fixture mode: the modes map (schema 2), or a single-entry file (schema 1) for the mode it names. */
function entryFor(raw: Record<string, unknown>, mode: FixtureMode): Record<string, unknown> | null {
  if (raw.source !== 'fixture') return null;
  if (raw.schema_version === 2) {
    const modes = raw.modes;
    if (!isRecord(modes)) return null;
    const entry = modes[mode];
    return isRecord(entry) ? entry : null;
  }
  if (raw.schema_version === 1) return raw.fixture_mode === mode ? raw : null;
  return null;
}

/**
 * The committed fixture score_calibration for this fixture mode, or null when it does not apply (no entry, not calibrated). With a run
 * golden hash, an entry fitted on another golden file, or carrying none, throws FixtureFloorMismatchError.
 */
export function fixtureScoreCalibrationFor(
  raw: unknown,
  mode: FixtureMode,
  goldenSha256?: string | null,
  file = FIXTURE_SCORE_CALIBRATION_PATHS[mode],
): Record<string, number> | null {
  if (!isRecord(raw)) return null;
  const entry = entryFor(raw, mode);
  if (entry === null) return null;
  if (goldenSha256 !== undefined && goldenSha256 !== null) {
    const fitted = typeof entry.golden_sha256 === 'string' ? entry.golden_sha256 : '';
    if (fitted !== goldenSha256) throw new FixtureFloorMismatchError(file, mode, fitted, goldenSha256);
  }
  if (entry.status !== 'calibrated') return null;
  const calibration = entry.score_calibration;
  if (!isRecord(calibration)) return null;
  const keys = Object.keys(calibration);
  if (keys.length !== 1 || keys[0] !== 'context_threshold') return null;
  const threshold = calibration.context_threshold;
  if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold <= 0 || threshold >= 1) return null;
  return { context_threshold: threshold };
}

/**
 * Reads the committed file of this fixture mode; a missing or unreadable file means the legacy floor stays. The harness passes the sha256
 * of the run's golden file, so a floor fitted on another golden set stops the run; callers without a run golden file read the entry unchecked.
 */
export function loadFixtureScoreCalibration(
  mode: FixtureMode,
  options: { goldenSha256?: string | null; file?: string; translated?: boolean; translatedFile?: string } = {},
): Record<string, number> | null {
  const file = options.file ?? FIXTURE_SCORE_CALIBRATION_PATHS[mode];
  const raw = readJson(file);
  if (raw === undefined) return null;
  const calibration = fixtureScoreCalibrationFor(raw, mode, options.goldenSha256, path.relative(process.cwd(), file) || file);
  if (calibration === null || options.translated !== true) return calibration;
  const translatedFile = options.translatedFile ?? FIXTURE_TRANSLATED_SCORE_CALIBRATION_PATHS[mode];
  const translated = translatedThresholdFor(
    readJson(translatedFile),
    mode,
    options.goldenSha256,
    path.relative(process.cwd(), translatedFile) || translatedFile,
  );
  return translated === null ? calibration : { ...calibration, [TRANSLATED_KEY]: translated };
}

function readJson(file: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}

/**
 * The calibrated context_threshold_translated of one mode, read only for a switch-on run and merged after the main file was
 * validated unchanged; anything else (absent, not calibrated, another key, out of (0, 1)) is null, so the run reads today's floor.
 */
function translatedThresholdFor(raw: unknown, mode: FixtureMode, goldenSha256: string | null | undefined, file: string): number | null {
  if (!isRecord(raw)) return null;
  const entry = entryFor(raw, mode);
  if (entry === null) return null;
  if (goldenSha256 !== undefined && goldenSha256 !== null) {
    const fitted = typeof entry.golden_sha256 === 'string' ? entry.golden_sha256 : '';
    if (fitted !== goldenSha256) throw new FixtureFloorMismatchError(file, mode, fitted, goldenSha256);
  }
  if (entry.status !== 'calibrated') return null;
  const calibration = entry.score_calibration;
  if (!isRecord(calibration)) return null;
  const keys = Object.keys(calibration);
  if (keys.length !== 1 || keys[0] !== TRANSLATED_KEY) return null;
  const threshold = calibration[TRANSLATED_KEY];
  if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold <= 0 || threshold >= 1) return null;
  return threshold;
}
