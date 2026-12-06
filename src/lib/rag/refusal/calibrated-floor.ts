import { getRagDeps } from '../deps';
import { LEGACY_PROFILE, PROFILE_CACHE_TTL_MS, ProfileUnavailableError, listEmbeddingProfiles, type EmbeddingProfile } from '../embeddings/active-profile';
import type { QueryEmbedding } from '../embeddings/query-embedding';
import { canonicalModelId, getEmbeddingProviderFor } from '../embeddings/registry';

/** D-34: the score_calibration keys plan 04-48 records; context_threshold and context_threshold_translated are never written by it. */
export const CALIBRATED_TEXT_KEY = 'context_threshold_calibrated';
export const CALIBRATED_TRANSLATED_KEY = 'context_threshold_translated_calibrated';

/** D-34: a registry read that takes longer resolves as unavailable; the request keeps today's floor. */
export const CALIBRATED_FLOOR_READ_TIMEOUT_MS = 1500;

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

/**
 * The calibrated floor of the profile that embedded the query. served carries the valid recorded values (either may be null when only
 * the other is recorded); every other state means today's floor for the request.
 */
export type CalibratedFloorState =
  | { kind: 'served'; profileId: string; text: number | null; translated: number | null }
  | { kind: 'missing'; profileId: string }
  | { kind: 'profile_mismatch'; profileId: string }
  | { kind: 'unavailable' };

type RegistryRead = { ok: true; profiles: EmbeddingProfile[] } | { ok: false; cause: string };

let cache: { at: number; read: RegistryRead } | null = null;
let inflight: Promise<RegistryRead> | null = null;
let generation = 0;
const warnedCauses = new Set<string>();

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

function warnOnce(cause: string): void {
  if (warnedCauses.has(cause)) return;
  warnedCauses.add(cause);
  console.warn(`[Document Search] calibrated floor registry unavailable, today's floor kept cause=${cause}`);
}

function readCause(error: unknown): string {
  return error instanceof ProfileUnavailableError ? error.reason : 'read_failed';
}

/** One registry read raced against CALIBRATED_FLOOR_READ_TIMEOUT_MS; it settles to an outcome and never rejects. */
function startRead(): Promise<RegistryRead> {
  const startedGeneration = generation;
  const at = getRagDeps().now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<RegistryRead>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, cause: 'read_timeout' }), CALIBRATED_FLOOR_READ_TIMEOUT_MS);
  });
  const read = Promise.resolve()
    .then(() => listEmbeddingProfiles())
    .then(
      (profiles): RegistryRead => ({ ok: true, profiles }),
      (error: unknown): RegistryRead => ({ ok: false, cause: readCause(error) }),
    );
  const run = Promise.race([read, timeout])
    .then((outcome) => {
      if (startedGeneration === generation) cache = { at, read: outcome };
      if (!outcome.ok) warnOnce(outcome.cause);
      return outcome;
    })
    .finally(() => {
      clearTimeout(timer);
      if (inflight === run) inflight = null;
    });
  inflight = run;
  return run;
}

function registryRead(): Promise<RegistryRead> {
  if (cache) {
    const age = getRagDeps().now() - cache.at;
    if (age >= 0 && age < PROFILE_CACHE_TTL_MS) return Promise.resolve(cache.read);
  }
  return inflight ?? startRead();
}

/** The legacy row must describe the legacy profile and the embedder that serves it, as assertConfiguredModel checks. */
function legacyRowMatches(row: EmbeddingProfile): boolean {
  if (canonicalModelId(row.model) !== canonicalModelId(LEGACY_PROFILE.model) || row.dims !== LEGACY_PROFILE.dims) return false;
  try {
    const configured = getEmbeddingProviderFor(LEGACY_PROFILE.provider, LEGACY_PROFILE.model).model;
    return canonicalModelId(configured) === canonicalModelId(row.model);
  } catch {
    return false;
  }
}

/**
 * D-34: the recorded floor of the profile that embedded the query. With RAG_EMBEDDING_PROFILES on the keys come from the profile on
 * the embedding (no I/O); off, from the registry row LEGACY_PROFILE.id, read through rag_list_embedding_profiles and cached with its
 * outcome for PROFILE_CACHE_TTL_MS. Never throws; the caller resolves it only while RAG_REFUSAL_FLOOR_CALIBRATED is effective.
 */
export async function resolveCalibratedFloor(embedding: QueryEmbedding): Promise<CalibratedFloorState> {
  try {
    if (embedding.profile) return fromCalibration(embedding.profile.id, embedding.profile.scoreCalibration);
    const read = await registryRead();
    if (!read.ok) return { kind: 'unavailable' };
    const row = read.profiles.find((profile) => profile.id === LEGACY_PROFILE.id);
    if (!row) return { kind: 'missing', profileId: LEGACY_PROFILE.id };
    if (!legacyRowMatches(row)) return { kind: 'profile_mismatch', profileId: row.id };
    return fromCalibration(row.id, row.scoreCalibration);
  } catch {
    return { kind: 'unavailable' };
  }
}

export function resetCalibratedFloorForTests(): void {
  generation += 1;
  cache = null;
  inflight = null;
  warnedCauses.clear();
}
